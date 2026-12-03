import { useQuery } from "@tanstack/react-query";
import { categoryApi } from "@/lib/category-api";
import { customerApi } from "@/lib/customer-api";
import { inventoryApi } from "@/lib/inventory-api";
import { mapOrderApiItem, orderApi } from "@/lib/order-api";
import { fetchAllPages } from "@/lib/paginated-api";
import { useLiveBooks } from "@/hooks/use-live-books";
import type {
  ExportReceiptApiItem,
  ImportReceiptApiItem,
  StockAuditApiItem,
  StockMovementApiItem,
  WarehouseApiItem,
  WarehouseTransferApiItem,
} from "@/lib/inventory-api";
import type {
  Book,
  Customer,
  ExportReceipt,
  ImportReceipt,
  Order,
  Shipping,
  StockAudit,
  StockMovement,
  Warehouse,
  WarehouseTransfer,
} from "@/types";

export function useBooks(): Book[] {
  const query = useBooksQuery();
  return query.data ?? [];
}

export function useBooksQuery() {
  return useLiveBooks();
}

export function useCategories(): Array<{ id: string; name: string }> {
  const query = useQuery({
    queryKey: ["categories", "lookup"],
    queryFn: async () => {
      const firstPage = await categoryApi.list({ page: 1, size: 100 });
      const pageCount = Math.ceil(
        firstPage.pagination.total / Math.max(1, firstPage.pagination.size),
      );
      const rest = await Promise.all(
        Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) =>
          categoryApi.list({ page: index + 2, size: firstPage.pagination.size || 100 }),
        ),
      );
      return [firstPage, ...rest].flatMap((response) =>
        response.data.map(({ id, name }) => ({ id: String(id), name })),
      );
    },
  });
  return query.data ?? [];
}

export function useOrders(): Order[] {
  const query = useOrdersQuery();
  return query.data ?? [];
}

export function useOrdersQuery() {
  return useQuery({
    queryKey: ["orders", "all"],
    queryFn: async () =>
      (await fetchAllPages((page, size) => orderApi.list({ page, size }))).map(mapOrderApiItem),
    refetchInterval: 30_000,
  });
}

export function useCustomers(): Customer[] {
  const query = useQuery({
    queryKey: ["customers", "all"],
    queryFn: async () => {
      const customers = await fetchAllPages((page, size) => customerApi.list({ page, size }));
      return customers.map((customer) => ({
        ...customer,
        id: String(customer.id),
      }));
    },
  });
  return query.data ?? [];
}

export function useWarehouses(): Warehouse[] {
  const query = useWarehousesQuery();
  return query.data ?? [];
}

export function useWarehousesQuery() {
  return useQuery({
    queryKey: ["inventory", "warehouses"],
    queryFn: async () => (await inventoryApi.listWarehouses()).map(mapWarehouse),
    staleTime: 30_000,
  });
}

export function useImportReceipts(warehouseId?: number): ImportReceipt[] {
  const query = useImportReceiptsQuery(warehouseId);
  return query.data ?? [];
}

export function useImportReceiptsQuery(warehouseId?: number) {
  return useQuery({
    queryKey: ["inventory", "imports", "all", warehouseId ?? "all"],
    queryFn: async () =>
      (
        await fetchAllPages((page, size) =>
          inventoryApi.listImports({
            page,
            size,
            ...(warehouseId !== undefined ? { warehouseId } : {}),
          }),
        )
      ).map(mapImportReceipt),
  });
}

export function useExportReceipts(warehouseId?: number): ExportReceipt[] {
  const query = useExportReceiptsQuery(warehouseId);
  return query.data ?? [];
}

export function useExportReceiptsQuery(warehouseId?: number) {
  return useQuery({
    queryKey: ["inventory", "exports", "all", warehouseId ?? "all"],
    queryFn: async () =>
      (
        await fetchAllPages((page, size) =>
          inventoryApi.listExports({
            page,
            size,
            ...(warehouseId !== undefined ? { warehouseId } : {}),
          }),
        )
      ).map(mapExportReceipt),
  });
}

export function useWarehouseTransfers(warehouseId?: number): WarehouseTransfer[] {
  const query = useWarehouseTransfersQuery(warehouseId);
  return query.data ?? [];
}

export function useWarehouseTransfersQuery(warehouseId?: number) {
  return useQuery({
    queryKey: ["inventory", "transfers", "all", warehouseId ?? "all"],
    queryFn: async () =>
      (
        await fetchAllPages((page, size) =>
          inventoryApi.listTransfers({
            page,
            size,
            ...(warehouseId !== undefined ? { warehouseId } : {}),
          }),
        )
      ).map(mapWarehouseTransfer),
  });
}

export function useStockAudits(warehouseId?: number): StockAudit[] {
  const query = useStockAuditsQuery(warehouseId);
  return query.data ?? [];
}

export function useStockAuditsQuery(warehouseId?: number) {
  return useQuery({
    queryKey: ["inventory", "audits", "all", warehouseId ?? "all"],
    queryFn: async () =>
      (
        await fetchAllPages((page, size) =>
          inventoryApi.listAudits({
            page,
            size,
            ...(warehouseId !== undefined ? { warehouseId } : {}),
          }),
        )
      ).map(mapStockAudit),
  });
}

export function useShipments(): Shipping[] {
  const orders = useOrders();
  return orders
    .filter((order) => Boolean(order.trackingCode))
    .map((order) => ({
      id: order.id,
      orderId: order.orderCode ?? order.id,
      customerName: order.customerName,
      carrier: order.shippingMethod || "Giao hàng",
      trackingNumber: order.trackingCode ?? "",
      shippingFee: order.shippingFee,
      expectedDelivery: "",
      status: shippingStatusFromOrder(order.status),
      address: order.customerAddress,
    }));
}

export function useStockMovements(warehouseId?: number): StockMovement[] {
  const query = useQuery({
    queryKey: ["inventory", "movements", "all", warehouseId ?? "all"],
    queryFn: async () =>
      (
        await fetchAllPages((page, size) =>
          inventoryApi.listMovements({
            page,
            size,
            ...(warehouseId !== undefined ? { warehouseId } : {}),
          }),
        )
      ).map(mapStockMovement),
  });
  return query.data ?? [];
}

export function useInventorySummary(warehouseId?: number) {
  const query = useQuery({
    queryKey: ["inventory-summary", warehouseId ?? "all"],
    queryFn: () => inventoryApi.getSummary(warehouseId),
    refetchInterval: 30_000,
  });
  return {
    totalTitles: query.data?.totalTitles ?? 0,
    totalStock: query.data?.totalStock ?? 0,
    lowStock: query.data?.lowStockCount ?? 0,
    outOfStock: query.data?.outOfStockCount ?? 0,
    inventoryValue: query.data?.inventoryValue ?? 0,
    warehouses: (query.data?.warehouses ?? []).map(mapWarehouse),
    stats: query.data?.stats,
  };
}

function mapWarehouse(item: WarehouseApiItem): Warehouse {
  return {
    id: String(item.id),
    code: item.code,
    name: item.name,
    address: item.address,
    isDefault: Boolean(item.isDefault),
    isActive: Boolean(item.isActive),
    totalTitles: item.totalTitles !== undefined ? Number(item.totalTitles) : undefined,
    totalStock: item.totalStock !== undefined ? Number(item.totalStock) : undefined,
    inventoryValue: item.inventoryValue !== undefined ? Number(item.inventoryValue) : undefined,
  };
}

function mapImportReceipt(item: ImportReceiptApiItem): ImportReceipt {
  return {
    id: item.receiptCode || String(item.id),
    ...(item.warehouseId !== undefined ? { warehouseId: String(item.warehouseId) } : {}),
    ...(item.warehouseName ? { warehouseName: item.warehouseName } : {}),
    supplier: item.supplierName,
    ...(item.supplierId !== undefined ? { supplierId: String(item.supplierId) } : {}),
    date: item.importDate,
    totalItems: Number(item.totalItems),
    totalValue: Number(item.totalValue),
    items: (item.items ?? []).map((line) => ({
      bookId: String(line.bookId),
      title: line.title,
      quantity: Number(line.quantity),
      price: Number(line.price),
    })),
    ...(item.createdBy ? { createdBy: item.createdBy } : {}),
    ...(item.note ? { note: item.note } : {}),
  };
}

function mapExportReceipt(item: ExportReceiptApiItem): ExportReceipt {
  return {
    id: item.receiptCode || String(item.id),
    ...(item.warehouseId !== undefined ? { warehouseId: String(item.warehouseId) } : {}),
    ...(item.warehouseName ? { warehouseName: item.warehouseName } : {}),
    orderId: item.orderId === undefined ? "" : String(item.orderId),
    date: item.exportDate,
    totalItems: Number(item.totalItems),
    items: (item.items ?? []).map((line) => ({
      bookId: String(line.bookId),
      title: line.title,
      quantity: Number(line.quantity),
      price: Number(line.price ?? 0),
    })),
    reason: item.reason,
    ...(item.createdBy ? { createdBy: item.createdBy } : {}),
    ...(item.note ? { note: item.note } : {}),
  };
}

function mapWarehouseTransfer(item: WarehouseTransferApiItem): WarehouseTransfer {
  return {
    id: item.transferCode || String(item.id),
    numericId: Number(item.id),
    fromWarehouseId: String(item.fromWarehouseId),
    fromWarehouseName: item.fromWarehouseName,
    toWarehouseId: String(item.toWarehouseId),
    toWarehouseName: item.toWarehouseName,
    date: item.transferDate,
    totalItems: Number(item.totalItems),
    items: (item.items ?? []).map((line) => ({
      bookId: String(line.bookId),
      title: line.title,
      quantity: Number(line.quantity),
    })),
    ...(item.createdBy ? { createdBy: item.createdBy } : {}),
    ...(item.note ? { note: item.note } : {}),
  };
}

function mapStockAudit(item: StockAuditApiItem): StockAudit {
  return {
    id: Number(item.id),
    auditCode: item.auditCode,
    ...(item.warehouseId !== undefined ? { warehouseId: String(item.warehouseId) } : {}),
    ...(item.warehouseName ? { warehouseName: item.warehouseName } : {}),
    title: item.title,
    auditDate: item.auditDate,
    status: item.status,
    items: item.items ?? [],
    totalSystemStock: Number(item.totalSystemStock),
    totalActualStock: Number(item.totalActualStock),
    totalDiff: Number(item.totalDiff),
    ...(item.note ? { note: item.note } : {}),
    auditedBy: item.auditedBy,
    ...(item.balancedAt ? { balancedAt: item.balancedAt } : {}),
    createdAt: item.createdAt,
  };
}

function mapStockMovement(item: StockMovementApiItem): StockMovement {
  return {
    id: String(item.id),
    ...(item.warehouseId !== undefined ? { warehouseId: String(item.warehouseId) } : {}),
    ...(item.warehouseName ? { warehouseName: item.warehouseName } : {}),
    bookId: String(item.bookId),
    bookTitle: item.bookTitle,
    type: item.type,
    quantity: Number(item.quantity),
    beforeStock: Number(item.beforeStock),
    afterStock: Number(item.afterStock),
    ...(item.referenceCode ? { referenceCode: item.referenceCode } : {}),
    ...(item.note ? { note: item.note } : {}),
    ...(item.createdBy ? { createdBy: item.createdBy } : {}),
    createdAt: item.createdAt,
  };
}

function shippingStatusFromOrder(status: Order["status"]): Shipping["status"] {
  switch (status) {
    case "PENDING":
    case "CONFIRMED":
    case "PREPARING":
      return "WAITING_PICKUP";
    case "SHIPPING":
      return "IN_TRANSIT";
    case "DELIVERED":
      return "DELIVERED";
    case "FAILED":
      return "FAILED";
    case "RETURNED":
      return "RETURNED";
    case "CANCELLED":
      return "CANCELLED";
  }
}
