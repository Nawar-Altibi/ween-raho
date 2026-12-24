import type { ISO } from '../types';

const pad = (n: number) => String(n).padStart(2, '0');
export const toISO = (d: Date): ISO => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = (): ISO => toISO(new Date());

/* Day math runs in UTC, so a clock change never drops or repeats a day. */
const utc = (iso: ISO) => Date.parse(`${iso}T00:00:00Z`);
const back = (ms: number): ISO => new Date(ms).toISOString().slice(0, 10);
export const addDays = (iso: ISO, n: number): ISO => back(utc(iso) + n * 86_400_000);
/** Whole days from a to b. */
export const daysBetween = (a: ISO, b: ISO): number => Math.round((utc(b) - utc(a)) / 86_400_000);
export const weekday = (iso: ISO): number => new Date(utc(iso)).getUTCDay();
/** The Saturday this day's week began on. */
export const weekStart = (iso: ISO): ISO => addDays(iso, -((weekday(iso) + 1) % 7));

export const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];

/** A money month: from one payday to the day before the next. */
export interface Period { key: string; start: ISO; end: ISO; days: number }

function periodFrom(y: number, m: number, payday: number): Period {
  const at = (yy: number, mm: number) => back(Date.UTC(yy, mm, payday));
  const start = at(y, m);
  const next = at(y, m + 1);
  return { key: start.slice(0, 7), start, end: addDays(next, -1), days: daysBetween(start, next) };
}

export function periodOf(iso: ISO, payday: number): Period {
  const [y, m, d] = iso.split('-').map(Number);
  return periodFrom(y, d >= payday ? m - 1 : m - 2, payday);
}
export function shiftPeriod(p: Period, n: number, payday: number): Period {
  const [y, m] = p.key.split('-').map(Number);
  return periodFrom(y, m - 1 + n, payday);
}
export const within = (iso: ISO, p: { start: ISO; end: ISO }) => iso >= p.start && iso <= p.end;
