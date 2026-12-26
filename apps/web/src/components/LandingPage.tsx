import React from 'react';
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  Clock,
  Moon,
  PlusCircle,
  Sun,
  Wallet,
} from 'lucide-react';
import { DailySpendingChart } from '@/components/DailyChart';
import {
  AllowanceFlowDiagram,
  CycleTimelineDiagram,
  HeroLedgerVisual,
  StepVisual,
} from '@/components/LandingDiagrams';
import { BrandMark, Button, Progress, Tooltip } from '@/components/ui';
import { formatDateShort, formatPaiseToINR } from '@/lib/money';
import type { DailySpending } from '@/lib/types';

// Clearly labelled illustrative sample records for the public landing page preview only.
const SAMPLE_START = '2026-12-01';
const SAMPLE_END = '2026-12-10';
const SAMPLE_AVAILABLE_PAISE = 600000; // ₹6,000
const SAMPLE_DAYS_LEFT = 10;
const SAMPLE_SPENDING: DailySpending[] = [
  { id: 's1', cycleId: 'sample', spendingDate: '2026-12-01', amountPaise: 24000, createdAt: '', updatedAt: '' },
  { id: 's2', cycleId: 'sample', spendingDate: '2026-12-02', amountPaise: 18000, createdAt: '', updatedAt: '' },
  { id: 's3', cycleId: 'sample', spendingDate: '2026-12-03', amountPaise: 0, createdAt: '', updatedAt: '' },
  { id: 's4', cycleId: 'sample', spendingDate: '2026-12-04', amountPaise: 32000, createdAt: '', updatedAt: '' },
  { id: 's6', cycleId: 'sample', spendingDate: '2026-12-06', amountPaise: 21000, createdAt: '', updatedAt: '' },
  { id: 's7', cycleId: 'sample', spendingDate: '2026-12-07', amountPaise: 29000, createdAt: '', updatedAt: '' },
  { id: 's8', cycleId: 'sample', spendingDate: '2026-12-08', amountPaise: 15000, createdAt: '', updatedAt: '' },
  { id: 's9', cycleId: 'sample', spendingDate: '2026-12-09', amountPaise: 21000, createdAt: '', updatedAt: '' },
  { id: 's10', cycleId: 'sample', spendingDate: '2026-12-10', amountPaise: 20000, createdAt: '', updatedAt: '' },
];

const SAMPLE_SPENT_PAISE = SAMPLE_SPENDING.reduce((sum, item) => sum + item.amountPaise, 0);
const SAMPLE_REMAINING_PAISE = SAMPLE_AVAILABLE_PAISE - SAMPLE_SPENT_PAISE;
const SAMPLE_SPENT_TODAY_PAISE = 20000;
const SAMPLE_TODAY_BUDGET_PAISE =
  Math.floor(Math.max(0, SAMPLE_REMAINING_PAISE + SAMPLE_SPENT_TODAY_PAISE) / SAMPLE_DAYS_LEFT / 100) * 100;
const SAMPLE_PROGRESS_PCT = Math.round((SAMPLE_SPENT_PAISE / SAMPLE_AVAILABLE_PAISE) * 100);

const STEPS: {
  number: string;
  title: string;
  description: string;
  kind: 'allowance' | 'spending' | 'pace';
  icon: typeof Wallet;
}[] = [
    {
      number: '01',
      title: 'Add your allowance',
      description:
        'Enter the amount of money you received and the expected date of your next allowance.',
      kind: 'allowance',
      icon: Wallet,
    },
    {
      number: '02',
      title: 'Record daily spending',
      description:
        'Enter how much money you spent each day. No categories, item descriptions or complicated expense forms.',
      kind: 'spending',
      icon: PlusCircle,
    },
    {
      number: '03',
      title: 'Make your money last',
      description:
        'Automatically see your remaining balance and suggested amount available per day.',
      kind: 'pace',
      icon: CalendarClock,
    },
  ];

const BENEFITS = [
  {
    title: 'Know your available balance',
    description: 'See what is actually left after every daily entry.',
    icon: Wallet,
  },
  {
    title: 'Plan until your next allowance',
    description: 'Check how many days remain and an estimated daily pace.',
    icon: CalendarClock,
  },
  {
    title: 'Record spending in seconds',
    description: 'Pick the date and enter the day total straight from your phone.',
    icon: PlusCircle,
  },
  {
    title: 'One simple spending graph',
    description: 'Spot heavy days, zero-spend days and unrecorded gaps at a glance.',
    icon: BarChart3,
  },
];

export function LandingPage({
  theme,
  onToggleTheme,
  isAuthenticated,
  onOpenAuth,
  onOpenDashboard,
}: {
  theme: 'dark' | 'light';
  onToggleTheme: (e?: React.MouseEvent<HTMLButtonElement>) => void;
  isAuthenticated: boolean;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onOpenDashboard: () => void;
}) {
  return (
    <div className="min-h-screen bg-base text-primary flex flex-col">
      {/* Section 1 — Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-line bg-card/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-2.5 min-w-0">
            <BrandMark />
            <span className="text-base font-semibold text-primary truncate">PocketLedger</span>
          </a>

          <nav aria-label="Primary" className="flex items-center gap-2 shrink-0">
            <a
              href="#how-it-works"
              className="hidden sm:inline-flex h-9 items-center px-3 rounded-control text-sm text-secondary hover:text-primary hover:bg-subtle pl-transition"
            >
              How it works
            </a>
            <a
              href="#preview"
              className="hidden sm:inline-flex h-9 items-center px-3 rounded-control text-sm text-secondary hover:text-primary hover:bg-subtle pl-transition"
            >
              Preview
            </a>
            <Tooltip content={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                className="h-9 w-9 rounded-control flex items-center justify-center text-secondary hover:text-primary hover:bg-subtle pl-transition"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </Tooltip>
            {isAuthenticated ? (
              <Button size="sm" onClick={onOpenDashboard}>
                Open Dashboard
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => onOpenAuth('login')}>
                  Log In
                </Button>
                <Button size="sm" onClick={() => onOpenAuth('register')}>
                  Get Started
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Section 2 — Split Hero with Editorial Ledger Visual */}
        <section className="relative overflow-x-clip border-b border-line">
          <div className="pl-hero-grid opacity-45 pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-16 sm:pt-20 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-4">
                <h1 className="text-4xl sm:text-5xl font-semibold text-primary tracking-tight leading-[1.08]">
                  Make your pocket money last
                </h1>
                <p className="text-base sm:text-lg text-secondary leading-relaxed max-w-xl">
                  Track your daily spending, know exactly how much money you have left, and plan
                  your allowance until the next time you receive money.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  size="lg"
                  onClick={isAuthenticated ? onOpenDashboard : () => onOpenAuth('register')}
                >
                  {isAuthenticated ? 'Open Dashboard' : 'Get Started'}
                  <ArrowRight className="w-4 h-4" />
                </Button>
                <a
                  href="#how-it-works"
                  className="inline-flex h-11 items-center justify-center px-5 rounded-control text-sm font-medium bg-card text-primary border border-line hover:border-line-hover pl-transition"
                >
                  See How It Works
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-muted border-t border-line">
                <span>Built for Indian college students</span>
                <span>INR (₹) &amp; Asia/Kolkata</span>
                <span>No bank or UPI linking</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <HeroLedgerVisual />
            </div>
          </div>
          </div>
        </section>

        {/* Section 3 — Visual Calculation & Cycle Diagrams */}
        <section
          aria-label="How PocketLedger calculates your allowance"
          className="border-t border-line bg-card/30 py-16 sm:py-20"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-semibold text-primary tracking-tight">
                Simple math you can verify
              </h2>
              <p className="text-sm sm:text-base text-secondary">
                No hidden categories or black-box scores. Every figure comes straight from the
                money you received and the totals you entered.
              </p>
            </div>

            <div className="space-y-4">
              <AllowanceFlowDiagram />
              <CycleTimelineDiagram />
            </div>
          </div>
        </section>

        {/* Section 4 — Modern Bento Product Preview (mirrors real dashboard) */}
        <section
          id="preview"
          aria-label="Product preview"
          className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-4"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-2xl sm:text-3xl font-semibold text-primary tracking-tight">
                One quiet workspace
              </h2>
              <p className="text-sm text-secondary">
                Everything you need sits on a single page — no sidebar, no clutter.
              </p>
            </div>
            <span className="text-xs text-muted bg-subtle border border-line px-2.5 py-1 rounded-control">
              Illustrative sample data — not a real account
            </span>
          </div>

          <div className="space-y-4">
            {/* Top Bento Row */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div className="lg:col-span-7 pl-card rounded-panel p-5 sm:p-6 flex flex-col justify-between gap-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-secondary">Available balance</p>
                    <p className="text-3xl sm:text-4xl font-semibold tabular-nums tracking-tight text-primary leading-none">
                      {formatPaiseToINR(SAMPLE_REMAINING_PAISE)}
                    </p>
                  </div>
                  <span
                    className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-component bg-subtle text-secondary shrink-0"
                    aria-hidden="true"
                  >
                    <Wallet className="w-4 h-4" />
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-line">
                  <div>
                    <p className="text-xs text-muted">Total money received</p>
                    <p className="text-base font-semibold text-primary tabular-nums">
                      {formatPaiseToINR(SAMPLE_AVAILABLE_PAISE)}
                    </p>
                  </div>
                  <div className="pl-4 border-l border-line">
                    <p className="text-xs text-muted">Total spent</p>
                    <p className="text-base font-semibold text-primary tabular-nums">
                      {formatPaiseToINR(SAMPLE_SPENT_PAISE)}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Progress value={SAMPLE_PROGRESS_PCT} label="Sample allowance spent progress" />
                  <div className="flex items-center justify-between text-xs text-muted tabular-nums">
                    <span>Started {formatDateShort(SAMPLE_START)}</span>
                    <span>{SAMPLE_PROGRESS_PCT}% spent</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 grid grid-cols-2 gap-3">
                <div className="pl-card rounded-component p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-secondary">Today&apos;s budget</p>
                    <Wallet className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-2xl font-semibold text-primary tabular-nums">
                      {formatPaiseToINR(SAMPLE_TODAY_BUDGET_PAISE, true)}
                    </p>
                    <p className="text-xs text-muted">Estimate only</p>
                  </div>
                </div>

                <div className="pl-card rounded-component p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-secondary">Days left</p>
                    <Clock className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-2xl font-semibold text-primary tabular-nums">
                      {SAMPLE_DAYS_LEFT}
                    </p>
                    <p className="text-xs text-muted">Including today</p>
                  </div>
                </div>

                <div className="pl-card rounded-component p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-secondary">Daily average</p>
                    <BarChart3 className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-2xl font-semibold text-primary tabular-nums">
                      {formatPaiseToINR(Math.round(SAMPLE_SPENT_PAISE / SAMPLE_SPENDING.length))}
                    </p>
                    <p className="text-xs text-muted tabular-nums">
                      {SAMPLE_SPENDING.length} of 10 days
                    </p>
                  </div>
                </div>

                <div className="pl-card rounded-component p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-secondary">Next expected</p>
                    <CalendarClock className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-lg sm:text-xl font-semibold text-primary tabular-nums leading-tight">
                      20 Dec 2026
                    </p>
                    <p className="text-xs text-muted">Allowance date</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Bento Row */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-7 pl-card rounded-panel p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-primary">Daily spending</p>
                    <p className="text-xs text-muted tabular-nums mt-0.5">1 Dec – 10 Dec 2026</p>
                  </div>
                </div>
                <DailySpendingChart
                  startDate={SAMPLE_START}
                  endDate={SAMPLE_END}
                  spending={SAMPLE_SPENDING}
                  height={224}
                />
              </div>

              <div className="lg:col-span-5 pl-card rounded-panel p-5 space-y-3">
                <p className="text-xs font-medium text-secondary">Recent daily entries</p>
                <div className="divide-y divide-line">
                  {SAMPLE_SPENDING.slice(-6)
                    .reverse()
                    .map((item) => (
                      <div key={item.id} className="h-10 flex items-center justify-between text-xs">
                        <span className="text-secondary tabular-nums">
                          {formatDateShort(item.spendingDate)}
                        </span>
                        <span
                          className={`text-sm font-medium tabular-nums ${item.amountPaise === 0 ? 'text-muted' : 'text-primary'
                            }`}
                        >
                          {formatPaiseToINR(item.amountPaise)}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5 — How It Works (with mini visual diagrams) */}
        <section id="how-it-works" className="border-t border-line bg-card/40 py-16 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="max-w-xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-semibold text-primary tracking-tight">
                How it works
              </h2>
              <p className="text-sm sm:text-base text-secondary">
                Three steps. Built for students living on a periodic allowance.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {STEPS.map((step) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.number}
                    className="pl-card rounded-panel p-5 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-control bg-subtle border border-line text-accent">
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="text-xs font-medium text-muted tabular-nums">
                          {step.number}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-primary">{step.title}</h3>
                      <p className="text-sm text-secondary leading-relaxed">{step.description}</p>
                    </div>
                    <StepVisual step={step.kind} />
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 6 — Core Benefits */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {BENEFITS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="pl-card rounded-component p-5 space-y-2.5">
                  <Icon className="w-4 h-4 text-accent" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-primary">{item.title}</h3>
                  <p className="text-xs text-secondary leading-relaxed">{item.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 7 — Final CTA */}
        <section className="border-t border-line py-14 sm:py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <h2 className="text-2xl font-semibold text-primary tracking-tight">
                Less tracking. Better planning.
              </h2>
              <p className="text-sm text-secondary">
                A simpler way to manage your student allowance.
              </p>
            </div>
            <Button
              size="lg"
              onClick={isAuthenticated ? onOpenDashboard : () => onOpenAuth('register')}
              className="w-full sm:w-auto"
            >
              {isAuthenticated ? 'Open Dashboard' : 'Get Started'}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </section>
      </main>

      {/* Section 8 — Footer */}
      <footer className="border-t border-line bg-card/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-muted">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-primary font-semibold">
              <BrandMark className="h-6 w-6" />
              <span>PocketLedger</span>
            </div>
            <p>
              Student Allowance Management System. Private account storage only — no bank or UPI
              connections.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <a
              href="https://github.com/parikshit-thakur25/Pocket-Ledger"
              target="_blank"
              rel="noreferrer"
              className="hover:text-primary pl-transition"
            >
              GitHub
            </a>
            <span>© {new Date().getFullYear()} PocketLedger</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
