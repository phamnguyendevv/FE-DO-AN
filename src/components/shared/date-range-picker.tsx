import { useState, useEffect } from "react";
import { CalendarIcon, ChevronDown, X } from "lucide-react";
import type { DateRange } from "react-day-picker";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import {
  DATE_PRESETS,
  type DatePreset,
  countRangeDays,
  endOf,
  formatDateRange,
  getActivePreset,
  isSameDay,
  startOf,
} from "@/lib/date-range-utils";
import { cn } from "@/lib/utils";

export type { DateRange };

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
interface DateRangePickerProps {
  value: DateRange | undefined;
  onValueChange: (range: DateRange | undefined) => void;
  placeholder?: string;
  className?: string;
  /** Show preset quick buttons. Default: true */
  showPresets?: boolean;
}

export function DateRangePicker({
  value,
  onValueChange,
  placeholder = "Chọn khoảng ngày",
  className,
  showPresets = true,
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [pendingRange, setPendingRange] = useState<DateRange | undefined>(value);
  const [month, setMonth] = useState<Date>(() => value?.from ?? new Date());

  // Keep pendingRange and displayed month in sync whenever popover opens or value changes
  useEffect(() => {
    setPendingRange(value);
    if (open) {
      setMonth(value?.from ?? new Date());
    }
  }, [value, open]);

  const activePreset = getActivePreset(value);
  const label = formatDateRange(value, placeholder);
  const selectedDayCount = countRangeDays(pendingRange);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      // Discard incomplete selection if user closes without applying or picking an end date
      setPendingRange(value);
    }
    setOpen(nextOpen);
  };

  const handleSelect = (_range: DateRange | undefined, selectedDay: Date) => {
    // Start a new range when nothing is chosen yet OR a full range is already chosen
    if (!pendingRange?.from || pendingRange.to) {
      setPendingRange({ from: startOf(selectedDay), to: undefined });
      return;
    }

    // Second click on the same start day finalizes a 1-day range
    if (isSameDay(pendingRange.from, selectedDay)) {
      const single = { from: startOf(selectedDay), to: endOf(selectedDay) };
      setPendingRange(single);
      onValueChange(single);
      setOpen(false);
      return;
    }

    // Second click on a different day finalizes the ordered [from, to] range
    const [first, second] =
      selectedDay.getTime() < pendingRange.from.getTime()
        ? [selectedDay, pendingRange.from]
        : [pendingRange.from, selectedDay];
    const normalized = {
      from: startOf(first),
      to: endOf(second),
    };
    setPendingRange(normalized);
    onValueChange(normalized);
    setOpen(false);
  };

  const handleApplyPending = () => {
    if (pendingRange?.from) {
      const finalized = {
        from: startOf(pendingRange.from),
        to: endOf(pendingRange.to ?? pendingRange.from),
      };
      setPendingRange(finalized);
      onValueChange(finalized);
      setOpen(false);
    }
  };

  const handlePreset = (preset: DatePreset) => {
    const range = preset.resolve();
    setPendingRange(range);
    onValueChange(range);
    setOpen(false);
  };

  const handleClear = () => {
    setPendingRange(undefined);
    onValueChange(undefined);
    setOpen(false);
  };

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <Button
            id="date-range-picker-trigger"
            variant="outline"
            size="sm"
            className={cn(
              "h-9 min-w-0 justify-start gap-1.5 font-normal",
              !value?.from && "text-muted-foreground",
            )}
            aria-label="Lọc theo khoảng ngày"
          >
            <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate max-w-[200px]">{label}</span>
            {value?.from && (
              <span className="ml-auto rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary leading-none">
                {activePreset ?? "Tùy chọn"}
              </span>
            )}
            <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>

        <PopoverContent className="w-auto p-0" align="start">
          <div className="flex">
            {/* Preset sidebar */}
            {showPresets && (
              <>
                <div className="flex flex-col gap-0.5 p-2 min-w-[120px]">
                  <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Chọn nhanh
                  </p>
                  {DATE_PRESETS.map((p) => {
                    const isPresetActive = activePreset === p.label;
                    return (
                      <Button
                        key={p.label}
                        variant={isPresetActive ? "secondary" : "ghost"}
                        size="sm"
                        className={cn(
                          "h-8 justify-start text-xs font-normal",
                          isPresetActive && "font-semibold text-primary",
                        )}
                        onClick={() => handlePreset(p)}
                      >
                        {p.label}
                      </Button>
                    );
                  })}
                </div>
                <Separator orientation="vertical" />
              </>
            )}

            {/* Calendar */}
            <div className="flex flex-col">
              <Calendar
                mode="range"
                resetOnSelect
                numberOfMonths={1}
                month={month}
                onMonthChange={setMonth}
                {...(pendingRange ? { selected: pendingRange } : {})}
                onSelect={handleSelect}
                className="p-2 sm:[--cell-size:2.1rem]"
              />
              <div className="flex items-center justify-between border-t px-3 py-2 gap-2">
                <span className="text-xs text-muted-foreground truncate max-w-[180px]">
                  {pendingRange?.from
                    ? pendingRange.to
                      ? selectedDayCount === 1
                        ? "1 ngày đã chọn"
                        : `${selectedDayCount} ngày đã chọn`
                      : "Chọn ngày kết thúc"
                    : "Chọn ngày bắt đầu"}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {pendingRange?.from ? (
                    <Button
                      variant="default"
                      size="sm"
                      className="h-7 text-xs px-2.5"
                      onClick={handleApplyPending}
                    >
                      Áp dụng
                    </Button>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs px-2"
                    onClick={handleClear}
                  >
                    Xóa lọc
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </PopoverContent>
      </Popover>

      {/* Clear button outside popover */}
      {value?.from ? (
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground"
          aria-label="Xóa khoảng ngày"
          onClick={handleClear}
        >
          <X className="h-4 w-4" />
        </Button>
      ) : null}
    </div>
  );
}
