import React, { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  BarChart3,
  Calendar,
  CalendarClock,
  Clock,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Sun,
  Wallet,
} from 'lucide-react';
import { api, ApiError } from '@/api/client';
import { formatDateShort, formatPaiseToINR } from '@/lib/money';
import type {
  Cycle,
  CycleMetrics,
  DailySpending,
  DashboardResponse,
  MoneyReceipt,
  PastCycleSummary,
  User,
} from '@/lib/types';
import {
  BrandMark,
  Button,
  Skeleton,
  Tooltip,
  TooltipProvider,
} from '@/components/ui';
import { DailySpendingChart } from '@/components/DailyChart';
import { LandingPage } from '@/components/LandingPage';
import {
  AuthDialog,
  EditCycleDatesDialog,
  FirstCycleDialog,
  ReceiptDialog,
  RecordSpendingDialog,
  StartNewCycleDialog,
} from '@/components/Dialogs';

type AppRoute = '/' | '/dashboard';
function normalizeRoute(pathname: string): AppRoute {
  return pathname.startsWith('/dashboard') ? '/dashboard' : '/';
}

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('pl_theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  const [route, setRoute] = useState<AppRoute>(() => normalizeRoute(window.location.pathname));
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [slowLoad, setSlowLoad] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [pastCycles, setPastCycles] = useState<PastCycleSummary[]>([]);
  const [selectedCycleId, setSelectedCycleId] = useState<string>('active');
  const [viewedPast, setViewedPast] = useState<{
    cycle: Cycle;
    metrics: CycleMetrics;
    receipts: MoneyReceipt[];
    dailySpending: DailySpending[];
  } | null>(null);

  const [loadingData, setLoadingData] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  // Dialog states
  const [spendingOpen, setSpendingOpen] = useState(false);
  const [spendingDate, setSpendingDate] = useState<string | undefined>(undefined);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [editingReceipt, setEditingReceipt] = useState<MoneyReceipt | null>(null);
  const [editDatesOpen, setEditDatesOpen] = useState(false);
  const [newCycleOpen, setNewCycleOpen] = useState(false);

  const [actionError, setActionError] = useState<string | null>(null);

  const navigate = useCallback((next: AppRoute, replace = false) => {
    if (window.location.pathname !== next) {
      if (replace) {
        window.history.replaceState({}, '', next);
      } else {
        window.history.pushState({}, '', next);
      }
    }
    setRoute(next);
  }, []);

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    window.scrollTo(0, 0);
    const onPopState = () => setRoute(normalizeRoute(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('pl_theme', theme);
  }, [theme]);

  // Show cold-start hint if initial load takes longer than 3.5s
  useEffect(() => {
    if (authChecked && !loadingData) {
      setSlowLoad(false);
      return;
    }
    const timer = setTimeout(() => setSlowLoad(true), 3500);
    return () => clearTimeout(timer);
  }, [authChecked, loadingData]);

  const loadAll = useCallback(async () => {
    setLoadingData(true);
    setLoadError(null);
    try {
      const [dash, past] = await Promise.all([
        api.get<DashboardResponse>('/api/dashboard'),
        api.get<{ items: PastCycleSummary[] }>('/api/cycles'),
      ]);
      setDashboard(dash);
      setPastCycles(past.items);
      setSelectedCycleId('active');
      setViewedPast(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
        setSessionNotice('Your session expired. Please sign in again.');
        setAuthMode('login');
        setAuthOpen(true);
        navigate('/', true);
      } else {
        setLoadError(err instanceof ApiError ? err.message : 'Unable to load your allowance data.');
      }
    } finally {
      setLoadingData(false);
    }
  }, [navigate]);

  useEffect(() => {
    api
      .get<{ user: User }>('/api/auth/me')
      .then((res) => {
        setUser(res.user);
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  const initialRedirectDoneRef = useRef(false);

  // Protect /dashboard; on initial load/refresh, send authenticated users straight to /dashboard
  useEffect(() => {
    if (!authChecked) return;
    if (route === '/dashboard' && !user) {
      navigate('/', true);
      setAuthMode('login');
      setAuthOpen(true);
    } else if (!initialRedirectDoneRef.current) {
      initialRedirectDoneRef.current = true;
      if (route === '/' && user) {
        navigate('/dashboard', true);
      }
    }
  }, [authChecked, route, user, navigate]);

  useEffect(() => {
    if (user) {
      setAuthOpen(false);
      loadAll();
    }
  }, [user, loadAll]);

  const handleOpenAuth = (mode: 'login' | 'register') => {
    setSessionNotice(null);
    setAuthMode(mode);
    setAuthOpen(true);
  };

  const handleSelectCycle = async (cycleId: string) => {
    setSelectedCycleId(cycleId);
    setActionError(null);
    if (cycleId === 'active') {
      setViewedPast(null);
      return;
    }
    try {
      const data = await api.get<{
        cycle: Cycle;
        metrics: CycleMetrics;
        receipts: MoneyReceipt[];
        dailySpending: DailySpending[];
      }>(`/api/cycles/${cycleId}`);
      setViewedPast(data);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Unable to load past cycle.');
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await api.post('/api/auth/logout');
    } catch {
      // Clear local session state even if the network/server is unreachable
    } finally {
      setSpendingOpen(false);
      setReceiptOpen(false);
      setEditDatesOpen(false);
      setNewCycleOpen(false);
      setUser(null);
      setDashboard(null);
      setPastCycles([]);
      setSelectedCycleId('active');
      setViewedPast(null);
      setLoadError(null);
      setActionError(null);
      setSessionNotice(null);
      setLoggingOut(false);
      navigate('/', true);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const toggleTheme = (e?: React.MouseEvent<HTMLButtonElement>) => {
    const next: 'dark' | 'light' = theme === 'dark' ? 'light' : 'dark';
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const startViewTransition = (
      document as Document & {
        startViewTransition?: (cb: () => void) => { ready: Promise<void> };
      }
    ).startViewTransition;

    if (!startViewTransition || prefersReducedMotion || !e) {
      setTheme(next);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );

    const transition = startViewTransition.call(document, () => {
      flushSync(() => {
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem('pl_theme', next);
        setTheme(next);
      });
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 520,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
            pseudoElement: '::view-transition-new(root)',
          },
        );
      })
      .catch(() => {
        // Fallback: theme is already applied
      });
  };

  if (route === '/dashboard' && !authChecked) {
    return (
      <div className="min-h-screen bg-background text-primary flex items-center justify-center px-6">
        <div className="w-full max-w-sm space-y-4 text-center">
          <BrandMark className="h-8 w-8 mx-auto" />
          <p className="text-sm font-medium text-primary">Checking your session...</p>
          {slowLoad && (
            <p className="text-xs text-secondary">
              Waking the server, this can take about a minute on first load...
            </p>
          )}
        </div>
      </div>
    );
  }

  const showLanding = route === '/' || !user;

  if (showLanding) {
    return (
      <TooltipProvider>
        {sessionNotice && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-control bg-card border border-line text-xs text-warning">
            {sessionNotice}
          </div>
        )}
        <LandingPage
          theme={theme}
          onToggleTheme={toggleTheme}
          isAuthenticated={Boolean(user)}
          onOpenAuth={handleOpenAuth}
          onOpenDashboard={() => navigate('/dashboard')}
          onSignOut={handleLogout}
          signingOut={loggingOut}
        />
        <AuthDialog
          open={authOpen && !user}
          onClose={() => setAuthOpen(false)}
          initialMode={authMode}
          onAuthenticated={(u) => {
            setSessionNotice(null);
            setUser(u);
            setAuthOpen(false);
            navigate('/dashboard');
          }}
        />
      </TooltipProvider>
    );
  }

  const isViewingPast = selectedCycleId !== 'active' && viewedPast !== null;
  const currentCycle = isViewingPast ? viewedPast.cycle : dashboard?.activeCycle ?? null;
  const currentMetrics = isViewingPast ? viewedPast.metrics : dashboard?.metrics ?? null;
  const currentReceipts = isViewingPast ? viewedPast.receipts : dashboard?.receipts ?? [];
  const currentSpending = isViewingPast ? viewedPast.dailySpending : dashboard?.dailySpending ?? [];
  const today = dashboard?.today ?? new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

  const progressPct =
    currentMetrics && currentMetrics.availablePaise > 0
      ? Math.min(100, Math.max(0, Math.round((currentMetrics.spentPaise / currentMetrics.availablePaise) * 100)))
      : currentMetrics && currentMetrics.spentPaise > 0
        ? 100
        : 0;

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background text-primary">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-line bg-card/90 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                navigate('/');
                window.scrollTo({ top: 0, behavior: 'auto' });
              }}
              className="flex items-center gap-3 min-w-0 text-left hover:opacity-90 pl-transition"
            >
              <BrandMark className="h-7 w-7" />
              <div className="min-w-0">
                <span className="block text-[19px] font-semibold tracking-tight text-primary truncate leading-tight">
                  PocketLedger
                </span>
                <span className="block text-xs text-muted truncate leading-tight">
                  Make your pocket money last
                </span>
              </div>
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <Tooltip content={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                  className="h-9 w-9 rounded-control flex items-center justify-center text-secondary hover:text-primary hover:bg-subtle pl-transition"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
              </Tooltip>
              <Button
                variant="secondary"
                size="md"
                className="rounded-full px-5"
                onClick={handleLogout}
                disabled={loggingOut}
              >
                {loggingOut ? 'Signing out...' : 'Sign out'}
              </Button>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4">
          {loadingData && !dashboard && (
            <div className="space-y-6" aria-busy="true" aria-label="Loading your allowance">
              <div className="flex items-center justify-between">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-9 w-32" />
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 pl-card rounded-panel p-6 space-y-5">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-12 w-56" />
                  <Skeleton className="h-2 w-full" />
                  <div className="flex gap-3">
                    <Skeleton className="h-10 w-36" />
                    <Skeleton className="h-10 w-28" />
                  </div>
                </div>
                <div className="lg:col-span-5 grid grid-cols-2 gap-3">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="pl-card rounded-component p-4 space-y-2">
                      <Skeleton className="h-3 w-20" />
                      <Skeleton className="h-6 w-20" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  ))}
                </div>
              </div>
              {slowLoad && (
                <p className="text-xs text-muted text-center">
                  Waking the server, this can take about a minute.
                </p>
              )}
            </div>
          )}

          {loadError && (
            <div className="p-4 rounded-component bg-[var(--status-danger-soft)] border border-danger/30 flex items-center justify-between gap-3">
              <p className="text-sm text-danger">{loadError}</p>
              <Button size="sm" variant="secondary" onClick={loadAll}>
                <RefreshCw className="w-3.5 h-3.5" />
                Retry
              </Button>
            </div>
          )}

          {actionError && (
            <div className="p-3 rounded-control bg-[var(--status-danger-soft)] text-danger text-xs flex items-center justify-between gap-3">
              <span>{actionError}</span>
              <button type="button" onClick={() => setActionError(null)} className="underline shrink-0">
                Dismiss
              </button>
            </div>
          )}

          {/* First-use onboarding (no active cycle yet) */}
          {!loadingData && dashboard && !dashboard.activeCycle && (
            <FirstCycleDialog today={today} onCreated={loadAll} />
          )}

          {/* Active or Past Cycle View */}
          {currentCycle && currentMetrics && (
            <>
              {/* Overview Context Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="min-w-0 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <h1 className="text-lg font-semibold text-primary tracking-tight">
                    {isViewingPast ? 'Past cycle' : 'Current allowance'}
                  </h1>
                  <p className="text-xs text-muted tabular-nums">
                    {formatDateShort(currentCycle.startDate)} –{' '}
                    {formatDateShort(
                      isViewingPast && currentCycle.endDate
                        ? currentCycle.endDate
                        : currentCycle.nextExpectedDate,
                    )}
                    {isViewingPast
                      ? ' (closed — old records cannot be edited)'
                      : ''}
                  </p>
                  {!isViewingPast && pastCycles.length > 0 && (
                    <p className="text-xs text-muted mt-0.5">
                      Past cycle expenses are preserved in history; old records cannot be edited or accessed from the active cycle.
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {pastCycles.length > 0 && (
                    <select
                      value={selectedCycleId}
                      onChange={(e) => handleSelectCycle(e.target.value)}
                      aria-label="Select cycle"
                      className="h-9 px-3 text-xs bg-card text-primary border border-line rounded-control hover:border-line-hover focus:border-accent"
                    >
                      <option value="active">Current cycle</option>
                      {pastCycles.map((pc) => (
                        <option key={pc.id} value={pc.id}>
                          {formatDateShort(pc.startDate)} – {pc.endDate ? formatDateShort(pc.endDate) : ''}
                        </option>
                      ))}
                    </select>
                  )}

                  {isViewingPast ? (
                    <Button size="sm" variant="secondary" onClick={() => handleSelectCycle('active')}>
                      Back to active
                    </Button>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => setNewCycleOpen(true)}>
                      Start new cycle
                    </Button>
                  )}
                </div>
              </div>

              {/* Top Balance Card — blends seamlessly with theme surface */}
              <section className="border border-line rounded-panel bg-card p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs font-medium text-secondary">
                      {currentMetrics.remainingPaise < 0 ? 'Overspent balance' : 'Available balance'}
                    </p>
                    <p
                      className={`pl-display text-4xl sm:text-5xl font-semibold tabular-nums leading-none ${
                        currentMetrics.remainingPaise < 0 ? 'text-danger' : 'text-primary'
                      }`}
                    >
                      {currentMetrics.remainingPaise < 0
                        ? `Overspent by ${formatPaiseToINR(Math.abs(currentMetrics.remainingPaise))}`
                        : formatPaiseToINR(currentMetrics.remainingPaise)}
                    </p>
                  </div>

                  {/* Two Primary Actions placed cleanly at top-right on desktop */}
                  {!isViewingPast && (
                    <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          setSpendingDate(today);
                          setSpendingOpen(true);
                        }}
                      >
                        <Plus className="w-4 h-4" />
                        Record spending
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setEditingReceipt(null);
                          setReceiptOpen(true);
                        }}
                      >
                        Add money
                      </Button>
                    </div>
                  )}
                </div>

                {/* Funds vs Spent + Progress */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3.5 items-center border-t border-line">
                  <div>
                    <p className="text-xs text-muted">Total received</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <p className="text-sm font-semibold text-primary tabular-nums">
                        {formatPaiseToINR(currentMetrics.availablePaise)}
                      </p>
                      {!isViewingPast && currentReceipts.length > 0 && (
                        <Tooltip content="Edit money received">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingReceipt(currentReceipts[0]);
                              setReceiptOpen(true);
                            }}
                            aria-label="Edit money received"
                            className="p-1 rounded-control text-muted hover:text-primary hover:bg-subtle pl-transition"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        </Tooltip>
                      )}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Total spent</p>
                    <p className="text-sm font-semibold text-primary tabular-nums mt-0.5">
                      {formatPaiseToINR(currentMetrics.spentPaise)}
                    </p>
                  </div>
                  <div className="col-span-2 space-y-1.5">
                    <div
                      className="h-2 w-full rounded-full overflow-hidden bg-subtle"
                      role="progressbar"
                      aria-valuenow={progressPct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Allowance spent progress"
                    >
                      <div
                        className={`h-full rounded-full pl-transition ${
                          currentMetrics.remainingPaise < 0
                            ? 'bg-danger'
                            : progressPct >= 85
                              ? 'bg-warning'
                              : 'bg-accent'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-muted tabular-nums">
                      <span>Started {formatDateShort(currentCycle.startDate)}</span>
                      <span>{progressPct}% spent</span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Unified 4-Column Hairline Metrics Strip (no hollow padded boxes) */}
              <section className="grid grid-cols-2 lg:grid-cols-4 border border-line rounded-panel bg-card divide-y lg:divide-y-0 lg:divide-x divide-line overflow-hidden">
                {/* Today's budget */}
                <div className="p-3.5 sm:px-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-secondary">Today&apos;s budget</p>
                    <Wallet className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
                  </div>
                  {!isViewingPast && currentMetrics.expectedStatus !== 'FUTURE' ? (
                    <p className="text-xs font-medium text-warning leading-snug">
                      {currentMetrics.expectedStatus === 'TODAY'
                        ? 'Expected today'
                        : `Expected ${currentMetrics.daysOverdue}d ago`}
                    </p>
                  ) : currentMetrics.todayBudgetPaise === null ? (
                    <p className="text-lg font-semibold text-muted">—</p>
                  ) : (
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <p className="text-lg font-semibold text-primary tabular-nums">
                        {formatPaiseToINR(currentMetrics.todayBudgetPaise, true)}
                      </p>
                      <p
                        className={`text-xs tabular-nums ${
                          (currentMetrics.leftTodayPaise ?? 0) < 0 ? 'text-danger' : 'text-muted'
                        }`}
                      >
                        {(currentMetrics.leftTodayPaise ?? 0) < 0
                          ? `${formatPaiseToINR(Math.abs(currentMetrics.leftTodayPaise ?? 0))} over`
                          : `${formatPaiseToINR(currentMetrics.leftTodayPaise ?? 0)} left`}{' '}
                        (est.)
                      </p>
                    </div>
                  )}
                </div>

                {/* Days left */}
                <div className="p-3.5 sm:px-4 space-y-1 border-l border-line lg:border-l-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-secondary">Days left</p>
                    <Clock className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
                  </div>
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <p className="text-lg font-semibold text-primary tabular-nums">
                      {isViewingPast
                        ? `${currentMetrics.totalElapsedDays}d`
                        : currentMetrics.daysLeft > 0
                          ? currentMetrics.daysLeft
                          : 0}
                    </p>
                    <p className="text-xs text-muted">
                      {isViewingPast ? 'Closed' : 'Including today'}
                    </p>
                  </div>
                </div>

                {/* Daily average */}
                <div className="p-3.5 sm:px-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-secondary">Daily average</p>
                    <BarChart3 className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
                  </div>
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <p className="text-lg font-semibold text-primary tabular-nums">
                      {currentMetrics.averagePerRecordedDayPaise === null
                        ? '—'
                        : formatPaiseToINR(currentMetrics.averagePerRecordedDayPaise)}
                    </p>
                    <p className="text-xs text-muted tabular-nums">
                      {currentMetrics.recordedDays} of {currentMetrics.totalElapsedDays}d
                    </p>
                  </div>
                </div>

                {/* Next expected date */}
                <div className="p-3.5 sm:px-4 space-y-1 border-l border-line lg:border-l-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-secondary">Next expected</p>
                    {!isViewingPast ? (
                      <Tooltip content="Edit cycle dates">
                        <button
                          type="button"
                          onClick={() => setEditDatesOpen(true)}
                          aria-label="Edit cycle dates"
                          className="p-1 -m-1 rounded-control text-muted hover:text-primary hover:bg-subtle pl-transition"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                        </button>
                      </Tooltip>
                    ) : (
                      <CalendarClock className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <p className="text-base font-semibold text-primary tabular-nums">
                      {formatDateShort(currentCycle.nextExpectedDate)}
                    </p>
                    {!isViewingPast && currentMetrics.expectedStatus !== 'FUTURE' && (
                      <button
                        type="button"
                        onClick={() => setNewCycleOpen(true)}
                        className="text-xs text-accent hover:underline"
                      >
                        Start new cycle
                      </button>
                    )}
                  </div>
                </div>
              </section>

              {/* Daily Spending Chart (full width, no duplicate side panel) */}
              <section className="border border-line rounded-panel bg-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-primary">Daily spending</h2>
                  <p className="text-xs text-muted tabular-nums">
                    {formatDateShort(currentCycle.startDate)} –{' '}
                    {formatDateShort(
                      isViewingPast && currentCycle.endDate ? currentCycle.endDate : today,
                    )}
                  </p>
                </div>
                <DailySpendingChart
                  startDate={currentCycle.startDate}
                  endDate={isViewingPast && currentCycle.endDate ? currentCycle.endDate : today}
                  spending={currentSpending}
                  height={290}
                />
              </section>
            </>
          )}
        </main>

        {/* Dialogs */}
        {dashboard?.activeCycle && (
          <>
            <RecordSpendingDialog
              open={spendingOpen}
              onClose={() => setSpendingOpen(false)}
              today={today}
              cycleStartDate={dashboard.activeCycle.startDate}
              initialDate={spendingDate}
              existingSpending={dashboard.dailySpending}
              onSaved={loadAll}
            />
            <ReceiptDialog
              open={receiptOpen}
              onClose={() => setReceiptOpen(false)}
              today={today}
              cycle={dashboard.activeCycle}
              editing={editingReceipt}
              onSaved={loadAll}
            />
            <EditCycleDatesDialog
              open={editDatesOpen}
              onClose={() => setEditDatesOpen(false)}
              cycle={dashboard.activeCycle}
              today={today}
              onSaved={loadAll}
            />
            <StartNewCycleDialog
              open={newCycleOpen}
              onClose={() => setNewCycleOpen(false)}
              activeCycle={dashboard.activeCycle}
              today={today}
              receipts={dashboard.receipts}
              spending={dashboard.dailySpending}
              onStarted={loadAll}
            />
          </>
        )}
      </div>
    </TooltipProvider>
  );
}
