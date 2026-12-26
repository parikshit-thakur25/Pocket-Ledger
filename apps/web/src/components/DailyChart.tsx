import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDateDayMonth, formatPaiseToINR, listDatesInclusive } from '@/lib/money';
import type { DailySpending } from '@/lib/types';

interface ChartSlot {
  date: string;
  label: string;
  amountRupees: number;
  amountPaise: number | null; // null = unrecorded, 0 = recorded ₹0
}

export function DailySpendingChart({
  startDate,
  endDate,
  spending,
  height = 248,
}: {
  startDate: string;
  endDate: string;
  spending: DailySpending[];
  height?: number;
}) {
  const byDate = new Map(spending.map((s) => [s.spendingDate, s.amountPaise]));
  const dates = listDatesInclusive(startDate, endDate);

  const slots: ChartSlot[] = dates.map((date) => {
    const val = byDate.has(date) ? byDate.get(date)! : null;
    return {
      date,
      label: formatDateDayMonth(date),
      amountRupees: val !== null ? val / 100 : 0,
      amountPaise: val,
    };
  });

  const recordedSlots = slots.filter((s) => s.amountPaise !== null);
  const averageRupees =
    recordedSlots.length > 0
      ? recordedSlots.reduce((sum, s) => sum + s.amountRupees, 0) / recordedSlots.length
      : null;

  const maxRupees = Math.max(...slots.map((s) => s.amountRupees), averageRupees ?? 0, 0);
  const yMax = maxRupees > 0 ? Math.ceil((maxRupees * 1.18) / 100) * 100 : 500;
  const chartMinWidth = Math.max(320, slots.length * 42);

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto pb-1" role="region" aria-label="Daily spending bar chart">
        <div style={{ minWidth: `${chartMinWidth}px`, height: `${height}px` }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={slots} margin={{ top: 12, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="var(--text-muted)"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                interval={0}
              />
              <YAxis
                stroke="var(--text-muted)"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                domain={[0, yMax]}
                tickFormatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`}
              />
              <Tooltip
                cursor={{ fill: 'var(--surface-subtle)' }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const slot = payload[0].payload as ChartSlot;
                  return (
                    <div
                      className="px-3 py-2 rounded-control bg-card border border-line text-xs"
                      style={{ boxShadow: 'var(--shadow-dialog)' }}
                    >
                      <p className="font-medium text-primary">{slot.label}</p>
                      <p className="text-secondary tabular-nums mt-0.5">
                        {slot.amountPaise === null
                          ? 'Not recorded'
                          : slot.amountPaise === 0
                            ? '₹0 (spent nothing)'
                            : formatPaiseToINR(slot.amountPaise)}
                      </p>
                    </div>
                  );
                }}
              />
              {averageRupees !== null && averageRupees > 0 && (
                <ReferenceLine
                  y={averageRupees}
                  stroke="var(--chart-avg-line)"
                  strokeDasharray="4 4"
                  strokeWidth={1.25}
                />
              )}
              <Bar dataKey="amountRupees" radius={[6, 6, 0, 0]} maxBarSize={30}>
                {slots.map((slot) => (
                  <Cell
                    key={slot.date}
                    fill={
                      slot.amountPaise !== null && slot.amountPaise > 0
                        ? 'var(--chart-bar)'
                        : 'transparent'
                    }
                  />
                ))}
              </Bar>
              {/* Visible marker for days explicitly recorded as ₹0 */}
              {slots
                .filter((s) => s.amountPaise === 0)
                .map((s) => (
                  <ReferenceDot
                    key={s.date}
                    x={s.label}
                    y={0}
                    r={4}
                    fill="var(--zero-marker)"
                    stroke="var(--surface-card)"
                    strokeWidth={1.5}
                  />
                ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Compact chart legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--chart-bar)]" aria-hidden="true" />
          Spent
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[var(--zero-marker)]" aria-hidden="true" />
          Recorded ₹0
        </span>
        {averageRupees !== null && averageRupees > 0 && (
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <span
              className="w-3.5 border-t border-dashed border-[var(--chart-avg-line)]"
              aria-hidden="true"
            />
            Avg {formatPaiseToINR(Math.round(averageRupees * 100), true)}
          </span>
        )}
        <span>Blank slots are unrecorded days</span>
      </div>
    </div>
  );
}
