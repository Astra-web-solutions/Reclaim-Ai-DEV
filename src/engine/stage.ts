import type { Stage } from "./types";

/**
 * Classifies escalation stage (0..4):
 * - 0: Not due (0 days overdue)
 * - 1: 1..15d overdue -> Gentle reminder
 * - 2: 16..45d overdue -> Firm reminder
 * - 3: 46..90d overdue -> Final notice (interest + 43B(h) flag)
 * - 4: 91+d overdue OR buyer unresponsive on any overdue invoice -> Pre-MSEFC notice
 */
export function classifyStage(maxDaysOverdue: number, unresponsive: boolean = false): Stage {
  if (maxDaysOverdue <= 0) return 0;
  if (unresponsive) return 4;
  if (maxDaysOverdue <= 15) return 1;
  if (maxDaysOverdue <= 45) return 2;
  if (maxDaysOverdue <= 90) return 3;
  return 4;
}
