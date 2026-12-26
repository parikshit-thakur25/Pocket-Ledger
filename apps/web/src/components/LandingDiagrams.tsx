import { ArrowDown, ArrowRight, Calendar, Check, Divide, Minus, TrendingDown } from 'lucide-react';
import { formatPaiseToINR } from '@/lib/money';

const HERO_BARS = [
  { day: 'M', pct: 58, zero: false },
  { day: 'T', pct: 42, zero: false },
  { day: 'W', pct: 0, zero: true },
  { day: 'T', pct: 86, zero: false },
  { day: 'F', pct: 52, zero: false },
  { day: 'S', pct: 74, zero: false },
  { day: 'S', pct: 48, zero: false },
];

export function HeroLedgerVisual() {
  return (
    <div
      className="relative w-full max-w-md lg:max-w-none mx-auto"
      role="img"
      aria-label="Illustration of PocketLedger balance card showing ₹4,200 remaining, daily spending bars, and ₹440 daily pace estimate"
    >
      {/* Subtle hairline backdrop grid card */}
      <div className="rounded-panel border border-line bg-subtle/50 p-4 sm:p-6 space-y-4">
        {/* Top floating strip */}
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 rounded-control bg-card border border-line px-3 py-1.5 text-xs">
            <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
            <span className="text-secondary">Allowance received</span>
            <span className="font-semibold text-primary tabular-nums">₹6,000</span>
          </div>
          <span className="text-xs text-muted tabular-nums">10 days left</span>
        </div>

        {/* Main ledger snapshot card */}
        <div className="pl-card rounded-panel p-5 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs text-secondary">Available balance</p>
              <p className="text-3xl sm:text-4xl font-semibold text-primary tabular-nums tracking-tight leading-none">
                ₹4,200
              </p>
            </div>
            <div className="rounded-control bg-[var(--accent-soft)] border border-accent/20 px-2.5 py-1 text-right">
              <p className="text-[11px] text-secondary">Daily pace</p>
              <p className="text-sm font-semibold text-accent tabular-nums">₹440</p>
            </div>
          </div>

          {/* Sleek mini bar chart */}
          <div className="space-y-2 pt-2 border-t border-line">
            <div className="flex items-end justify-between gap-2 h-24 pt-2">
              {HERO_BARS.map((bar, idx) => (
                <div key={`${bar.day}-${idx}`} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  {bar.zero ? (
                    <span
                      className="h-2 w-2 rounded-full mb-0.5"
                      style={{ backgroundColor: 'var(--zero-marker)' }}
                    />
                  ) : (
                    <div
                      className="w-full max-w-[28px] rounded-t-[4px] bg-accent"
                      style={{
                        height: `${bar.pct}%`,
                        opacity: idx === HERO_BARS.length - 1 ? 1 : 0.72,
                      }}
                    />
                  )}
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2">
              {HERO_BARS.map((bar, idx) => (
                <span
                  key={`label-${bar.day}-${idx}`}
                  className="flex-1 text-center text-[11px] text-muted tabular-nums"
                >
                  {bar.day}
                </span>
              ))}
            </div>
          </div>

          {/* Footer status row */}
          <div className="flex items-center justify-between pt-3 border-t border-line text-xs">
            <span className="inline-flex items-center gap-1.5 text-secondary">
              <TrendingDown className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
              Spent ₹1,800 so far
            </span>
            <span className="font-medium text-primary tabular-nums">70% left</span>
          </div>
        </div>

        {/* Bottom mini ledger strip */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-component bg-card border border-line px-3.5 py-2.5 flex items-center justify-between">
            <span className="text-muted">Sample preview</span>
            <span className="font-medium text-primary tabular-nums">INR</span>
          </div>
          <div className="rounded-component bg-card border border-line px-3.5 py-2.5 flex items-center justify-between">
            <span className="text-muted">Next expected</span>
            <span className="font-medium text-primary tabular-nums">20 Dec</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AllowanceFlowDiagram() {
  const nodes = [
    {
      label: 'Total funds',
      value: formatPaiseToINR(600000),
      sub: 'Receipts + carried',
      highlight: false,
    },
    {
      label: 'Total spent',
      value: formatPaiseToINR(180000),
      sub: 'Sum of daily entries',
      highlight: false,
    },
    {
      label: 'Remaining',
      value: formatPaiseToINR(420000),
      sub: 'Never clamped',
      highlight: true,
    },
    {
      label: 'Daily pace (est.)',
      value: formatPaiseToINR(44000, true),
      sub: 'Across 10 days left',
      highlight: true,
    },
  ];

  const operators = [Minus, ArrowRight, Divide];

  return (
    <div
      className="pl-card rounded-panel p-5 sm:p-6 space-y-5"
      role="img"
      aria-label="Allowance calculation flow diagram showing Total funds minus Total spent equals Remaining, divided by Days left for Daily pace estimate"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-primary">How every number is calculated</h3>
          <p className="text-xs text-muted mt-0.5">
            Derived live from your records using integer paise — never floating-point guesswork
          </p>
        </div>
        <span className="text-xs text-muted bg-subtle border border-line px-2.5 py-1 rounded-control">
          Illustrative example
        </span>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        {nodes.map((node, index) => {
          const Operator = operators[index];
          return (
            <div key={node.label} className="contents">
              <div
                className={`flex-1 min-w-0 rounded-component border p-4 space-y-1 pl-transition ${
                  node.highlight
                    ? 'bg-[var(--accent-soft)] border-accent/30'
                    : 'bg-base border-line'
                }`}
              >
                <p className="text-xs text-secondary">{node.label}</p>
                <p
                  className={`text-xl font-semibold tabular-nums ${
                    node.highlight ? 'text-accent' : 'text-primary'
                  }`}
                >
                  {node.value}
                </p>
                <p className="text-xs text-muted">{node.sub}</p>
              </div>

              {index < nodes.length - 1 && Operator && (
                <div className="flex items-center justify-center shrink-0 text-muted">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-subtle border border-line">
                    {index === 1 ? (
                      <>
                        <ArrowRight className="w-3.5 h-3.5 hidden lg:block" aria-hidden="true" />
                        <ArrowDown className="w-3.5 h-3.5 lg:hidden" aria-hidden="true" />
                      </>
                    ) : (
                      <Operator className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-xs text-muted pt-1 border-t border-line">
        Example assumes ₹200 spent today with 10 days left: today&apos;s pace adds back today&apos;s
        entry before dividing so today is not counted twice.
      </p>
    </div>
  );
}

export function CycleTimelineDiagram() {
  return (
    <div
      className="pl-card rounded-panel p-5 sm:p-6 space-y-5"
      role="img"
      aria-label="Allowance cycle timeline from start date through today to next expected allowance date"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-primary">One allowance cycle at a time</h3>
          <p className="text-xs text-muted mt-0.5">
            Past cycles lock automatically so carried-forward balances never drift
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs text-secondary">
          <Calendar className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
          Asia/Kolkata dates
        </span>
      </div>

      {/* Visual Track */}
      <div className="space-y-3 pt-1">
        <div className="relative h-3 rounded-full bg-subtle overflow-hidden flex">
          <div className="h-full w-[48%]" style={{ backgroundColor: 'var(--zero-marker)' }} />
          <div className="h-full w-[52%] bg-accent" />
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="space-y-0.5">
            <p className="font-medium text-primary tabular-nums">1 Dec</p>
            <p className="text-muted">Cycle starts</p>
          </div>
          <div className="space-y-0.5 text-center">
            <p className="font-medium text-accent tabular-nums">10 Dec (Today)</p>
            <p className="text-muted">Elapsed vs remaining</p>
          </div>
          <div className="space-y-0.5 text-right">
            <p className="font-medium text-primary tabular-nums">20 Dec</p>
            <p className="text-muted">Next expected</p>
          </div>
        </div>
      </div>

      {/* Closed -> New cycle handoff strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
        <div className="rounded-component bg-base border border-line p-3.5 flex items-center justify-between gap-2 text-xs">
          <div>
            <p className="font-medium text-primary">Recorded days</p>
            <p className="text-muted mt-0.5">Spent amount or ₹0 marker</p>
          </div>
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-subtle text-secondary shrink-0">
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
        </div>
        <div className="rounded-component bg-base border border-line p-3.5 flex items-center justify-between gap-2 text-xs">
          <div>
            <p className="font-medium text-primary">New cycle rollover</p>
            <p className="text-muted mt-0.5">Optional surplus or deficit carry</p>
          </div>
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent-soft)] text-accent shrink-0">
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </div>
  );
}

export function StepVisual({ step }: { step: 'allowance' | 'spending' | 'pace' }) {
  if (step === 'allowance') {
    return (
      <div className="rounded-component bg-base border border-line p-3.5 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-muted">Received</span>
          <span className="font-semibold text-primary tabular-nums">₹6,000</span>
        </div>
        <div className="h-px bg-line" />
        <div className="flex items-center justify-between">
          <span className="text-muted">Next expected</span>
          <span className="text-secondary tabular-nums">20 Dec</span>
        </div>
      </div>
    );
  }

  if (step === 'spending') {
    return (
      <div className="rounded-component bg-base border border-line p-3.5 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-muted">Total spent today</span>
          <span className="font-semibold text-primary tabular-nums">₹240</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded-control bg-subtle border border-line text-secondary">
            Today
          </span>
          <span className="px-2 py-0.5 rounded-control bg-subtle border border-line text-muted">
            Spent nothing
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-component bg-base border border-line p-3.5 space-y-2.5 text-xs">
      <div className="flex items-center justify-between">
        <span className="text-muted">Suggested per day</span>
        <span className="font-semibold text-accent tabular-nums">₹440</span>
      </div>
      <div className="h-2 rounded-full bg-subtle overflow-hidden">
        <div className="h-full w-[45%] rounded-full bg-accent" />
      </div>
    </div>
  );
}
