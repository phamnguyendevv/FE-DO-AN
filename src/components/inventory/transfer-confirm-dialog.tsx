import { ArrowRight, ArrowRightLeft, AlertTriangle, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { WarehouseTransferPlan } from "@/lib/warehouse-transfer-plan";
import { formatNumber } from "@/utils/format";

export interface PosTransferQuantityControl {
  bookTitle: string;
  currentStockInTarget: number;
  desiredTotalQty: number;
  minTotalQty: number;
  maxTotalQty: number;
  onChangeDesiredTotalQty: (nextQty: number) => void;
}

interface TransferConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: WarehouseTransferPlan | null;
  confirmLabel?: string;
  submitting?: boolean;
  onConfirm: () => void | Promise<void>;
  quantityControl?: PosTransferQuantityControl | undefined;
}

export function TransferConfirmDialog({
  open,
  onOpenChange,
  plan,
  confirmLabel = "Xác nhận chuyển kho",
  submitting = false,
  onConfirm,
  quantityControl,
}: TransferConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!submitting) onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowRightLeft className="h-5 w-5 text-primary" />
            Xác nhận chuyển kho bổ sung
          </DialogTitle>
          <DialogDescription>
            Kho đang chọn không đủ tồn kho. Hệ thống không tự động chuyển — vui lòng kiểm tra và xác
            nhận nếu bạn muốn điều chuyển từ các kho khác.
          </DialogDescription>
        </DialogHeader>

        {plan ? (
          <div className="space-y-3 text-sm">
            {quantityControl ? (
              <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-foreground truncate">
                    {quantityControl.bookTitle}
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    Tối đa tất cả kho: {formatNumber(quantityControl.maxTotalQty)} cuốn
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="pos-transfer-total-qty" className="text-xs text-muted-foreground">
                    Tổng số lượng cần bán tại kho này (đang có{" "}
                    <strong className="text-foreground">
                      {formatNumber(quantityControl.currentStockInTarget)}
                    </strong>
                    ):
                  </Label>
                  <Input
                    id="pos-transfer-total-qty"
                    type="number"
                    min={quantityControl.minTotalQty}
                    max={quantityControl.maxTotalQty}
                    value={quantityControl.desiredTotalQty}
                    disabled={submitting}
                    onChange={(e) => {
                      const raw = Math.floor(Number(e.target.value) || quantityControl.minTotalQty);
                      const clamped = Math.min(
                        quantityControl.maxTotalQty,
                        Math.max(quantityControl.minTotalQty, raw),
                      );
                      quantityControl.onChangeDesiredTotalQty(clamped);
                    }}
                    className="h-8 w-24 text-right tabular-nums"
                  />
                </div>
              </div>
            ) : null}

            {plan.shortages.length > 0 ? (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 space-y-1.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  Thiếu hàng tại kho đang chọn
                </p>
                <ul className="space-y-1 text-xs text-muted-foreground">
                  {plan.shortages.map((s) => (
                    <li key={s.bookId} className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-foreground">{s.bookTitle}</span>
                      <span className="shrink-0 tabular-nums">
                        Có {formatNumber(s.availableInTarget)} / Cần{" "}
                        {formatNumber(s.requestedQuantity)} (thiếu{" "}
                        <strong className="text-amber-700 dark:text-amber-300">
                          {formatNumber(s.missingQuantity)}
                        </strong>
                        )
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {plan.transfersBySource.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Phiếu chuyển kho sẽ được tạo khi bạn xác nhận
                </p>
                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {plan.transfersBySource.map((t) => (
                    <div
                      key={t.fromWarehouseId}
                      className="rounded-lg border bg-card p-3 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                        <span>
                          {t.fromWarehouseName} ({t.fromWarehouseCode})
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-primary" />
                        <span className="text-primary">
                          {t.toWarehouseName} ({t.toWarehouseCode})
                        </span>
                      </div>
                      <ul className="space-y-0.5 text-xs text-muted-foreground">
                        {t.lines.map((line) => (
                          <li key={line.bookId} className="flex items-center justify-between">
                            <span className="truncate">{line.bookTitle}</span>
                            <span className="font-semibold text-foreground tabular-nums">
                              +{formatNumber(line.quantity)} cuốn
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={submitting}
            onClick={() => onOpenChange(false)}
          >
            Hủy
          </Button>
          <Button
            type="button"
            disabled={submitting || !plan?.canFulfillViaTransfer}
            onClick={() => void onConfirm()}
          >
            {submitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Đang chuyển kho...
              </>
            ) : (
              confirmLabel
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
