import { describe, expect, it } from "vitest";
import {
  countRangeDays,
  endOf,
  inDateRange,
  normalizeDateRange,
  startOf,
} from "./date-range-utils";

describe("date-range-utils", () => {
  it("counts inclusive calendar days accurately across normalized end-of-day bounds", () => {
    const day1 = new Date(2026, 10, 1);
    const day2 = new Date(2026, 10, 2);
    const day7 = new Date(2026, 10, 7);

    expect(countRangeDays(undefined)).toBe(0);
    expect(countRangeDays({ from: startOf(day1), to: endOf(day1) })).toBe(1);
    expect(countRangeDays({ from: startOf(day1), to: endOf(day2) })).toBe(2);
    expect(countRangeDays({ from: startOf(day1), to: endOf(day7) })).toBe(7);
  });

  it("normalizes single-day and multi-day ranges to day boundaries", () => {
    const d = new Date(2026, 10, 15, 14, 30, 0);
    const norm = normalizeDateRange({ from: d, to: undefined });

    expect(norm?.from?.getHours()).toBe(0);
    expect(norm?.from?.getMinutes()).toBe(0);
    expect(norm?.to?.getHours()).toBe(23);
    expect(norm?.to?.getMinutes()).toBe(59);
  });

  it("checks inclusive membership in range", () => {
    const range = {
      from: startOf(new Date(2026, 10, 10)),
      to: endOf(new Date(2026, 10, 12)),
    };

    expect(inDateRange(new Date(2026, 10, 10, 0, 5).toISOString(), range)).toBe(true);
    expect(inDateRange(new Date(2026, 10, 12, 23, 55).toISOString(), range)).toBe(true);
    expect(inDateRange(new Date(2026, 10, 13, 0, 1).toISOString(), range)).toBe(false);
  });
});
