import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowDownUp,
  ArrowRightLeft,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  PackageX,
  Upload,
  Wallet,
  Warehouse as WarehouseIcon,
} from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/layout/app-shell";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { FilterBar } from "@/components/shared/filter-bar";
import { SearchInput } from "@/components/shared/search-input";
import { DateRangePicker, type DateRange } from "@/components/shared/date-range-picker";
import { ActiveFilterChips, type ActiveFilter } from "@/components/shared/active-filter-chips";
import {
  DataTable,
  type DataTableColumn,
  type DataTableSort,
} from "@/components/data-table/data-table";
import { getBookWarehouseStock } from "@/components/inventory/product-lines";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StockMovementChart } from "@/components/analytics/charts";
import {
  useBooks,
  useExportReceipts,
  useImportReceipts,
  useInventorySummary,
  useStockAudits,
  useStockMovements,
  useWarehouses,
  useWarehouseTransfers,
} from "@/hooks/use-store";
import { inventoryApi } from "@/lib/inventory-api";
import { supplierApi } from "@/lib/supplier-api";
import { formatDateRange } from "@/lib/date-range-utils";
import {
  buildCreatorFilterOptions,
  buildSupplierFilterOptions,
  filterExportReceipts,
  filterImportReceipts,
  filterInventoryBooks,
  filterStockAudits,
  filterStockMovements,
  filterWarehouseTransfers,
} from "@/lib/inventory-filter-utils";
import type {
  Book,
  ExportReceipt,
  ImportReceipt,
  StockAudit,
  StockMovement,
  Supplier,
  WarehouseTransfer,
} from "@/types";
import { exportBooksToExcel, exportMovementsToExcel } from "@/lib/excel-service";
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
} from "@/utils/format";
import { bookStatusLabel, bookStatusTone } from "@/utils/status";
import { buildStockMovementSeries, reorderSuggestions } from "@/services/report-service";
import { Can } from "@/lib/ability";

export const Route = createFileRoute("/inventory/")({
  head: () => ({
    meta: [
      { title: "Kho hàng — BookStock" },
      {
        name: "description",
        content:
          "Tổng quan tồn kho 3 chi nhánh, phiếu nhập, phiếu xuất, chuyển kho, kiểm kê và sổ kho.",
      },
      { property: "og:title", content: "Kho hàng — BookStock" },
      {
        property: "og:description",
        content: "Theo dõi tồn kho 3 kho, nhập xuất, điều chuyển và kiểm kê.",
      },
    ],
  }),
  component: InventoryPage,
});

const importColumns: DataTableColumn<ImportReceipt>[] = [
  {
    key: "id",
    header: "Mã phiếu",
    sortable: true,
    value: (r) => r.id,
    cell: (r) => <span className="font-mono text-xs font-semibold text-primary">{r.id}</span>,
  },
  {
    key: "warehouse",
    header: "Kho nhập",
    cell: (r) => <span className="text-xs font-medium">{r.warehouseName || "Kho mặc định"}</span>,
  },
  {
    key: "supplier",
    header: "Nhà cung cấp",
    sortable: true,
    value: (r) => r.supplier,
    cell: (r) => <span className="font-medium">{r.supplier}</span>,
  },
  { key: "date", header: "Ngày nhập", cell: (r) => formatDate(r.date) },
  {
    key: "items",
    header: "Số lượng",
    align: "right",
    sortable: true,
    value: (r) => r.totalItems,
    cell: (r) => <span className="tabular-nums">{formatNumber(r.totalItems)}</span>,
  },
  {
    key: "value",
    header: "Giá trị",
    align: "right",
    sortable: true,
    value: (r) => r.totalValue,
    cell: (r) => <span className="tabular-nums font-medium">{formatCurrency(r.totalValue)}</span>,
  },
  {
    key: "createdBy",
    header: "Người tạo",
    cell: (r) => <span className="text-xs text-muted-foreground">{r.createdBy || "Admin"}</span>,
  },
  {
    key: "note",
    header: "Ghi chú",
    cell: (r) => <span className="text-muted-foreground text-xs">{r.note || "—"}</span>,
  },
];

const exportColumns: DataTableColumn<ExportReceipt>[] = [
  {
    key: "id",
    header: "Mã phiếu",
    sortable: true,
    value: (r) => r.id,
    cell: (r) => <span className="font-mono text-xs font-semibold text-primary">{r.id}</span>,
  },
  {
    key: "warehouse",
    header: "Kho xuất",
    cell: (r) => <span className="text-xs font-medium">{r.warehouseName || "Kho mặc định"}</span>,
  },
  { key: "date", header: "Ngày xuất", cell: (r) => formatDate(r.date) },
  {
    key: "items",
    header: "Số lượng",
    align: "right",
    sortable: true,
    value: (r) => r.totalItems,
    cell: (r) => <span className="tabular-nums">{r.totalItems}</span>,
  },
  {
    key: "reason",
    header: "Lý do",
    cell: (r) => <span className="text-muted-foreground">{r.reason}</span>,
  },
  {
    key: "createdBy",
    header: "Người tạo",
    cell: (r) => <span className="text-xs text-muted-foreground">{r.createdBy || "Admin"}</span>,
  },
  {
    key: "note",
    header: "Ghi chú",
    cell: (r) => <span className="text-muted-foreground text-xs">{r.note || "—"}</span>,
  },
];

const transferColumns: DataTableColumn<WarehouseTransfer>[] = [
  {
    key: "id",
    header: "Mã chuyển",
    sortable: true,
    value: (t) => t.id,
    cell: (t) => <span className="font-mono text-xs font-semibold text-primary">{t.id}</span>,
  },
  {
    key: "route",
    header: "Tuyến chuyển kho",
    cell: (t) => (
      <span className="text-xs font-medium">
        {t.fromWarehouseName} → <span className="text-primary">{t.toWarehouseName}</span>
      </span>
    ),
  },
  { key: "date", header: "Ngày chuyển", cell: (t) => formatDate(t.date) },
  {
    key: "items",
    header: "Sản phẩm",
    cell: (t) => (
      <span className="text-xs text-muted-foreground truncate max-w-[220px] inline-block">
        {t.items.map((it) => `${it.title} (x${it.quantity})`).join(", ")}
      </span>
    ),
  },
  {
    key: "totalItems",
    header: "Tổng SL",
    align: "right",
    sortable: true,
    value: (t) => t.totalItems,
    cell: (t) => <span className="tabular-nums font-semibold">{formatNumber(t.totalItems)}</span>,
  },
  {
    key: "createdBy",
    header: "Người chuyển",
    cell: (t) => <span className="text-xs font-medium">{t.createdBy || "Admin"}</span>,
  },
  {
    key: "note",
    header: "Ghi chú",
    cell: (t) => <span className="text-xs text-muted-foreground">{t.note || "—"}</span>,
  },
];

const movementTypeMap: Record<
  string,
  { label: string; tone: "positive" | "negative" | "warning" | "neutral" | "brand" }
> = {
  IMPORT: { label: "Nhập kho", tone: "positive" },
  EXPORT: { label: "Xuất kho", tone: "negative" },
  SALE: { label: "Bán hàng", tone: "brand" },
  RESTOCK: { label: "Hoàn hàng", tone: "warning" },
  ADJUST: { label: "Điều chỉnh kho", tone: "neutral" },
  TRANSFER_OUT: { label: "Chuyển đi", tone: "negative" },
  TRANSFER_IN: { label: "Nhận chuyển kho", tone: "positive" },
};

const movementColumns: DataTableColumn<StockMovement>[] = [
  {
    key: "createdAt",
    header: "Thời gian",
    sortable: true,
    value: (m) => m.createdAt,
    cell: (m) => <span className="text-xs text-muted-foreground">{formatDate(m.createdAt)}</span>,
  },
  {
    key: "warehouseName",
    header: "Kho",
    cell: (m) => <span className="text-xs font-medium">{m.warehouseName || "Kho mặc định"}</span>,
  },
  {
    key: "bookTitle",
    header: "Sách",
    sortable: true,
    value: (m) => m.bookTitle,
    cell: (m) => <span className="font-medium">{m.bookTitle}</span>,
  },
  {
    key: "type",
    header: "Loại giao dịch",
    cell: (m) => {
      const info = movementTypeMap[m.type] || { label: m.type, tone: "neutral" };
      return <StatusBadge tone={info.tone}>{info.label}</StatusBadge>;
    },
  },
  {
    key: "quantity",
    header: "Biến động",
    align: "right",
    sortable: true,
    value: (m) => Math.abs(m.quantity),
    cell: (m) => {
      const isPositive =
        m.type === "IMPORT" ||
        m.type === "RESTOCK" ||
        m.type === "TRANSFER_IN" ||
        (m.type === "ADJUST" && m.afterStock >= m.beforeStock);
      const qty = Math.abs(m.quantity);
      return (
        <span
          className={`tabular-nums font-semibold ${isPositive ? "text-emerald-600" : "text-rose-600"}`}
        >
          {isPositive ? `+${qty}` : `-${qty}`}
        </span>
      );
    },
  },
  {
    key: "stockChange",
    header: "Tồn: Trước → Sau",
    align: "center",
    cell: (m) => (
      <span className="tabular-nums text-xs text-muted-foreground">
        {m.beforeStock} → <span className="font-semibold text-foreground">{m.afterStock}</span>
      </span>
    ),
  },
  {
    key: "referenceCode",
    header: "Chứng từ",
    cell: (m) => <span className="font-mono text-xs">{m.referenceCode || "—"}</span>,
  },
  {
    key: "createdBy",
    header: "Người thực hiện",
    cell: (m) => <span className="text-xs text-muted-foreground">{m.createdBy || "System"}</span>,
  },
  {
    key: "note",
    header: "Diễn giải",
    cell: (m) => (
      <span
        title={m.note || undefined}
        className="text-muted-foreground text-xs truncate max-w-[220px] inline-block underline decoration-dotted underline-offset-4 hover:text-foreground"
      >
        {m.note || "—"}
      </span>
    ),
  },
];

function getWarehouseBookStatus(qty: number, minStock: number): Book["status"] {
  if (qty <= 0) return "OUT_OF_STOCK";
  if (qty <= minStock) return "LOW_STOCK";
  return "IN_STOCK";
}

function InventoryPage() {
  const queryClient = useQueryClient();
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>("all");
  const [showZeroStockInWarehouse, setShowZeroStockInWarehouse] = useState(false);
  const [stockSort, setStockSort] = useState<DataTableSort | null>(null);
  const [bookSearch, setBookSearch] = useState("");
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [supplierFilter, setSupplierFilter] = useState<string>("all");
  const [creatorFilter, setCreatorFilter] = useState<string>("all");
  const warehouseFilterNum =
    selectedWarehouseId !== "all" ? Number(selectedWarehouseId) : undefined;
  const [balancingAuditId, setBalancingAuditId] = useState<number | null>(null);
  const [selectedMovement, setSelectedMovement] = useState<StockMovement | null>(null);
  const [selectedImport, setSelectedImport] = useState<ImportReceipt | null>(null);
  const [selectedExport, setSelectedExport] = useState<ExportReceipt | null>(null);
  const [selectedTransfer, setSelectedTransfer] = useState<WarehouseTransfer | null>(null);
  const [selectedAudit, setSelectedAudit] = useState<StockAudit | null>(null);

  const books = useBooks();
  const warehouses = useWarehouses();
  const imports = useImportReceipts(warehouseFilterNum);
  const exports = useExportReceipts(warehouseFilterNum);
  const transfers = useWarehouseTransfers(warehouseFilterNum);
  const audits = useStockAudits(warehouseFilterNum);
  const movements = useStockMovements(warehouseFilterNum);
  const inventorySummary = useInventorySummary(warehouseFilterNum);
  const { data: suppliersList = [] } = useQuery<Supplier[]>({
    queryKey: ["suppliers", "list-all"],
    queryFn: async () => {
      const response = await supplierApi.list({ size: 100 });
      return response.data.map((item) => ({ ...item, id: String(item.id) }));
    },
    staleTime: 60_000,
  });

  const selectedWarehouse = useMemo(
    () => warehouses.find((w) => w.id === selectedWarehouseId),
    [warehouses, selectedWarehouseId],
  );

  const handleSelectWarehouse = (nextWarehouseId: string) => {
    setSelectedWarehouseId(nextWarehouseId);
    setShowZeroStockInWarehouse(false);
    setStockSort(nextWarehouseId !== "all" ? { key: "stock", dir: "desc" } : null);
  };

  const supplierOptions = useMemo(
    () => buildSupplierFilterOptions(suppliersList, imports),
    [suppliersList, imports],
  );

  const creatorOptions = useMemo(
    () =>
      buildCreatorFilterOptions({
        imports,
        exports,
        transfers,
        audits,
        movements,
      }),
    [imports, exports, transfers, audits, movements],
  );

  const importSupplierByCode = useMemo(
    () => new Map(imports.map((r) => [r.id, r.supplier])),
    [imports],
  );

  const filterCriteria = useMemo(
    () => ({
      bookQuery: bookSearch,
      dateRange,
      supplier: supplierFilter,
      creator: creatorFilter,
    }),
    [bookSearch, dateRange, supplierFilter, creatorFilter],
  );

  const zeroStockCountInWarehouse = useMemo(() => {
    if (!warehouseFilterNum) return 0;
    return books.filter((b) => getBookWarehouseStock(b, String(warehouseFilterNum)) <= 0).length;
  }, [books, warehouseFilterNum]);

  const stockBooks = useMemo(() => {
    const scoped =
      !warehouseFilterNum || showZeroStockInWarehouse
        ? books
        : books.filter((b) => getBookWarehouseStock(b, String(warehouseFilterNum)) > 0);
    return filterInventoryBooks(scoped, bookSearch);
  }, [books, warehouseFilterNum, showZeroStockInWarehouse, bookSearch]);

  const filteredImports = useMemo(
    () => filterImportReceipts(imports, filterCriteria),
    [imports, filterCriteria],
  );

  const filteredExports = useMemo(
    () => filterExportReceipts(exports, filterCriteria),
    [exports, filterCriteria],
  );

  const filteredTransfers = useMemo(
    () => filterWarehouseTransfers(transfers, filterCriteria),
    [transfers, filterCriteria],
  );

  const filteredAudits = useMemo(
    () => filterStockAudits(audits, filterCriteria),
    [audits, filterCriteria],
  );

  const filteredMovements = useMemo(
    () => filterStockMovements(movements, filterCriteria, importSupplierByCode),
    [movements, filterCriteria, importSupplierByCode],
  );

  const activeFilters = useMemo<ActiveFilter[]>(() => {
    const list: ActiveFilter[] = [];
    if (bookSearch.trim()) {
      list.push({
        key: "bookSearch",
        label: `Tên sách / mã: "${bookSearch.trim()}"`,
        onRemove: () => setBookSearch(""),
      });
    }
    if (dateRange?.from) {
      list.push({
        key: "dateRange",
        label: `Ngày: ${formatDateRange(dateRange)}`,
        onRemove: () => setDateRange(undefined),
      });
    }
    if (supplierFilter !== "all") {
      list.push({
        key: "supplier",
        label: `NCC: ${supplierFilter}`,
        onRemove: () => setSupplierFilter("all"),
      });
    }
    if (creatorFilter !== "all") {
      const label = creatorOptions.find((c) => c.value === creatorFilter)?.label ?? creatorFilter;
      list.push({
        key: "creator",
        label: `Người tạo: ${label}`,
        onRemove: () => setCreatorFilter("all"),
      });
    }
    return list;
  }, [bookSearch, dateRange, supplierFilter, creatorFilter, creatorOptions]);

  const clearAllFilters = () => {
    setBookSearch("");
    setDateRange(undefined);
    setSupplierFilter("all");
    setCreatorFilter("all");
  };

  const reorders = useMemo(() => reorderSuggestions(books), [books]);
  const movementSeries = buildStockMovementSeries(
    movements,
    6,
    new Date(),
    Boolean(warehouseFilterNum),
  );

  const stockColumns = useMemo<DataTableColumn<Book>[]>(() => {
    const baseCols: DataTableColumn<Book>[] = [
      {
        key: "title",
        header: "Sách",
        sortable: true,
        value: (b) => b.title,
        cell: (b) => (
          <Link
            to="/books/$bookId"
            params={{ bookId: b.id }}
            className="font-medium hover:text-primary"
          >
            {b.title}
          </Link>
        ),
      },
      {
        key: "category",
        header: "Danh mục",
        sortable: true,
        value: (b) => b.category,
        cell: (b) => <span className="text-muted-foreground">{b.category}</span>,
      },
    ];

    if (warehouseFilterNum) {
      const whIdStr = String(warehouseFilterNum);
      return [
        ...baseCols,
        {
          key: "stock",
          header: `Tồn tại ${selectedWarehouse?.code ?? "kho chọn"}`,
          align: "right",
          sortable: true,
          value: (b) => getBookWarehouseStock(b, whIdStr),
          cell: (b) => {
            const qty = getBookWarehouseStock(b, whIdStr);
            return (
              <span
                className={`tabular-nums font-semibold ${qty <= 0 ? "text-muted-foreground/60" : ""}`}
              >
                {formatNumber(qty)}
              </span>
            );
          },
        },
        {
          key: "systemStock",
          header: "Tổng hệ thống",
          align: "right",
          sortable: true,
          value: (b) => b.stock,
          cell: (b) => (
            <span className="tabular-nums text-muted-foreground">{formatNumber(b.stock)}</span>
          ),
        },
        {
          key: "min",
          header: "Tối thiểu",
          align: "right",
          sortable: true,
          value: (b) => b.minStock,
          cell: (b) => <span className="tabular-nums text-muted-foreground">{b.minStock}</span>,
        },
        {
          key: "value",
          header: "Giá trị tồn",
          align: "right",
          sortable: true,
          value: (b) => getBookWarehouseStock(b, whIdStr) * b.purchasePrice,
          cell: (b) => {
            const qty = getBookWarehouseStock(b, whIdStr);
            return <span className="tabular-nums">{formatCurrency(qty * b.purchasePrice)}</span>;
          },
        },
        {
          key: "status",
          header: "Trạng thái",
          sortable: true,
          value: (b) => getWarehouseBookStatus(getBookWarehouseStock(b, whIdStr), b.minStock),
          cell: (b) => {
            const qty = getBookWarehouseStock(b, whIdStr);
            const status = getWarehouseBookStatus(qty, b.minStock);
            return (
              <StatusBadge tone={bookStatusTone[status]}>{bookStatusLabel[status]}</StatusBadge>
            );
          },
        },
      ];
    }

    const whCols: DataTableColumn<Book>[] = warehouses.map((wh) => ({
      key: `wh_${wh.id}`,
      header: wh.code,
      align: "right" as const,
      sortable: true,
      value: (b) => getBookWarehouseStock(b, wh.id),
      cell: (b) => {
        const qty = getBookWarehouseStock(b, wh.id);
        return (
          <span
            className={`tabular-nums ${qty <= 0 ? "text-muted-foreground/60" : "font-medium"}`}
            title={wh.name}
          >
            {formatNumber(qty)}
          </span>
        );
      },
    }));

    return [
      ...baseCols,
      ...whCols,
      {
        key: "stock",
        header: "Tổng tồn",
        align: "right",
        sortable: true,
        value: (b) => b.stock,
        cell: (b) => <span className="tabular-nums font-semibold">{formatNumber(b.stock)}</span>,
      },
      {
        key: "min",
        header: "Tối thiểu",
        align: "right",
        sortable: true,
        value: (b) => b.minStock,
        cell: (b) => <span className="tabular-nums text-muted-foreground">{b.minStock}</span>,
      },
      {
        key: "value",
        header: "Giá trị tồn",
        align: "right",
        sortable: true,
        value: (b) => b.stock * b.purchasePrice,
        cell: (b) => (
          <span className="tabular-nums">{formatCurrency(b.stock * b.purchasePrice)}</span>
        ),
      },
      {
        key: "status",
        header: "Trạng thái",
        sortable: true,
        value: (b) => b.status,
        cell: (b) => (
          <StatusBadge tone={bookStatusTone[b.status]}>{bookStatusLabel[b.status]}</StatusBadge>
        ),
      },
    ];
  }, [warehouses, warehouseFilterNum, selectedWarehouse]);

  const handleBalanceAudit = async (audit: StockAudit) => {
    setBalancingAuditId(audit.id);
    try {
      await inventoryApi.balanceAudit(audit.id);
      toast.success(`Đã cân bằng tồn kho theo phiếu ${audit.auditCode}!`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["books"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory-summary"] }),
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể cân bằng phiếu kiểm kê.");
    } finally {
      setBalancingAuditId(null);
    }
  };

  const auditColumns: DataTableColumn<StockAudit>[] = [
    {
      key: "auditCode",
      header: "Mã kiểm kê",
      sortable: true,
      value: (a) => a.auditCode,
      cell: (a) => (
        <span className="font-mono text-xs font-semibold text-primary">{a.auditCode}</span>
      ),
    },
    {
      key: "warehouseName",
      header: "Kho kiểm kê",
      cell: (a) => <span className="text-xs font-medium">{a.warehouseName || "Kho mặc định"}</span>,
    },
    {
      key: "title",
      header: "Tiêu đề",
      cell: (a) => <span className="font-medium">{a.title}</span>,
    },
    {
      key: "totalSystemStock",
      header: "Hệ thống",
      align: "right",
      cell: (a) => <span className="tabular-nums">{formatNumber(a.totalSystemStock)}</span>,
    },
    {
      key: "totalActualStock",
      header: "Thực tế",
      align: "right",
      cell: (a) => (
        <span className="tabular-nums font-medium">{formatNumber(a.totalActualStock)}</span>
      ),
    },
    {
      key: "totalDiff",
      header: "Chênh lệch",
      align: "right",
      cell: (a) => (
        <span
          className={`tabular-nums font-semibold ${
            a.totalDiff > 0 ? "text-emerald-600" : a.totalDiff < 0 ? "text-rose-600" : ""
          }`}
        >
          {a.totalDiff > 0 ? `+${a.totalDiff}` : a.totalDiff}
        </span>
      ),
    },
    {
      key: "auditedBy",
      header: "Người kiểm kê",
      cell: (a) => <span className="text-xs text-muted-foreground">{a.auditedBy}</span>,
    },
    {
      key: "status",
      header: "Trạng thái",
      cell: (a) => (
        <StatusBadge tone={a.status === "BALANCED" ? "positive" : "warning"}>
          {a.status === "BALANCED" ? "Đã cân bằng" : "Nháp"}
        </StatusBadge>
      ),
    },
    {
      key: "action",
      header: "Thao tác",
      align: "right",
      cell: (a) =>
        a.status === "DRAFT" ? (
          <Button
            size="sm"
            variant="outline"
            disabled={balancingAuditId === a.id}
            onClick={() => handleBalanceAudit(a)}
          >
            <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
            {balancingAuditId === a.id ? "Đang cân bằng..." : "Cân bằng kho"}
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">
            {a.balancedAt ? formatDate(a.balancedAt) : "Đã cân bằng"}
          </span>
        ),
    },
  ];

  const warehouseCards =
    inventorySummary.warehouses.length > 0 ? inventorySummary.warehouses : warehouses;

  return (
    <AppShell crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Kho hàng" }]}>
      <PageContainer>
        <PageHeader
          title={`Quản lý đa kho hàng (${warehouses.filter((w) => w.isActive).length} kho hoạt động)`}
          description="Theo dõi tồn kho theo từng chi nhánh, nhập xuất, điều chuyển nội bộ, kiểm kê và sổ kho."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Can I="read" a="Warehouse">
                <Button size="sm" variant="outline" asChild>
                  <Link to="/warehouses">
                    <WarehouseIcon className="mr-1.5 h-4 w-4" /> Danh sách kho
                  </Link>
                </Button>
              </Can>
              <Select value={selectedWarehouseId} onValueChange={handleSelectWarehouse}>
                <SelectTrigger className="h-9 w-52">
                  <SelectValue placeholder="Tất cả kho" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả kho</SelectItem>
                  {warehouses.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name}
                      {!w.isActive ? " (Ngưng)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (warehouseFilterNum) {
                    const whIdStr = String(warehouseFilterNum);
                    const scopedBooks = stockBooks.map((b) => {
                      const qty = getBookWarehouseStock(b, whIdStr);
                      return {
                        ...b,
                        stock: qty,
                        status: getWarehouseBookStatus(qty, b.minStock),
                      };
                    });
                    exportBooksToExcel(
                      scopedBooks,
                      `ton_kho_${(selectedWarehouse?.code ?? whIdStr).toLowerCase()}`,
                    );
                  } else {
                    exportBooksToExcel(stockBooks);
                  }
                }}
              >
                <FileSpreadsheet className="mr-1.5 h-4 w-4" /> Xuất Excel Tồn kho
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => exportMovementsToExcel(filteredMovements)}
              >
                <FileSpreadsheet className="mr-1.5 h-4 w-4" /> Xuất Sổ kho
              </Button>
              <Can I="create" a="StockMovement">
                <Button size="sm" variant="outline" asChild>
                  <Link to="/inventory/audit">
                    <ClipboardCheck className="mr-1.5 h-4 w-4" /> Kiểm kê
                  </Link>
                </Button>
              </Can>
              <Can I="create" a="WarehouseTransfer">
                <Button size="sm" variant="outline" asChild>
                  <Link to="/inventory/transfer">
                    <ArrowRightLeft className="mr-1.5 h-4 w-4" /> Chuyển kho
                  </Link>
                </Button>
              </Can>
              <Can I="create" a="ExportReceipt">
                <Button size="sm" variant="outline" asChild>
                  <Link to="/inventory/export">
                    <Upload className="mr-1.5 h-4 w-4" /> Xuất kho
                  </Link>
                </Button>
              </Can>
              <Can I="create" a="ImportReceipt">
                <Button size="sm" asChild>
                  <Link to="/inventory/import">
                    <Download className="mr-1.5 h-4 w-4" /> Nhập kho
                  </Link>
                </Button>
              </Can>
            </div>
          }
        />

        {/* Thẻ tổng quan từng kho trong 3 kho */}
        {warehouseCards.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-3">
            {warehouseCards.map((wh) => {
              const active = selectedWarehouseId === wh.id;
              return (
                <Card
                  key={wh.id}
                  onClick={() => handleSelectWarehouse(active ? "all" : wh.id)}
                  className={`cursor-pointer shadow-none transition-colors ${
                    active ? "border-primary bg-primary/5" : "hover:border-primary/40"
                  }`}
                >
                  <CardContent className="flex items-center justify-between p-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <WarehouseIcon className="h-4 w-4 text-primary" />
                        <span className="truncate font-semibold text-sm">{wh.name}</span>
                        <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                          {wh.code}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatNumber(wh.totalTitles ?? 0)} đầu sách đang có hàng · Giá trị{" "}
                        <span className="font-medium text-foreground">
                          {formatCompactCurrency(wh.inventoryValue ?? 0)}
                        </span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold tabular-nums">
                        {formatNumber(wh.totalStock ?? 0)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">cuốn</p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={warehouseFilterNum ? "Tồn tại kho đã chọn" : "Tổng tồn tất cả kho"}
            value={formatNumber(inventorySummary.totalStock)}
            icon={Boxes}
          />
          <StatCard
            label="Sắp hết hàng"
            value={String(inventorySummary.lowStock)}
            hint="Cần nhập thêm"
            trend="down"
            icon={AlertTriangle}
          />
          <StatCard
            label="Hết hàng"
            value={String(inventorySummary.outOfStock)}
            trend="down"
            icon={PackageX}
          />
          <StatCard
            label="Giá trị kho"
            value={formatCompactCurrency(inventorySummary.inventoryValue)}
            hint="Theo giá nhập"
            icon={Wallet}
          />
        </div>

        {reorders.length > 0 ? (
          <Card className="border-warning/40 bg-warning/5 shadow-none">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertTriangle className="h-4 w-4 text-warning" />
                Cảnh báo tồn kho — {reorders.length} đầu sách cần nhập thêm
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {reorders.slice(0, 5).map((b) => (
                <div
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-card px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{b.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Tổng tồn {formatNumber(b.stock)} / tối thiểu {b.minStock} — đề xuất nhập{" "}
                      <span className="font-medium text-foreground">
                        {formatNumber(b.suggestedQuantity)}
                      </span>{" "}
                      cuốn
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge tone={bookStatusTone[b.status]}>
                      {bookStatusLabel[b.status]}
                    </StatusBadge>
                    <Button size="sm" variant="outline" asChild>
                      <Link to="/inventory/import">Nhập kho</Link>
                    </Button>
                  </div>
                </div>
              ))}
              {reorders.length > 5 ? (
                <p className="text-xs text-muted-foreground">
                  và {reorders.length - 5} đầu sách khác đang dưới mức tồn tối thiểu.
                </p>
              ) : null}
            </CardContent>
          </Card>
        ) : null}

        <Card className="shadow-none">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              Biến động nhập / xuất kho{" "}
              {warehouseFilterNum
                ? `(${warehouses.find((w) => w.id === selectedWarehouseId)?.name ?? ""})`
                : "(Toàn hệ thống)"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <StockMovementChart data={movementSeries} />
          </CardContent>
        </Card>

        <Tabs defaultValue="stock">
          <TabsList className="flex-wrap">
            <TabsTrigger value="stock">Tồn kho ({stockBooks.length})</TabsTrigger>
            <TabsTrigger value="import">Phiếu nhập ({filteredImports.length})</TabsTrigger>
            <TabsTrigger value="export">Phiếu xuất ({filteredExports.length})</TabsTrigger>
            <TabsTrigger value="transfer">
              <ArrowRightLeft className="mr-1.5 h-3.5 w-3.5" /> Chuyển kho (
              {filteredTransfers.length})
            </TabsTrigger>
            <TabsTrigger value="audit">
              <ClipboardCheck className="mr-1.5 h-3.5 w-3.5" /> Kiểm kê ({filteredAudits.length})
            </TabsTrigger>
            <TabsTrigger value="movements">
              <ArrowDownUp className="mr-1.5 h-3.5 w-3.5" /> Sổ kho ({filteredMovements.length})
            </TabsTrigger>
          </TabsList>

          <div className="mt-4 space-y-2">
            <FilterBar>
              <SearchInput
                className="sm:w-64"
                value={bookSearch}
                onValueChange={setBookSearch}
                placeholder="Lọc theo tên sách, mã phiếu..."
              />
              <DateRangePicker
                value={dateRange}
                onValueChange={setDateRange}
                placeholder="Lọc theo ngày"
                className="w-full sm:w-auto shrink-0"
              />
              <Select value={supplierFilter} onValueChange={setSupplierFilter}>
                <SelectTrigger className="h-9 w-full sm:w-56 [&>span]:truncate">
                  <SelectValue placeholder="Tất cả nhà cung cấp" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả nhà cung cấp</SelectItem>
                  {supplierOptions.map((sup) => (
                    <SelectItem key={sup} value={sup}>
                      {sup}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={creatorFilter} onValueChange={setCreatorFilter}>
                <SelectTrigger className="h-9 w-full sm:w-44 [&>span]:truncate">
                  <SelectValue placeholder="Tất cả người tạo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả người tạo</SelectItem>
                  {creatorOptions.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FilterBar>
            <ActiveFilterChips filters={activeFilters} onClearAll={clearAllFilters} />
          </div>

          <TabsContent value="stock" className="pt-4">
            <DataTable
              columns={stockColumns}
              data={stockBooks}
              rowKey={(b) => b.id}
              sort={stockSort}
              onSortChange={setStockSort}
              emptyTitle={warehouseFilterNum ? "Kho này chưa có sách đang tồn" : "Chưa có dữ liệu"}
              {...(warehouseFilterNum && zeroStockCountInWarehouse > 0
                ? {
                    emptyDescription:
                      "Nhấn 'Hiện cả sách hết hàng' ở thanh công cụ phía trên để xem toàn bộ danh mục hoặc nhập/chuyển kho thêm hàng.",
                  }
                : {})}
              toolbar={
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card/60 px-3 py-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {warehouseFilterNum ? (
                      <>
                        <span>
                          Đang lọc theo{" "}
                          <span className="font-semibold text-foreground">
                            {selectedWarehouse?.name ?? "Kho đã chọn"}
                          </span>{" "}
                          ({stockBooks.length}/{books.length} đầu sách)
                        </span>
                        {zeroStockCountInWarehouse > 0 ? (
                          <Button
                            type="button"
                            size="sm"
                            variant={showZeroStockInWarehouse ? "secondary" : "outline"}
                            className="h-7 px-2.5 text-xs"
                            onClick={() => setShowZeroStockInWarehouse((prev) => !prev)}
                          >
                            {showZeroStockInWarehouse
                              ? `Ẩn sách hết hàng (${zeroStockCountInWarehouse})`
                              : `Hiện cả sách hết hàng (${zeroStockCountInWarehouse})`}
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs"
                          onClick={() => handleSelectWarehouse("all")}
                        >
                          Xem tất cả kho
                        </Button>
                      </>
                    ) : (
                      <span>
                        Hiển thị tồn kho theo tất cả {warehouses.length} kho ({books.length} đầu
                        sách)
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Sắp xếp theo:</span>
                    <Select
                      value={stockSort ? `${stockSort.key}:${stockSort.dir}` : "none"}
                      onValueChange={(val) => {
                        if (val === "none") {
                          setStockSort(null);
                          return;
                        }
                        const [key, dir] = val.split(":");
                        if (key && (dir === "asc" || dir === "desc")) {
                          setStockSort({ key, dir });
                        }
                      }}
                    >
                      <SelectTrigger className="h-8 w-56 text-xs">
                        <SelectValue placeholder="Sắp xếp mặc định" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Mặc định</SelectItem>
                        <SelectItem value="stock:desc">
                          {warehouseFilterNum
                            ? `Tồn tại ${selectedWarehouse?.code ?? "kho"} (cao → thấp)`
                            : "Tổng tồn (cao → thấp)"}
                        </SelectItem>
                        <SelectItem value="stock:asc">
                          {warehouseFilterNum
                            ? `Tồn tại ${selectedWarehouse?.code ?? "kho"} (thấp → cao)`
                            : "Tổng tồn (thấp → cao)"}
                        </SelectItem>
                        {!warehouseFilterNum
                          ? warehouses.flatMap((wh) => [
                              <SelectItem key={`wh_${wh.id}:desc`} value={`wh_${wh.id}:desc`}>
                                {wh.code} — {wh.name} (cao → thấp)
                              </SelectItem>,
                              <SelectItem key={`wh_${wh.id}:asc`} value={`wh_${wh.id}:asc`}>
                                {wh.code} — {wh.name} (thấp → cao)
                              </SelectItem>,
                            ])
                          : null}
                        <SelectItem value="value:desc">Giá trị tồn (cao → thấp)</SelectItem>
                        <SelectItem value="title:asc">Tên sách (A → Z)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              }
            />
          </TabsContent>
          <TabsContent value="import" className="pt-4">
            <DataTable
              columns={importColumns}
              data={filteredImports}
              rowKey={(r) => r.id}
              onRowClick={setSelectedImport}
            />
          </TabsContent>
          <TabsContent value="export" className="pt-4">
            <DataTable
              columns={exportColumns}
              data={filteredExports}
              rowKey={(r) => r.id}
              onRowClick={setSelectedExport}
            />
          </TabsContent>
          <TabsContent value="transfer" className="pt-4">
            <DataTable
              columns={transferColumns}
              data={filteredTransfers}
              rowKey={(t) => t.id}
              onRowClick={setSelectedTransfer}
            />
          </TabsContent>
          <TabsContent value="audit" className="pt-4">
            <DataTable
              columns={auditColumns}
              data={filteredAudits}
              rowKey={(a) => String(a.id)}
              onRowClick={setSelectedAudit}
            />
          </TabsContent>
          <TabsContent value="movements" className="pt-4">
            <DataTable
              columns={movementColumns}
              data={filteredMovements}
              rowKey={(m) => m.id}
              onRowClick={setSelectedMovement}
            />
          </TabsContent>
        </Tabs>

        {/* Dialog Chi tiết biến động Sổ kho */}
        <Dialog
          open={Boolean(selectedMovement)}
          onOpenChange={(open) => {
            if (!open) setSelectedMovement(null);
          }}
        >
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Chi tiết biến động sổ kho</DialogTitle>
              <DialogDescription>
                {selectedMovement ? formatDateTime(selectedMovement.createdAt) : ""}
              </DialogDescription>
            </DialogHeader>
            {selectedMovement ? (
              <div className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Kho hàng</p>
                    <p className="font-medium">
                      {selectedMovement.warehouseName || "Kho mặc định"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Loại giao dịch</p>
                    <div className="mt-0.5">
                      <StatusBadge tone={movementTypeMap[selectedMovement.type]?.tone ?? "neutral"}>
                        {movementTypeMap[selectedMovement.type]?.label ?? selectedMovement.type}
                      </StatusBadge>
                    </div>
                  </div>
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground">Sách</p>
                    <p className="font-semibold">{selectedMovement.bookTitle}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Biến động</p>
                    <p className="font-semibold tabular-nums">
                      {selectedMovement.type === "IMPORT" ||
                      selectedMovement.type === "RESTOCK" ||
                      selectedMovement.type === "TRANSFER_IN" ||
                      (selectedMovement.type === "ADJUST" &&
                        selectedMovement.afterStock >= selectedMovement.beforeStock)
                        ? `+${Math.abs(selectedMovement.quantity)}`
                        : `-${Math.abs(selectedMovement.quantity)}`}{" "}
                      cuốn ({selectedMovement.beforeStock} → {selectedMovement.afterStock})
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Chứng từ tham chiếu</p>
                    <p className="font-mono text-xs font-medium">
                      {selectedMovement.referenceCode || "—"}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground">Người thực hiện</p>
                    <p className="font-medium">{selectedMovement.createdBy || "System"}</p>
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">Diễn giải đầy đủ</p>
                  <div className="rounded-lg border bg-card p-3 text-sm whitespace-pre-wrap break-words">
                    {selectedMovement.note || "Không có diễn giải."}
                  </div>
                </div>
              </div>
            ) : null}
          </DialogContent>
        </Dialog>

        {/* Dialog Chi tiết Phiếu nhập */}
        <Dialog
          open={Boolean(selectedImport)}
          onOpenChange={(open) => {
            if (!open) setSelectedImport(null);
          }}
        >
          <DialogContent className="sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>Phiếu nhập {selectedImport?.id}</DialogTitle>
              <DialogDescription>
                {selectedImport
                  ? `${selectedImport.warehouseName || "Kho mặc định"} · ${formatDateTime(selectedImport.date)}`
                  : ""}
              </DialogDescription>
            </DialogHeader>
            {selectedImport ? (
              <div className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Nhà cung cấp</p>
                    <p className="font-medium">{selectedImport.supplier}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Người tạo</p>
                    <p className="font-medium">{selectedImport.createdBy || "Admin"}</p>
                  </div>
                </div>
                <div className="max-h-60 overflow-y-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sách</TableHead>
                        <TableHead className="text-right">SL</TableHead>
                        <TableHead className="text-right">Giá nhập</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(selectedImport.items ?? []).map((it, idx) => (
                        <TableRow key={`${it.bookId}-${idx}`}>
                          <TableCell className="font-medium">{it.title}</TableCell>
                          <TableCell className="text-right tabular-nums">{it.quantity}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatCurrency(it.price)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                {selectedImport.note ? (
                  <div className="rounded-lg border bg-card p-3 text-xs whitespace-pre-wrap break-words">
                    <span className="font-semibold">Ghi chú: </span>
                    {selectedImport.note}
                  </div>
                ) : null}
              </div>
            ) : null}
          </DialogContent>
        </Dialog>

        {/* Dialog Chi tiết Phiếu xuất */}
        <Dialog
          open={Boolean(selectedExport)}
          onOpenChange={(open) => {
            if (!open) setSelectedExport(null);
          }}
        >
          <DialogContent className="sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>Phiếu xuất {selectedExport?.id}</DialogTitle>
              <DialogDescription>
                {selectedExport
                  ? `${selectedExport.warehouseName || "Kho mặc định"} · ${formatDateTime(selectedExport.date)}`
                  : ""}
              </DialogDescription>
            </DialogHeader>
            {selectedExport ? (
              <div className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Lý do xuất</p>
                    <p className="font-medium">{selectedExport.reason}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Người tạo</p>
                    <p className="font-medium">{selectedExport.createdBy || "Admin"}</p>
                  </div>
                </div>
                <div className="max-h-60 overflow-y-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sách</TableHead>
                        <TableHead className="text-right">Số lượng</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(selectedExport.items ?? []).map((it, idx) => (
                        <TableRow key={`${it.bookId}-${idx}`}>
                          <TableCell className="font-medium">{it.title}</TableCell>
                          <TableCell className="text-right tabular-nums">{it.quantity}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                {selectedExport.note ? (
                  <div className="rounded-lg border bg-card p-3 text-xs whitespace-pre-wrap break-words">
                    <span className="font-semibold">Ghi chú: </span>
                    {selectedExport.note}
                  </div>
                ) : null}
              </div>
            ) : null}
          </DialogContent>
        </Dialog>

        {/* Dialog Chi tiết Chuyển kho */}
        <Dialog
          open={Boolean(selectedTransfer)}
          onOpenChange={(open) => {
            if (!open) setSelectedTransfer(null);
          }}
        >
          <DialogContent className="sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>Phiếu chuyển kho {selectedTransfer?.id}</DialogTitle>
              <DialogDescription>
                {selectedTransfer ? formatDateTime(selectedTransfer.date) : ""}
              </DialogDescription>
            </DialogHeader>
            {selectedTransfer ? (
              <div className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Từ kho</p>
                    <p className="font-medium">{selectedTransfer.fromWarehouseName}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Đến kho</p>
                    <p className="font-medium text-primary">{selectedTransfer.toWarehouseName}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Người chuyển</p>
                    <p className="font-medium">{selectedTransfer.createdBy || "Admin"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Tổng số lượng</p>
                    <p className="font-semibold tabular-nums">
                      {formatNumber(selectedTransfer.totalItems)} cuốn
                    </p>
                  </div>
                </div>
                <div className="max-h-60 overflow-y-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sách</TableHead>
                        <TableHead className="text-right">Số lượng chuyển</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedTransfer.items.map((it, idx) => (
                        <TableRow key={`${it.bookId}-${idx}`}>
                          <TableCell className="font-medium">{it.title}</TableCell>
                          <TableCell className="text-right tabular-nums">{it.quantity}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                {selectedTransfer.note ? (
                  <div className="rounded-lg border bg-card p-3 text-xs whitespace-pre-wrap break-words">
                    <span className="font-semibold">Ghi chú: </span>
                    {selectedTransfer.note}
                  </div>
                ) : null}
              </div>
            ) : null}
          </DialogContent>
        </Dialog>

        {/* Dialog Chi tiết Kiểm kê */}
        <Dialog
          open={Boolean(selectedAudit)}
          onOpenChange={(open) => {
            if (!open) setSelectedAudit(null);
          }}
        >
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                Phiếu kiểm kê {selectedAudit?.auditCode} — {selectedAudit?.title}
              </DialogTitle>
              <DialogDescription>
                {selectedAudit
                  ? `${selectedAudit.warehouseName || "Kho mặc định"} · Người kiểm kê: ${selectedAudit.auditedBy}`
                  : ""}
              </DialogDescription>
            </DialogHeader>
            {selectedAudit ? (
              <div className="space-y-3 text-sm">
                <div className="max-h-72 overflow-y-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sách</TableHead>
                        <TableHead className="text-right">Hệ thống</TableHead>
                        <TableHead className="text-right">Thực tế</TableHead>
                        <TableHead className="text-right">Chênh lệch</TableHead>
                        <TableHead>Lý do</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedAudit.items.map((it, idx) => (
                        <TableRow key={`${it.bookId}-${idx}`}>
                          <TableCell className="font-medium">{it.title}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {it.systemStock}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {it.actualStock}
                          </TableCell>
                          <TableCell
                            className={`text-right tabular-nums font-semibold ${
                              it.diffQuantity > 0
                                ? "text-emerald-600"
                                : it.diffQuantity < 0
                                  ? "text-rose-600"
                                  : ""
                            }`}
                          >
                            {it.diffQuantity > 0 ? `+${it.diffQuantity}` : it.diffQuantity}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {it.reason || "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                {selectedAudit.note ? (
                  <div className="rounded-lg border bg-card p-3 text-xs whitespace-pre-wrap break-words">
                    <span className="font-semibold">Ghi chú: </span>
                    {selectedAudit.note}
                  </div>
                ) : null}
              </div>
            ) : null}
          </DialogContent>
        </Dialog>
      </PageContainer>
    </AppShell>
  );
}
