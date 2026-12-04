import { ENV } from '../env';

const inrWholeFormatter = new Intl.NumberFormat(ENV.LOCALE || 'en-IN', {
  style: 'currency',
  currency: ENV.CURRENCY || 'INR',
  maximumFractionDigits: 0,
});

const inrExactFormatter = new Intl.NumberFormat(ENV.LOCALE || 'en-IN', {
  style: 'currency',
  currency: ENV.CURRENCY || 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function paiseToRupees(paise: number): number {
  return paise / 100;
}

export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) return 0;
  return Math.round(rupees * 100);
}

/**
 * Formats integer paise in Indian numbering (e.g. ₹1,25,000).
 * Rounds whole-rupee values cleanly unless showDecimalsIfNonZero is set and paise % 100 !== 0.
 */
export function formatINR(
  paise: number,
  options: { showDecimalsIfNonZero?: boolean; signed?: boolean } = {}
): string {
  const safe = Number.isFinite(paise) ? paise : 0;
  const absPaise = Math.abs(safe);
  const hasFractional = absPaise % 100 !== 0;
  const rupees = absPaise / 100;

  const formatted =
    options.showDecimalsIfNonZero && hasFractional
      ? inrExactFormatter.format(rupees)
      : inrWholeFormatter.format(Math.round(rupees));

  if (safe < 0) return `-${formatted}`;
  if (options.signed && safe > 0) return `+${formatted}`;
  return formatted;
}

/**
 * Formats a Date into local YYYY-MM-DD without UTC conversion drift.
 */
export function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function getTodayString(now: Date = new Date()): string {
  return toLocalDateString(now);
}

export function getYesterdayString(now: Date = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return toLocalDateString(d);
}

export function addDays(dateStr: string, deltaDays: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + deltaDays);
  return toLocalDateString(d);
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function getPreviousMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getDaysInMonth(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

export function getMonthBounds(monthKey: string): { start: string; end: string; daysInMonth: number } {
  const [y, m] = monthKey.split('-').map(Number);
  const daysInMonth = getDaysInMonth(y, m - 1);
  const start = `${y}-${String(m).padStart(2, '0')}-01`;
  const end = `${y}-${String(m).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;
  return { start, end, daysInMonth };
}

export function getDaysElapsedInMonth(monthKey: string, now: Date = new Date()): number {
  const [y, m] = monthKey.split('-').map(Number);
  const daysInMonth = getDaysInMonth(y, m - 1);
  const currentKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  if (monthKey === currentKey) {
    return Math.max(1, now.getDate());
  }
  if (monthKey < currentKey) {
    return daysInMonth;
  }
  return 1;
}

export function formatMonthTitle(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatDayHeader(dateStr: string, now: Date = new Date()): string {
  const today = getTodayString(now);
  const yesterday = getYesterdayString(now);
  const d = parseLocalDate(dateStr);
  const shortDate = d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });

  if (dateStr === today) return `Today · ${shortDate}`;
  if (dateStr === yesterday) return `Yesterday · ${shortDate}`;
  const weekday = d.toLocaleDateString('en-IN', { weekday: 'short' });
  return `${weekday} · ${shortDate}`;
}

export function enumerateDateRange(startDate: string, endDate: string): string[] {
  if (startDate > endDate) return [];
  const result: string[] = [];
  let cursor = startDate;
  while (cursor <= endDate) {
    result.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return result;
}
