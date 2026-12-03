import { describe, expect, it } from "vitest";
import { buildWarehouseTransferPlan } from "@/lib/warehouse-transfer-plan";
import type { Book, Warehouse } from "@/types";

describe("buildWarehouseTransferPlan", () => {
  const warehouses: Warehouse[] = [
    { id: "1", code: "KHO-01", name: "Kho Trung Tâm (Kho 1)", isDefault: true, isActive: true },
    { id: "2", code: "KHO-02", name: "Kho Chi Nhánh 2", isDefault: false, isActive: true },
    { id: "3", code: "KHO-03", name: "Kho Chi Nhánh 3", isDefault: false, isActive: false },
  ];

  const bookA: Book = {
    id: "10",
    title: "Đắc Nhân Tâm",
    author: "Dale Carnegie",
    category: "Kỹ năng sống",
    purchasePrice: 50000,
    sellingPrice: 80000,
    stock: 9,
    minStock: 2,
    status: "IN_STOCK",
    warehouseStocks: [
      {
        warehouseId: "1",
        warehouseCode: "KHO-01",
        warehouseName: "Kho 1",
        isDefault: true,
        stock: 4,
      },
      {
        warehouseId: "2",
        warehouseCode: "KHO-02",
        warehouseName: "Kho 2",
        isDefault: false,
        stock: 3,
      },
      {
        warehouseId: "3",
        warehouseCode: "KHO-03",
        warehouseName: "Kho 3",
        isDefault: false,
        stock: 2,
      },
    ],
    createdAt: "2026-12-01T00:00:00.000Z",
  };

  it("plans transfer of 3 copies from Kho 2 to Kho 1 when Kho 1 has 4, Kho 2 has 3, and customer buys 7", () => {
    const plan = buildWarehouseTransferPlan({
      targetWarehouseId: "1",
      warehouses,
      items: [{ book: bookA, neededQuantity: 7 }],
    });

    expect(plan.canFulfillViaTransfer).toBe(true);
    expect(plan.unresolvable).toHaveLength(0);
    expect(plan.shortages).toEqual([
      {
        bookId: "10",
        bookTitle: "Đắc Nhân Tâm",
        availableInTarget: 4,
        requestedQuantity: 7,
        missingQuantity: 3,
      },
    ]);
    expect(plan.transfersBySource).toEqual([
      {
        fromWarehouseId: "2",
        fromWarehouseCode: "KHO-02",
        fromWarehouseName: "Kho Chi Nhánh 2",
        toWarehouseId: "1",
        toWarehouseCode: "KHO-01",
        toWarehouseName: "Kho Trung Tâm (Kho 1)",
        lines: [{ bookId: "10", bookTitle: "Đắc Nhân Tâm", quantity: 3 }],
        totalItems: 3,
      },
    ]);
  });

  it("ignores inactive warehouses and reports unresolvable shortage when active warehouses lack total stock", () => {
    const plan = buildWarehouseTransferPlan({
      targetWarehouseId: "1",
      warehouses,
      items: [{ book: bookA, neededQuantity: 8 }],
    });

    expect(plan.canFulfillViaTransfer).toBe(false);
    expect(plan.unresolvable).toEqual([
      {
        bookId: "10",
        bookTitle: "Đắc Nhân Tâm",
        requestedQuantity: 8,
        totalAvailableAcrossActiveWarehouses: 7,
      },
    ]);
  });
});
