import { Trash2 } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { EASE, knock, still, useDrag } from '../drag';
import type { ISO, Spend } from '../types';
import { CATS } from '../lib/cats';
import { exact, fig, sum } from '../lib/money';
import { nearDay } from '../lib/words';
import { openSheet, undoable, useStore } from '../store';
import { CatIcon, useWide } from '../ui';

export function SpendRow({ s, fresh }: { s: Spend; fresh?: boolean }) {
  const wide = useWide();
  const cls = fresh ? 'entry fresh' : 'entry';
  const line = (
    <button type="button" onClick={() => openSheet({ type: 'spend', id: s.id })}>
      <CatIcon cat={s.cat} />
      <span className="what">{s.title || CATS[s.cat]}{s.billId && <small>فاتورة ثابتة</small>}</span>
      <span className="price">{exact(s.amount, s.cur)}</span>
    </button>
  );
  if (!wide) return <Slide id={s.id} className={cls}>{line}</Slide>;
  return (
    <li className={cls}>
      {line}
      <button type="button" className="icon-btn bin" aria-label={`امحي ${s.title || CATS[s.cat]}`} onClick={() => rub(s.id)}><Trash2 aria-hidden /></button>
    </li>
  );
}
const rub = (id: string) => undoable('انمحى السطر', () => useStore.getState().removeSpend(id));

/** On a phone a line slides right under the finger and is rubbed out. It can be taken back. */
function Slide({ id, className, children }: { id: string; className: string; children: ReactNode }) {
  const li = useRef<HTMLLIElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const far = useRef(false);
  const FAR = 104;
  const drag = useDrag({
    can: (axis, way) => axis === 'x' && way === 1,
    move: (d) => {
      front.current!.style.transform = `translateX(${d < 0 ? d * 0.15 : d > FAR ? FAR + (d - FAR) * 0.45 : d}px)`;
      const now = d > FAR;
      if (now !== far.current) { far.current = now; li.current!.toggleAttribute('data-ready', now); if (now) knock(); }
    },
    end: (d, v) => {
      const el = front.current!;
      const from = el.style.transform || 'none';
      const go = far.current || (d > 40 && v > 0.6);
      far.current = false;
      el.style.transform = '';
      if (!go) { el.animate([{ transform: from }, { transform: 'none' }], { duration: still() ? 0 : 280, easing: EASE }); li.current!.removeAttribute('data-ready'); return; }
      if (still()) { rub(id); return; }
      const h = li.current!.offsetHeight;
      el.animate([{ transform: from }, { transform: 'translateX(110%)' }], { duration: 220, easing: EASE, fill: 'forwards' });
      li.current!.animate([{ height: `${h}px` }, { height: '0px' }], { duration: 220, delay: 60, easing: EASE, fill: 'forwards' }).onfinish = () => rub(id);
    },
  });
  return (
    <li ref={li} className={className} {...drag}>
      <span className="rub" aria-hidden><Trash2 />امحيه</span>
      <div ref={front} className="front">{children}</div>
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
