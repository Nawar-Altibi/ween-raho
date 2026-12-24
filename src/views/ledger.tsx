import type { ISO, Spend } from '../types';
import { CATS } from '../lib/cats';
import { exact, fig, sum } from '../lib/money';
import { nearDay } from '../lib/words';
import { openSheet, useStore } from '../store';
import { CatIcon } from '../ui';

export function SpendRow({ s, fresh }: { s: Spend; fresh?: boolean }) {
  return (
    <li className={fresh ? 'entry fresh' : 'entry'}>
      <button type="button" onClick={() => openSheet({ type: 'spend', id: s.id })}>
        <CatIcon cat={s.cat} />
        <span className="what">{s.title || CATS[s.cat]}{s.billId && <small>فاتورة ثابتة</small>}</span>
        <span className="price">{exact(s.amount, s.cur)}</span>
      </button>
    </li>
  );
}

/** One day's lines, latest first, closed with its total. */
export function Day({ date, today, rows, fresh, empty, level: H = 'h2' }: { date: ISO; today: ISO; rows: Spend[]; fresh?: Set<string>; empty?: string; level?: 'h2' | 'h3' }) {
  const show = useStore((s) => s.settings.show);
  return (
    <section className="day">
      <H><span>{nearDay(date, today)}</span>{rows.length > 0 && <b>{fig(sum(rows)[show], show)} {show === 'usd' ? '$' : 'ليرة'}</b>}</H>
      <ul>
        {rows.map((s) => <SpendRow key={s.id} s={s} fresh={fresh?.has(s.id)} />)}
      </ul>
      {empty && rows.length === 0 && <p className="muted">{empty}</p>}
    </section>
  );
}

/** Days with something written in them, latest first. */
export function groupDays(rows: Spend[]): [ISO, Spend[]][] {
  const days = new Map<ISO, Spend[]>();
  for (const s of rows.toSorted((a, b) => b.date.localeCompare(a.date) || b.order - a.order)) days.set(s.date, [...(days.get(s.date) ?? []), s]);
  return [...days];
}
