import { describe, expect, it } from 'vitest';
import { addDaysISO, diffDaysISO, getTodayISTString, listDatesInclusive } from '../src/lib/clock.js';
import { calculateCycleMetrics, floorPaiseToWholeRupee } from '../src/services/calculations.js';

describe('calculateCycleMetrics', () => {
  it('matches spec example: D=10, ₹200 spent today, ₹4,200 remaining -> ₹440 budget, ₹240 left today', () => {
    const metrics = calculateCycleMetrics({
      startDate: '2026-12-01',
      nextExpectedDate: '2026-12-20',
      carriedForwardPaise: 0,
      receipts: [{ amountPaise: 500000 }], // ₹5,000
      spending: [
        { spendingDate: '2026-12-05', amountPaise: 60000 }, // ₹600
        { spendingDate: '2026-12-10', amountPaise: 20000 }, // ₹200 today
      ],
      today: '2026-12-10',
    });

    expect(metrics.availablePaise).toBe(500000);
    expect(metrics.spentPaise).toBe(80000);
    expect(metrics.remainingPaise).toBe(420000); // ₹4,200
    expect(metrics.daysLeft).toBe(10);
    expect(metrics.todayBudgetPaise).toBe(44000); // ₹440
    expect(metrics.leftTodayPaise).toBe(24000); // ₹240
    expect(metrics.recordedDays).toBe(2);
    expect(metrics.totalElapsedDays).toBe(10);
    expect(metrics.averagePerRecordedDayPaise).toBe(40000); // ₹400
    expect(metrics.expectedStatus).toBe('FUTURE');
  });

  it('floors daily budget to whole rupees', () => {
    expect(floorPaiseToWholeRupee(44999)).toBe(44900);
    expect(floorPaiseToWholeRupee(100)).toBe(100);
    expect(floorPaiseToWholeRupee(99)).toBe(0);
  });

  it('handles D = 1 (last day before next allowance)', () => {
    const metrics = calculateCycleMetrics({
      startDate: '2026-12-01',
      nextExpectedDate: '2026-12-11',
      carriedForwardPaise: 0,
      receipts: [{ amountPaise: 100000 }],
      spending: [{ spendingDate: '2026-12-10', amountPaise: 25000 }],
      today: '2026-12-10',
    });
    expect(metrics.daysLeft).toBe(1);
    expect(metrics.todayBudgetPaise).toBe(100000);
    expect(metrics.leftTodayPaise).toBe(75000);
  });

  it('handles D = 0 (expected today) and D < 0 (overdue) with no daily figure', () => {
    const todayDue = calculateCycleMetrics({
      startDate: '2026-12-01',
      nextExpectedDate: '2026-12-10',
      carriedForwardPaise: 0,
      receipts: [{ amountPaise: 100000 }],
      spending: [],
      today: '2026-12-10',
    });
    expect(todayDue.daysLeft).toBe(0);
    expect(todayDue.todayBudgetPaise).toBeNull();
    expect(todayDue.leftTodayPaise).toBeNull();
    expect(todayDue.expectedStatus).toBe('TODAY');

    const overdue = calculateCycleMetrics({
      startDate: '2026-12-01',
      nextExpectedDate: '2026-12-07',
      carriedForwardPaise: 0,
      receipts: [{ amountPaise: 100000 }],
      spending: [],
      today: '2026-12-10',
    });
    expect(overdue.daysLeft).toBe(-3);
    expect(overdue.expectedStatus).toBe('OVERDUE');
    expect(overdue.daysOverdue).toBe(3);
    expect(overdue.todayBudgetPaise).toBeNull();
  });

  it('never clamps remaining on overspending and sets daily budget to ₹0', () => {
    const metrics = calculateCycleMetrics({
      startDate: '2026-12-01',
      nextExpectedDate: '2026-12-15',
      carriedForwardPaise: 0,
      receipts: [{ amountPaise: 100000 }],
      spending: [{ spendingDate: '2026-12-02', amountPaise: 135000 }],
      today: '2026-12-10',
    });
    expect(metrics.remainingPaise).toBe(-35000);
    expect(metrics.todayBudgetPaise).toBe(0);
    expect(metrics.leftTodayPaise).toBe(0);
  });

  it('counts recorded ₹0 as a recorded day and ignores missing days in average', () => {
    const metrics = calculateCycleMetrics({
      startDate: '2026-12-01',
      nextExpectedDate: '2026-12-20',
      carriedForwardPaise: 0,
      receipts: [{ amountPaise: 500000 }],
      spending: [
        { spendingDate: '2026-12-01', amountPaise: 20000 },
        { spendingDate: '2026-12-02', amountPaise: 0 }, // recorded ₹0
      ],
      today: '2026-12-05',
    });
    expect(metrics.recordedDays).toBe(2);
    expect(metrics.totalElapsedDays).toBe(5);
    expect(metrics.averagePerRecordedDayPaise).toBe(10000); // ₹200 / 2 = ₹100
  });
});

describe('Asia/Kolkata dates and boundaries', () => {
  it('computes today in Asia/Kolkata across UTC midnight', () => {
    // 2026-12-25T18:30:00Z === 2026-12-26T00:00:00+05:30 (IST)
    const justMidnightIST = () => new Date('2026-12-25T18:30:00.000Z');
    expect(getTodayISTString(justMidnightIST)).toBe('2026-12-26');

    const beforeMidnightIST = () => new Date('2026-12-25T18:29:59.000Z');
    expect(getTodayISTString(beforeMidnightIST)).toBe('2026-12-25');
  });

  it('handles month, year, and leap day boundaries accurately', () => {
    expect(addDaysISO('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDaysISO('2024-02-29', 1)).toBe('2024-03-01');
    expect(addDaysISO('2026-12-31', 1)).toBe('2027-01-01');
    expect(diffDaysISO('2024-02-28', '2024-03-01')).toBe(2);
    expect(listDatesInclusive('2024-02-28', '2024-03-01')).toEqual([
      '2024-02-28',
      '2024-02-29',
      '2024-03-01',
    ]);
  });
});
