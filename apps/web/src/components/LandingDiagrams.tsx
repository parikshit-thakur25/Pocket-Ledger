import { Check } from 'lucide-react';
import { formatDateDayMonth, formatDateShort, formatPaiseToINR } from '@/lib/money';
import type { getSampleCycle } from '@/lib/sampleCycle';

type SampleCycle = ReturnType<typeof getSampleCycle>;

const ISO_DAYS: { day: number; height: number; kind: 'spent' | 'zero' | 'gap' | 'today' }[] = [
  { day: 1, height: 68, kind: 'spent' }, // ₹240
  { day: 2, height: 50, kind: 'spent' }, // ₹180
  { day: 3, height: 0, kind: 'zero' },   // ₹0
  { day: 4, height: 92, kind: 'spent' }, // ₹320
  { day: 5, height: 0, kind: 'gap' },    // unrecorded
  { day: 6, height: 60, kind: 'spent' }, // ₹210
  { day: 7, height: 84, kind: 'spent' }, // ₹290
  { day: 8, height: 42, kind: 'spent' }, // ₹150
  { day: 9, height: 60, kind: 'spent' }, // ₹210
  { day: 10, height: 56, kind: 'today' }, // ₹200 (today)
];

const ISO_COLS = 5;

function isoPoint(col: number, row: number, z = 0) {
  const originX = 280;
  const originY = 175;
  const tileW = 48;
  const tileH = 26;
  const x = originX + (col - row) * (tileW / 2);
  const y = originY + (col + row) * (tileH / 2) - z;
  return [x, y] as const;
}

function pts(coords: ReadonlyArray<readonly [number, number]>) {
  return coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

function diffDaysISO(startISO: string, endISO: string): number {
  const [sy, sm, sd] = startISO.split('-').map(Number);
  const [ey, em, ed] = endISO.split('-').map(Number);
  const s = Date.UTC(sy, sm - 1, sd);
  const e = Date.UTC(ey, em - 1, ed);
  return Math.round((e - s) / 86_400_000);
}

function IsoColumn({
  col,
  row,
  height,
  kind,
}: {
  col: number;
  row: number;
  height: number;
  kind: 'spent' | 'zero' | 'gap' | 'today' | 'future';
}) {
  const pad = 0.14;
  const c0 = col + pad;
  const c1 = col + 1 - pad;
  const r0 = row + pad;
  const r1 = row + 1 - pad;

  const basePts = [
    isoPoint(c0, r0, 0),
    isoPoint(c1, r0, 0),
    isoPoint(c1, r1, 0),
    isoPoint(c0, r1, 0),
  ];

  if (kind === 'future' || kind === 'gap') {
    return (
      <polygon
        points={pts(basePts)}
        fill="transparent"
        stroke="var(--border-hover)"
        strokeWidth="1.4"
        strokeDasharray={kind === 'gap' ? '3 3' : undefined}
        opacity={kind === 'future' ? 0.75 : 1}
      />
    );
  }

  if (kind === 'zero') {
    const [cx, cy] = isoPoint(col + 0.5, row + 0.5, 0);
    return (
      <g>
        <polygon
          points={pts(basePts)}
          fill="var(--surface-subtle)"
          stroke="var(--border-hover)"
          strokeWidth="1.3"
        />
        <ellipse cx={cx} cy={cy} rx="6.5" ry="3.6" fill="var(--text-secondary)" />
      </g>
    );
  }

  const topPts = [
    isoPoint(c0, r0, height),
    isoPoint(c1, r0, height),
    isoPoint(c1, r1, height),
    isoPoint(c0, r1, height),
  ];
  const leftFace = [
    isoPoint(c0, r1, height),
    isoPoint(c1, r1, height),
    isoPoint(c1, r1, 0),
    isoPoint(c0, r1, 0),
  ];
  const rightFace = [
    isoPoint(c1, r0, height),
    isoPoint(c1, r1, height),
    isoPoint(c1, r1, 0),
    isoPoint(c1, r0, 0),
  ];

  const isToday = kind === 'today';
  const topFill = isToday ? 'var(--accent-primary)' : 'var(--text-primary)';
  const leftFill = isToday ? 'var(--accent-primary)' : 'var(--text-secondary)';
  const rightFill = isToday ? 'var(--accent-primary-hover)' : 'var(--text-muted)';

  return (
    <g>
      <polygon points={pts(leftFace)} fill={leftFill} opacity={isToday ? 0.9 : 0.85} />
      <polygon points={pts(rightFace)} fill={rightFill} opacity={isToday ? 1 : 0.72} />
      <polygon points={pts(topPts)} fill={topFill} />
    </g>
  );
}

export function HeroImageFrame() {
  const cols = ISO_COLS;
  const rows = 4;
  const slabThickness = 15;
  const slabTop = [
    isoPoint(-0.25, -0.25, 0),
    isoPoint(cols + 0.25, -0.25, 0),
    isoPoint(cols + 0.25, rows + 0.25, 0),
    isoPoint(-0.25, rows + 0.25, 0),
  ];
  const slabLeft = [
    isoPoint(-0.25, rows + 0.25, 0),
    isoPoint(cols + 0.25, rows + 0.25, 0),
    isoPoint(cols + 0.25, rows + 0.25, -slabThickness),
    isoPoint(-0.25, rows + 0.25, -slabThickness),
  ];
  const slabRight = [
    isoPoint(cols + 0.25, -0.25, 0),
    isoPoint(cols + 0.25, rows + 0.25, 0),
    isoPoint(cols + 0.25, rows + 0.25, -slabThickness),
    isoPoint(cols + 0.25, -0.25, -slabThickness),
  ];

  const cells: { col: number; row: number; dayIdx: number }[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      cells.push({ col, row, dayIdx: row * cols + col });
    }
  }

  return (
    <figure className="w-full space-y-4">
      <div className="w-full aspect-[4/3] flex items-center justify-center">
        <svg
          viewBox="166 108 252 220"
          className="w-full h-full"
          role="img"
          aria-label="Structured 3D isometric pattern of a 20-day allowance cycle"
        >
          <polygon
            points={pts([
              isoPoint(-0.25, -0.25, -24),
              isoPoint(cols + 0.25, -0.25, -24),
              isoPoint(cols + 0.25, rows + 0.25, -24),
              isoPoint(-0.25, rows + 0.25, -24),
            ])}
            fill="var(--text-primary)"
            opacity="0.08"
          />

          <polygon points={pts(slabLeft)} fill="var(--surface-hover)" stroke="var(--border-hover)" strokeWidth="1.2" />
          <polygon points={pts(slabRight)} fill="var(--surface-subtle)" stroke="var(--border-hover)" strokeWidth="1.2" />
          <polygon points={pts(slabTop)} fill="var(--surface-subtle)" stroke="var(--border-hover)" strokeWidth="1.4" />

          {cells.map(({ col, row, dayIdx }) => {
            const d = ISO_DAYS[dayIdx];
            if (!d) {
              return <IsoColumn key={dayIdx} col={col} row={row} height={0} kind="future" />;
            }
            return <IsoColumn key={dayIdx} col={col} row={row} height={d.height} kind={d.kind} />;
          })}
        </svg>
      </div>

      <figcaption className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-secondary">
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-[3px] bg-primary" aria-hidden="true" />
          <b className="text-foreground font-semibold tabular-nums">8</b> spent days
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-[3px] bg-accent" aria-hidden="true" />
          <b className="text-foreground font-semibold">Today</b>
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-secondary" aria-hidden="true" />
          Recorded ₹0
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-[3px] border border-line-hover" aria-hidden="true" />
          <b className="text-foreground font-semibold tabular-nums">10</b> days left
        </span>
      </figcaption>
    </figure>
  );
}

/**
 * Unboxed quick-entry visual merged with the background using clean hairlines.
 */
export function DailyEntryVisual({ sample }: { sample: SampleCycle }) {
  return (
    <div className="border-t border-b border-border py-6 space-y-5">
      <div className="flex items-center justify-between gap-2 text-xs text-secondary">
        <span>Record spending</span>
        <span className="tabular-nums text-muted-foreground">Same sample cycle</span>
      </div>

      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">Total spent this day</p>
        <p className="pl-display text-3xl sm:text-4xl font-semibold text-foreground tabular-nums">
          {formatPaiseToINR(sample.spentTodayPaise)}
        </p>
      </div>

      <div className="pt-4 space-y-2.5 border-t border-border">
        <div className="flex items-center justify-between text-xs text-secondary">
          <span>Date</span>
          <span className="tabular-nums text-foreground">{formatDateShort(sample.today)}</span>
        </div>
        <div className="flex items-center justify-between text-xs text-secondary">
          <span>Action</span>
          <span>Enter saves, or tap Spent nothing</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <span className="inline-flex items-center px-4 h-10 rounded-control text-xs font-semibold bg-accent text-white">
          Save total
        </span>
        <span className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-control text-xs font-medium bg-subtle border border-border text-foreground">
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
          Spent nothing (₹0)
        </span>
      </div>
    </div>
  );
}

/**
 * Unboxed prepgap-style numbered hairline rows explaining how PocketLedger works
 * step by step using the same unified sample cycle.
 */
export function AllowanceFlowDiagram({ sample }: { sample: SampleCycle }) {
  const leftTodayPaise = sample.todayBudgetPaise - sample.spentTodayPaise;
  const startOfTodayPaise = sample.remainingPaise + sample.spentTodayPaise;
  const elapsedDays = 30 - sample.daysLeft;
  const currentDay = elapsedDays + 1;
  const rows = [
    {
      rank: '1',
      label: 'Add your allowance',
      sub: 'Set your allowance for a 30-day cycle (plus any carried balance).',
      value: formatPaiseToINR(sample.availablePaise),
    },
    {
      rank: '2',
      label: 'Record daily totals',
      sub: `Save one total per day across Days 1–${elapsedDays} — no categories or receipts.`,
      value: `− ${formatPaiseToINR(sample.spentPaise)}`,
    },
    {
      rank: '3',
      label: 'Know your real balance',
      sub: `See what is left right now on Day ${currentDay}, even if spending goes negative.`,
      value: formatPaiseToINR(sample.remainingPaise),
    },
    {
      rank: '4',
      label: 'Get today’s safe pace',
      sub: `Divides start-of-day funds (${formatPaiseToINR(startOfTodayPaise)}) across the ${sample.daysLeft} days left (Days ${currentDay}–30).`,
      value: formatPaiseToINR(sample.todayBudgetPaise, true),
    },
  ];

  return (
    <div className="space-y-3">
      <p className="text-xs font-semibold text-secondary">How it works (30-day example)</p>
      <ol className="border-t border-line-hover">
        {rows.map((row) => (
          <li
            key={row.rank}
            className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-baseline gap-4 py-4 border-b border-border"
          >
            <span
              className={`text-xl font-semibold tabular-nums leading-none ${
                row.rank === '1' ? 'text-foreground' : 'text-muted-foreground'
              }`}
            >
              {row.rank}
            </span>
            <div className="min-w-0">
              <p className="text-base font-medium text-foreground">{row.label}</p>
              <p className="text-sm text-muted-foreground mt-1 leading-snug">{row.sub}</p>
            </div>
            <span className="text-base font-semibold text-foreground tabular-nums">
              {row.value}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-sm text-secondary leading-relaxed pt-1">
        After spending {formatPaiseToINR(sample.spentTodayPaise)} today, you have{' '}
        <span className="text-foreground font-medium tabular-nums">
          {formatPaiseToINR(leftTodayPaise, true)}
        </span>{' '}
        left for Day {currentDay} — and on Day {currentDay + 1}, the daily pace recalculates
        across the remaining {sample.daysLeft - 1} days.
      </p>
    </div>
  );
}

/**
 * Illustrative cycle timeline showing how an allowance period progresses.
 */
export function CycleTimelineDiagram({ sample }: { sample: SampleCycle }) {
  const receivedDate = sample.startDate;
  const nextExpectedDate = sample.nextExpectedDate;

  const elapsedDays = Math.max(0, diffDaysISO(receivedDate, sample.today));
  const remainingDays = Math.max(1, diffDaysISO(sample.today, nextExpectedDate));
  const totalDays = elapsedDays + remainingDays;
  const elapsedPct = Math.min(88, Math.max(6, Math.round((elapsedDays / totalDays) * 100)));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-border">
        <div>
          <p className="text-sm font-semibold text-foreground tabular-nums">
            {totalDays}-day allowance cycle ({formatPaiseToINR(sample.availablePaise)})
          </p>
          <p className="text-xs text-secondary mt-0.5 tabular-nums">
            {elapsedDays} day{elapsedDays === 1 ? '' : 's'} elapsed, {remainingDays} days left
          </p>
        </div>
        <span className="text-xs font-medium text-secondary">Example</span>
      </div>

      {/* High-contrast progress track */}
      <div className="h-2.5 w-full rounded-full overflow-hidden flex" style={{ backgroundColor: 'var(--border-default)' }}>
        <div
          className="h-full pl-transition"
          style={{ width: `${elapsedPct}%`, backgroundColor: 'var(--text-primary)' }}
        />
        <div
          className="h-full flex-1"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        />
      </div>

      <div className="grid grid-cols-3 gap-3 text-xs">
        <div>
          <p className="font-semibold text-foreground tabular-nums">{formatDateDayMonth(receivedDate)}</p>
          <p className="text-secondary mt-0.5">Money received</p>
        </div>
        <div className="text-center">
          <p className="font-semibold text-accent tabular-nums">{formatDateDayMonth(sample.today)}</p>
          <p className="text-secondary mt-0.5">Today</p>
        </div>
        <div className="text-right">
          <p className="font-semibold text-foreground tabular-nums">{formatDateDayMonth(nextExpectedDate)}</p>
          <p className="text-secondary mt-0.5">Next allowance</p>
        </div>
      </div>

      <p className="text-sm text-secondary pt-3 border-t border-border">
        Closed cycles stay read-only so carried-forward balances never drift.
      </p>
    </div>
  );
}
