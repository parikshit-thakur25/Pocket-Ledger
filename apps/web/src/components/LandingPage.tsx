import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  ChevronDown,
  Clock,
  Moon,
  Sun,
  Wallet,
} from 'lucide-react';
import { DailySpendingChart } from '@/components/DailyChart';
import {
  AllowanceFlowDiagram,
  CycleTimelineDiagram,
  DailyEntryVisual,
  HeroImageFrame,
} from '@/components/LandingDiagrams';
import { BrandMark, Button, Tooltip } from '@/components/ui';
import { formatDateShort, formatPaiseToINR } from '@/lib/money';
import { getSampleCycle } from '@/lib/sampleCycle';

// Single shared sample cycle used across every section on the landing page.
const SAMPLE = getSampleCycle();

function RevealSection({
  id,
  ariaLabel,
  className = '',
  children,
}: {
  id?: string;
  ariaLabel?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.classList.add('is-visible');
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.14 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={ref}
      id={id}
      aria-label={ariaLabel}
      className={`pl-reveal ${className}`}
    >
      {children}
    </section>
  );
}

export function LandingPage({
  theme,
  onToggleTheme,
  isAuthenticated,
  onOpenAuth,
  onOpenDashboard,
  onSignOut,
  signingOut = false,
}: {
  theme: 'dark' | 'light';
  onToggleTheme: (e?: React.MouseEvent<HTMLButtonElement>) => void;
  isAuthenticated: boolean;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onOpenDashboard: () => void;
  onSignOut: () => void;
  signingOut?: boolean;
}) {
  const [hasScrolled, setHasScrolled] = useState(() =>
    typeof window !== 'undefined' ? window.scrollY > 24 : false,
  );

  useEffect(() => {
    const onScroll = () => setHasScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Navigation Bar — exact prepgap-style placement */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-3 min-w-0"
          >
            <BrandMark className="h-7 w-7" />
            <span className="text-[19px] font-semibold tracking-tight text-foreground truncate leading-none">
              PocketLedger
            </span>
          </a>

          <nav aria-label="Primary" className="flex items-center gap-2 shrink-0">
            <Tooltip content={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                className="h-10 w-10 rounded-control flex items-center justify-center text-secondary hover:text-foreground hover:bg-subtle pl-transition"
              >
                {theme === 'dark' ? (
                  <Sun className="w-[18px] h-[18px]" />
                ) : (
                  <Moon className="w-[18px] h-[18px]" />
                )}
              </button>
            </Tooltip>
            {isAuthenticated ? (
              <Button
                variant="secondary"
                size="md"
                className="rounded-full px-5"
                onClick={onSignOut}
                disabled={signingOut}
              >
                {signingOut ? 'Signing out...' : 'Sign out'}
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="md"
                className="rounded-full px-5"
                onClick={() => onOpenAuth('login')}
              >
                Sign in
              </Button>
            )}
          </nav>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Scroll Beat 1 — Full-viewport Hero */}
        <section className="relative max-w-7xl mx-auto px-6 min-h-[calc(100svh-4rem)] py-6 sm:py-8 pb-16 flex flex-col justify-center">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-4">
                <h1 className="pl-statement text-5xl sm:text-[82px] text-foreground">
                  Make your pocket money last.
                </h1>
                <p className="text-lg sm:text-[22px] text-secondary leading-relaxed max-w-xl">
                  Track your daily spending, know what is left, and pace your allowance until the
                  next time money arrives.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  size="lg"
                  className="text-[15px] h-12 px-6"
                  onClick={isAuthenticated ? onOpenDashboard : () => onOpenAuth('login')}
                >
                  {isAuthenticated ? 'Open Dashboard' : 'Get Started'}
                  <ArrowRight className="w-4 h-4" />
                </Button>
                {!isAuthenticated && (
                  <Button
                    size="lg"
                    variant="secondary"
                    className="text-[16px] h-12 px-6"
                    onClick={() => onOpenAuth('register')}
                  >
                    Create account
                  </Button>
                )}
              </div>
            </div>

            <div className="lg:col-span-6">
              <HeroImageFrame />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            aria-label="Scroll to see how PocketLedger works"
            aria-hidden={hasScrolled}
            tabIndex={hasScrolled ? -1 : 0}
            className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-border bg-card/90 text-xs font-medium text-secondary hover:text-foreground hover:border-line-hover pl-transition ${
              hasScrolled
                ? 'opacity-0 pointer-events-none translate-y-2'
                : 'opacity-100 hover:-translate-y-0.5'
            }`}
          >
            <span>Scroll to explore</span>
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </section>

        {/* Scroll Beat 2 — prepgap-style giant figure + unboxed numbered breakdown */}
        <RevealSection id="how-it-works" className="py-10 sm:py-14 border-t border-border">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
            <div className="lg:col-span-6 space-y-6">
              <h2 className="pl-display text-4xl sm:text-[52px] text-foreground">
                What can I spend today?
              </h2>
              <div className="space-y-3">
                <p className="pl-figure text-7xl sm:text-[116px] text-foreground tabular-nums">
                  {SAMPLE.remainingPct}%
                </p>
                <p className="text-base sm:text-xl text-secondary leading-relaxed max-w-sm">
                  of your {formatPaiseToINR(SAMPLE.availablePaise)} allowance is still left, across{' '}
                  {SAMPLE.daysLeft} remaining days.
                </p>
              </div>
            </div>
            <div className="lg:col-span-6">
              <AllowanceFlowDiagram sample={SAMPLE} />
            </div>
          </div>
        </RevealSection>

        {/* Scroll Beat 3 — Giant statement + ONE inverted plate (prepgap Practice beat) */}
        <RevealSection className="py-10 sm:py-14 border-t border-border">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-6 space-y-4">
              <h2 className="pl-statement text-5xl sm:text-[72px] text-foreground">
                One daily total. Zero clutter.
              </h2>
              <p className="text-base sm:text-xl text-secondary leading-relaxed max-w-md">
                Open PocketLedger on your phone, type what you spent today, and press Enter. On ₹0
                days, tap Spent nothing.
              </p>
            </div>
            <div className="lg:col-span-6">
              <DailyEntryVisual sample={SAMPLE} />
            </div>
          </div>
        </RevealSection>

        {/* Scroll Beat 4 — Allowance cycles merged directly onto canvas */}
        <RevealSection className="py-10 sm:py-14 border-t border-border">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-6 space-y-4">
              <h2 className="pl-display text-4xl sm:text-[48px] text-foreground">
                Track every allowance cycle cleanly.
              </h2>
              <p className="text-base sm:text-xl text-secondary leading-relaxed max-w-md">
                Start with what you received and when your next allowance lands. Add extra money
                mid-cycle or roll over your balance into the next period.
              </p>
            </div>
            <div className="lg:col-span-6">
              <CycleTimelineDiagram sample={SAMPLE} />
            </div>
          </div>
        </RevealSection>

        {/* Scroll Beat 5 — prepgap-style Privacy & How it stays simple (<dl> facts list) */}
        <RevealSection className="py-10 sm:py-14 border-t border-border">
          <div className="max-w-6xl mx-auto px-6 space-y-8">
            <h2 className="pl-statement text-5xl sm:text-[72px] text-foreground max-w-3xl">
              Never your bank password.
            </h2>
            <dl className="border-t border-line-hover max-w-4xl">
              <div className="grid grid-cols-1 sm:grid-cols-[220px_minmax(0,1fr)] gap-2 sm:gap-8 py-5 border-b border-border">
                <dt className="text-sm font-semibold text-foreground">What you enter</dt>
                <dd className="text-sm sm:text-base text-secondary leading-relaxed">
                  Only three things: money you received, when your next allowance is expected, and
                  how much you spent each day.
                </dd>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-[220px_minmax(0,1fr)] gap-2 sm:gap-8 py-5 border-b border-border">
                <dt className="text-sm font-semibold text-foreground">No bank or UPI links</dt>
                <dd className="text-sm sm:text-base text-secondary leading-relaxed">
                  PocketLedger never connects to your bank, UPI apps, or card statements. Everything
                  stays private in your account.
                </dd>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-[220px_minmax(0,1fr)] gap-2 sm:gap-8 py-5 border-b border-border">
                <dt className="text-sm font-semibold text-foreground">Exact integer paise</dt>
                <dd className="text-sm sm:text-base text-secondary leading-relaxed">
                  Every rupee is calculated in integer paise on the server, so balances and daily
                  estimates never suffer from rounding drift.
                </dd>
              </div>
            </dl>
          </div>
        </RevealSection>

        {/* Scroll Beat 5 — Full Workspace Preview */}
        <RevealSection
          id="preview"
          ariaLabel="Product preview"
          className="border-t border-border py-10 sm:py-14"
        >
          <div className="max-w-6xl mx-auto px-6 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="pl-display text-3xl sm:text-4xl font-semibold text-foreground">
                Everything lives on one calm dashboard.
              </h2>
              <span className="text-xs font-mono text-muted-foreground">
                Illustrative sample data — not a real account
              </span>
            </div>

            <div className="space-y-8 border-t border-border pt-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-7 space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-secondary">
                        Available balance
                      </p>
                      <p className="pl-display text-3xl sm:text-4xl font-semibold text-foreground tabular-nums leading-none">
                        {formatPaiseToINR(SAMPLE.remainingPaise)}
                      </p>
                    </div>
                    <Wallet className="hidden sm:block w-5 h-5 text-secondary shrink-0" aria-hidden="true" />
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border">
                    <div>
                      <p className="text-xs text-muted-foreground">Total money received</p>
                      <p className="text-sm sm:text-base font-semibold text-foreground tabular-nums mt-0.5">
                        {formatPaiseToINR(SAMPLE.availablePaise)}
                      </p>
                    </div>
                    <div className="pl-4 border-l border-border">
                      <p className="text-xs text-muted-foreground">Total spent</p>
                      <p className="text-sm sm:text-base font-semibold text-foreground tabular-nums mt-0.5">
                        {formatPaiseToINR(SAMPLE.spentPaise)}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="h-2 w-full rounded-full overflow-hidden bg-subtle">
                      <div
                        className="h-full rounded-full bg-accent pl-transition"
                        style={{ width: `${SAMPLE.spentPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
                      <span>Started {formatDateShort(SAMPLE.startDate)}</span>
                      <span>{SAMPLE.spentPct}% spent</span>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 grid grid-cols-2 border-t border-b border-border divide-x divide-y divide-border">
                  <div className="p-4 flex flex-col justify-center gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-secondary">Today&apos;s budget</p>
                      <Wallet className="w-4 h-4 text-accent" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-xl font-semibold text-foreground tabular-nums leading-tight">
                        {formatPaiseToINR(SAMPLE.todayBudgetPaise, true)}
                      </p>
                      <p className="text-xs text-muted-foreground">Estimate only</p>
                    </div>
                  </div>

                  <div className="p-4 flex flex-col justify-center gap-1.5 border-t-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-secondary">Days left</p>
                      <Clock className="w-4 h-4 text-secondary" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-xl font-semibold text-foreground tabular-nums leading-tight">
                        {SAMPLE.daysLeft}
                      </p>
                      <p className="text-xs text-muted-foreground">Including today</p>
                    </div>
                  </div>

                  <div className="p-4 flex flex-col justify-center gap-1.5 border-l-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-secondary">Daily average</p>
                      <BarChart3 className="w-4 h-4 text-secondary" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-xl font-semibold text-foreground tabular-nums leading-tight">
                        {formatPaiseToINR(SAMPLE.averagePaise)}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {SAMPLE.dailySpending.length} of 10 days
                      </p>
                    </div>
                  </div>

                  <div className="p-4 flex flex-col justify-center gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-secondary">Next expected</p>
                      <CalendarClock className="w-4 h-4 text-secondary" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-base sm:text-lg font-semibold text-foreground tabular-nums leading-tight">
                        {formatDateShort(SAMPLE.nextExpectedDate)}
                      </p>
                      <p className="text-xs text-muted-foreground">Allowance date</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-6 border-t border-border">
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground">Daily spending</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {formatDateShort(SAMPLE.startDate)} – {formatDateShort(SAMPLE.today)}
                    </p>
                  </div>
                  <DailySpendingChart
                    startDate={SAMPLE.startDate}
                    endDate={SAMPLE.today}
                    spending={SAMPLE.dailySpending}
                    height={216}
                  />
                </div>

                <div className="lg:col-span-5 space-y-2.5">
                  <p className="text-xs font-semibold text-secondary">Recent daily entries</p>
                  <div className="divide-y divide-border border-t border-b border-border">
                    {SAMPLE.dailySpending.slice(-6)
                      .reverse()
                      .map((item) => (
                        <div key={item.id} className="h-9 flex items-center justify-between text-xs">
                          <span className="text-secondary tabular-nums">
                            {formatDateShort(item.spendingDate)}
                          </span>
                          <span
                            className={`text-sm font-semibold tabular-nums ${
                              item.amountPaise === 0 ? 'text-muted-foreground' : 'text-foreground'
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
          </div>
        </RevealSection>

        {/* Final Section + Footer (prepgap-style single-row footer) */}
        <section className="border-t border-border py-10 sm:py-12">
          <div className="max-w-6xl mx-auto px-6 space-y-1.5">
            <h2 className="pl-display text-3xl font-semibold text-foreground">
              Less tracking. Better planning.
            </h2>
            <p className="text-sm text-secondary">
              A simpler way to manage your student allowance.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-6 text-xs text-muted-foreground">
        <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 md:grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 md:gap-6">
          <div className="inline-flex items-center gap-2 text-secondary font-semibold">
            <BrandMark className="h-4 w-4" />
            <span>PocketLedger</span>
          </div>
          <p>
            Free for Indian college students managing periodic allowances. Private account storage
            only — no bank or UPI connections.
          </p>
          <div className="flex items-center gap-4 shrink-0 text-secondary">
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={onOpenDashboard}
                  className="underline underline-offset-4 hover:text-foreground pl-transition"
                >
                  Open Dashboard
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  disabled={signingOut}
                  className="underline underline-offset-4 hover:text-foreground pl-transition disabled:opacity-50"
                >
                  {signingOut ? 'Signing out...' : 'Sign out'}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="underline underline-offset-4 hover:text-foreground pl-transition"
              >
                Sign in
              </button>
            )}
            <a href="#top" className="underline underline-offset-4 hover:text-foreground pl-transition">
              Back to top
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
