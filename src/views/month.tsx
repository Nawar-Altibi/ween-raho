import { ArrowDown, ArrowUp, ChevronDown, ChevronLeft, ChevronRight, ReceiptText } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CatId, Spend } from '../types';
import { CATS, fold } from '../lib/cats';
import { daysBetween, periodOf, shiftPeriod, within } from '../lib/dates';
import { byCat, sameDaysBefore } from '../lib/insight';
import { daily, fig, money, num, sum } from '../lib/money';
import { daysWord, periodName, timesWord } from '../lib/words';
import { useStore } from '../store';
import { CatIcon, Flick, groupOf, Pour, useToday, useWide } from '../ui';
import { Day, groupDays } from './ledger';

/** The month as a layered glass, one layer for each colour, the biggest at the bottom. */
function Layers({ list }: { list: { cat: CatId; all: { usd: number } }[] }) {
  const groups = new Map<string, number>();
  for (const { cat, all } of list) groups.set(groupOf(cat), (groups.get(groupOf(cat)) ?? 0) + all.usd);
  return (
    <div className="layers" aria-hidden>
      {[...groups].sort((a, b) => a[1] - b[1]).map(([g, usd]) => <i key={g} data-g={g} style={{ flexGrow: usd }} />)}
    </div>
  );
}

/** What each colour of the glass is made of. */
const GROUP: Record<string, string> = { food: 'أكل وقهوة', home: 'البيت', road: 'مواصلات', self: 'صحة ولبس', people: 'أهل وتسلية', other: 'غير شي' };
function pour(list: { cat: CatId; all: { usd: number; syp: number } }[], show: 'usd' | 'syp') {
  const groups = new Map<string, { cats: CatId[]; usd: number; shown: number }>();
  for (const { cat, all } of list) {
    const g = groups.get(groupOf(cat)) ?? { cats: [], usd: 0, shown: 0 };
    groups.set(groupOf(cat), { cats: [...g.cats, cat], usd: g.usd + all.usd, shown: g.shown + all[show] });
  }
  return [...groups].sort((a, b) => a[1].usd - b[1].usd).map(([g, { cats, usd, shown }]) => ({ g, usd, name: cats.length > 1 ? GROUP[g] : CATS[cats[0]], price: money(shown, show) }));
}

/** The same thing bought ten times is one line: «تكسي، ١٠ مرات». */
function Titles({ rows }: { rows: Spend[] }) {
  const show = useStore((s) => s.settings.show);
  const groups = new Map<string, Spend[]>();
  for (const s of rows) { const k = fold(s.title); groups.set(k, [...(groups.get(k) ?? []), s]); }
  const list = [...groups.values()].map((g) => ({ g, total: sum(g) })).sort((a, b) => b.total.usd - a.total.usd);
  return (
    <ul className="titles">
      {list.map(({ g, total }) => (
        <li key={fold(g[0].title)}>
          <span>{g[0].title || 'بلا اسم'}{g.length > 1 && <small>{timesWord(g.length)}</small>}</span>
          <span className="price">{money(total[show], show)}</span>
        </li>
      ))}
    </ul>
  );
}

export function Month() {
  const today = useToday();
  const wide = useWide();
  const data = useStore();
  const { payday, show } = data.settings;
  const current = periodOf(today, payday);
  const [back, setBack] = useState(0);
  const p = shiftPeriod(current, back, payday);
  const [open, setOpen] = useState<CatId | 'bills' | null>(null);

  const rows = useMemo(() => data.spends.filter((s) => within(s.date, p)), [data.spends, p.key, payday]);
  const total = sum(rows);
  const bills = rows.filter((s) => s.billId);
  const own = rows.filter((s) => !s.billId);
  const spent = sum(own);
  const list = [...byCat(own)].map(([cat, r]) => ({ cat, rows: r, all: sum(r) })).sort((a, b) => b.all.usd - a.all.usd);
  const top = list[0]?.all.usd ?? 1;

  const elapsed = back === 0 ? daysBetween(p.start, today) + 1 : p.days;
  const before = useMemo(() => sameDaysBefore(data, p.start, elapsed), [data.spends, p.key, elapsed]);
  const was = before && byCat(before);
  const now = byCat(daily(data, p));
  const change = (cat: CatId) => {
    if (!was) return null;
    const [a, b] = [sum(now.get(cat) ?? []), sum(was.get(cat) ?? [])];
    const by = a.usd - b.usd;
    // Small wobbles are not news.
    if (Math.abs(by) < Math.max(1, b.usd * 0.1)) return null;
    return { up: by > 0, text: money(Math.abs(a[show] - b[show]), show) };
  };
  const first = data.spends.reduce((m, s) => (s.date < m ? s.date : m), today);

  const can = (n: 1 | -1) => (n === 1 ? back < 0 : p.start > first);
  const bar = (
    <header className="bar">
      <h1>وين راحوا؟</h1>
      <div className="pager">
        <button type="button" className="icon-btn" aria-label="الشهر السابق" disabled={!can(-1)} onClick={() => setBack(back - 1)}><ChevronRight aria-hidden /></button>
        <span aria-live="polite">{periodName(p, today)}</span>
        <button type="button" className="icon-btn" aria-label="الشهر الجاي" disabled={!can(1)} onClick={() => setBack(back + 1)}><ChevronLeft aria-hidden /></button>
      </div>
    </header>
  );
  const figure = <p className="figure small">{fig(total[show], show)} <small>{show === 'usd' ? '$' : 'ليرة'}</small></p>;
  const split = <p className="muted">{bills.length > 0 && own.length > 0
    ? `${money(spent[show], show)} مصروفك، و${money(sum(bills)[show], show)} فواتير ثابتة.`
    : `بـ${daysWord(elapsed)}.`}</p>;

  return (
    <>
      {wide ? bar : <Flick can={can} onMove={(n) => setBack(back + n)}><Pour layers={pour(list, show)} label="مصروفك">{bar}{rows.length > 0 && <>{figure}{split}</>}</Pour></Flick>}

      {rows.length === 0 ? (
        <section className="empty"><h2>لسا ما في شي مكتوب</h2><p>سجّل أول مصروف من صفحة «اليوم»، وبتشوف هون وين عم يروحوا.</p></section>
      ) : (
        <>
          {wide && <section className="sum"><div>{figure}{split}</div>{list.length > 0 && <Layers list={list} />}</section>}
          <ul className="where">
            {list.map(({ cat, rows: r, all }) => {
              const c = change(cat);
              return (
                <li key={cat} data-g={groupOf(cat)}>
                  <button type="button" aria-expanded={open === cat} onClick={() => setOpen(open === cat ? null : cat)}>
                    <CatIcon cat={cat} />
                    <span className="what">{CATS[cat]}</span>
                    <span className="price">{money(all[show], show)}</span>
                    <i className="stroke" aria-hidden style={{ inlineSize: `${(all.usd / top) * 100}%` }} />
                    <span className="part">
                      {num(Math.round((all.usd / spent.usd) * 100))}٪ من مصروفك
                      {c && <span className={c.up ? 'delta up' : 'delta down'}>{c.up ? <ArrowUp aria-hidden /> : <ArrowDown aria-hidden />}{c.up ? 'أكتر' : 'أقل'} بـ{c.text}</span>}
                    </span>
                    <ChevronDown className="chev" aria-hidden />
                  </button>
                  {open === cat && <Titles rows={r} />}
                </li>
              );
            })}
            {bills.length > 0 && (
              <li className="fixed">
                <button type="button" aria-expanded={open === 'bills'} onClick={() => setOpen(open === 'bills' ? null : 'bills')}>
                  <span className="chip" data-g="other" aria-hidden><ReceiptText strokeWidth={1.9} /></span>
                  <span className="what">الفواتير الثابتة</span>
                  <span className="price">{money(sum(bills)[show], show)}</span>
                  <ChevronDown className="chev" aria-hidden />
                </button>
                {open === 'bills' && <Titles rows={bills} />}
              </li>
            )}
          </ul>
          {was && <p className="muted foot">«أكتر» و«أقل» مقارنة بنفس الأيام من الشهر اللي قبله، بلا الفواتير الثابتة.</p>}
          <h2 className="part-title">كل الحركات</h2>
          {groupDays(rows).map(([d, r]) => <Day key={d} date={d} today={today} rows={r} level="h3" />)}
        </>
      )}
    </>
  );
}
