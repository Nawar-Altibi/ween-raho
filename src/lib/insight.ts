import type { CatId, Data, ISO, Spend } from '../types';
import { fold } from './cats';
import { addDays, daysBetween, periodOf, shiftPeriod, weekStart } from './dates';
import { daily, sum, type Cash } from './money';

export type Insight =
  | { kind: 'wait' }
  /** A category costs more than on the same days last month. */
  | { kind: 'up'; cat: CatId; by: Cash; days: number }
  /** Something small, bought often. `once`: what one less a week keeps in four weeks. */
  | { kind: 'often'; title: string; times: number; total: Cash; once: Cash; days: number }
  | { kind: 'down'; by: Cash; days: number }
  | { kind: 'top'; cat: CatId; part: number; total: Cash; days: number };

export function byCat(rows: Spend[]): Map<CatId, Spend[]> {
  const m = new Map<CatId, Spend[]>();
  for (const s of rows) m.set(s.cat, [...(m.get(s.cat) ?? []), s]);
  return m;
}
const minus = (a: Cash, b: Cash): Cash => ({ syp: a.syp - b.syp, usd: a.usd - b.usd });

/** Last month's daily spending over the same number of days, or null if it was not tracked from its start. */
export function sameDaysBefore(d: Data, start: ISO, days: number): Spend[] | null {
  const prev = shiftPeriod(periodOf(start, d.settings.payday), -1, d.settings.payday);
  const first = d.spends.reduce((m, s) => (s.date < m ? s.date : m), '9999');
  if (daysBetween(prev.start, first) > 2) return null;
  const last = addDays(prev.start, Math.min(days, prev.days) - 1);
  return daily(d, { start: prev.start, end: last });
}

/** One thing worth saying, worked out from full weeks only, so it holds still until Saturday. */
export function insight(d: Data, today: ISO): Insight {
  const until = addDays(weekStart(today), -1);
  const recentFrom = addDays(until, -27);
  const recent = daily(d, { start: recentFrom, end: until });
  if (recent.length < 7) return { kind: 'wait' };

  const p = periodOf(until, d.settings.payday);
  const days = daysBetween(p.start, until) + 1;
  const now = daily(d, { start: p.start, end: until });
  const before = days >= 7 ? sameDaysBefore(d, p.start, days) : null;

  if (before?.length) {
    const was = byCat(before);
    const rise = [...byCat(now)].map(([cat, rows]) => {
      const old = sum(was.get(cat) ?? []);
      return { cat, old, by: minus(sum(rows), old) };
    }).filter((x) => x.by.usd >= Math.max(3, x.old.usd * 0.2) && x.by.syp > 0).sort((a, b) => b.by.usd - a.by.usd)[0];
    if (rise) return { kind: 'up', cat: rise.cat, by: rise.by, days };
  }

  const titles = new Map<string, Spend[]>();
  for (const s of recent) if (s.title && s.cat !== 'food' && s.cat !== 'health') titles.set(fold(s.title), [...(titles.get(fold(s.title)) ?? []), s]);
  const often = [...titles.values()].filter((r) => r.length >= 6).map((rows) => ({ rows, total: sum(rows) })).sort((a, b) => b.total.usd - a.total.usd)[0];
  if (often) {
    const n = often.rows.length;
    const first = recent.reduce((m, s) => (s.date < m ? s.date : m), until);
    return {
      kind: 'often', title: often.rows.at(-1)!.title, times: n, total: often.total,
      once: { syp: (often.total.syp / n) * 4, usd: (often.total.usd / n) * 4 }, days: daysBetween(first, until) + 1,
    };
  }

  if (before?.length) {
    const by = minus(sum(before), sum(now));
    if (by.usd >= 3 && by.syp > 0) return { kind: 'down', by, days };
  }
  const rows = now.length >= 5 ? now : recent;
  const all = sum(rows).usd;
  const [cat, list] = [...byCat(rows)].sort((a, b) => sum(b[1]).usd - sum(a[1]).usd)[0];
  return { kind: 'top', cat, part: sum(list).usd / all, total: sum(list), days: rows === now ? days : 28 };
}
