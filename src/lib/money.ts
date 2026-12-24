import type { Bill, Cur, Data, ISO, Spend } from '../types';
import { daysBetween, periodOf, toISO, within, type Period } from './dates';

/* ---------- writing numbers ---------- */

let digits: 'arab' | 'latn' = 'arab';
export const setDigits = (d: 'arab' | 'latn') => { digits = d; };

export function num(n: number, places = 0): string {
  const s = new Intl.NumberFormat('en-US', { maximumFractionDigits: places }).format(n).replace(/^-0$/, '0');
  return digits === 'latn' ? s : s.replace(/[\d.,]/g, (c) => (c === ',' ? '٬' : c === '.' ? '٫' : '٠١٢٣٤٥٦٧٨٩'[+c]));
}
const dollarPlaces = (n: number) => (Math.abs(n) < 100 ? 2 : Math.abs(n) < 1000 ? 1 : 0);
/** A total or an estimate: rounded to what is worth reading. */
export const fig = (n: number, cur: Cur) => num(n, cur === 'usd' ? dollarPlaces(n) : 0);
export const CUR: Record<Cur, string> = { syp: 'ليرة', usd: '$' };
export const money = (n: number, cur: Cur) => `${fig(n, cur)} ${CUR[cur]}`;
/** An amount as it was typed, never rounded away. */
export const exact = (n: number, cur: Cur) => `${num(n, 2)} ${CUR[cur]}`;

/** Reads "١٬٢٠٠٫٥" or "1,200.5". null when it is not a number above zero. */
export function readNumber(text: string): number | null {
  const s = text.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/٫/g, '.').replace(/[,٬\s]/g, '');
  const n = /^(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
  return Number.isFinite(n) && n > 0 && n < 1e12 ? n : null;
}

/** People still quote the rate in old liras: 14500 means 145. */
export const fixRate = (n: number) => (n >= 2000 ? n / 100 : n);

/* ---------- adding up ---------- */

export interface Cash { syp: number; usd: number }
/** What one spend was worth in both currencies, on its own day. */
export const cash = (s: Pick<Spend, 'amount' | 'cur' | 'rate'>): Cash =>
  s.cur === 'syp' ? { syp: s.amount, usd: s.amount / s.rate } : { syp: s.amount * s.rate, usd: s.amount };
export const sum = (rows: Pick<Spend, 'amount' | 'cur' | 'rate'>[]): Cash =>
  rows.reduce((t, s) => { const c = cash(s); return { syp: t.syp + c.syp, usd: t.usd + c.usd }; }, { syp: 0, usd: 0 });

export interface Budget { income: number; bills: number; save: number; total: number; byHand: boolean }

/** What was paid for a bill this month, and its cost in dollars: the estimate until it is paid. */
export function billCost(d: Data, b: Bill, p: Period): { usd: number; paid: Spend[] } {
  const paid = d.spends.filter((s) => s.billId === b.id && within(s.date, p));
  return { paid, usd: paid.length ? sum(paid).usd : cash({ ...b, rate: d.settings.rate }).usd };
}

/** Paid bills count as paid, even if the bill itself was deleted since. A bill counts from the month it was added. */
function billsOf(d: Data, p: Period): number {
  const paid = d.spends.filter((s) => s.billId && within(s.date, p));
  const open = d.bills.filter((b) => toISO(new Date(b.order)) <= p.end && !paid.some((s) => s.billId === b.id));
  return sum(paid).usd + sum(open.map((b) => ({ ...b, rate: d.settings.rate }))).usd;
}

/** Everything in dollars. `total` is the money for daily spending. */
export function budgetOf(d: Data, p: Period): Budget {
  const month = d.months[p.key] ?? {};
  const income = month.income ?? d.settings.income;
  const bills = billsOf(d, p);
  const save = d.settings.save;
  return { income, bills, save, total: month.pot ?? income - bills - save, byHand: month.pot !== undefined };
}

export const daily = (d: Data, p: { start: ISO; end: ISO }) => d.spends.filter((s) => !s.billId && within(s.date, p));

export interface Today {
  /** ok: under today's share. over: past it. out: the month's money is gone. */
  state: 'ok' | 'over' | 'out';
  period: Period;
  /** Today's share, set by what was spent before today. Dollars. */
  share: number;
  /** Left of the share; negative when past it. */
  left: number;
  spent: Cash;
  /** Days to go, today included. */
  days: number;
  monthLeft: number;
  /** Tomorrow's share, or null on the last day of the month. */
  tomorrow: number | null;
}

export function todayOf(d: Data, today: ISO): Today {
  const period = periodOf(today, d.settings.payday);
  const { total } = budgetOf(d, period);
  const rows = daily(d, period);
  const before = sum(rows.filter((s) => s.date < today)).usd;
  const spent = sum(rows.filter((s) => s.date === today));
  const days = daysBetween(today, period.end) + 1;
  const share = (total - before) / days;
  const monthLeft = total - before - spent.usd;
  const left = share - spent.usd;
  // Half a cent of slack, so rounding never flips a day into the red.
  const state = share <= 0.005 || monthLeft < -0.005 ? 'out' : left < -0.005 ? 'over' : 'ok';
  return { state, period, share, left, spent, days, monthLeft, tomorrow: days > 1 ? monthLeft / (days - 1) : null };
}

/* ---------- saving ---------- */

export const savedSoFar = (d: Data) => d.goal.start + Object.values(d.months).reduce((t, m) => t + (m.closed ?? 0), 0);

/** The month that just ended, if nobody has said yet what was saved from it. */
export function closing(d: Data, today: ISO): { period: Period; left: number } | null {
  const now = periodOf(today, d.settings.payday);
  if (daysBetween(now.start, today) > 9) return null;
  const [y, m] = now.key.split('-').map(Number);
  const prev = periodOf(`${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, '0')}-28`, d.settings.payday);
  if (d.months[prev.key]?.closed !== undefined || !d.spends.some((s) => within(s.date, prev))) return null;
  const b = budgetOf(d, prev);
  return { period: prev, left: Math.max(0, b.total - sum(daily(d, prev)).usd + (b.byHand ? 0 : b.save)) };
}
