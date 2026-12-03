import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Info } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/layout/app-shell";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/shared/page-header";
import {
  getBookWarehouseStock,
  ProductLines,
  type ProductLine,
} from "@/components/inventory/product-lines";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { inventoryApi } from "@/lib/inventory-api";
import { useBooks, useWarehouses } from "@/hooks/use-store";
import { formatNumber } from "@/utils/format";

const reasons = [
  "Hàng lỗi / hỏng",
  "Xuất trả nhà cung cấp",
  "Xuất mẫu / tặng",
  "Xuất hủy",
  "Xuất khác",
];

export const Route = createFileRoute("/inventory/export")({
  head: () => ({
    meta: [
      { title: "Xuất kho — BookStock" },
      {
        name: "description",
        content: "Tạo phiếu xuất kho thủ công tại kho đã chọn, chọn sản phẩm, số lượng và lý do xuất.",
      },
      { property: "og:title", content: "Xuất kho — BookStock" },
      { property: "og:description", content: "Tạo phiếu xuất kho cho kho sách." },
    ],
  }),
  component: ExportPage,
});

function ExportPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const books = useBooks();
  const warehouses = useWarehouses().filter((w) => w.isActive);
  const defaultWarehouse = warehouses.find((w) => w.isDefault) ?? warehouses[0];
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>("");
  const effectiveWarehouseId = selectedWarehouseId || defaultWarehouse?.id || "";

  const [reason, setReason] = useState(reasons[0]!);
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<ProductLine[]>([{ bookId: "", quantity: 1, price: 0 }]);
  const requestKeyRef = useRef<{ fingerprint: string; key: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalItems = lines.reduce((s, l) => s + (l.quantity || 0), 0);

  const submit = async () => {
    if (submitting) return;
    if (!effectiveWarehouseId) {
      setError("Vui lòng chọn kho xuất hàng.");
      return;
    }

    const validLines = lines.filter((l) => l.bookId && l.quantity > 0);
    if (validLines.length === 0 || validLines.length !== lines.length) {
      setError("Vui lòng chọn đầy đủ sản phẩm và số lượng xuất (> 0).");
      return;
    }

    for (const line of validLines) {
      const book = books.find((b) => String(b.id) === String(line.bookId));
      const available = book ? getBookWarehouseStock(book, effectiveWarehouseId) : 0;
      if (!book || line.quantity > available) {
        setError(
          `Sách "${book?.title ?? line.bookId}" tại kho đã chọn chỉ còn ${available} cuốn, không đủ để xuất ${line.quantity}.`,
        );
        return;
      }
    }

    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        warehouseId: Number(effectiveWarehouseId),
        reason,
        ...(note ? { note } : {}),
        lines: validLines.map((line) => ({
          bookId: line.bookId,
          quantity: line.quantity,
          price: line.price,
        })),
      };
      const fingerprint = JSON.stringify(payload);
      if (requestKeyRef.current?.fingerprint !== fingerprint) {
        requestKeyRef.current = { fingerprint, key: crypto.randomUUID() };
      }
      const receipt = await inventoryApi.createExport({
        ...payload,
        idempotencyKey: requestKeyRef.current.key,
      });
      toast.success(
        `Đã xuất kho ${receipt.totalItems} sản phẩm từ ${receipt.warehouseName || "kho"} — tồn kho đã cập nhật`,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["books"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory-summary"] }),
      ]);
      navigate({ to: "/inventory" });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Không thể tạo phiếu xuất.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      requiredAbility={{ action: "create", subject: "ExportReceipt" }}
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Kho hàng", href: "/inventory" },
        { label: "Xuất kho" },
      ]}
    >
      <PageContainer>
        <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit text-muted-foreground">
          <Link to="/inventory">
            <ArrowLeft className="mr-1.5 h-4 w-4" /> Quay lại kho hàng
          </Link>
        </Button>

        <PageHeader
          title="Tạo phiếu xuất kho"
          description="Ghi nhận hàng xuất khỏi kho (hỏng, trả NCC, xuất mẫu, xuất hủy)."
        />

        <div className="flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50/60 px-3.5 py-2.5 text-xs text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Đơn bán hàng & POS đã tự động trừ tồn kho khi tạo đơn. Phiếu xuất kho chỉ dùng cho xuất
            hỏng, trả nhà cung cấp, xuất mẫu hoặc điều chỉnh xuất ngoài đơn hàng; nếu muốn điều
            chuyển giữa 3 kho, hãy dùng tính năng{" "}
            <Link to="/inventory/transfer" className="font-semibold underline">
              Chuyển kho nội bộ
            </Link>
            .
          </span>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Card className="shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Thông tin phiếu</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>
                    Kho xuất hàng <span className="text-destructive">*</span>
                  </Label>
                  <Select value={effectiveWarehouseId} onValueChange={setSelectedWarehouseId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Chọn kho xuất" />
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
                  <Label>
                    Lý do xuất <span className="text-destructive">*</span>
                  </Label>
                  <Select value={reason} onValueChange={setReason}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {reasons.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Sản phẩm xuất</CardTitle>
              </CardHeader>
              <CardContent>
                <ProductLines
                  lines={lines}
                  onChange={setLines}
                  checkStock
                  withPrice={false}
                  warehouseId={effectiveWarehouseId}
                />
              </CardContent>
            </Card>

            <Card className="shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Ghi chú</CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="Ghi chú thêm cho phiếu xuất..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </CardContent>
            </Card>
          </div>

          <Card className="h-fit shadow-none lg:sticky lg:top-20">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Tổng kết</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Kho xuất</span>
                <span className="font-medium">
                  {warehouses.find((w) => w.id === effectiveWarehouseId)?.name ?? "—"}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Số dòng sản phẩm</span>
                <span className="font-medium tabular-nums">{lines.length}</span>
              </div>
              <div className="flex justify-between border-t pt-3 text-sm">
                <span className="font-medium">Tổng số lượng xuất</span>
                <span className="font-semibold tabular-nums">{formatNumber(totalItems)}</span>
              </div>
              {error ? <p className="text-xs text-destructive">{error}</p> : null}
              <Button className="w-full" onClick={submit} disabled={submitting}>
                {submitting ? "Đang lưu..." : "Xác nhận xuất kho"}
              </Button>
            </CardContent>
          </Card>
        </div>
      </PageContainer>
    </AppShell>
  );
}
