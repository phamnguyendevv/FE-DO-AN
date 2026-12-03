export type WarehouseApiItem = {
  id: number | string;
  code: string;
  name: string;
  address?: string;
  isDefault: boolean;
  isActive: boolean;
  totalTitles?: number;
  totalStock?: number;
  inventoryValue?: number;
};

export type ImportReceiptApiItem = {
  id: number;
  receiptCode: string;
  warehouseId?: number;
  warehouseName?: string;
  supplierId?: number;
  supplierName: string;
  importDate: string;
  totalItems: number;
  totalValue: number;
  note?: string;
  items: Array<{ bookId: number | string; title: string; quantity: number; price: number }>;
  createdBy?: string;
  createdAt: string;
};

export type ExportReceiptApiItem = {
  id: number;
  receiptCode: string;
  warehouseId?: number;
  warehouseName?: string;
  orderId?: string;
  reason: string;
  exportDate: string;
  totalItems: number;
  note?: string;
  items: Array<{ bookId: number | string; title: string; quantity: number; price?: number }>;
  createdBy?: string;
  createdAt: string;
};

export type WarehouseTransferApiItem = {
  id: number;
  transferCode: string;
  fromWarehouseId: number;
  fromWarehouseName: string;
  toWarehouseId: number;
  toWarehouseName: string;
  transferDate: string;
  totalItems: number;
  note?: string;
  items: Array<{ bookId: number | string; title: string; quantity: number }>;
  createdBy?: string;
  createdById?: number;
  createdAt: string;
};

export type StockAuditApiItem = {
  id: number;
  auditCode: string;
  warehouseId?: number;
  warehouseName?: string;
  title: string;
  auditDate: string;
  status: "DRAFT" | "BALANCED";
  items: Array<{
    bookId: number;
    title: string;
    systemStock: number;
    actualStock: number;
    diffQuantity: number;
    reason?: string;
  }>;
  totalSystemStock: number;
  totalActualStock: number;
  totalDiff: number;
  note?: string;
  auditedBy: string;
  balancedAt?: string;
  createdAt: string;
};

export type StockMovementApiItem = {
  id: number;
  warehouseId?: number;
  warehouseName?: string;
  bookId: number;
  bookTitle: string;
  type: "IMPORT" | "EXPORT" | "SALE" | "RESTOCK" | "ADJUST" | "TRANSFER_OUT" | "TRANSFER_IN";
  quantity: number;
  beforeStock: number;
  afterStock: number;
  referenceCode?: string;
  note?: string;
  createdBy?: string;
  createdAt: string;
};

export type InventorySummaryApiResponse = {
  totalTitles: number;
  totalStock: number;
  inventoryValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  warehouses?: WarehouseApiItem[];
  stats: {
    totalImportQty: number;
    totalExportQty: number;
    totalSaleQty: number;
    totalRestockQty: number;
    totalAdjustQty?: number;
    totalTransferInQty?: number;
    totalTransferOutQty?: number;
  };
};

import { apiRequest } from "./api-client";

export const inventoryApi = {
  async getSummary(warehouseId?: number) {
    const qs = warehouseId ? `?warehouseId=${warehouseId}` : "";
    return apiRequest<InventorySummaryApiResponse>(`/admin/inventory/summary${qs}`);
  },

  async listWarehouses() {
    return apiRequest<WarehouseApiItem[]>(`/admin/inventory/warehouses`);
  },

  async createWarehouse(payload: {
    code: string;
    name: string;
    address?: string;
    isDefault?: boolean;
    isActive?: boolean;
  }) {
    return apiRequest<WarehouseApiItem>(`/admin/inventory/warehouses`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateWarehouse(
    id: number | string,
    payload: {
      code?: string;
      name?: string;
      address?: string;
      isDefault?: boolean;
      isActive?: boolean;
    },
  ) {
    return apiRequest<WarehouseApiItem>(`/admin/inventory/warehouses/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async deleteWarehouse(id: number | string) {
    return apiRequest<{ deleted: boolean; deactivated: boolean; message: string }>(
      `/admin/inventory/warehouses/${id}`,
      { method: "DELETE" },
    );
  },

  async listImports(params?: {
    warehouseId?: number;
    supplierId?: number;
    search?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    size?: number;
  }) {
    const search = new URLSearchParams();
    if (params?.warehouseId) search.set("warehouseId", String(params.warehouseId));
    if (params?.supplierId) search.set("supplierId", String(params.supplierId));
    if (params?.search) search.set("search", params.search);
    if (params?.startDate) search.set("startDate", params.startDate);
    if (params?.endDate) search.set("endDate", params.endDate);
    if (params?.page) search.set("page", String(params.page));
    if (params?.size) search.set("size", String(params.size));

    const qs = search.toString();
    return apiRequest<{
      data: ImportReceiptApiItem[];
      pagination: { total: number; page: number; size: number };
    }>(`/admin/inventory/import${qs ? `?${qs}` : ""}`);
  },

  async getImportDetail(id: number | string) {
    return apiRequest<ImportReceiptApiItem>(`/admin/inventory/import/${id}`);
  },

  async createImport(payload: {
    idempotencyKey: string;
    warehouseId?: number;
    supplierId?: number;
    supplierName: string;
    importDate?: string;
    note?: string;
    lines: Array<{ bookId: number | string; quantity: number; price: number }>;
  }) {
    return apiRequest<ImportReceiptApiItem>(`/admin/inventory/import`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async listExports(params?: {
    warehouseId?: number;
    orderId?: string;
    reason?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    size?: number;
  }) {
    const search = new URLSearchParams();
    if (params?.warehouseId) search.set("warehouseId", String(params.warehouseId));
    if (params?.orderId) search.set("orderId", params.orderId);
    if (params?.reason) search.set("reason", params.reason);
    if (params?.search) search.set("search", params.search);
    if (params?.startDate) search.set("startDate", params.startDate);
    if (params?.endDate) search.set("endDate", params.endDate);
    if (params?.page) search.set("page", String(params.page));
    if (params?.size) search.set("size", String(params.size));

    const qs = search.toString();
    return apiRequest<{
      data: ExportReceiptApiItem[];
      pagination: { total: number; page: number; size: number };
    }>(`/admin/inventory/export${qs ? `?${qs}` : ""}`);
  },

  async getExportDetail(id: number | string) {
    return apiRequest<ExportReceiptApiItem>(`/admin/inventory/export/${id}`);
  },

  async createExport(payload: {
    idempotencyKey: string;
    warehouseId?: number;
    orderId?: number;
    reason: string;
    note?: string;
    lines: Array<{ bookId: number | string; quantity: number; price?: number }>;
  }) {
    return apiRequest<ExportReceiptApiItem>(`/admin/inventory/export`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async listTransfers(params?: {
    warehouseId?: number;
    fromWarehouseId?: number;
    toWarehouseId?: number;
    search?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    size?: number;
  }) {
    const search = new URLSearchParams();
    if (params?.warehouseId) search.set("warehouseId", String(params.warehouseId));
    if (params?.fromWarehouseId) search.set("fromWarehouseId", String(params.fromWarehouseId));
    if (params?.toWarehouseId) search.set("toWarehouseId", String(params.toWarehouseId));
    if (params?.search) search.set("search", params.search);
    if (params?.startDate) search.set("startDate", params.startDate);
    if (params?.endDate) search.set("endDate", params.endDate);
    if (params?.page) search.set("page", String(params.page));
    if (params?.size) search.set("size", String(params.size));

    const qs = search.toString();
    return apiRequest<{
      data: WarehouseTransferApiItem[];
      pagination: { total: number; page: number; size: number };
    }>(`/admin/inventory/transfer${qs ? `?${qs}` : ""}`);
  },

  async createTransfer(payload: {
    idempotencyKey: string;
    fromWarehouseId: number;
    toWarehouseId: number;
    transferDate?: string;
    note?: string;
    lines: Array<{ bookId: number | string; quantity: number }>;
  }) {
    return apiRequest<WarehouseTransferApiItem>(`/admin/inventory/transfer`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async listMovements(params?: {
    warehouseId?: number;
    bookId?: number;
    type?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    size?: number;
  }) {
    const search = new URLSearchParams();
    if (params?.warehouseId) search.set("warehouseId", String(params.warehouseId));
    if (params?.bookId) search.set("bookId", String(params.bookId));
    if (params?.type) search.set("type", params.type);
    if (params?.startDate) search.set("startDate", params.startDate);
    if (params?.endDate) search.set("endDate", params.endDate);
    if (params?.page) search.set("page", String(params.page));
    if (params?.size) search.set("size", String(params.size));

    const qs = search.toString();
    return apiRequest<{
      data: StockMovementApiItem[];
      pagination: { total: number; page: number; size: number };
    }>(`/admin/inventory/movements${qs ? `?${qs}` : ""}`);
  },

  async listAudits(params?: {
    warehouseId?: number;
    status?: string;
    search?: string;
    page?: number;
    size?: number;
  }) {
    const search = new URLSearchParams();
    if (params?.warehouseId) search.set("warehouseId", String(params.warehouseId));
    if (params?.status) search.set("status", params.status);
    if (params?.search) search.set("search", params.search);
    if (params?.page) search.set("page", String(params.page));
    if (params?.size) search.set("size", String(params.size));

    const qs = search.toString();
    return apiRequest<{
      data: StockAuditApiItem[];
      pagination: { total: number; page: number; size: number };
    }>(`/admin/inventory/audit${qs ? `?${qs}` : ""}`);
  },

  async createAudit(payload: {
    warehouseId?: number;
    title?: string;
    auditDate?: string;
    note?: string;
    items: Array<{
      bookId: number;
      title?: string;
      systemStock?: number;
      actualStock: number;
      reason?: string;
    }>;
  }) {
    return apiRequest<StockAuditApiItem>(`/admin/inventory/audit`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async balanceAudit(id: number | string) {
    return apiRequest<StockAuditApiItem>(`/admin/inventory/audit/${id}/balance`, {
      method: "POST",
    });
  },
};
