import {
  BANK_RATE_BPS,
  DAYS_IN_YEAR,
  SEC16_ANNUAL_RATE_BPS,
  SEC16_MULTIPLIER,
  UNVERIFIED_NOTES,
} from "./constants";
import { addMonthsClamped, diffDaysUtc } from "./dates";
import type {
  Calc,
  InterestPeriodBreakdown,
  InvoiceClockResult,
  InvoiceInterestResult,
  IsoDate,
  Payment,
} from "./types";

/**
 * Half-up integer division for non-negative BigInt numerator & positive denominator.
 */
export function divRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  return (numerator * 2n + denominator) / (2n * denominator);
}

const MAX_SAFE_PAISE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

function toSafePaise(value: bigint): number {
  if (value < 0n || value > MAX_SAFE_PAISE_BIGINT) {
    throw new RangeError(
      `Paise value exceeds safe integer range (MAX_SAFE_INTEGER): ${value.toString()}`,
    );
  }
  return Number(value);
}

/**
 * Pure MSMED Act Sec 16 compound interest calculator (monthly rests, whole paise, BigInt).
 *
 * Conventions (explicitly tagged UNVERIFIED where awaiting CA sign-off):
 * - Rate: 3 × RBI bank rate (625 bps × 3 = 1875 bps = 18.75% p.a. = 1.5625% per month).
 * - Start: appointedDueDate + 1 day (`clock.interestStartDate`).
 * - Monthly rests via `addMonthsClamped`; rounding half-up once per monthly rest.
 * - Final partial month: simple interest actual-days / 365.
 * - Partial payment allocation: principal-first placeholder.
 */
export function computeSec16Interest(
  principalPaise: number,
  payments: Payment[],
  clock: InvoiceClockResult,
  asOf: IsoDate,
  annualRateBps: number = SEC16_ANNUAL_RATE_BPS,
): Calc<InvoiceInterestResult> {
  const safePrincipal = Math.max(0, Math.trunc(principalPaise));
  const totalPaidPaise = payments.reduce((sum, p) => sum + Math.max(0, Math.trunc(p.amountPaise)), 0);
  const principalRemainingPaise = Math.max(0, safePrincipal - totalPaidPaise);
  const effectiveBankRateBps = Math.round(annualRateBps / SEC16_MULTIPLIER);
  const monthlyRateDisplay = `${((annualRateBps / 100) / 12).toFixed(4)}%`;

  const midPeriodRateNote =
    effectiveBankRateBps === BANK_RATE_BPS && annualRateBps === SEC16_ANNUAL_RATE_BPS
      ? UNVERIFIED_NOTES.midPeriodRate
      : `UNVERIFIED (needs CA confirmation): Uses bank rate ${(effectiveBankRateBps / 100).toFixed(2)}% p.a. (${SEC16_MULTIPLIER}× = ${(annualRateBps / 100).toFixed(2)}% p.a.) across the full period; mid-period rate changes are not split.`;

  const unverifiedNotes: string[] = [
    midPeriodRateNote,
    UNVERIFIED_NOTES.rounding,
    UNVERIFIED_NOTES.dayCount,
  ];
  if (totalPaidPaise > 0) {
    unverifiedNotes.push(UNVERIFIED_NOTES.partialPayment);
  }

  if (clock.blocked || clock.daysOverdue <= 0 || principalRemainingPaise <= 0) {
    return {
      value: {
        principalRemainingPaise,
        totalPaidPaise,
        interestPaise: 0,
        totalDuePaise: principalRemainingPaise,
        annualRateBps,
        monthlyRateDisplay,
        fullMonths: 0,
        partialDays: 0,
        periods: [],
      },
      formula:
        principalRemainingPaise <= 0
          ? "Fully paid — ₹0 interest accruing"
          : clock.blocked
            ? "Blocked until agreedCreditDays is provided"
            : "Not overdue — ₹0 interest accruing",
      inputs: {
        principalPaise: safePrincipal,
        totalPaidPaise,
        principalRemainingPaise,
        daysOverdue: clock.daysOverdue,
        bankRateBps: effectiveBankRateBps,
        annualRateBps,
        asOf,
      },
      unverifiedNotes,
    };
  }

  const rateBps = BigInt(annualRateBps);
  const bpsDenomMonth = 10_000n * 12n; // 120,000
  const bpsDenomYear = 10_000n * BigInt(DAYS_IN_YEAR); // 3,650,000

  let balance = BigInt(principalRemainingPaise);
  const periods: InterestPeriodBreakdown[] = [];

  // Count full monthly compound rests starting from interestStartDate (inclusive of end <= asOf)
  let fullMonths = 0;
  let periodStart = clock.interestStartDate;

  while (true) {
    const nextMonthDate = addMonthsClamped(clock.interestStartDate, fullMonths + 1);
    if (diffDaysUtc(nextMonthDate, asOf) >= 0) {
      const opening = balance;
      const interest = divRoundHalfUp(opening * rateBps, bpsDenomMonth);
      balance = opening + interest;
      periods.push({
        from: periodStart,
        to: nextMonthDate,
        days: diffDaysUtc(periodStart, nextMonthDate),
        kind: "full_month_compound",
        openingPaise: toSafePaise(opening),
        interestPaise: toSafePaise(interest),
        closingPaise: toSafePaise(balance),
      });
      periodStart = nextMonthDate;
      fullMonths += 1;
    } else {
      break;
    }
  }

  // Final partial month simple interest (actual days / 365).
  // Convention (UNVERIFIED — needs CA confirmation): inclusive of `interestStartDate`
  // when fullMonths === 0 so 1 day overdue (`asOf === appointedDueDate + 1`) accrues
  // 1 day of interest matching `clock.daysOverdue === 1`, while exact full-month boundaries
  // (`fullMonths >= 1` and `periodStart === asOf`) yield 0 partial days.
  const partialDays = diffDaysUtc(periodStart, asOf) + (fullMonths === 0 ? 1 : 0);
  if (partialDays > 0) {
    const opening = balance;
    const interest = divRoundHalfUp(opening * rateBps * BigInt(partialDays), bpsDenomYear);
    balance = opening + interest;
    periods.push({
      from: periodStart,
      to: asOf,
      days: partialDays,
      kind: "partial_month_simple",
      openingPaise: toSafePaise(opening),
      interestPaise: toSafePaise(interest),
      closingPaise: toSafePaise(balance),
    });
  }

  const totalInterestBig = balance - BigInt(principalRemainingPaise);
  const interestPaise = toSafePaise(totalInterestBig);
  const totalDuePaise = toSafePaise(BigInt(principalRemainingPaise) + totalInterestBig);

  const formula = `Compound ${SEC16_MULTIPLIER}×${(effectiveBankRateBps / 100).toFixed(2)}% = ${(annualRateBps / 100).toFixed(2)}% p.a. (${monthlyRateDisplay}/mo): ${fullMonths} full month(s) + ${partialDays} partial day(s) on ₹${(principalRemainingPaise / 100).toFixed(2)}`;

  return {
    value: {
      principalRemainingPaise,
      totalPaidPaise,
      interestPaise,
      totalDuePaise,
      annualRateBps,
      monthlyRateDisplay,
      fullMonths,
      partialDays,
      periods,
    },
    formula,
    inputs: {
      principalPaise: safePrincipal,
      totalPaidPaise,
      principalRemainingPaise,
      interestStartDate: clock.interestStartDate,
      asOf,
      fullMonths,
      partialDays,
      bankRateBps: effectiveBankRateBps,
      annualRateBps,
    },
    unverifiedNotes,
  };
}
