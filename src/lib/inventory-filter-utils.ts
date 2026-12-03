import type { DateRange } from "react-day-picker";

import { inDateRange } from "@/lib/date-range-utils";
import type {
  Book,
  ExportReceipt,
  ImportReceipt,
  StockAudit,
  StockMovement,
  Supplier,
  WarehouseTransfer,
} from "@/types";

export interface InventoryTabFilterCriteria {
  bookQuery?: string | undefined;
  dateRange?: DateRange | undefined;
  supplier?: string | undefined;
  creator?: string | undefined;
}

export interface CreatorFilterOption {
  value: string;
  label: string;
}

function normalize(value?: string | null): string {
  return (value ?? "").trim().toLowerCase();
}

export function matchesInventoryDate(iso: string | null | undefined, range?: DateRange): boolean {
  if (!range?.from) return true;
  if (!iso) return false;
  return inDateRange(iso, range);
}

function matchesCreator(
  rawCreator: string | undefined,
  fallback: string,
  filter?: string,
): boolean {
  const target = normalize(filter);
  if (!target || target === "all") return true;
  return normalize(rawCreator || fallback) === target;
}

function matchesSupplierName(supplierName: string | undefined, filter?: string): boolean {
  const target = normalize(filter);
  if (!target || target === "all") return true;
  return normalize(supplierName) === target;
}

export function filterInventoryBooks(books: Book[], bookQuery?: string): Book[] {
  const q = normalize(bookQuery);
  if (!q) return books;
  return books.filter(
    (b) =>
      b.title.toLowerCase().includes(q) ||
      b.author.toLowerCase().includes(q) ||
      b.category.toLowerCase().includes(q) ||
      (b.isbn ?? "").toLowerCase().includes(q),
  );
}

export function filterImportReceipts(
  receipts: ImportReceipt[],
  criteria: InventoryTabFilterCriteria,
): ImportReceipt[] {
  const q = normalize(criteria.bookQuery);
  return receipts.filter((r) => {
    if (!matchesInventoryDate(r.date, criteria.dateRange)) return false;
    if (!matchesSupplierName(r.supplier, criteria.supplier)) return false;
    if (!matchesCreator(r.createdBy, "Admin", criteria.creator)) return false;
    if (!q) return true;
    return (
      r.id.toLowerCase().includes(q) ||
      r.supplier.toLowerCase().includes(q) ||
      (r.note ?? "").toLowerCase().includes(q) ||
      Boolean(r.items?.some((it) => it.title.toLowerCase().includes(q)))
    );
  });
}

export function filterExportReceipts(
  receipts: ExportReceipt[],
  criteria: InventoryTabFilterCriteria,
): ExportReceipt[] {
  const q = normalize(criteria.bookQuery);
  return receipts.filter((r) => {
    if (!matchesInventoryDate(r.date, criteria.dateRange)) return false;
    if (!matchesCreator(r.createdBy, "Admin", criteria.creator)) return false;
    if (!q) return true;
    return (
      r.id.toLowerCase().includes(q) ||
      r.reason.toLowerCase().includes(q) ||
      (r.note ?? "").toLowerCase().includes(q) ||
      Boolean(r.items?.some((it) => it.title.toLowerCase().includes(q)))
    );
  });
}

export function filterWarehouseTransfers(
  transfers: WarehouseTransfer[],
  criteria: InventoryTabFilterCriteria,
): WarehouseTransfer[] {
  const q = normalize(criteria.bookQuery);
  return transfers.filter((t) => {
    if (!matchesInventoryDate(t.date, criteria.dateRange)) return false;
    if (!matchesCreator(t.createdBy, "Admin", criteria.creator)) return false;
    if (!q) return true;
    return (
      t.id.toLowerCase().includes(q) ||
      (t.note ?? "").toLowerCase().includes(q) ||
      t.items.some((it) => it.title.toLowerCase().includes(q))
    );
  });
}

export function filterStockAudits(
  audits: StockAudit[],
  criteria: InventoryTabFilterCriteria,
): StockAudit[] {
  const q = normalize(criteria.bookQuery);
  return audits.filter((a) => {
    if (!matchesInventoryDate(a.auditDate || a.createdAt, criteria.dateRange)) return false;
    if (!matchesCreator(a.auditedBy, "Admin", criteria.creator)) return false;
    if (!q) return true;
    return (
      a.auditCode.toLowerCase().includes(q) ||
      a.title.toLowerCase().includes(q) ||
      (a.note ?? "").toLowerCase().includes(q) ||
      a.items.some((it) => it.title.toLowerCase().includes(q))
    );
  });
}

export function filterStockMovements(
  movements: StockMovement[],
  criteria: InventoryTabFilterCriteria,
  importSupplierByCode?: Map<string, string>,
): StockMovement[] {
  const q = normalize(criteria.bookQuery);
  const targetSupplier = normalize(criteria.supplier);
  const hasSupplierFilter = Boolean(targetSupplier && targetSupplier !== "all");

  return movements.filter((m) => {
    if (!matchesInventoryDate(m.createdAt, criteria.dateRange)) return false;
    if (!matchesCreator(m.createdBy, "System", criteria.creator)) return false;
    if (hasSupplierFilter) {
      if (m.type !== "IMPORT") return false;
      const mappedSupplier = normalize(
        m.referenceCode ? importSupplierByCode?.get(m.referenceCode) : undefined,
      );
      const matchesNote = normalize(m.note).includes(targetSupplier);
      if (mappedSupplier !== targetSupplier && !matchesNote) return false;
    }
    if (!q) return true;
    return (
      m.bookTitle.toLowerCase().includes(q) ||
      (m.referenceCode ?? "").toLowerCase().includes(q) ||
      (m.note ?? "").toLowerCase().includes(q)
    );
  });
}

export function buildSupplierFilterOptions(
  suppliers: Supplier[],
  imports: ImportReceipt[],
): string[] {
  const dedup = new Map<string, string>();
  const add = (raw?: string) => {
    const trimmed = (raw ?? "").trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (!dedup.has(key)) {
      dedup.set(key, trimmed);
    }
  };
  suppliers.forEach((s) => add(s.name));
  imports.forEach((r) => add(r.supplier));
  return Array.from(dedup.values()).sort((a, b) => a.localeCompare(b, "vi"));
}

export function buildCreatorFilterOptions(sources: {
  imports: ImportReceipt[];
  exports: ExportReceipt[];
  transfers: WarehouseTransfer[];
  audits: StockAudit[];
  movements: StockMovement[];
}): CreatorFilterOption[] {
  const dedup = new Map<string, string>();
  const add = (raw?: string, fallback?: string) => {
    const label = (raw ?? fallback ?? "").trim();
    if (!label) return;
    const key = label.toLowerCase();
    const existing = dedup.get(key);
    // Prefer capitalized label (e.g. "Admin" over "admin") when deduplicating case variants
    if (!existing || (/^[a-z]/.test(existing) && /^[A-Z]/.test(label))) {
      dedup.set(key, label);
    }
  };

  sources.imports.forEach((r) => add(r.createdBy, "Admin"));
  sources.exports.forEach((r) => add(r.createdBy, "Admin"));
  sources.transfers.forEach((t) => add(t.createdBy, "Admin"));
  sources.audits.forEach((a) => add(a.auditedBy, "Admin"));
  sources.movements.forEach((m) => add(m.createdBy, "System"));

  return Array.from(dedup.entries())
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, "vi"));
}
