import {
  AGE_CAP_DAYS,
  INTEREST_REF_PAISE,
  OUTSTANDING_REF_PAISE,
  W_AGE,
  W_EXPOSURE,
  W_GAP_OR_RISK,
  W_INTEREST,
  W_OUTSTANDING,
} from "./constants";
import type { GapAlert, PriorityFactor } from "./types";

export interface PriorityResult {
  score: number;
  factors: PriorityFactor[];
  reason: string;
}

export function scoreBuyer(params: {
  outstandingPaise: number;
  maxDaysOverdue: number;
  totalInterestPaise: number;
  hasExposure43Bh: boolean;
  gaps: GapAlert[];
  unresponsive?: boolean;
}): PriorityResult {
  const { outstandingPaise, maxDaysOverdue, totalInterestPaise, hasExposure43Bh, gaps, unresponsive } =
    params;

  if (outstandingPaise <= 0 || maxDaysOverdue <= 0) {
    return {
      score: 0,
      factors: [
        { key: "outstanding", label: "Outstanding", score: 0, maxScore: W_OUTSTANDING, detail: "No overdue balance" },
        { key: "age", label: "Overdue age", score: 0, maxScore: W_AGE, detail: "0 days overdue" },
        { key: "interest", label: "Interest", score: 0, maxScore: W_INTEREST, detail: "₹0 accruing" },
        { key: "exposure", label: "43B(h) flag", score: 0, maxScore: W_EXPOSURE, detail: "Not triggered" },
        { key: "gap_or_risk", label: "Risk / gaps", score: 0, maxScore: W_GAP_OR_RISK, detail: "Up to date" },
      ],
      reason: outstandingPaise <= 0 ? "Fully settled" : "Not due yet — monitor clock",
    };
  }

  const outstandingScore = Math.round(
    Math.min(1, outstandingPaise / OUTSTANDING_REF_PAISE) * W_OUTSTANDING,
  );
  const ageScore = Math.round(Math.min(1, maxDaysOverdue / AGE_CAP_DAYS) * W_AGE);
  const interestScore = Math.round(Math.min(1, totalInterestPaise / INTEREST_REF_PAISE) * W_INTEREST);
  const exposureScore = hasExposure43Bh ? W_EXPOSURE : 0;

  const warnOrBlockCount = gaps.filter((g) => g.severity === "warn" || g.severity === "block").length;
  const riskRaw = unresponsive ? W_GAP_OR_RISK : Math.min(W_GAP_OR_RISK, warnOrBlockCount * 4);
  const riskScore = Math.round(riskRaw);

  const score = Math.min(100, outstandingScore + ageScore + interestScore + exposureScore + riskScore);

  const factors: PriorityFactor[] = [
    {
      key: "outstanding",
      label: "Outstanding",
      score: outstandingScore,
      maxScore: W_OUTSTANDING,
      detail: `₹${(outstandingPaise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`,
    },
    {
      key: "age",
      label: "Overdue age",
      score: ageScore,
      maxScore: W_AGE,
      detail: `${maxDaysOverdue}d overdue`,
    },
    {
      key: "interest",
      label: "Interest",
      score: interestScore,
      maxScore: W_INTEREST,
      detail: `₹${(totalInterestPaise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`,
    },
    {
      key: "exposure",
      label: "43B(h) flag",
      score: exposureScore,
      maxScore: W_EXPOSURE,
      detail: hasExposure43Bh ? "Active flag" : "Not flagged",
    },
    {
      key: "gap_or_risk",
      label: "Risk / gaps",
      score: riskScore,
      maxScore: W_GAP_OR_RISK,
      detail: unresponsive
        ? "Buyer unresponsive"
        : warnOrBlockCount > 0
          ? `${warnOrBlockCount} evidence gap(s)`
          : "Evidence complete",
    },
  ];

  const topReasonParts: string[] = [];
  topReasonParts.push(`${maxDaysOverdue}d overdue`);
  if (hasExposure43Bh) topReasonParts.push("43B(h) flag");
  if (unresponsive) topReasonParts.push("unresponsive");
  else if (warnOrBlockCount > 0) topReasonParts.push(`${warnOrBlockCount} gap(s)`);

  return {
    score,
    factors,
    reason: topReasonParts.join(" · "),
  };
}
