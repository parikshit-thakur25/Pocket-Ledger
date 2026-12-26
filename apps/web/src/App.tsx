import React, { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  BarChart3,
  Calendar,
  CalendarClock,
  Clock,
  LogOut,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Sun,
  Trash2,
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
  ConfirmDialog,
  Progress,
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
type ActivityTab = 'spending' | 'receipts';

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
  const [activityTab, setActivityTab] = useState<ActivityTab>('spending');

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
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  // Dialog states
  const [spendingOpen, setSpendingOpen] = useState(false);
  const [spendingDate, setSpendingDate] = useState<string | undefined>(undefined);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [editingReceipt, setEditingReceipt] = useState<MoneyReceipt | null>(null);
  const [editDatesOpen, setEditDatesOpen] = useState(false);
  const [newCycleOpen, setNewCycleOpen] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'spending'; date: string; amountPaise: number }
    | { kind: 'receipt'; id: string; date: string; amountPaise: number }
    | null
  >(null);
  const [deleting, setDeleting] = useState(false);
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

  // Protect /dashboard: redirect unauthenticated visitors to / with login dialog
  useEffect(() => {
    if (!authChecked) return;
    if (route === '/dashboard' && !user) {
      navigate('/', true);
      setAuthMode('login');
      setAuthOpen(true);
    }
  }, [authChecked, route, user, navigate]);

  useEffect(() => {
    if (user) {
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
    try {
      await api.post('/api/auth/logout');
    } finally {
      setUser(null);
      setDashboard(null);
      setPastCycles([]);
      setViewedPast(null);
      setSessionNotice(null);
      navigate('/', true);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setActionError(null);
    try {
      if (deleteTarget.kind === 'spending') {
        await api.delete(`/api/spending/${deleteTarget.date}`);
      } else {
        await api.delete(`/api/receipts/${deleteTarget.id}`);
      }
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Unable to delete entry.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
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
        />
        <AuthDialog
          open={authOpen}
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
      <div className="min-h-screen bg-base text-primary">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-line bg-card/90 backdrop-blur-md">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-90 pl-transition"
            >
              <BrandMark />
              <div className="min-w-0">
                <span className="block text-base font-semibold text-primary truncate leading-tight">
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
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </div>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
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
              {/* Overview Context Bar (ezbookkeeping-style period header) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <h1 className="text-xl font-semibold text-primary tracking-tight">
                    {isViewingPast ? 'Past cycle' : 'Current allowance'}
                  </h1>
                  <p className="text-xs text-muted tabular-nums mt-0.5">
                    {formatDateShort(currentCycle.startDate)} –{' '}
                    {formatDateShort(
                      isViewingPast && currentCycle.endDate
                        ? currentCycle.endDate
                        : currentCycle.nextExpectedDate,
                    )}
                    {isViewingPast ? ' (read-only)' : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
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

              {/* Top Bento Row: Hero Balance (7) + 2x2 Metric Widgets (5) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                {/* Balance Hero Card */}
                <section className="lg:col-span-7 pl-card rounded-panel p-5 sm:p-6 flex flex-col justify-between gap-6">
                  <div className="space-y-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1.5 min-w-0">
                        <p className="text-xs font-medium text-secondary">
                          {currentMetrics.remainingPaise < 0 ? 'Overspent balance' : 'Available balance'}
                        </p>
                        <p
                          className={`text-4xl sm:text-5xl font-semibold tabular-nums tracking-tight leading-none ${
                            currentMetrics.remainingPaise < 0 ? 'text-danger' : 'text-primary'
                          }`}
                        >
                          {currentMetrics.remainingPaise < 0
                            ? `Overspent by ${formatPaiseToINR(Math.abs(currentMetrics.remainingPaise))}`
                            : formatPaiseToINR(currentMetrics.remainingPaise)}
                        </p>
                      </div>
                      <span
                        className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-component bg-subtle text-secondary shrink-0"
                        aria-hidden="true"
                      >
                        <Wallet className="w-4 h-4" />
                      </span>
                    </div>

                    {/* Funds vs Spent strip */}
                    <div className="grid grid-cols-2 gap-4 pt-4 border-t border-line">
                      <div className="space-y-0.5">
                        <p className="text-xs text-muted">Total money received</p>
                        <p className="text-base font-semibold text-primary tabular-nums">
                          {formatPaiseToINR(currentMetrics.availablePaise)}
                        </p>
                      </div>
                      <div className="space-y-0.5 pl-4 border-l border-line">
                        <p className="text-xs text-muted">Total spent</p>
                        <p className="text-base font-semibold text-primary tabular-nums">
                          {formatPaiseToINR(currentMetrics.spentPaise)}
                        </p>
                      </div>
                    </div>

                    {/* Spend progress bar */}
                    <div className="space-y-2">
                      <Progress
                        value={progressPct}
                        indicatorClassName={
                          currentMetrics.remainingPaise < 0
                            ? 'bg-danger'
                            : progressPct >= 85
                              ? 'bg-warning'
                              : 'bg-accent'
                        }
                      />
                      <div className="flex items-center justify-between text-xs text-muted tabular-nums">
                        <span>Started {formatDateShort(currentCycle.startDate)}</span>
                        <span>{progressPct}% spent</span>
                      </div>
                    </div>
                  </div>

                  {/* Two Primary Actions */}
                  {!isViewingPast && (
                    <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2.5">
                      <Button
                        className="sm:w-auto w-full"
                        onClick={() => {
                          setSpendingDate(today);
                          setSpendingOpen(true);
                        }}
                      >
                        <Plus className="w-4 h-4" />
                        Record spending
                      </Button>
                      <Button
                        variant="secondary"
                        className="sm:w-auto w-full"
                        onClick={() => {
                          setEditingReceipt(null);
                          setReceiptOpen(true);
                        }}
                      >
                        Add money
                      </Button>
                    </div>
                  )}
                </section>

                {/* 2x2 Supporting Metric Grid */}
                <section className="lg:col-span-5 grid grid-cols-2 gap-3">
                  {/* Today's budget */}
                  <div className="pl-card rounded-component p-4 flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-secondary">Today&apos;s budget</p>
                      <Wallet className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
                    </div>
                    <div className="space-y-0.5">
                      {!isViewingPast && currentMetrics.expectedStatus !== 'FUTURE' ? (
                        <p className="text-sm font-medium text-warning leading-snug">
                          {currentMetrics.expectedStatus === 'TODAY'
                            ? 'Allowance expected today'
                            : `Expected ${currentMetrics.daysOverdue}d ago`}
                        </p>
                      ) : currentMetrics.todayBudgetPaise === null ? (
                        <p className="text-2xl font-semibold text-muted">—</p>
                      ) : (
                        <>
                          <p className="text-2xl font-semibold text-primary tabular-nums">
                            {formatPaiseToINR(currentMetrics.todayBudgetPaise, true)}
                          </p>
                          <p
                            className={`text-xs tabular-nums ${
                              (currentMetrics.leftTodayPaise ?? 0) < 0 ? 'text-danger' : 'text-muted'
                            }`}
                          >
                            {(currentMetrics.leftTodayPaise ?? 0) < 0
                              ? `${formatPaiseToINR(Math.abs(currentMetrics.leftTodayPaise ?? 0))} over`
                              : `${formatPaiseToINR(currentMetrics.leftTodayPaise ?? 0)} left`}
                            {' (estimate)'}
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Days left */}
                  <div className="pl-card rounded-component p-4 flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-secondary">Days left</p>
                      <Clock className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-2xl font-semibold text-primary tabular-nums">
                        {isViewingPast
                          ? `${currentMetrics.totalElapsedDays}d`
                          : currentMetrics.daysLeft > 0
                            ? currentMetrics.daysLeft
                            : 0}
                      </p>
                      <p className="text-xs text-muted">
                        {isViewingPast ? 'Closed cycle' : 'Including today'}
                      </p>
                    </div>
                  </div>

                  {/* Daily average */}
                  <div className="pl-card rounded-component p-4 flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-secondary">Daily average</p>
                      <BarChart3 className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-2xl font-semibold text-primary tabular-nums">
                        {currentMetrics.averagePerRecordedDayPaise === null
                          ? '—'
                          : formatPaiseToINR(currentMetrics.averagePerRecordedDayPaise)}
                      </p>
                      <p className="text-xs text-muted tabular-nums">
                        {currentMetrics.recordedDays} of {currentMetrics.totalElapsedDays} days
                      </p>
                    </div>
                  </div>

                  {/* Next expected date */}
                  <div className="pl-card rounded-component p-4 flex flex-col justify-between gap-3">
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
                    <div className="space-y-0.5">
                      <p className="text-lg sm:text-xl font-semibold text-primary tabular-nums leading-tight">
                        {formatDateShort(currentCycle.nextExpectedDate)}
                      </p>
                      {!isViewingPast && currentMetrics.expectedStatus !== 'FUTURE' ? (
                        <button
                          type="button"
                          onClick={() => setNewCycleOpen(true)}
                          className="text-xs text-accent hover:underline"
                        >
                          Start new cycle
                        </button>
                      ) : (
                        <p className="text-xs text-muted">Allowance date</p>
                      )}
                    </div>
                  </div>
                </section>
              </div>

              {/* Bottom Bento Row: Chart (7) + Tabbed Ledger Activity (5) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Daily Spending Chart */}
                <section className="lg:col-span-7 pl-card rounded-panel p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-primary">Daily spending</h2>
                      <p className="text-xs text-muted tabular-nums mt-0.5">
                        {formatDateShort(currentCycle.startDate)} –{' '}
                        {formatDateShort(
                          isViewingPast && currentCycle.endDate ? currentCycle.endDate : today,
                        )}
                      </p>
                    </div>
                  </div>
                  <DailySpendingChart
                    startDate={currentCycle.startDate}
                    endDate={isViewingPast && currentCycle.endDate ? currentCycle.endDate : today}
                    spending={currentSpending}
                    height={260}
                  />
                </section>

                {/* Tabbed Ledger Activity Card */}
                <section className="lg:col-span-5 pl-card rounded-panel p-5 space-y-4">
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-control bg-subtle border border-line">
                    <button
                      type="button"
                      onClick={() => setActivityTab('spending')}
                      className={`h-8 rounded-[4px] text-xs font-medium pl-transition ${
                        activityTab === 'spending'
                          ? 'bg-card text-primary'
                          : 'text-muted hover:text-primary'
                      }`}
                    >
                      Spending ({currentSpending.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivityTab('receipts')}
                      className={`h-8 rounded-[4px] text-xs font-medium pl-transition ${
                        activityTab === 'receipts'
                          ? 'bg-card text-primary'
                          : 'text-muted hover:text-primary'
                      }`}
                    >
                      Money in ({currentReceipts.length})
                    </button>
                  </div>

                  {activityTab === 'spending' ? (
                    currentSpending.length === 0 ? (
                      <div className="py-10 text-center space-y-2">
                        <p className="text-sm text-secondary">No daily spending recorded yet</p>
                        {!isViewingPast && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setSpendingDate(today);
                              setSpendingOpen(true);
                            }}
                          >
                            Record today
                          </Button>
                        )}
                      </div>
                    ) : (
                      <div className="divide-y divide-line max-h-[300px] overflow-y-auto pr-1">
                        {currentSpending.map((sp) => (
                          <div
                            key={sp.id}
                            className="h-11 flex items-center justify-between gap-3"
                          >
                            <span className="text-xs text-secondary tabular-nums">
                              {formatDateShort(sp.spendingDate)}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                className={`text-sm font-medium tabular-nums mr-1 ${
                                  sp.amountPaise === 0 ? 'text-muted' : 'text-primary'
                                }`}
                              >
                                {formatPaiseToINR(sp.amountPaise)}
                              </span>
                              {!isViewingPast && (
                                <>
                                  <Tooltip content="Edit">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSpendingDate(sp.spendingDate);
                                        setSpendingOpen(true);
                                      }}
                                      aria-label={`Edit spending for ${sp.spendingDate}`}
                                      className="p-1.5 rounded-control text-muted hover:text-primary hover:bg-subtle pl-transition"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                  </Tooltip>
                                  <Tooltip content="Delete">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDeleteTarget({
                                          kind: 'spending',
                                          date: sp.spendingDate,
                                          amountPaise: sp.amountPaise,
                                        })
                                      }
                                      aria-label={`Delete spending for ${sp.spendingDate}`}
                                      className="p-1.5 rounded-control text-muted hover:text-danger hover:bg-[var(--status-danger-soft)] pl-transition"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </Tooltip>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  ) : (
                    <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                      {currentCycle.carriedForwardPaise !== 0 && (
                        <div className="h-10 px-3 rounded-control bg-subtle flex items-center justify-between text-xs">
                          <span className="text-secondary">Carried forward</span>
                          <span
                            className={`font-medium tabular-nums ${
                              currentCycle.carriedForwardPaise < 0 ? 'text-danger' : 'text-primary'
                            }`}
                          >
                            {formatPaiseToINR(currentCycle.carriedForwardPaise)}
                          </span>
                        </div>
                      )}
                      <div className="divide-y divide-line">
                        {currentReceipts.map((rc) => (
                          <div
                            key={rc.id}
                            className="h-11 flex items-center justify-between gap-3"
                          >
                            <span className="text-xs text-secondary tabular-nums">
                              {formatDateShort(rc.receivedDate)}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-sm font-medium text-primary tabular-nums mr-1">
                                {formatPaiseToINR(rc.amountPaise)}
                              </span>
                              {!isViewingPast && (
                                <>
                                  <Tooltip content="Edit">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingReceipt(rc);
                                        setReceiptOpen(true);
                                      }}
                                      aria-label="Edit receipt"
                                      className="p-1.5 rounded-control text-muted hover:text-primary hover:bg-subtle pl-transition"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                  </Tooltip>
                                  {currentReceipts.length > 1 && (
                                    <Tooltip content="Delete">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setDeleteTarget({
                                            kind: 'receipt',
                                            id: rc.id,
                                            date: rc.receivedDate,
                                            amountPaise: rc.amountPaise,
                                          })
                                        }
                                        aria-label="Delete receipt"
                                        className="p-1.5 rounded-control text-muted hover:text-danger hover:bg-[var(--status-danger-soft)] pl-transition"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </Tooltip>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              </div>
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
              cycleStartDate={dashboard.activeCycle.startDate}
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

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
          title={deleteTarget?.kind === 'spending' ? 'Delete spending record?' : 'Delete receipt?'}
          description={
            deleteTarget
              ? `Remove ${formatPaiseToINR(deleteTarget.amountPaise)} dated ${formatDateShort(deleteTarget.date)}?`
              : undefined
          }
          loading={deleting}
        />
      </div>
    </TooltipProvider>
  );
}
