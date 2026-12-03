import { useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Boxes,
  CheckCircle2,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  Star,
  Trash2,
  Wallet,
  Warehouse as WarehouseIcon,
} from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/layout/app-shell";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { SearchInput } from "@/components/shared/search-input";
import { FilterBar } from "@/components/shared/filter-bar";
import { StatusBadge } from "@/components/shared/status-badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/data-table/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Can } from "@/lib/ability";
import { inventoryApi } from "@/lib/inventory-api";
import { useWarehousesQuery } from "@/hooks/use-store";
import { formatCompactCurrency, formatNumber } from "@/utils/format";
import type { Warehouse } from "@/types";

export const Route = createFileRoute("/warehouses")({
  head: () => ({
    meta: [
      { title: "Quản lý kho hàng — BookStock" },
      {
        name: "description",
        content: "Thêm, sửa, xóa, đặt kho mặc định và quản lý trạng thái các kho chi nhánh.",
      },
      { property: "og:title", content: "Quản lý kho hàng — BookStock" },
      { property: "og:description", content: "Quản lý danh sách kho hàng trong hệ thống." },
    ],
  }),
  component: WarehousesPage,
});

const warehouseSchema = z.object({
  code: z.string().min(2, "Mã kho tối thiểu 2 ký tự").max(50, "Mã kho tối đa 50 ký tự"),
  name: z.string().min(2, "Tên kho tối thiểu 2 ký tự").max(255, "Tên kho tối đa 255 ký tự"),
  address: z.string().max(500, "Địa chỉ tối đa 500 ký tự").optional(),
  isDefault: z.boolean(),
  isActive: z.boolean(),
});

type WarehouseFormValues = z.infer<typeof warehouseSchema>;

function WarehousesPage() {
  const warehousesQuery = useWarehousesQuery();
  const warehouses = useMemo(() => warehousesQuery.data ?? [], [warehousesQuery.data]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return warehouses.filter((wh) => {
      const matchSearch =
        !q ||
        wh.code.toLowerCase().includes(q) ||
        wh.name.toLowerCase().includes(q) ||
        (wh.address ?? "").toLowerCase().includes(q);
      const matchStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && wh.isActive) ||
        (statusFilter === "inactive" && !wh.isActive);
      return matchSearch && matchStatus;
    });
  }, [warehouses, search, statusFilter]);

  const activeCount = warehouses.filter((w) => w.isActive).length;
  const totalStockAll = warehouses.reduce((s, w) => s + (w.totalStock ?? 0), 0);
  const totalValueAll = warehouses.reduce((s, w) => s + (w.inventoryValue ?? 0), 0);

  const columns: DataTableColumn<Warehouse>[] = [
    {
      key: "code",
      header: "Mã kho",
      sortable: true,
      value: (w) => w.code,
      cell: (w) => <span className="font-mono text-xs font-semibold text-primary">{w.code}</span>,
    },
    {
      key: "name",
      header: "Tên kho",
      sortable: true,
      value: (w) => w.name,
      cell: (w) => (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{w.name}</span>
          {w.isDefault ? (
            <Badge variant="secondary" className="gap-1 text-[10px]">
              <Star className="h-3 w-3 fill-amber-400 text-amber-500" /> Mặc định
            </Badge>
          ) : null}
        </div>
      ),
    },
    {
      key: "address",
      header: "Địa chỉ",
      cell: (w) => (
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          {w.address ? (
            <>
              <MapPin className="h-3.5 w-3.5 shrink-0" /> {w.address}
            </>
          ) : (
            "—"
          )}
        </span>
      ),
    },
    {
      key: "totalTitles",
      header: "Đầu sách",
      align: "right",
      sortable: true,
      value: (w) => w.totalTitles ?? 0,
      cell: (w) => <span className="tabular-nums">{formatNumber(w.totalTitles ?? 0)}</span>,
    },
    {
      key: "totalStock",
      header: "Tổng tồn",
      align: "right",
      sortable: true,
      value: (w) => w.totalStock ?? 0,
      cell: (w) => (
        <span className="tabular-nums font-semibold">{formatNumber(w.totalStock ?? 0)}</span>
      ),
    },
    {
      key: "inventoryValue",
      header: "Giá trị tồn",
      align: "right",
      sortable: true,
      value: (w) => w.inventoryValue ?? 0,
      cell: (w) => (
        <span className="tabular-nums">{formatCompactCurrency(w.inventoryValue ?? 0)}</span>
      ),
    },
    {
      key: "isActive",
      header: "Trạng thái",
      cell: (w) => (
        <StatusBadge tone={w.isActive ? "positive" : "neutral"}>
          {w.isActive ? "Hoạt động" : "Ngưng hoạt động"}
        </StatusBadge>
      ),
    },
  ];

  return (
    <AppShell
      requiredAbility={{ action: "read", subject: "Warehouse" }}
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Kho hàng", href: "/inventory" },
        { label: "Quản lý kho" },
      ]}
    >
      <PageContainer>
        <PageHeader
          title="Quản lý danh sách kho"
          description="Thêm, chỉnh sửa, đặt kho mặc định hoặc xóa/ngưng hoạt động các kho hàng."
          actions={
            <Can I="create" a="Warehouse">
              <WarehouseFormDialog
                trigger={
                  <Button size="sm">
                    <Plus className="mr-1.5 h-4 w-4" /> Thêm kho mới
                  </Button>
                }
              />
            </Can>
          }
        />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Tổng số kho" value={String(warehouses.length)} icon={WarehouseIcon} />
          <StatCard
            label="Đang hoạt động"
            value={String(activeCount)}
            hint={`${warehouses.length - activeCount} tạm ngưng`}
            icon={CheckCircle2}
          />
          <StatCard label="Tổng tồn tất cả kho" value={formatNumber(totalStockAll)} icon={Boxes} />
          <StatCard
            label="Tổng giá trị kho"
            value={formatCompactCurrency(totalValueAll)}
            hint="Theo giá nhập"
            icon={Wallet}
          />
        </div>

        <DataTable
          columns={columns}
          data={filtered}
          rowKey={(w) => w.id}
          loading={warehousesQuery.isLoading}
          error={
            warehousesQuery.error
              ? warehousesQuery.error instanceof Error
                ? warehousesQuery.error.message
                : "Không thể tải danh sách kho"
              : null
          }
          emptyTitle="Chưa có kho hàng phù hợp"
          emptyDescription="Thử thay đổi bộ lọc hoặc tạo thêm kho mới."
          toolbar={
            <FilterBar>
              <SearchInput
                className="sm:w-72"
                value={search}
                onValueChange={setSearch}
                placeholder="Tìm theo mã kho, tên kho, địa chỉ..."
              />
              <Select
                value={statusFilter}
                onValueChange={(v) => setStatusFilter(v as "all" | "active" | "inactive")}
              >
                <SelectTrigger className="h-9 sm:w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả trạng thái</SelectItem>
                  <SelectItem value="active">Đang hoạt động</SelectItem>
                  <SelectItem value="inactive">Ngưng hoạt động</SelectItem>
                </SelectContent>
              </Select>
            </FilterBar>
          }
          rowActions={(w) => <WarehouseRowActions warehouse={w} />}
        />
      </PageContainer>
    </AppShell>
  );
}

function WarehouseFormDialog({
  trigger,
  warehouse,
}: {
  trigger: ReactNode;
  warehouse?: Warehouse;
}) {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const queryClient = useQueryClient();
  const hasStockOnActiveWarehouse = Boolean(
    warehouse && warehouse.isActive && (warehouse.totalStock ?? 0) > 0,
  );

  const form = useForm<WarehouseFormValues>({
    resolver: zodResolver(warehouseSchema),
    defaultValues: {
      code: warehouse?.code ?? "",
      name: warehouse?.name ?? "",
      address: warehouse?.address ?? "",
      isDefault: warehouse?.isDefault ?? false,
      isActive: warehouse?.isActive ?? true,
    },
  });

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      form.reset({
        code: warehouse?.code ?? "",
        name: warehouse?.name ?? "",
        address: warehouse?.address ?? "",
        isDefault: warehouse?.isDefault ?? false,
        isActive: warehouse?.isActive ?? true,
      });
    }
  };

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["inventory"] }),
      queryClient.invalidateQueries({ queryKey: ["inventory-summary"] }),
      queryClient.invalidateQueries({ queryKey: ["books"] }),
    ]);
  };

  const onSubmit = async (values: WarehouseFormValues) => {
    setSubmitting(true);
    try {
      const cleanAddress = values.address?.trim();
      const payload = {
        code: values.code.trim().toUpperCase(),
        name: values.name.trim(),
        ...(cleanAddress ? { address: cleanAddress } : { address: "" }),
        isDefault: values.isDefault,
        isActive: values.isDefault ? true : values.isActive,
      };

      if (warehouse) {
        await inventoryApi.updateWarehouse(warehouse.id, payload);
        toast.success(`Đã cập nhật kho ${payload.code} — ${payload.name}`);
      } else {
        await inventoryApi.createWarehouse(payload);
        toast.success(`Đã tạo kho mới ${payload.code} — ${payload.name}`);
      }

      await invalidateAll();
      setOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không thể lưu thông tin kho");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{warehouse ? "Chỉnh sửa kho hàng" : "Thêm kho hàng mới"}</DialogTitle>
          <DialogDescription>
            {warehouse
              ? "Cập nhật mã, tên, địa chỉ hoặc trạng thái hoạt động của kho."
              : "Tạo kho mới để phân bổ tồn kho, nhập xuất và điều chuyển hàng hóa."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Mã kho <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="VD: KHO-04" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Tên kho <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="VD: Kho Chi Nhánh 4" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Địa chỉ</FormLabel>
                  <FormControl>
                    <Input placeholder="Số nhà, đường, quận/huyện, tỉnh/TP..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-sm">
              <div className="flex flex-wrap gap-6">
                <FormField
                  control={form.control}
                  name="isDefault"
                  render={({ field }) => (
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={field.value}
                        disabled={warehouse?.isDefault}
                        onChange={(e) => {
                          field.onChange(e.target.checked);
                          if (e.target.checked) form.setValue("isActive", true);
                        }}
                        className="h-4 w-4 rounded border-input accent-primary"
                      />
                      <span>Đặt làm kho mặc định</span>
                    </label>
                  )}
                />

                <FormField
                  control={form.control}
                  name="isActive"
                  render={({ field }) => (
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={field.value}
                        disabled={form.watch("isDefault") || hasStockOnActiveWarehouse}
                        onChange={(e) => field.onChange(e.target.checked)}
                        className="h-4 w-4 rounded border-input accent-primary"
                      />
                      <span>Đang hoạt động</span>
                    </label>
                  )}
                />
              </div>
              {hasStockOnActiveWarehouse && warehouse ? (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  Kho hiện còn {formatNumber(warehouse.totalStock ?? 0)} cuốn tồn kho — cần chuyển
                  hoặc xuất hết hàng trước khi tạm ngưng hoạt động.
                </p>
              ) : null}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Đang lưu..." : "Lưu kho"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function WarehouseRowActions({ warehouse }: { warehouse: Warehouse }) {
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const queryClient = useQueryClient();
  const remainingStock = warehouse.totalStock ?? 0;

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["inventory"] }),
      queryClient.invalidateQueries({ queryKey: ["inventory-summary"] }),
      queryClient.invalidateQueries({ queryKey: ["books"] }),
    ]);
  };

  const setAsDefault = async () => {
    try {
      await inventoryApi.updateWarehouse(warehouse.id, { isDefault: true, isActive: true });
      await invalidateAll();
      toast.success(`Đã đặt "${warehouse.name}" làm kho mặc định.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không thể đặt kho mặc định");
    }
  };

  const toggleActive = async () => {
    try {
      await inventoryApi.updateWarehouse(warehouse.id, { isActive: !warehouse.isActive });
      await invalidateAll();
      toast.success(
        warehouse.isActive
          ? `Đã tạm ngưng hoạt động kho "${warehouse.name}".`
          : `Đã kích hoạt lại kho "${warehouse.name}".`,
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không thể đổi trạng thái kho");
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <Can I="update" a="Warehouse">
            <DropdownMenuItem onSelect={(e) => e.preventDefault()} asChild>
              <WarehouseFormDialog
                warehouse={warehouse}
                trigger={
                  <button className="flex w-full items-center px-2 py-1.5 text-sm">
                    <Pencil className="mr-2 h-4 w-4" /> Chỉnh sửa
                  </button>
                }
              />
            </DropdownMenuItem>
            {!warehouse.isDefault ? (
              <DropdownMenuItem onSelect={() => void setAsDefault()}>
                <Star className="mr-2 h-4 w-4" /> Đặt làm mặc định
              </DropdownMenuItem>
            ) : null}
            {!warehouse.isDefault ? (
              <DropdownMenuItem
                onSelect={() => {
                  if (warehouse.isActive) {
                    setDeactivateOpen(true);
                  } else {
                    void toggleActive();
                  }
                }}
              >
                <Power className="mr-2 h-4 w-4" />
                {warehouse.isActive ? "Tạm ngưng hoạt động" : "Kích hoạt lại"}
              </DropdownMenuItem>
            ) : null}
          </Can>
          <Can I="delete" a="Warehouse">
            {!warehouse.isDefault ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive"
                  onSelect={() => setConfirmOpen(true)}
                >
                  <Trash2 className="mr-2 h-4 w-4" /> Xóa kho
                </DropdownMenuItem>
              </>
            ) : null}
          </Can>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={deactivateOpen}
        onOpenChange={setDeactivateOpen}
        title={
          remainingStock > 0
            ? `Không thể tạm ngưng kho "${warehouse.name}"`
            : `Tạm ngưng hoạt động kho "${warehouse.name}"?`
        }
        description={
          remainingStock > 0
            ? `Kho vẫn còn ${formatNumber(remainingStock)} cuốn tồn kho. Hãy chuyển hết hàng sang kho khác hoặc xuất kho trước khi ngưng hoạt động để tránh hàng tồn bị treo.`
            : "Kho sẽ tạm ngưng nhận nhập, xuất, chuyển đến và bán hàng. Bạn có thể kích hoạt lại bất cứ lúc nào."
        }
        confirmLabel={remainingStock > 0 ? "Đi tới Chuyển kho" : "Xác nhận tạm ngưng"}
        destructive={remainingStock === 0}
        onConfirm={async () => {
          if (remainingStock > 0) {
            void navigate({ to: "/inventory/transfer" });
            return;
          }
          await toggleActive();
        }}
      />

      <Can I="delete" a="Warehouse">
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title={`Xóa kho "${warehouse.name}"?`}
          description={
            remainingStock > 0
              ? `Kho đang còn ${formatNumber(remainingStock)} cuốn tồn kho. Hệ thống sẽ chặn xóa cho đến khi bạn chuyển hoặc xuất hết hàng.`
              : "Nếu kho chưa có giao dịch lịch sử, kho sẽ bị xóa vĩnh viễn. Nếu đã có lịch sử sổ kho/nhập xuất, hệ thống sẽ chuyển kho sang Ngưng hoạt động để bảo toàn dữ liệu."
          }
          confirmLabel="Xác nhận xóa"
          onConfirm={async () => {
            try {
              const res = await inventoryApi.deleteWarehouse(warehouse.id);
              await invalidateAll();
              if (res.deactivated) {
                toast.info(res.message);
              } else {
                toast.success(res.message);
              }
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "Xóa kho thất bại");
            }
          }}
        />
      </Can>
    </>
  );
}
