import { Download, FileSpreadsheet, Plus, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Bill, Data } from '../types';
import { periodOf, shiftPeriod, todayISO } from '../lib/dates';
import { billCost, budgetOf, exact, money, num, savedSoFar } from '../lib/money';
import { excel } from '../lib/excel';
import { fullDay, monthYear, periodName } from '../lib/words';
import { download, downloadBackup, openSheet, readBackup, toast, undoable, useStore } from '../store';
import { Choice, Line, NumberInput, Pour, useBoth, useToday, useWide } from '../ui';
import { AccountSection } from './account';

export function Payday({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {Array.from({ length: 28 }, (_, i) => <option key={i} value={i + 1}>{i === 0 ? `${num(1)} (أول الشهر)` : num(i + 1)}</option>)}
    </select>
  );
}

function Budget() {
  const data = useStore();
  const today = useToday();
  const p = periodOf(today, data.settings.payday);
  const b = budgetOf(data, p);
  const month = data.months[p.key] ?? {};
  const both = useBoth();
  const [other, setOther] = useState(false);
  const wide = useWide();
  const { income, save } = data.settings;
  const usual = income - b.bills - save;
  const note = usual > 0
    ? <p className="muted">يعني حوالي {money(both(usual / p.days).syp, 'syp')} باليوم.</p>
    : <p className="late" role="alert">الفواتير والتوفير أكتر من دخلك. خفف التوفير أو راجع فواتيرك.</p>;
  const rows = (
    <section>
      <Line label="دخلك بالشهر"><NumberInput value={income} onChange={(n) => n && data.setSettings({ income: n })} cur="usd" /></Line>
      {wide && <div className="line"><span className="line-label">ناقص الفواتير الثابتة</span><i className="dots" aria-hidden /><b className="price">{money(b.bills, 'usd')}</b></div>}
      <Line label={wide ? 'ناقص اللي بدك توفره' : 'بدك توفر منه'}><NumberInput value={save} onChange={(n) => data.setSettings({ save: n ?? 0 })} cur="usd" placeholder={num(0)} /></Line>
      {wide && <div className="line total" data-bad={usual <= 0 || undefined}><span className="line-label">بيضل لمصروفك</span><b className="price">{money(usual, 'usd')}</b></div>}
      {wide && note}
      <Line label="بتقبض يوم" hint="منه بيبلش شهرك"><Payday value={data.settings.payday} onChange={(payday) => data.setSettings({ payday })} /></Line>

      {b.byHand ? (
        <div className="aside">
          <Line label={`مصروف ${periodName(p, today)}`} hint="كتبته بإيدك"><NumberInput value={month.pot} onChange={(n) => n && data.setMonth(p.key, { pot: n })} cur="usd" /></Line>
          <button type="button" className="link" onClick={() => undoable('صار ينحسب من دخلك', () => data.setMonth(p.key, { pot: undefined }))}>احسبه من دخلي</button>
        </div>
      ) : other || month.income !== undefined ? (
        <div className="aside">
          <Line label={`دخلك بـ${periodName(p, today)}`} hint="لهالشهر بس"><NumberInput autoFocus={other} value={month.income ?? null} placeholder={num(data.settings.income)} onChange={(n) => data.setMonth(p.key, { income: n ?? undefined })} cur="usd" /></Line>
          <p className="muted">بيصير مصروفك هالشهر {money(b.total, 'usd')}.</p>
        </div>
      ) : <button type="button" className="link" onClick={() => setOther(true)}>دخلك هالشهر غير العادة؟</button>}
    </section>
  );
  if (wide) return rows;
  // On a phone the sum is poured into the glass: what is drunk on top, what is promised under it.
  const layers = usual <= 0 ? [] : [
    { g: 'food', name: 'مصروفك', usd: usual, price: money(usual, 'usd') },
    { g: 'home', name: 'توفيرك', usd: save, price: money(save, 'usd') },
    { g: 'road', name: 'فواتيرك الثابتة', usd: b.bills, price: money(b.bills, 'usd') },
  ].filter((l) => l.usd > 0);
  return (
    <>
      <Pour layers={layers} label="دخلك وين بيروح" data-state={usual <= 0 ? 'out' : undefined}>
        <header className="bar"><h1>ميزانيتي</h1></header>
        <p className="lead">بيضل لمصروفك</p>
        <p className="figure small">{num(usual, usual < 100 ? 2 : 0)} <small>$ بالشهر</small></p>
        {note}
      </Pour>
      {rows}
    </>
  );
}

function BillRow({ bill }: { bill: Bill }) {
  const data = useStore();
  const today = useToday();
  const { paid, usd } = billCost(data, bill, periodOf(today, data.settings.payday));
  const pay = () => undoable(`اندفعت: ${bill.name}`, () => data.log([{ title: bill.name, amount: bill.amount, cur: bill.cur, cat: bill.cat, date: today, billId: bill.id }]));
  return (
    <li className="bill">
      <button type="button" className="bill-name" onClick={() => openSheet({ type: 'bill', id: bill.id })}>
        <span className="what">{bill.name}</span><i className="dots" aria-hidden />
        <span className="price">{paid.length === 1 ? exact(paid[0].amount, paid[0].cur) : paid.length ? money(usd, 'usd') : exact(bill.amount, bill.cur)}</span>
      </button>
      {paid.length
        ? <button type="button" className="stamp" onClick={() => openSheet({ type: 'spend', id: paid[0].id })} aria-label={`اندفعت ${bill.name}. عدّل الدفعة`}>اندفعت</button>
        : <button type="button" className="btn quiet small" onClick={pay} aria-label={`سجّل دفع ${bill.name}`}>ادفعها</button>}
    </li>
  );
}

function Goal() {
  const { goal, settings, setGoal, ...rest } = useStore();
  const today = useToday();
  const saved = savedSoFar({ ...rest, goal, settings } as Data);
  const left = (goal.target ?? 0) - saved;
  const months = settings.save > 0 && left > 0 ? Math.ceil(left / settings.save) : 0;
  const when = months && months <= 120 ? shiftPeriod(periodOf(today, 1), months, 1).start : null;
  return (
    <section>
      <h2>التوفير</h2>
      <label className="line"><span className="line-label">لشو عم توفر؟</span><i className="dots" aria-hidden />
        <input type="text" className="text" value={goal.name} maxLength={60} placeholder="لابتوب، سفرة، احتياط…" onChange={(e) => setGoal({ name: e.target.value })} />
      </label>
      <Line label="قديش بدك توصل؟"><NumberInput value={goal.target} onChange={(n) => setGoal({ target: n ?? undefined })} cur="usd" placeholder={num(0)} /></Line>
      <Line label="معك منهم من قبل"><NumberInput value={goal.start} onChange={(n) => setGoal({ start: n ?? 0 })} cur="usd" placeholder={num(0)} /></Line>
      {goal.target ? (
        <>
          <div className="goal" role="progressbar" aria-label="التوفير" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round((saved / goal.target) * 100))}>
            <i style={{ transform: `scaleX(${Math.min(1, saved / goal.target)})` }} />
          </div>
          <p className="muted">{left <= 0 ? `وصلت! معك ${money(saved, 'usd')}.` : `معك ${money(saved, 'usd')} من ${money(goal.target, 'usd')}.${when ? ` على هالمعدل بتوصل بـ${monthYear(when)}.` : ''}`}</p>
        </>
      ) : <p className="muted">آخر كل شهر بيسألك الدفتر قديش وفّرت، وبيجمعهم هون. معك لهلق {money(saved, 'usd')}.</p>}
    </section>
  );
}

function Files() {
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const { spends, replace } = useStore();
  const sheet = async () => {
    setBusy(true);
    try { download(await excel(useStore.getState()), `ween-raho-${todayISO()}.xlsx`); }
    catch { toast('ما قدرنا نجهّز الملف. افتح التطبيق مرة وإنت متصل بالنت وجرّب من جديد.'); }
    finally { setBusy(false); }
  };
  const restore = async (f?: File) => {
    if (!f) return;
    const data = readBackup(await f.text());
    if (!data) { toast('هالملف مو نسخة احتياطية من «وين راحوا؟».'); return; }
    undoable(`رجعت نسخة فيها ${num(data.spends.length)} سطر`, () => replace(data));
  };
  return (
    <section>
      <h2>ملفاتك</h2>
      <div className="row">
        <button type="button" className="btn quiet" disabled={busy || !spends.length} onClick={() => void sheet()}><FileSpreadsheet aria-hidden />نزّل Excel</button>
        <button type="button" className="btn quiet" onClick={downloadBackup}><Download aria-hidden />نسخة احتياطية</button>
        <button type="button" className="btn quiet" onClick={() => file.current!.click()}><Upload aria-hidden />رجّع نسخة</button>
        <input ref={file} type="file" hidden accept="application/json,.json" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
    </section>
  );
}

export function Plan() {
  const { bills, settings, setSettings } = useStore();
  const wide = useWide();
  return (
    <div className="plan">
      {wide && <header className="bar"><h1>ميزانيتي</h1></header>}
      <Budget />
      <section>
        <h2>الفواتير الثابتة</h2>
        {bills.length
          ? <ul className="bills">{bills.toSorted((a, b) => a.order - b.order).map((b) => <BillRow key={b.id} bill={b} />)}</ul>
          : <p className="muted">الإيجار، الأمبير، النت: يلي بتدفعه كل شهر اكتبه هون، وبينشال من مصروفك من أول الشهر.</p>}
        <button type="button" className="btn quiet" onClick={() => openSheet({ type: 'bill' })}><Plus aria-hidden />زيد فاتورة</button>
      </section>
      <Goal />
      <section>
        <h2>الدفتر</h2>
        <div className="line"><span className="line-label">سعر الدولار{settings.rateAt && <small>من {fullDay(settings.rateAt)}</small>}</span><i className="dots" aria-hidden />
          <button type="button" className="link price" onClick={() => openSheet({ type: 'rate' })}>{num(settings.rate, 2)} ليرة</button></div>
        <div className="line"><span className="line-label">الأرقام الكبيرة</span><Choice label="الأرقام الكبيرة" value={settings.show} options={[['syp', 'بالليرة'], ['usd', 'بالدولار']]} onChange={(show) => setSettings({ show })} /></div>
        <div className="line"><span className="line-label">شكل الأرقام</span><Choice label="شكل الأرقام" value={settings.digits} options={[['arab', '١٢٣'], ['latn', '123']]} onChange={(digits) => setSettings({ digits })} /></div>
        <div className="line"><span className="line-label">الإضاءة</span><Choice label="الإضاءة" value={settings.theme} options={[['auto', 'متل الجهاز'], ['light', 'نهار'], ['dark', 'ليل']]} onChange={(theme) => setSettings({ theme })} /></div>
      </section>
      <AccountSection />
      <Files />
    </div>
  );
}

/** The month being lived in, and whether some of it is already gone. */
export const firstPeriod = (payday: number, today: string) => {
  const p = periodOf(today, payday);
  return { ...p, passed: p.start !== today };
};
