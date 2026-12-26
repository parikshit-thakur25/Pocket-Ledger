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
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError(null);
    }
  }, [open, initialMode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res =
        mode === 'login'
          ? await api.post<{ user: User }>('/api/auth/login', { email, password })
          : await api.post<{ user: User }>('/api/auth/register', { name, email, password });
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
      title={mode === 'login' ? 'Sign in to PocketLedger' : 'Create your account'}
      description="Make your pocket money last."
    >
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-control bg-subtle border border-line">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`h-8 rounded-control text-xs font-medium pl-transition ${
              mode === 'login' ? 'bg-card text-primary' : 'text-muted hover:text-primary'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`h-8 rounded-control text-xs font-medium pl-transition ${
              mode === 'register' ? 'bg-card text-primary' : 'text-muted hover:text-primary'
            }`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-control bg-[var(--status-danger-soft)] text-danger text-xs">
              {error}
            </div>
          )}

          {mode === 'register' && (
            <Input
              label="Name"
              type="text"
              autoComplete="name"
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          )}

          <Input
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@college.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <PasswordInput
            label="Password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
          </Button>
        </form>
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
    const existing = existingSpending.find((s) => s.spendingDate === targetDate);
    setAmount(existing ? paiseToInputString(existing.amountPaise) : '');
    setError(null);
    requestAnimationFrame(() => amountRef.current?.focus());
  }, [open, initialDate, today, existingSpending]);

  const handleDateChange = (nextDate: string) => {
    setDate(nextDate);
    const existing = existingSpending.find((s) => s.spendingDate === nextDate);
    setAmount(existing ? paiseToInputString(existing.amountPaise) : '');
    setError(null);
  };

  const savePaise = async (amountPaise: number) => {
    setError(null);
    setSaving(true);
    try {
      await api.put(`/api/spending/${date}`, { amountPaise });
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
      const amountPaise = parseRupeesToPaise(amount, true);
      await savePaise(amountPaise);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enter a valid amount.');
    }
  };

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

        <Input
          ref={amountRef}
          label="Total spent this day (₹)"
          type="text"
          inputMode="decimal"
          placeholder="0"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          hint={
            matchedRecord
              ? `Existing entry (${formatPaiseToINR(matchedRecord.amountPaise)}) will be replaced.`
              : 'Press Enter to save.'
          }
          required
        />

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
  cycleStartDate,
  editing,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  today: string;
  cycleStartDate: string;
  editing: MoneyReceipt | null;
  onSaved: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [receivedDate, setReceivedDate] = useState(today);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAmount(editing ? paiseToInputString(editing.amountPaise) : '');
    setReceivedDate(editing ? editing.receivedDate : today);
    setError(null);
  }, [open, editing, today]);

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
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Unable to save receipt.');
    } finally {
      setSaving(false);
    }
  };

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
          min={cycleStartDate}
          max={today}
          value={receivedDate}
          onChange={(e) => setReceivedDate(e.target.value)}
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
          min={addDaysISO(startDate, 1)}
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
  const [carryForward, setCarryForward] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAmount('');
    setReceivedDate(today);
    setNextExpectedDate(addDaysISO(today, 30));
    setCarryForward(true);
    setError(null);
  }, [open, today]);

  // Preview of records that will move and resulting closing balance
  const movingReceipts = receipts.filter((r) => r.receivedDate >= receivedDate);
  const stayingReceipts = receipts.filter((r) => r.receivedDate < receivedDate);
  const movingSpending = spending.filter((s) => s.spendingDate >= receivedDate);
  const stayingSpending = spending.filter((s) => s.spendingDate < receivedDate);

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

  // A new cycle must start after the current cycle's start date and cannot be in the future.
  const canStartNewCycle = activeCycle.startDate < today;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Start new cycle"
      description="Closes the current cycle and begins a new allowance period."
    >
      {!canStartNewCycle ? (
        <div className="space-y-4">
          <div className="p-3.5 rounded-control bg-subtle border border-line text-sm text-secondary space-y-1.5">
            <p className="font-medium text-primary">Cannot start a new cycle today</p>
            <p className="text-xs leading-relaxed">
              Your current cycle started today ({formatDateShort(activeCycle.startDate)}). A new
              cycle must start on a later date (tomorrow or after). If you need to adjust today&apos;s
              allowance, edit the receipt or add money instead.
            </p>
          </div>
          <div className="flex justify-end">
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Got it
            </Button>
          </div>
        </div>
      ) : (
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
          min={addDaysISO(activeCycle.startDate, 1)}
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
            Carry forward balance ({formatPaiseToINR(closingBalancePaise)})
            <span className="block text-xs text-muted mt-0.5">
              {closingBalancePaise < 0
                ? 'A deficit carries forward the same way as a surplus.'
                : 'Closed cycles become read-only after this.'}
            </span>
          </span>
        </label>

        {(movingReceipts.length > 0 || movingSpending.length > 0) && (
          <div className="p-3 rounded-control bg-subtle border border-line text-xs text-secondary space-y-1">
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

        <p className="text-xs text-warning bg-[var(--status-warning-soft)] p-3 rounded-control">
          If you already logged this allowance with "Add money", delete that earlier entry before starting the new cycle to avoid double counting.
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
      )}
    </Dialog>
  );
}
