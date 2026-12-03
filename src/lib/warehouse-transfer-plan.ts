import { getBookWarehouseStock } from "@/components/inventory/product-lines";
import { inventoryApi, type WarehouseTransferApiItem } from "@/lib/inventory-api";
import type { Book, Warehouse } from "@/types";

export interface TransferAllocationItem {
  bookId: string;
  bookTitle: string;
  quantity: number;
}

export interface PlannedSourceTransfer {
  fromWarehouseId: string;
  fromWarehouseCode: string;
  fromWarehouseName: string;
  toWarehouseId: string;
  toWarehouseCode: string;
  toWarehouseName: string;
  lines: TransferAllocationItem[];
  totalItems: number;
}

export interface BookStockShortage {
  bookId: string;
  bookTitle: string;
  availableInTarget: number;
  requestedQuantity: number;
  missingQuantity: number;
}

export interface UnresolvableShortage {
  bookId: string;
  bookTitle: string;
  requestedQuantity: number;
  totalAvailableAcrossActiveWarehouses: number;
}

export interface WarehouseTransferPlan {
  shortages: BookStockShortage[];
  transfersBySource: PlannedSourceTransfer[];
  unresolvable: UnresolvableShortage[];
  canFulfillViaTransfer: boolean;
}

export function buildWarehouseTransferPlan(params: {
  targetWarehouseId: string;
  warehouses: Warehouse[];
  items: Array<{ book: Book; neededQuantity: number }>;
}): WarehouseTransferPlan {
  const { targetWarehouseId, warehouses, items } = params;
  const targetWh = warehouses.find((w) => String(w.id) === String(targetWarehouseId));

  if (!targetWh || !targetWarehouseId) {
    return {
      shortages: [],
      transfersBySource: [],
      unresolvable: [],
      canFulfillViaTransfer: false,
    };
  }

  // Aggregate requested quantities per bookId
  const aggregated = new Map<string, { book: Book; neededQuantity: number }>();
  for (const item of items) {
    if (!item.book?.id || item.neededQuantity <= 0) continue;
    const key = String(item.book.id);
    const existing = aggregated.get(key);
    if (existing) {
      existing.neededQuantity += item.neededQuantity;
    } else {
      aggregated.set(key, { book: item.book, neededQuantity: item.neededQuantity });
    }
  }

  const otherActiveWarehouses = warehouses.filter(
    (w) => w.isActive && String(w.id) !== String(targetWarehouseId),
  );

  const shortages: BookStockShortage[] = [];
  const unresolvable: UnresolvableShortage[] = [];
  const sourceMap = new Map<string, PlannedSourceTransfer>();

  for (const { book, neededQuantity } of aggregated.values()) {
    const availableInTarget = Math.max(0, getBookWarehouseStock(book, targetWarehouseId));
    if (availableInTarget >= neededQuantity) continue;

    let remaining = neededQuantity - availableInTarget;
    shortages.push({
      bookId: String(book.id),
      bookTitle: book.title,
      availableInTarget,
      requestedQuantity: neededQuantity,
      missingQuantity: remaining,
    });

    // Prefer source warehouses with higher available stock of this book first to minimize transfers
    const candidates = otherActiveWarehouses
      .map((wh) => ({
        warehouse: wh,
        stock: Math.max(0, getBookWarehouseStock(book, wh.id)),
      }))
      .filter((c) => c.stock > 0)
      .sort((a, b) => b.stock - a.stock);

    const extraAvailable = candidates.reduce((sum, c) => sum + c.stock, 0);

    for (const candidate of candidates) {
      if (remaining <= 0) break;
      const take = Math.min(remaining, candidate.stock);
      remaining -= take;

      const srcId = String(candidate.warehouse.id);
      const existingSrc = sourceMap.get(srcId);
      if (existingSrc) {
        existingSrc.lines.push({
          bookId: String(book.id),
          bookTitle: book.title,
          quantity: take,
        });
        existingSrc.totalItems += take;
      } else {
        sourceMap.set(srcId, {
          fromWarehouseId: srcId,
          fromWarehouseCode: candidate.warehouse.code,
          fromWarehouseName: candidate.warehouse.name,
          toWarehouseId: String(targetWh.id),
          toWarehouseCode: targetWh.code,
          toWarehouseName: targetWh.name,
          lines: [
            {
              bookId: String(book.id),
              bookTitle: book.title,
              quantity: take,
            },
          ],
          totalItems: take,
        });
      }
    }

    if (remaining > 0) {
      unresolvable.push({
        bookId: String(book.id),
        bookTitle: book.title,
        requestedQuantity: neededQuantity,
        totalAvailableAcrossActiveWarehouses: availableInTarget + extraAvailable,
      });
    }
  }

  const transfersBySource = Array.from(sourceMap.values());
  return {
    shortages,
    transfersBySource,
    unresolvable,
    canFulfillViaTransfer: shortages.length > 0 && unresolvable.length === 0,
  };
}

export async function executePlannedTransfers(
  transfers: PlannedSourceTransfer[],
  note: string,
): Promise<WarehouseTransferApiItem[]> {
  const created: WarehouseTransferApiItem[] = [];
  for (const transfer of transfers) {
    const res = await inventoryApi.createTransfer({
      idempotencyKey: crypto.randomUUID(),
      fromWarehouseId: Number(transfer.fromWarehouseId),
      toWarehouseId: Number(transfer.toWarehouseId),
      note,
      lines: transfer.lines.map((line) => ({
        bookId: Number(line.bookId),
        quantity: line.quantity,
      })),
    });
    created.push(res);
  }
  return created;
}
