import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Tab } from '../app';
import { daysBetween } from '../lib/dates';
import { closing, CUR, fig, money, num, todayOf } from '../lib/money';
import { insight } from '../lib/insight';
import { daysWord, fullDay, insightText, periodName } from '../lib/words';
import { openSheet, toast, useStore, useUi } from '../store';
import { Glass, NumberInput, Rolling, useBoth, useToday, useWide } from '../ui';
import { Entry, Usual } from './entry';
import { Day, groupDays } from './ledger';

/** What may still be spent today, standing in its glass. On a phone the glass is the top of the screen, with `bar` inside its rim. */
function Share({ go, bar }: { go: (t: Tab) => void; bar?: ReactNode }) {
  const data = useStore();
  const typed = useUi((u) => u.about);
  const { show } = data.settings;
  const both = useBoth();
  const t = todayOf(data, useToday());
  const say = (usd: number) => money(both(usd)[show], show);
  const other = show === 'syp' ? 'usd' : 'syp';
  // What was really paid, so it matches the day's total below even if the rate moved since.
  const spent = t.spent[show];

  const usd = t.state === 'out' ? Math.max(0, -t.monthLeft) : Math.abs(t.left);
  const title = { ok: 'فيك تصرف اليوم', over: 'زدت اليوم', out: 'خلص مصروف الشهر' }[t.state];
  const ratio = t.state === 'ok' ? Math.min(1, t.share > 0 ? t.left / t.share : 0) : 1;
  // While a line is being typed, the glass already stands where it would leave it.
  const about = t.state !== 'ok' ? 0 : typed;
  const after = t.left - about;
  const value = both(usd)[show];
  return (
    <Glass
      data-state={t.state} level={t.state === 'ok' ? Math.max(0, ratio - (t.share > 0 ? about / t.share : 0)) : 0} from={about > 0 ? ratio : undefined}
      label={t.state === 'ok' ? `باقي ${num(Math.round(ratio * 100))}٪ من حصة اليوم` : title}
    >
      {bar}
      <h1>{title}</h1>
      <button type="button" className={fig(value, show).length > 7 ? 'figure long' : 'figure'} onClick={() => data.setSettings({ show: other })}>
        <Rolling value={value} cur={show} /> <small>{CUR[show]}</small>
        <em>{money(both(usd)[other], other)}</em>
        <span className="sr">اعرض الأرقام {other === 'usd' ? 'بالدولار' : 'بالليرة'}</span>
      </button>
      {t.state === 'out' ? (
        <p>زايد عليه هالقد، وباقي {daysWord(t.days)} لآخر الشهر. <button type="button" className="link" onClick={() => go('plan')}>عدّل ميزانيتك</button></p>
      ) : about > 0 ? (
        <p className="after">{after >= 0 ? <>بيضل <b>{say(after)}</b> بعد هالسطر</> : <>بتزيد <b>{say(-after)}</b> عن حصة اليوم</>}</p>
      ) : (
        <p>
          <span>{t.spent.usd > 0 ? `صرفت ${money(spent, show)} من ${money(both(t.left)[show] + spent, show)}` : 'لسا ما صرفت شي اليوم'}</span>
          <span>{t.state === 'over'
            ? t.tomorrow === null ? 'بكرا بيبلش شهر جديد' : `بكرا فيك تصرف ${say(t.tomorrow)}`
            : t.days === 1 ? 'آخر يوم بالشهر' : `باقي ${say(t.monthLeft)} لـ ${daysWord(t.days)}`}</span>
        </p>
      )}
    </Glass>
  );
}

function RateButton({ today }: { today: string }) {
  const { rate, rateAt } = useStore((s) => s.settings);
  const age = rateAt ? daysBetween(rateAt, today) : 0;
  return (
    <button type="button" className={age > 6 ? 'rate old' : 'rate'} onClick={() => openSheet({ type: 'rate' })}>
      <span className="sr">سعر الدولار: </span>{num(1)} $ = {num(rate, 2)}{age > 6 && <small>من {daysWord(age)}</small>}
    </button>
  );
}

/** In the first days of a month: what was left of the last one, and does any of it go to the goal. */
function CloseMonth({ today }: { today: string }) {
  const data = useStore();
  const last = closing(data, today);
  const [usd, setUsd] = useState<number | null>(null);
  if (!last) return null;
  const guess = Math.round(last.left);
  const amount = usd ?? guess;
  const put = (closed: number) => {
    data.setMonth(last.period.key, { closed });
    if (closed) toast(`انضافوا ${money(closed, 'usd')} لتوفيرك`, () => data.setMonth(last.period.key, { closed: undefined }));
  };
  return (
    <section className="note saving">
      <h2>خلص {periodName(last.period, today)}</h2>
      <p>{guess > 0 ? `حسب دفترك ضل معك تقريباً ${money(guess, 'usd')}. قديش حطيت منهم عالتوفير؟` : 'حسب دفترك ما ضل شي. إذا وفّرت شي، اكتبه هون.'}</p>
      <div className="row">
        <NumberInput value={amount} onChange={setUsd} cur="usd" aria-label="قديش وفّرت" />
        <button type="button" className="btn" disabled={!amount} onClick={() => put(amount)}>ضيفهم</button>
        <button type="button" className="btn quiet" onClick={() => put(0)}>ما وفّرت</button>
      </div>
    </section>
  );
}

export function TodayPage({ go }: { go: (t: Tab) => void }) {
  const today = useToday();
  const data = useStore();
  const wide = useWide();
  const written = useUi((u) => u.fresh);
  const fresh = useMemo(() => new Set(written), [written]);
  // Drawn in once: coming back to the page later, they are lines like any other.
  useEffect(() => { const t = setTimeout(() => written.length && useUi.setState({ fresh: [] }), 1500); return () => clearTimeout(t); }, [written]);
  const days = useMemo(() => groupDays(data.spends.filter((s) => s.date <= today)), [data.spends, today]);
  const now = days.find(([d]) => d === today)?.[1] ?? [];
  const earlier = days.filter(([d]) => d !== today && daysBetween(d, today) <= 7).slice(0, 3);
  const seen = useMemo(() => insight(data, today), [data.spends, data.settings.payday, today]);

  const bar = <header className="bar"><time dateTime={today}>{fullDay(today)}</time><RateButton today={today} /></header>;
  const page = (
    <>
      {wide ? <Entry today={today} /> : <Usual today={today} />}
      <CloseMonth today={today} />
      <Day date={today} today={today} rows={now} fresh={fresh} empty="اللي بتسجله اليوم بيطلع هون." />
      <section className="note">
        <h2>ملاحظة الأسبوع</h2>
        <p>{insightText(seen, data.settings.show)}</p>
      </section>
      {earlier.map(([d, rows]) => <Day key={d} date={d} today={today} rows={rows} fresh={fresh} />)}
      {data.spends.length > 0 && <p className="more"><button type="button" className="link" onClick={() => go('month')}>شوف كل حركات الشهر</button></p>}
    </>
  );
  return wide
    ? <><div className="stand">{bar}<Share go={go} /></div><div className="page">{page}</div></>
    : <><Share go={go} bar={bar} />{page}</>;
}
