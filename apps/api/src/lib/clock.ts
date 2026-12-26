/**
 * Injectable clock for computing "today" in Asia/Kolkata (IST, UTC+05:30).
 */
export type Clock = () => Date;

export const systemClock: Clock = () => new Date();

/**
 * Returns the calendar date in Asia/Kolkata as a YYYY-MM-DD string.
 */
export function getTodayISTString(clock: Clock = systemClock): string {
  const now = clock();
  return now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function parseISODateToUTC(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatUTCDateToISO(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Exact integer calendar-day difference: dateB - dateA.
 */
export function diffDaysISO(dateA: string, dateB: string): number {
  const a = parseISODateToUTC(dateA).getTime();
  const b = parseISODateToUTC(dateB).getTime();
  return Math.round((b - a) / 86_400_000);
}

/**
 * Adds (or subtracts) calendar days to a YYYY-MM-DD date string.
 */
export function addDaysISO(iso: string, days: number): string {
  const dt = parseISODateToUTC(iso);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatUTCDateToISO(dt);
}

/**
 * Lists every YYYY-MM-DD date from startISO through endISO inclusive.
 */
export function listDatesInclusive(startISO: string, endISO: string): string[] {
  const totalDays = diffDaysISO(startISO, endISO);
  if (totalDays < 0) return [];
  const result: string[] = [];
  const cursor = parseISODateToUTC(startISO);
  for (let i = 0; i <= totalDays; i += 1) {
    result.push(formatUTCDateToISO(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return result;
}
