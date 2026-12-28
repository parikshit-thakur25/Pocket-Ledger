import React, { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api/client';
import {
  addDaysISO,
  formatDateShort,
  formatPaiseToINR,
  paiseToInputString,
  parseRupeesToPaise,
} from '../lib/money';
import type { Cycle, DailySpending, MoneyReceipt, User } from '../lib/types';
import { Button, Dialog, Input, PasswordInput } from './ui';

export function AuthDialog({
  open,
  onClose,
  initialMode = 'login',
  onAuthenticated,
}: {
  open: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'register';
  onAuthenticated: (user: User) => void;
}) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [slowSubmit, setSlowSubmit] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setConfirmPassword('');
      setError(null);
      setSlowSubmit(false);
      // Pre-warm the backend while the user types so Render cold starts don't stall login
      fetch('/api/health', { credentials: 'same-origin' }).catch(() => {});
    } else {
      setPassword('');
      setConfirmPassword('');
      setError(null);
      setSlowSubmit(false);
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!submitting) {
      setSlowSubmit(false);
      return;
    }
    const timer = setTimeout(() => setSlowSubmit(true), 3000);
    return () => clearTimeout(timer);
  }, [submitting]);

  const passwordsMismatch =
    mode === 'register' && confirmPassword.length > 0 && password !== confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'register') {
      if (password.length < 8) {
        setError('Password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const cleanEmail = email.trim();
      const res =
        mode === 'login'
          ? await api.post<{ user: User }>('/api/auth/login', { email: cleanEmail, password })
          : await api.post<{ user: User }>('/api/auth/register', { name: name.trim(), email: cleanEmail, password });
      setPassword('');
      setConfirmPassword('');
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={mode === 'login' ? 'Sign in' : 'Create an account'}
    >
      <div className="py-2 space-y-6">
        <div className="grid grid-cols-2 p-0.5 rounded-control border border-line bg-transparent">
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`h-10 rounded-[5px] text-sm font-semibold pl-transition ${
              mode === 'register'
                ? 'bg-primary text-background'
                : 'text-secondary hover:text-primary'
            }`}
          >
            Create account
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`h-10 rounded-[5px] text-sm font-semibold pl-transition ${
              mode === 'login'
                ? 'bg-primary text-background'
                : 'text-secondary hover:text-primary'
            }`}
          >
            Sign in
          </button>
        </div>

        <form onSubmit={handleSubmit} method="post" className="space-y-5">
          {error && (
            <div className="p-3 rounded-control bg-[var(--status-danger-soft)] text-danger text-xs">
              {error}
            </div>
          )}

          {mode === 'register' && (
            <Input
              label="Name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Your name"
              className="h-11 text-[15px]"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          )}

          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@college.edu"
            className="h-11 text-[15px]"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <PasswordInput
            label="Password"
            name="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'}
            className="h-11 text-[15px]"
            hint={
              mode === 'register'
                ? 'At least 8 characters. A few unrelated words work well.'
                : undefined
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          {mode === 'register' && (
            <PasswordInput
              label="Confirm password"
              name="confirm-password"
              autoComplete="new-password"
              placeholder="Re-enter your password"
              className="h-11 text-[15px]"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={passwordsMismatch ? 'Passwords do not match.' : undefined}
              required
            />
          )}

          <Button type="submit" size="lg" className="w-full h-11 text-[15px] font-semibold" disabled={submitting || passwordsMismatch}>
            {submitting
              ? slowSubmit
                ? 'Waking server, please wait...'
                : 'Please wait...'
              : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
          </Button>
        </form>

        <div className="space-y-3 pt-1 text-[13px] leading-relaxed text-secondary">
          <p>
            <strong className="text-primary font-semibold">No password reset.</strong> PocketLedger
            does not have email recovery yet, so a forgotten password cannot be recovered. Save it
            in a password manager.
          </p>
          <p className="text-muted">
            This password is for PocketLedger only. Never reuse a bank or UPI password.
          </p>
        </div>
      </div>
    </Dialog>
  );
}

export function FirstCycleDialog({
  today,
  onCreated,
}: {
  today: string;
  onCreated: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [receivedDate, setReceivedDate] = useState(today);
  const [nextExpectedDate, setNextExpectedDate] = useState(addDaysISO(today, 30));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const amountPaise = parseRupeesToPaise(amount);
      await api.post('/api/cycles', { amountPaise, receivedDate, nextExpectedDate });
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Unable to start cycle.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-card border border-line rounded-panel p-6 max-w-md mx-auto space-y-5">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-primary">Start your first cycle</h2>
        <p className="text-sm text-secondary">
          Already spent some? Enter what you have left, dated today.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-control bg-[var(--status-danger-soft)] text-danger text-xs">
            {error}
          </div>
        )}
        <Input
          label="Allowance received (₹)"
          type="text"
          inputMode="decimal"
          placeholder="e.g. 5000"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          autoFocus
          required
        />
        <Input
          label="Date received"
          type="date"
          max={today}
          value={receivedDate}
          onChange={(e) => setReceivedDate(e.target.value)}
          required
        />
        <Input
          label="Next expected date"
          type="date"
          min={addDaysISO(today, 1)}
          value={nextExpectedDate}
          onChange={(e) => setNextExpectedDate(e.target.value)}
          required
        />
        <Button type="submit" className="w-full" disabled={saving}>
          {saving ? 'Starting...' : 'Start tracking'}
        </Button>
      </form>
    </div>
  );
}

export function RecordSpendingDialog({
  open,
  onClose,
  today,
  cycleStartDate,
  initialDate,
  existingSpending,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  today: string;
  cycleStartDate: string;
  initialDate?: string;
  existingSpending: DailySpending[];
  onSaved: () => void;
}) {
  const [date, setDate] = useState(initialDate ?? today);
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState<'add' | 'replace'>('add');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);

  const matchedRecord = existingSpending.find((s) => s.spendingDate === date);

  const prevOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;
    if (!justOpened) return;
    const targetDate = initialDate ?? today;
    setDate(targetDate);
    setMode('add');
    setAmount('');
    setError(null);
    requestAnimationFrame(() => amountRef.current?.focus());
  }, [open, initialDate, today]);

  const handleDateChange = (nextDate: string) => {
    setDate(nextDate);
    setMode('add');
    setAmount('');
    setError(null);
  };

  const savePaise = async (totalPaise: number) => {
    setError(null);
    setSaving(true);
    try {
      await api.put(`/api/spending/${date}`, { amountPaise: totalPaise });
      onSaved();
      onClose();
    } catch (err) {
      // Keep typed value on error
      setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Unable to save spending.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const enteredPaise = parseRupeesToPaise(amount, true);
      const totalPaise =
        matchedRecord && mode === 'add' ? matchedRecord.amountPaise + enteredPaise : enteredPaise;
      if (totalPaise > 100_000_000) {
        throw new Error('Daily total cannot exceed ₹10,00,000.');
      }
      await savePaise(totalPaise);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enter a valid amount.');
    }
  };

  let previewTotalPaise: number | null = null;
  if (matchedRecord && mode === 'add' && amount.trim()) {
    try {
      previewTotalPaise = matchedRecord.amountPaise + parseRupeesToPaise(amount, true);
    } catch {
      previewTotalPaise = null;
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Record spending">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-control bg-[var(--status-danger-soft)] text-danger text-xs">
            {error}
          </div>
        )}

        <Input
          label="Date"
          type="date"
          min={cycleStartDate}
          max={today}
          value={date}
          onChange={(e) => handleDateChange(e.target.value)}
          required
        />

        <div className="space-y-1.5">
          {matchedRecord && (
            <div className="flex items-center justify-between text-xs text-secondary">
              <span>
                Already recorded: <strong className="text-primary tabular-nums">{formatPaiseToINR(matchedRecord.amountPaise)}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  if (mode === 'add') {
                    setMode('replace');
                    setAmount(paiseToInputString(matchedRecord.amountPaise));
                  } else {
                    setMode('add');
                    setAmount('');
                  }
                  setError(null);
                  requestAnimationFrame(() => amountRef.current?.focus());
                }}
                className="text-accent hover:underline font-medium"
              >
                {mode === 'add' ? 'Replace total instead' : 'Add to existing instead'}
              </button>
            </div>
          )}

          <Input
            ref={amountRef}
            label={
              matchedRecord
                ? mode === 'add'
                  ? 'Add spending for this day (₹)'
                  : 'Total spent this day (₹)'
                : 'Total spent this day (₹)'
            }
            type="text"
            inputMode="decimal"
            placeholder={matchedRecord && mode === 'add' ? 'e.g. 100' : '0'}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            hint={
              matchedRecord && mode === 'add'
                ? previewTotalPaise !== null
                  ? `New total for this day will be ${formatPaiseToINR(previewTotalPaise)}.`
                  : 'Added to your existing total for this day.'
                : matchedRecord
                  ? `Replaces ${formatPaiseToINR(matchedRecord.amountPaise)} for this day.`
                  : 'Press Enter to save.'
            }
            required
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={saving}
            onClick={() => savePaise(0)}
          >
            Spent nothing
          </Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}

export function ReceiptDialog({
  open,
  onClose,
  today,
  cycle,
  editing,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  today: string;
  cycle: Cycle;
  editing: MoneyReceipt | null;
  onSaved: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [receivedDate, setReceivedDate] = useState(today);
  const [nextExpectedDate, setNextExpectedDate] = useState(cycle.nextExpectedDate);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAmount(editing ? paiseToInputString(editing.amountPaise) : '');
    setReceivedDate(editing ? editing.receivedDate : today);
    setNextExpectedDate(cycle.nextExpectedDate);
    setError(null);
  }, [open, editing, today, cycle.nextExpectedDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const amountPaise = parseRupeesToPaise(amount);
      if (editing) {
        await api.patch(`/api/receipts/${editing.id}`, { amountPaise, receivedDate });
      } else {
        await api.post('/api/receipts', { amountPaise, receivedDate });
      }
      if (nextExpectedDate && nextExpectedDate !== cycle.nextExpectedDate) {
        await api.patch(`/api/cycles/${cycle.id}`, { nextExpectedDate });
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Unable to save receipt.');
    } finally {
      setSaving(false);
    }
  };

  const effectiveStart =
    receivedDate && receivedDate < cycle.startDate ? receivedDate : cycle.startDate;

  return (
    <Dialog open={open} onClose={onClose} title={editing ? 'Edit money received' : 'Add money'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-control bg-[var(--status-danger-soft)] text-danger text-xs">
            {error}
          </div>
        )}
        <Input
          label="Amount (₹)"
          type="text"
          inputMode="decimal"
          placeholder="e.g. 2000"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          autoFocus
          required
        />
        <Input
          label="Date received"
          type="date"
          max={today}
          value={receivedDate}
          onChange={(e) => setReceivedDate(e.target.value)}
          required
        />
        <Input
          label="Use until (next expected allowance)"
          type="date"
          min={addDaysISO(effectiveStart, 1) || undefined}
          value={nextExpectedDate}
          onChange={(e) => setNextExpectedDate(e.target.value)}
          hint="Your daily budget splits your remaining balance up to this date."
          required
        />
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? 'Saving...' : editing ? 'Save changes' : 'Add money'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function EditCycleDatesDialog({
  open,
  onClose,
  cycle,
  today,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  cycle: Cycle;
  today: string;
  onSaved: () => void;
}) {
  const [startDate, setStartDate] = useState(cycle.startDate);
  const [nextExpectedDate, setNextExpectedDate] = useState(cycle.nextExpectedDate);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStartDate(cycle.startDate);
    setNextExpectedDate(cycle.nextExpectedDate);
    setError(null);
  }, [open, cycle]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await api.patch(`/api/cycles/${cycle.id}`, { startDate, nextExpectedDate });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update dates.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Update cycle dates">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-control bg-[var(--status-danger-soft)] text-danger text-xs">
            {error}
          </div>
        )}
        <Input
          label="Start date"
          type="date"
          max={today}
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          required
        />
        <Input
          label="Next expected date"
          type="date"
          min={addDaysISO(startDate, 1) || undefined}
          value={nextExpectedDate}
          onChange={(e) => setNextExpectedDate(e.target.value)}
          required
        />
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? 'Saving...' : 'Save dates'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function StartNewCycleDialog({
  open,
  onClose,
  activeCycle,
  today,
  receipts,
  spending,
  onStarted,
}: {
  open: boolean;
  onClose: () => void;
  activeCycle: Cycle;
  today: string;
  receipts: MoneyReceipt[];
  spending: DailySpending[];
  onStarted: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [receivedDate, setReceivedDate] = useState(today);
  const [nextExpectedDate, setNextExpectedDate] = useState(addDaysISO(today, 30));
  const [carryForward, setCarryForward] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAmount('');
    setReceivedDate(today);
    setNextExpectedDate(addDaysISO(today, 30));
    setCarryForward(false);
    setError(null);
  }, [open, today]);

  const isSameDayReset = receivedDate === activeCycle.startDate;
  // Preview of records that will move and resulting closing balance
  const movingReceipts = isSameDayReset
    ? []
    : receipts.filter((r) => r.receivedDate >= receivedDate);
  const stayingReceipts = isSameDayReset
    ? receipts
    : receipts.filter((r) => r.receivedDate < receivedDate);
  const movingSpending = isSameDayReset
    ? []
    : spending.filter((s) => s.spendingDate >= receivedDate);
  const stayingSpending = isSameDayReset
    ? spending
    : spending.filter((s) => s.spendingDate < receivedDate);

  const closingBalancePaise =
    activeCycle.carriedForwardPaise +
    stayingReceipts.reduce((sum, r) => sum + r.amountPaise, 0) -
    stayingSpending.reduce((sum, s) => sum + s.amountPaise, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const amountPaise = parseRupeesToPaise(amount);
      await api.post(`/api/cycles/${activeCycle.id}/close`, {
        amountPaise,
        receivedDate,
        nextExpectedDate,
        carryForward,
      });
      onStarted();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Unable to start cycle.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Start new cycle"
      description="Starts a fresh allowance period and clears the old total money from your active screen."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-control bg-[var(--status-danger-soft)] text-danger text-xs">
            {error}
          </div>
        )}

        <Input
          label="New allowance amount (₹)"
          type="text"
          inputMode="decimal"
          placeholder="e.g. 5000"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          autoFocus
          required
        />
        <Input
          label="Date received"
          type="date"
          min={activeCycle.startDate}
          max={today}
          value={receivedDate}
          onChange={(e) => setReceivedDate(e.target.value)}
          required
        />
        <Input
          label="Next expected date"
          type="date"
          min={addDaysISO(today, 1)}
          value={nextExpectedDate}
          onChange={(e) => setNextExpectedDate(e.target.value)}
          required
        />

        <label className="flex items-start gap-2.5 text-sm text-primary cursor-pointer">
          <input
            type="checkbox"
            checked={carryForward}
            onChange={(e) => setCarryForward(e.target.checked)}
            className="mt-0.5 accent-[var(--accent-primary)]"
          />
          <span>
            Carry forward remaining balance ({formatPaiseToINR(closingBalancePaise)})
            <span className="block text-xs text-muted mt-0.5">
              Leave unchecked to remove the old total money and start completely fresh.
            </span>
          </span>
        </label>

        {(movingReceipts.length > 0 || movingSpending.length > 0) && (
          <div className="pt-2 border-t border-line text-xs text-secondary space-y-1">
            <p className="font-medium text-primary">
              Records moving to the new cycle (dated {formatDateShort(receivedDate)} or later)
            </p>
            {movingReceipts.length > 0 && (
              <p className="tabular-nums">{movingReceipts.length} money receipt(s)</p>
            )}
            {movingSpending.length > 0 && (
              <p className="tabular-nums">{movingSpending.length} daily spending record(s)</p>
            )}
          </div>
        )}

        <p className="text-xs text-secondary leading-relaxed pt-1">
          Past expenses are preserved in closed cycle history. Closed cycle records are read-only and cannot be edited or accessed from the active cycle.
        </p>

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? 'Starting...' : 'Close & start new cycle'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
