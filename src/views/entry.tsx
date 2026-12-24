import { Plus } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { CatId, ISO, Spend, Unit } from '../types';
import { CATS, fold } from '../lib/cats';
import { addDays, periodOf, within } from '../lib/dates';
import { CUR, exact, num } from '../lib/money';
import { parseLine, type Draft } from '../lib/parse';
import { nearDay } from '../lib/words';
import { toast, useStore } from '../store';
import { CatGrid, CatIcon, Choice } from '../ui';

const UNITS: [Unit, string][] = [['new', 'جديدة'], ['old', 'قديمة'], ['usd', '$']];

/** What you buy again and again, at its last price: one tap writes it. */
function usual(spends: Spend[], today: ISO): Spend[] {
  const from = addDays(today, -45);
  const seen = new Map<string, { n: number; last: Spend }>();
  for (const s of spends) {
    if (s.date < from || !s.title || s.billId) continue;
    const k = fold(s.title);
    const o = seen.get(k);
    seen.set(k, { n: (o?.n ?? 0) + 1, last: !o || s.order > o.last.order ? s : o.last });
  }
  return [...seen.values()].filter((x) => x.n >= 3).sort((a, b) => b.n - a.n).slice(0, 4).map((x) => x.last);
}

interface Fix { cat?: CatId; old?: boolean }

export function Entry({ today, onLogged }: { today: ISO; onLogged: (ids: string[]) => void }) {
  const { spends, bills, settings } = useStore();
  const { log, setSettings, removeSpend } = useStore.getState();
  const [text, setText] = useState('');
  const [fixes, setFixes] = useState<Record<string, Fix>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [nag, setNag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const paidBills = useMemo(() => {
    const p = periodOf(today, settings.payday);
    return new Set(spends.filter((s) => s.billId && within(s.date, p)).map((s) => s.billId!));
  }, [spends, today, settings.payday]);
  const chips = useMemo(() => usual(spends, today), [spends, today]);

  // A correction sticks to its place and name, so typing on does not undo it.
  const drafts = parseLine(text, { today, unit: settings.unit, spends, bills, paidBills }).map((d, i): Draft & { key: string } => {
    const key = `${i}:${d.title}`;
    const fix = fixes[key] ?? {};
    return { ...d, key, cat: fix.cat ?? d.cat, amount: fix.old && d.amount ? d.amount / 100 : d.amount, maybeOld: d.maybeOld && !fix.old };
  });
  const missing = drafts.find((d) => d.amount === null);
  const fix = (key: string, f: Fix) => setFixes((all) => ({ ...all, [key]: { ...all[key], ...f } }));

  const write = (rows: Draft[]) => onLogged(log(rows));
  const submit = () => {
    input.current?.focus();
    if (!drafts.length) return;
    if (missing) { setNag(true); return; }
    write(drafts);
    setText('');
    setFixes({});
    setOpen(null);
  };
  const again = (s: Spend) => {
    const ids = log([{ title: s.title, amount: s.amount, cur: s.cur, cat: s.cat, date: today }]);
    onLogged(ids);
    toast(`انكتبت: ${s.title} ${exact(s.amount, s.cur)}`, () => ids.forEach(removeSpend));
  };

  return (
    <form className="entry-form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <div className="entry-top">
        <label htmlFor="line">شو صرفت؟</label>
        <Choice label="المبالغ بأي عملة" value={settings.unit} options={UNITS} onChange={(unit) => { setSettings({ unit }); input.current?.focus(); }} />
      </div>
      <div className="entry-line">
        <input
          id="line" ref={input} type="text" value={text} autoComplete="off" autoCorrect="off" enterKeyHint="done" maxLength={400}
          placeholder={`خضرة ${num(settings.unit === 'old' ? 9000 : settings.unit === 'usd' ? 1.5 : 90, 1)}، تكسي ${num(settings.unit === 'old' ? 5000 : settings.unit === 'usd' ? 1 : 50)}`}
          aria-describedby="drafts" onChange={(e) => { setText(e.target.value); setNag(false); }}
        />
        <button type="submit" className="btn" disabled={!drafts.length}><Plus aria-hidden />سجّل</button>
      </div>

      <div id="drafts" aria-live="polite">
        {drafts.length > 0 && (
          <ul className="drafts">
            {drafts.map((d) => (
              <li key={d.key}>
                <div className="draft">
                  <button type="button" className="draft-cat" aria-expanded={open === d.key} onClick={() => setOpen(open === d.key ? null : d.key)}>
                    <CatIcon cat={d.cat} /><span className="sr">غيّر التصنيف: </span>{CATS[d.cat]}
                  </button>
                  <span className="what">{d.title}{d.date !== today && <small>{nearDay(d.date, today)}</small>}{d.billId && <small>فاتورة ثابتة</small>}</span>
                  {d.amount === null
                    ? <span className={nag ? 'price late' : 'price muted'}>ناقص المبلغ</span>
                    : <span className="price">{exact(d.amount, d.cur)}</span>}
                </div>
                {d.maybeOld && d.amount !== null && (
                  <button type="button" className="hint-btn" onClick={() => fix(d.key, { old: true })}>قصدك ليرة قديمة؟ يعني {exact(d.amount / 100, 'syp')} جديدة</button>
                )}
                {open === d.key && <CatGrid value={d.cat} onPick={(cat) => { fix(d.key, { cat }); setOpen(null); }} />}
              </li>
            ))}
          </ul>
        )}
        {nag && missing && <p className="late" role="alert">اكتب مبلغ «{missing.title}» لينكتب السطر.</p>}
      </div>

      {!drafts.length && chips.length > 0 && (
        <div className="usual" role="group" aria-label="مصاريفك المتكررة">
          {chips.map((s) => (
            <button key={s.id} type="button" onClick={() => again(s)}>{s.title} <b>{num(s.amount, 2)}{s.cur === 'usd' ? ` ${CUR.usd}` : ''}</b></button>
          ))}
        </div>
      )}
    </form>
  );
}
