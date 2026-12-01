const GUATEMALA_OFFSET_MS = -6 * 60 * 60 * 1000; // GMT-6 fixed (Guatemala has no DST)

function getGuatemalaShiftedDate(epochMs: number = Date.now()): Date {
  return new Date(epochMs + GUATEMALA_OFFSET_MS);
}

const MONTHS_ES = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
];

const WEEKDAYS_SHORT_ES = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
const WEEKDAYS_LONG_ES = [
  'Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Returns YYYY-MM-DD strictly in Guatemala GMT-6.
 */
export function getGuatemalaDateKey(epochMs: number = Date.now()): string {
  const d = getGuatemalaShiftedDate(epochMs);
  const year = d.getUTCFullYear();
  const month = pad2(d.getUTCMonth() + 1);
  const day = pad2(d.getUTCDate());
  return `${year}-${month}-${day}`;
}

/**
 * Returns full formatted date & time strictly in Guatemala (GMT-6),
 * e.g. "01/12/2026 09:30:15 (GMT-6)".
 */
export function formatGuatemalaDateTime(epochMs: number = Date.now()): string {
  const d = getGuatemalaShiftedDate(epochMs);
  const day = pad2(d.getUTCDate());
  const month = pad2(d.getUTCMonth() + 1);
  const year = d.getUTCFullYear();
  const hours = pad2(d.getUTCHours());
  const minutes = pad2(d.getUTCMinutes());
  const seconds = pad2(d.getUTCSeconds());
  return `${day}/${month}/${year} ${hours}:${minutes}:${seconds} (GMT-6)`;
}

export function formatGuatemalaTimeOnly(epochMs: number = Date.now()): string {
  const d = getGuatemalaShiftedDate(epochMs);
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())}`;
}

export function formatGuatemalaShortDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  return `${pad2(d)} ${MONTHS_ES[m - 1] || ''} ${y}`;
}

/**
 * Day of week (0 = Sunday .. 6 = Saturday) for a YYYY-MM-DD Guatemala dateKey.
 */
export function getDayOfWeekFromDateKey(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  return utcDate.getUTCDay();
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  utcDate.setUTCDate(utcDate.getUTCDate() + deltaDays);
  return `${utcDate.getUTCFullYear()}-${pad2(utcDate.getUTCMonth() + 1)}-${pad2(utcDate.getUTCDate())}`;
}

export function getWeekdayLetterEs(dayOfWeek: number): string {
  return WEEKDAYS_SHORT_ES[dayOfWeek] ?? '';
}

export function getWeekdayNameEs(dayOfWeek: number): string {
  return WEEKDAYS_LONG_ES[dayOfWeek] ?? '';
}
