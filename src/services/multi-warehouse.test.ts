import { describe, expect, it } from "vitest";
import { getBookWarehouseStock } from "@/components/inventory/product-lines";
import { buildStockMovementSeries } from "@/services/report-service";
import type { Book, StockMovement } from "@/types";

describe("multi-warehouse helpers", () => {
  const sampleBook: Book = {
    id: "1",
    title: "Clean Code",
    author: "Robert C. Martin",
    category: "Công nghệ",
    purchasePrice: 100000,
    sellingPrice: 200000,
    stock: 15,
    minStock: 3,
    status: "IN_STOCK",
    warehouseStocks: [
      {
        warehouseId: "1",
        warehouseCode: "KHO-01",
        warehouseName: "Kho 1",
        isDefault: true,
        stock: 10,
      },
      {
        warehouseId: "2",
        warehouseCode: "KHO-02",
        warehouseName: "Kho 2",
        isDefault: false,
        stock: 5,
      },
      {
        warehouseId: "3",
        warehouseCode: "KHO-03",
        warehouseName: "Kho 3",
        isDefault: false,
        stock: 0,
      },
    ],
    createdAt: new Date().toISOString(),
  };

  it("returns exact per-warehouse stock and falls back to total stock when no warehouseId is passed", () => {
    expect(getBookWarehouseStock(sampleBook, "1")).toBe(10);
    expect(getBookWarehouseStock(sampleBook, "2")).toBe(5);
    expect(getBookWarehouseStock(sampleBook, "3")).toBe(0);
    expect(getBookWarehouseStock(sampleBook, "99")).toBe(0);
    expect(getBookWarehouseStock(sampleBook)).toBe(15);
  });

  it("handles TRANSFER_IN / TRANSFER_OUT properly depending on global vs single-warehouse scope", () => {
    const now = new Date(2026, 11, 1);
    const movements: StockMovement[] = [
      {
        id: "1",
        warehouseId: "1",
        bookId: "1",
        bookTitle: "Clean Code",
        type: "IMPORT",
        quantity: 10,
        beforeStock: 0,
        afterStock: 10,
        createdAt: now.toISOString(),
      },
      {
        id: "2",
        warehouseId: "1",
        bookId: "1",
        bookTitle: "Clean Code",
        type: "TRANSFER_OUT",
        quantity: -4,
        beforeStock: 10,
        afterStock: 6,
        createdAt: now.toISOString(),
      },
      {
        id: "3",
        warehouseId: "2",
        bookId: "1",
        bookTitle: "Clean Code",
        type: "TRANSFER_IN",
        quantity: 4,
        beforeStock: 0,
        afterStock: 4,
        createdAt: now.toISOString(),
      },
    ];

    // Global scope: internal transfers do not inflate global nhap/xuat
    const globalSeries = buildStockMovementSeries(movements, 1, now, false);
    expect(globalSeries[0]).toEqual({ month: "T12", nhap: 10, xuat: 0 });

    // Single-warehouse scope: includes TRANSFER_IN / TRANSFER_OUT
    const wh1Series = buildStockMovementSeries(
      movements.filter((m) => m.warehouseId === "1"),
      1,
      now,
      true,
    );
    expect(wh1Series[0]).toEqual({ month: "T12", nhap: 10, xuat: 4 });
  });
});
