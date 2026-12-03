import { describe, expect, it } from "vitest";
import {
  buildCreatorFilterOptions,
  buildSupplierFilterOptions,
  filterImportReceipts,
  filterStockMovements,
} from "@/lib/inventory-filter-utils";
import type { ImportReceipt, StockMovement, Supplier } from "@/types";

describe("inventory-filter-utils", () => {
  const imports: ImportReceipt[] = [
    {
      id: "IMP-1007",
      warehouseId: "2",
      warehouseName: "Kho Chi Nhánh 2",
      supplier: "NXB Trẻ",
      date: "2026-12-01T08:00:00.000Z",
      totalItems: 1,
      totalValue: 56000,
      createdBy: "admin",
      items: [{ bookId: "1", title: "Đắc Nhân Tâm", quantity: 1, price: 56000 }],
    },
    {
      id: "IMP-261104",
      warehouseId: "1",
      warehouseName: "Kho Trung Tâm (Kho 1)",
      supplier: "NXB Kim Đồng",
      date: "2026-11-03T08:00:00.000Z",
      totalItems: 345,
      totalValue: 6350000,
      createdBy: "Admin",
      items: [{ bookId: "2", title: "Doraemon", quantity: 345, price: 18400 }],
    },
  ];

  const movements: StockMovement[] = [
    {
      id: "1",
      bookId: "1",
      bookTitle: "Đắc Nhân Tâm",
      type: "IMPORT",
      quantity: 1,
      beforeStock: 0,
      afterStock: 1,
      referenceCode: "IMP-1007",
      note: "Nhập vào [Kho Chi Nhánh 2] từ NXB Trẻ",
      createdBy: "admin",
      createdAt: "2026-12-01T08:00:00.000Z",
    },
    {
      id: "2",
      bookId: "2",
      bookTitle: "Hoàng Tử Bé",
      type: "SALE",
      quantity: -1,
      beforeStock: 5,
      afterStock: 4,
      referenceCode: "ORD-1001",
      note: "Bán theo đơn",
      createdBy: "Nhân viên A",
      createdAt: "2026-11-15T08:00:00.000Z",
    },
  ];

  it("filters import receipts by date range, book title, supplier, and creator case-insensitively", () => {
    const res = filterImportReceipts(imports, {
      bookQuery: "đắc nhân tâm",
      dateRange: {
        from: new Date("2026-12-01T00:00:00"),
        to: new Date("2026-12-01T23:59:59"),
      },
      supplier: "NXB Trẻ",
      creator: "admin",
    });

    expect(res.map((r) => r.id)).toEqual(["IMP-1007"]);
  });

  it("filters stock movements by supplier using linked import codes and excludes non-import movements", () => {
    const supplierByCode = new Map(imports.map((r) => [r.id, r.supplier]));
    const res = filterStockMovements(
      movements,
      { supplier: "NXB Trẻ", creator: "admin" },
      supplierByCode,
    );
    expect(res.map((m) => m.id)).toEqual(["1"]);
  });

  it("deduplicates supplier and creator options case-insensitively", () => {
    const suppliers: Supplier[] = [{ id: "1", name: "nxb trẻ" }];
    expect(buildSupplierFilterOptions(suppliers, imports)).toEqual(["NXB Kim Đồng", "nxb trẻ"]);

    const creators = buildCreatorFilterOptions({
      imports,
      exports: [],
      transfers: [],
      audits: [],
      movements,
    });
    expect(creators).toEqual([
      { value: "admin", label: "Admin" },
      { value: "nhân viên a", label: "Nhân viên A" },
    ]);
  });
});
