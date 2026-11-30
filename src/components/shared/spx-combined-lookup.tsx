import { useEffect, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import {
  Check,
  ExternalLink,
  Loader2,
  PackageCheck,
  RefreshCw,
  Search,
  Truck,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { spxApi, type SpxTrackingResult } from "@/lib/spx-api";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/utils/format";
import { orderStatusLabel, orderStatusTone } from "@/utils/status";
import type { OrderStatus } from "@/types";

interface SpxCombinedLookupProps {
  externalQuery?: string | undefined;
  externalTriggerKey?: number | undefined;
  onSynced?: () => void;
}

export function SpxCombinedLookup({
  externalQuery,
  externalTriggerKey,
  onSynced,
}: SpxCombinedLookupProps) {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SpxTrackingResult | null>(null);

  const runLookup = async (rawCode: string) => {
    const clean = rawCode.trim();
    if (!clean) {
      toast.info("Vui lòng nhập mã đơn hàng (ORD-...) hoặc mã vận đơn SPX (SPXVN...)");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await spxApi.trackCombined(clean);
      setResult(data);
    } catch (err: any) {
      setResult(null);
      setError(err?.message || "Không thể tra cứu thông tin vận đơn SPX.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (externalQuery && externalTriggerKey) {
      setQuery(externalQuery);
      void runLookup(externalQuery);
    }
  }, [externalQuery, externalTriggerKey]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runLookup(query);
  };

  const handleSync = async () => {
    const targetCode = result?.trackingCode || result?.order?.orderCode || query.trim();
    if (!targetCode) return;

    setSyncing(true);
    try {
      const res = await spxApi.syncOrderStatus(targetCode);
      if (res.updated) {
        toast.success(res.message);
        await runLookup(targetCode);
        onSynced?.();
      } else {
        toast.info(res.message);
      }
    } catch (err: any) {
      toast.error(err?.message || "Lỗi đồng bộ trạng thái từ SPX");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <Card className="shadow-none border-amber-200/80 dark:border-amber-900/60 bg-amber-50/15 dark:bg-amber-950/10">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
            <Truck className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            Tra cứu kết hợp Mã đơn &amp; Hành trình SPX
          </span>
          {(result || error) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-muted-foreground"
              onClick={() => {
                setResult(null);
                setError(null);
              }}
            >
              <X className="h-3.5 w-3.5 mr-1" /> Đóng kết quả
            </Button>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nhập mã đơn hàng (ORD-...) hoặc mã vận đơn SPX (SPXVN...)..."
              className="pl-8 h-9 bg-background font-mono text-xs sm:text-sm"
            />
          </div>
          <Button
            type="submit"
            size="sm"
            disabled={loading}
            className="h-9 gap-1.5 bg-amber-600 hover:bg-amber-700 text-white"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Search className="h-3.5 w-3.5" />
            )}
            Tra cứu Đơn + SPX
          </Button>
        </form>

        {error && (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        )}

        {result && (
          <div className="rounded-lg border bg-background p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                {result.trackingCode && (
                  <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-100/70 dark:bg-amber-950/50 px-2 py-0.5 rounded">
                    {result.trackingCode}
                  </span>
                )}
                <StatusBadge
                  tone={
                    result.source === "NOT_FOUND"
                      ? "negative"
                      : result.isDelivered
                        ? "positive"
                        : "warning"
                  }
                >
                  {result.statusText}
                </StatusBadge>
                <span className="text-[11px] text-muted-foreground">
                  {result.source === "SPX_API"
                    ? "• Nguồn: Cổng SPX chính thức"
                    : result.source === "SYSTEM_ESTIMATE"
                      ? "• Nguồn: Dữ liệu hệ thống"
                      : "• Chưa có trên SPX / DB"}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {result.order && result.source === "SPX_API" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs gap-1"
                    disabled={syncing}
                    onClick={handleSync}
                  >
                    <RefreshCw className={cn("h-3 w-3", syncing && "animate-spin")} />
                    Đồng bộ đơn
                  </Button>
                )}
                {result.trackingCode && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs gap-1 border-amber-300 text-amber-800 dark:text-amber-300"
                    asChild
                  >
                    <a href={result.carrierUrl} target="_blank" rel="noreferrer">
                      <ExternalLink className="h-3 w-3" />
                      spx.vn
                    </a>
                  </Button>
                )}
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-md border bg-muted/30 p-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-muted-foreground uppercase tracking-wider text-[11px] flex items-center gap-1">
                    <PackageCheck className="h-3.5 w-3.5 text-primary" /> Đơn hàng BookStore
                  </span>
                  {result.order && (
                    <Link
                      to="/orders/$orderId"
                      params={{ orderId: String(result.order.id) }}
                      className="font-mono font-semibold text-primary hover:underline"
                    >
                      {result.order.orderCode} →
                    </Link>
                  )}
                </div>

                {result.order ? (
                  <div className="space-y-1 pt-1">
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Khách hàng:</span>
                      <span className="font-medium text-right">
                        {result.order.customerName} ({result.order.customerPhone})
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Tổng thu:</span>
                      <span className="font-semibold tabular-nums">
                        {formatCurrency(result.order.total)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 items-center">
                      <span className="text-muted-foreground">Trạng thái đơn:</span>
                      <StatusBadge
                        tone={orderStatusTone[result.order.status as OrderStatus] ?? "neutral"}
                      >
                        {orderStatusLabel[result.order.status as OrderStatus] ??
                          result.order.status}
                      </StatusBadge>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Vận chuyển:</span>
                      <span className="text-right">{result.order.shippingMethod}</span>
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground pt-1">
                    Chưa liên kết với đơn hàng nào trong DB (vẫn tra được mã vận đơn trực tiếp trên
                    SPX nếu có).
                  </p>
                )}
              </div>

              <div className="rounded-md border bg-muted/30 p-3 space-y-2 text-xs">
                <span className="font-semibold text-muted-foreground uppercase tracking-wider text-[11px] block">
                  Hành trình SPX ({result.checkpoints?.length || 0} mốc)
                </span>
                {result.checkpoints && result.checkpoints.length > 0 ? (
                  <ol className="relative space-y-2.5 pl-5 max-h-44 overflow-y-auto pr-1">
                    {result.checkpoints.slice(0, 6).map((cp, idx) => (
                      <li key={`${cp.time}-${idx}`} className="relative">
                        <span
                          className={cn(
                            "absolute -left-5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border",
                            idx === 0
                              ? "border-amber-500 bg-amber-500 text-white"
                              : "border-border bg-background",
                          )}
                        >
                          {idx === 0 && <Check className="h-2 w-2" />}
                        </span>
                        <p
                          className={cn(
                            "font-medium",
                            idx === 0 && "text-amber-800 dark:text-amber-300",
                          )}
                        >
                          {cp.description || cp.status}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {cp.timeFormatted}
                          {cp.location ? ` — ${cp.location}` : ""}
                        </p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-muted-foreground">
                    {result.message || "Chưa có dữ liệu hành trình từ SPX."}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
