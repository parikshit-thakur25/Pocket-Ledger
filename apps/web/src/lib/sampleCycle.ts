import { addDaysISO } from '@/lib/money';
import type { DailySpending } from '@/lib/types';

/**
 * Single illustrative sample cycle shared across EVERY section of the landing page
 * so the 3D hero, breakdown, daily entry card, timeline, and dashboard preview
 * tell one consistent story.
 */
export function getSampleCycle() {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const startDate = addDaysISO(today, -9); // 17 Dec when today is 26 Dec
  const nextExpectedDate = addDaysISO(today, 10); // 5 Jan
  const availablePaise = 600_000; // ₹6,000
  const daysLeft = 10; // today + next 9 days (excludes nextExpectedDate)

  const dailySpending: DailySpending[] = [
    { id: 's1', cycleId: 'sample', spendingDate: addDaysISO(today, -9), amountPaise: 24_000, createdAt: '', updatedAt: '' },
    { id: 's2', cycleId: 'sample', spendingDate: addDaysISO(today, -8), amountPaise: 18_000, createdAt: '', updatedAt: '' },
    { id: 's3', cycleId: 'sample', spendingDate: addDaysISO(today, -7), amountPaise: 0, createdAt: '', updatedAt: '' },
    { id: 's4', cycleId: 'sample', spendingDate: addDaysISO(today, -6), amountPaise: 32_000, createdAt: '', updatedAt: '' },
    // day -5 (index 4) intentionally unrecorded
    { id: 's6', cycleId: 'sample', spendingDate: addDaysISO(today, -4), amountPaise: 21_000, createdAt: '', updatedAt: '' },
    { id: 's7', cycleId: 'sample', spendingDate: addDaysISO(today, -3), amountPaise: 29_000, createdAt: '', updatedAt: '' },
    { id: 's8', cycleId: 'sample', spendingDate: addDaysISO(today, -2), amountPaise: 15_000, createdAt: '', updatedAt: '' },
    { id: 's9', cycleId: 'sample', spendingDate: addDaysISO(today, -1), amountPaise: 21_000, createdAt: '', updatedAt: '' },
    { id: 's10', cycleId: 'sample', spendingDate: today, amountPaise: 20_000, createdAt: '', updatedAt: '' },
  ];

  const spentPaise = dailySpending.reduce((sum, item) => sum + item.amountPaise, 0); // ₹1,800
  const remainingPaise = availablePaise - spentPaise; // ₹4,200
  const spentTodayPaise = 20_000; // ₹200
  const todayBudgetPaise =
    Math.floor(Math.max(0, remainingPaise + spentTodayPaise) / daysLeft / 100) * 100; // ₹440
  const spentPct = Math.round((spentPaise / availablePaise) * 100); // 30%
  const remainingPct = 100 - spentPct; // 70%
  const averagePaise = Math.round(spentPaise / dailySpending.length); // ₹200

  return {
    today,
    startDate,
    nextExpectedDate,
    availablePaise,
    spentPaise,
    remainingPaise,
    spentTodayPaise,
    todayBudgetPaise,
    daysLeft,
    spentPct,
    remainingPct,
    averagePaise,
    dailySpending,
  };
}
