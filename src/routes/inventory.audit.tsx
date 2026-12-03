import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ClipboardCheck, Search } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/layout/app-shell";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/shared/page-header";
import { getBookWarehouseStock } from "@/components/inventory/product-lines";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useBooks, useWarehouses } from "@/hooks/use-store";
import { inventoryApi } from "@/lib/inventory-api";
import { formatNumber } from "@/utils/format";

export const Route = createFileRoute("/inventory/audit")({
  head: () => ({
    meta: [
      { title: "Kiểm kê kho — BookStock" },
      {
        name: "description",
        content: "Tạo phiếu kiểm kê tồn kho theo từng kho và cân bằng số lượng thực tế.",
      },
    ],
  }),
  component: AuditPage,
});

function AuditPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const books = useBooks();
  const warehouses = useWarehouses().filter((w) => w.isActive);
  const defaultWarehouse = warehouses.find((w) => w.isDefault) ?? warehouses[0];
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>("");
  const effectiveWarehouseId = selectedWarehouseId || defaultWarehouse?.id || "";

  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [search, setSearch] = useState("");
  const [actualMap, setActualMap] = useState<Record<string, number>>({});
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Reset actuals whenever warehouse changes
  useEffect(() => {
    setActualMap({});
    setReasonMap({});
  }, [effectiveWarehouseId]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return books
      .filter(
        (b) =>
          !q ||
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          String(b.id).includes(q),
      )
      .map((book) => {
        const systemStock = getBookWarehouseStock(book, effectiveWarehouseId);
        const actualStock =
          actualMap[book.id] !== undefined ? actualMap[book.id]! : systemStock;
        const diff = actualStock - systemStock;
        return {
          book,
          systemStock,
          actualStock,
          diff,
          reason: reasonMap[book.id] ?? "",
        };
      });
  }, [books, effectiveWarehouseId, actualMap, reasonMap, search]);

  const summary = useMemo(() => {
    return rows.reduce(
      (acc, r) => {
        acc.system += r.systemStock;
        acc.actual += r.actualStock;
        acc.diff += r.diff;
        if (r.diff !== 0) acc.changedCount += 1;
        return acc;
      },
      { system: 0, actual: 0, diff: 0, changedCount: 0 },
    );
  }, [rows]);

  const submitAudit = async (autoBalance: boolean) => {
    if (!effectiveWarehouseId) {
      toast.error("Vui lòng chọn kho kiểm kê.");
      return;
    }
    if (books.length === 0) {
      toast.error("Chưa có sách nào để kiểm kê.");
      return;
    }

    setSubmitting(true);
    try {
      const items = books.map((book) => {
        const sys = getBookWarehouseStock(book, effectiveWarehouseId);
        const act = actualMap[book.id] !== undefined ? actualMap[book.id]! : sys;
        return {
          bookId: Number(book.id),
          title: book.title,
          systemStock: sys,
          actualStock: Math.max(0, Number(act) || 0),
          ...(reasonMap[book.id] ? { reason: reasonMap[book.id] } : {}),
        };
      });

      const created = await inventoryApi.createAudit({
        warehouseId: Number(effectiveWarehouseId),
        ...(title.trim() ? { title: title.trim() } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
        items,
      });

      if (autoBalance) {
        await inventoryApi.balanceAudit(created.id);
        toast.success(`Đã tạo & cân bằng phiếu kiểm kê ${created.auditCode}!`);
      } else {
        toast.success(`Đã tạo phiếu kiểm kê nháp ${created.auditCode}.`);
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["books"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory-summary"] }),
      ]);
      navigate({ to: "/inventory" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không thể tạo phiếu kiểm kê.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      requiredAbility={{ action: "create", subject: "StockMovement" }}
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Kho hàng", href: "/inventory" },
        { label: "Kiểm kê kho" },
      ]}
    >
      <PageContainer>
        <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit text-muted-foreground">
          <Link to="/inventory">
            <ArrowLeft className="mr-1.5 h-4 w-4" /> Quay lại kho hàng
          </Link>
        </Button>

        <PageHeader
          title="Kiểm kê & cân bằng tồn kho"
          description="Kiểm đếm tồn thực tế tại từng kho và tự động điều chỉnh chênh lệch vào sổ kho."
        />

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Card className="shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ClipboardCheck className="h-4 w-4 text-primary" /> Thông tin đợt kiểm kê
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>
                    Kho kiểm kê <span className="text-destructive">*</span>
                  </Label>
                  <Select value={effectiveWarehouseId} onValueChange={setSelectedWarehouseId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Chọn kho kiểm kê" />
                    </SelectTrigger>
                    <SelectContent>
                      {warehouses.map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          {w.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="audit-title">Tên phiếu kiểm kê</Label>
                  <Input
                    id="audit-title"
                    placeholder="VD: Kiểm kê định kỳ tháng 12"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="audit-note">Ghi chú</Label>
                  <Textarea
                    id="audit-note"
                    rows={2}
                    placeholder="Ghi chú kiểm kê..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-none">
              <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
                <CardTitle className="text-base">Danh sách kiểm đếm ({rows.length} đầu sách)</CardTitle>
                <div className="relative w-64">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="h-9 pl-8"
                    placeholder="Lọc theo tên sách..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </CardHeader>
              <CardContent className="px-0">
                <div className="max-h-[520px] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sách</TableHead>
                        <TableHead className="text-right">Hệ thống</TableHead>
                        <TableHead className="w-28 text-right">Thực tế</TableHead>
                        <TableHead className="text-right">Chênh lệch</TableHead>
                        <TableHead>Lý do</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.map(({ book, systemStock, actualStock, diff, reason }) => (
                        <TableRow key={book.id}>
                          <TableCell className="font-medium">{book.title}</TableCell>
                          <TableCell className="text-right tabular-nums text-muted-foreground">
                            {formatNumber(systemStock)}
                          </TableCell>
                          <TableCell className="text-right">
                            <Input
                              type="number"
                              min={0}
                              className="h-8 text-right tabular-nums"
                              value={actualStock}
                              onChange={(e) =>
                                setActualMap((prev) => ({
                                  ...prev,
                                  [book.id]: Math.max(0, Number(e.target.value) || 0),
                                }))
                              }
                            />
                          </TableCell>
                          <TableCell
                            className={`text-right tabular-nums font-semibold ${
                              diff > 0
                                ? "text-emerald-600"
                                : diff < 0
                                  ? "text-rose-600"
                                  : "text-muted-foreground"
                            }`}
                          >
                            {diff > 0 ? `+${diff}` : diff}
                          </TableCell>
                          <TableCell>
                            <Input
                              className="h-8 text-xs"
                              placeholder="Lý do lệch..."
                              value={reason}
                              onChange={(e) =>
                                setReasonMap((prev) => ({ ...prev, [book.id]: e.target.value }))
                              }
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="h-fit shadow-none lg:sticky lg:top-20">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Tổng kết kiểm kê</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Kho kiểm kê</span>
                <span className="font-medium">
                  {warehouses.find((w) => w.id === effectiveWarehouseId)?.name ?? "—"}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Tổng tồn hệ thống</span>
                <span className="font-medium tabular-nums">{formatNumber(summary.system)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Tổng tồn thực tế</span>
                <span className="font-medium tabular-nums">{formatNumber(summary.actual)}</span>
              </div>
              <div className="flex justify-between border-t pt-3 text-sm">
                <span className="font-medium">Chênh lệch ({summary.changedCount} đầu sách)</span>
                <span
                  className={`font-semibold tabular-nums ${
                    summary.diff > 0
                      ? "text-emerald-600"
                      : summary.diff < 0
                        ? "text-rose-600"
                        : ""
                  }`}
                >
                  {summary.diff > 0 ? `+${summary.diff}` : summary.diff}
                </span>
              </div>
              <div className="space-y-2 pt-2">
                <Button
                  className="w-full"
                  onClick={() => submitAudit(true)}
                  disabled={submitting}
                >
                  {submitting ? "Đang xử lý..." : "Lưu & Cân bằng kho ngay"}
                </Button>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => submitAudit(false)}
                  disabled={submitting}
                >
                  Lưu phiếu nháp
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </PageContainer>
    </AppShell>
  );
}
