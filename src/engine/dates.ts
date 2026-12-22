import type { IsoDate } from "./types";

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export interface ParsedIso {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export function isValidIsoDate(value: string): value is IsoDate {
  const match = ISO_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

export function parseIso(iso: IsoDate): ParsedIso {
  if (!isValidIsoDate(iso)) {
    throw new Error(`Invalid UTC ISO date: "${iso}"`);
  }
  const match = ISO_RE.exec(iso)!;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

export function formatIsoUtc(year: number, month: number, day: number): IsoDate {
  const y = String(year).padStart(4, "0");
  const m = String(month).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function toUtcMs(iso: IsoDate): number {
  const { year, month, day } = parseIso(iso);
  return Date.UTC(year, month - 1, day);
}

export function daysInMonthUtc(year: number, month: number): number {
  // month is 1..12; day 0 of next month gives last day of current month
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function addDaysUtc(iso: IsoDate, days: number): IsoDate {
  const ms = toUtcMs(iso) + Math.trunc(days) * MS_PER_DAY;
  const d = new Date(ms);
  return formatIsoUtc(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function diffDaysUtc(fromIso: IsoDate, toIso: IsoDate): number {
  return Math.floor((toUtcMs(toIso) - toUtcMs(fromIso)) / MS_PER_DAY);
}

/**
 * Adds months in UTC, clamping day-of-month to the target month's last day
 * (e.g., 2026-01-31 + 1 month -> 2026-02-28; 2024-01-31 + 1 month -> 2024-02-29).
 */
export function addMonthsClamped(iso: IsoDate, months: number): IsoDate {
  const { year, month, day } = parseIso(iso);
  const totalMonths = year * 12 + (month - 1) + Math.trunc(months);
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12) + 1;
  const maxDay = daysInMonthUtc(targetYear, targetMonth);
  const targetDay = Math.min(day, maxDay);
  return formatIsoUtc(targetYear, targetMonth, targetDay);
}

/**
 * Returns today's date as strict YYYY-MM-DD in Asia/Kolkata (IST) timezone.
 */
export function todayIstIso(now: Date = new Date()): IsoDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}
