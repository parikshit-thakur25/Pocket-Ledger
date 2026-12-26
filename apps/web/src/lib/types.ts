export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface Cycle {
  id: string;
  startDate: string;
  nextExpectedDate: string;
  carriedForwardPaise: number;
  endDate: string | null;
  createdAt: string;
}

export interface CycleMetrics {
  availablePaise: number;
  spentPaise: number;
  remainingPaise: number;
  spentTodayPaise: number;
  daysLeft: number;
  todayBudgetPaise: number | null;
  leftTodayPaise: number | null;
  recordedDays: number;
  totalElapsedDays: number;
  averagePerRecordedDayPaise: number | null;
  expectedStatus: 'FUTURE' | 'TODAY' | 'OVERDUE';
  daysOverdue: number;
}

export interface MoneyReceipt {
  id: string;
  cycleId: string;
  amountPaise: number;
  receivedDate: string;
  createdAt: string;
}

export interface DailySpending {
  id: string;
  cycleId: string;
  spendingDate: string;
  amountPaise: number;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardResponse {
  today: string;
  activeCycle: Cycle | null;
  metrics: CycleMetrics | null;
  receipts: MoneyReceipt[];
  dailySpending: DailySpending[];
}

export interface PastCycleSummary extends Cycle {
  metrics: {
    availablePaise: number;
    spentPaise: number;
    remainingPaise: number;
    recordedDays: number;
    totalElapsedDays: number;
    averagePerRecordedDayPaise: number | null;
  };
}
