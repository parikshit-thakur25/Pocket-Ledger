import { diffDaysISO } from '../lib/clock.js';

export const MAX_ENTRY_PAISE = 100_000_000; // ₹10,00,000

export interface ReceiptInput {
  amountPaise: number;
}

export interface SpendingInput {
  spendingDate: string; // YYYY-MM-DD
  amountPaise: number;
}

export interface CycleMetrics {
  availablePaise: number;
  spentPaise: number;
  remainingPaise: number; // may be negative — never clamped
  spentTodayPaise: number;
  daysLeft: number; // D = nextExpectedDate - today (counts today, excludes nextExpectedDate)
  todayBudgetPaise: number | null; // floored to whole rupees (multiple of 100 paise) when D > 0, else null
  leftTodayPaise: number | null; // todayBudgetPaise - spentTodayPaise when D > 0, else null
  recordedDays: number;
  totalElapsedDays: number; // M = cycle start through reference date inclusive
  averagePerRecordedDayPaise: number | null; // null when recordedDays === 0
  expectedStatus: 'FUTURE' | 'TODAY' | 'OVERDUE';
  daysOverdue: number;
}

/**
 * Floors paise down to whole rupees (nearest lower multiple of 100 paise).
 */
export function floorPaiseToWholeRupee(paise: number): number {
  return Math.floor(paise / 100) * 100;
}

/**
 * Pure calculation engine for an active (or closed) PocketLedger cycle.
 *
 * Rules:
 * - available = carriedForward + sum(receipts)
 * - spent = sum(spending)
 * - remaining = available - spent (may be negative, never clamped)
 * - D = nextExpectedDate - today (calendar days)
 * - When D > 0:
 *     todayBudget = floor(max(0, remaining + spentToday) / D) -> floored to whole rupees for display
 *     leftToday = todayBudget - spentToday
 * - When D <= 0: todayBudget and leftToday are null
 * - average = spent / recordedDays (null when recordedDays === 0)
 */
export function calculateCycleMetrics(params: {
  startDate: string;
  nextExpectedDate: string;
  carriedForwardPaise: number;
  receipts: ReceiptInput[];
  spending: SpendingInput[];
  today: string;
  endDate?: string | null;
}): CycleMetrics {
  const { startDate, nextExpectedDate, carriedForwardPaise, receipts, spending, today, endDate } = params;

  const receiptSum = receipts.reduce((sum, r) => sum + r.amountPaise, 0);
  const availablePaise = carriedForwardPaise + receiptSum;
  const spentPaise = spending.reduce((sum, s) => sum + s.amountPaise, 0);
  const remainingPaise = availablePaise - spentPaise;

  const todayRecord = spending.find((s) => s.spendingDate === today);
  const spentTodayPaise = todayRecord ? todayRecord.amountPaise : 0;

  const daysLeft = diffDaysISO(today, nextExpectedDate);

  let todayBudgetPaise: number | null = null;
  let leftTodayPaise: number | null = null;
  let expectedStatus: 'FUTURE' | 'TODAY' | 'OVERDUE' = 'FUTURE';
  let daysOverdue = 0;

  if (daysLeft > 0) {
    const rawDaily = Math.floor(Math.max(0, remainingPaise + spentTodayPaise) / daysLeft);
    todayBudgetPaise = floorPaiseToWholeRupee(rawDaily);
    leftTodayPaise = todayBudgetPaise - spentTodayPaise;
    expectedStatus = 'FUTURE';
  } else if (daysLeft === 0) {
    expectedStatus = 'TODAY';
  } else {
    expectedStatus = 'OVERDUE';
    daysOverdue = Math.abs(daysLeft);
  }

  const refEnd = endDate ?? today;
  const totalElapsedDays = Math.max(0, diffDaysISO(startDate, refEnd) + 1);
  const recordedDays = spending.length;
  const averagePerRecordedDayPaise =
    recordedDays > 0 ? Math.round(spentPaise / recordedDays) : null;

  return {
    availablePaise,
    spentPaise,
    remainingPaise,
    spentTodayPaise,
    daysLeft,
    todayBudgetPaise,
    leftTodayPaise,
    recordedDays,
    totalElapsedDays,
    averagePerRecordedDayPaise,
    expectedStatus,
    daysOverdue,
  };
}
