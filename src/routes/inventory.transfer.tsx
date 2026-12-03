import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRightLeft } from "lucide-react";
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
import { useAuth } from "@/hooks/use-auth";
import { useBooks, useWarehouses } from "@/hooks/use-store";
import { inventoryApi } from "@/lib/inventory-api";
import { formatNumber } from "@/utils/format";

export const Route = createFileRoute("/inventory/transfer")({
  head: () => ({
    meta: [
      { title: "Chuyển kho nội bộ — BookStock" },
      {
        name: "description",
        content: "Điều chuyển sách giữa 3 kho hàng và lưu lịch sử người chuyển.",
      },
    ],
  }),
  component: TransferPage,
});

function TransferPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const books = useBooks();
  const allWarehouses = useWarehouses();
  const warehouses = allWarehouses.filter((w) => w.isActive);
  const fromWarehouses = allWarehouses.filter((w) => w.isActive || (w.totalStock ?? 0) > 0);
  const defaultFrom = warehouses.find((w) => w.isDefault) ?? fromWarehouses[0];
  const defaultTo = warehouses.find((w) => w.id !== defaultFrom?.id) ?? warehouses[1];

  const [fromId, setFromId] = useState<string>("");
  const [toId, setToId] = useState<string>("");
  const effectiveFromId = fromId || defaultFrom?.id || "";
  const effectiveToId =
    toId && toId !== effectiveFromId
      ? toId
      : (warehouses.find((w) => w.id !== effectiveFromId)?.id ?? defaultTo?.id ?? "");

  const [transferDate, setTransferDate] = useState(() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  });
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<ProductLine[]>([{ bookId: "", quantity: 1, price: 0 }]);
  const requestKeyRef = useRef<{ fingerprint: string; key: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalItems = lines.reduce((s, l) => s + (l.quantity || 0), 0);

  const submit = async () => {
    if (submitting) return;
    if (!effectiveFromId || !effectiveToId) {
      setError("Vui lòng chọn kho nguồn và kho đích.");
      return;
    }
    if (effectiveFromId === effectiveToId) {
      setError("Kho nguồn và kho đích không được trùng nhau.");
      return;
    }

    const validLines = lines.filter((l) => l.bookId && l.quantity > 0);
    if (validLines.length === 0 || validLines.length !== lines.length) {
      setError("Vui lòng chọn đầy đủ sản phẩm và số lượng chuyển (> 0).");
      return;
    }

    for (const line of validLines) {
      const book = books.find((b) => String(b.id) === String(line.bookId));
      const available = book ? getBookWarehouseStock(book, effectiveFromId) : 0;
      if (!book || line.quantity > available) {
        setError(
          `Kho nguồn chỉ còn ${available} cuốn "${book?.title ?? line.bookId}", không đủ để chuyển ${line.quantity}.`,
        );
        return;
      }
    }

    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        fromWarehouseId: Number(effectiveFromId),
        toWarehouseId: Number(effectiveToId),
        transferDate,
        ...(note ? { note } : {}),
        lines: validLines.map((line) => ({
          bookId: line.bookId,
          quantity: line.quantity,
        })),
      };
      const fingerprint = JSON.stringify(payload);
      if (requestKeyRef.current?.fingerprint !== fingerprint) {
        requestKeyRef.current = { fingerprint, key: crypto.randomUUID() };
      }

      const transfer = await inventoryApi.createTransfer({
        ...payload,
        idempotencyKey: requestKeyRef.current.key,
      });

      toast.success(
        `Đã chuyển ${transfer.totalItems} cuốn (${transfer.transferCode}): ${transfer.fromWarehouseName} → ${transfer.toWarehouseName}`,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["books"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory-summary"] }),
      ]);
      navigate({ to: "/inventory" });
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Không thể tạo phiếu chuyển kho.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const fromName = warehouses.find((w) => w.id === effectiveFromId)?.name ?? "—";
  const toName = warehouses.find((w) => w.id === effectiveToId)?.name ?? "—";

  return (
    <AppShell
      requiredAbility={{ action: "create", subject: "WarehouseTransfer" }}
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Kho hàng", href: "/inventory" },
        { label: "Chuyển kho nội bộ" },
      ]}
    >
      <PageContainer>
        <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit text-muted-foreground">
          <Link to="/inventory">
            <ArrowLeft className="mr-1.5 h-4 w-4" /> Quay lại kho hàng
          </Link>
        </Button>

        <PageHeader
          title="Chuyển kho nội bộ"
          description="Điều chuyển sách giữa 3 kho và tự động lưu lịch sử người chuyển + sổ kho."
        />

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Card className="shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ArrowRightLeft className="h-4 w-4 text-primary" /> Tuyến chuyển kho
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>
                    Kho nguồn (xuất đi) <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    value={effectiveFromId}
                    onValueChange={(val) => {
                      setFromId(val);
                      if (val === effectiveToId) {
                        const nextTo = warehouses.find((w) => w.id !== val);
                        if (nextTo) setToId(nextTo.id);
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Chọn kho nguồn" />
                    </SelectTrigger>
                    <SelectContent>
                      {fromWarehouses.map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          {w.name}
                          {!w.isActive ? " (Ngưng — chỉ chuyển đi)" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>
                    Kho đích (nhận về) <span className="text-destructive">*</span>
                  </Label>
                  <Select value={effectiveToId} onValueChange={setToId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Chọn kho đích" />
                    </SelectTrigger>
                    <SelectContent>
                      {warehouses.map((w) => (
                        <SelectItem key={w.id} value={w.id} disabled={w.id === effectiveFromId}>
                          {w.name}
                          {w.id === effectiveFromId ? " (Đang là kho nguồn)" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="transfer-date">Ngày chuyển</Label>
                  <Input
                    id="transfer-date"
                    type="date"
                    value={transferDate}
                    onChange={(e) => setTransferDate(e.target.value)}
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Sản phẩm điều chuyển</CardTitle>
              </CardHeader>
              <CardContent>
                <ProductLines
                  lines={lines}
                  onChange={setLines}
                  checkStock
                  withPrice={false}
                  warehouseId={effectiveFromId}
                />
              </CardContent>
            </Card>

            <Card className="shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Ghi chú chuyển kho</CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="VD: Bổ sung hàng trưng bày cho chi nhánh..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </CardContent>
            </Card>
          </div>

          <Card className="h-fit shadow-none lg:sticky lg:top-20">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Thông tin phiếu chuyển</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Từ kho</span>
                <span className="font-medium">{fromName}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Đến kho</span>
                <span className="font-medium text-primary">{toName}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Người chuyển</span>
                <span className="font-medium">{user?.name || user?.email || "Admin"}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Số đầu sách</span>
                <span className="font-medium tabular-nums">{lines.length}</span>
              </div>
              <div className="flex justify-between border-t pt-3 text-sm">
                <span className="font-medium">Tổng số lượng chuyển</span>
                <span className="font-semibold tabular-nums">{formatNumber(totalItems)}</span>
              </div>
              {error ? <p className="text-xs text-destructive">{error}</p> : null}
              <Button className="w-full" onClick={submit} disabled={submitting}>
                {submitting ? "Đang chuyển kho..." : "Xác nhận chuyển kho"}
              </Button>
            </CardContent>
          </Card>
        </div>
      </PageContainer>
    </AppShell>
  );
}
