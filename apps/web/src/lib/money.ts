export const MAX_ENTRY_PAISE = 100_000_000; // ₹10,00,000

/**
 * Pure string-based parser: converts rupee text to exact integer paise.
 * Never uses float multiplication. Allows at most 2 decimals and ₹10,00,000.
 */
export function parseRupeesToPaise(input: string, allowZero = false): number {
  const cleaned = input.replace(/,/g, '').replace(/₹/g, '').trim();
  if (!cleaned) {
    throw new Error('Enter an amount.');
  }
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new Error('Enter a valid amount with at most 2 decimal places.');
  }
  const [rupeesStr, paiseStr = ''] = cleaned.split('.');
  const rupees = Number(rupeesStr);
  const paise = Number(paiseStr.padEnd(2, '0'));
  const total = rupees * 100 + paise;
  if (!Number.isSafeInteger(total)) {
    throw new Error('Amount is too large.');
  }
  if (!allowZero && total <= 0) {
    throw new Error('Amount must be greater than ₹0.');
  }
  if (total > MAX_ENTRY_PAISE) {
    throw new Error('Amount cannot exceed ₹10,00,000.');
  }
  return total;
}

export function formatPaiseToINR(paise: number, wholeRupeesOnly = false): string {
  const abs = Math.abs(paise);
  const sign = paise < 0 ? '-' : '';
  const hasDecimals = !wholeRupeesOnly && abs % 100 !== 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format((wholeRupeesOnly ? Math.floor(abs / 100) * 100 : abs) / 100);
  return `${sign}${formatted}`;
}

export function paiseToInputString(paise: number): string {
  if (paise % 100 === 0) return String(paise / 100);
  return (paise / 100).toFixed(2);
}

function isValidISO(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === iso;
}

export function formatDateShort(iso: string): string {
  if (!isValidISO(iso)) return iso || '—';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatDateDayMonth(iso: string): string {
  if (!isValidISO(iso)) return iso || '—';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(dt);
}

export function addDaysISO(iso: string, days: number): string {
  if (!isValidISO(iso)) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function listDatesInclusive(startISO: string, endISO: string): string[] {
  if (!isValidISO(startISO) || !isValidISO(endISO)) return [];
  const [sy, sm, sd] = startISO.split('-').map(Number);
  const [ey, em, ed] = endISO.split('-').map(Number);
  const start = new Date(Date.UTC(sy, sm - 1, sd));
  const end = new Date(Date.UTC(ey, em - 1, ed));
  const out: string[] = [];
  const cur = new Date(start.getTime());
  while (cur.getTime() <= end.getTime()) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}
