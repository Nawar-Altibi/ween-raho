import { X } from 'lucide-react';
import { useState } from 'react';
import type { CatId, Cur } from '../types';
import { daysBetween } from '../lib/dates';
import { cash, fixRate, money, num, setDigits } from '../lib/money';
import { CAN_SIGN_IN } from '../firebase-config';
import { useStore } from '../store';
import { Choice, Glass, Line, NumberInput, useToday, useWide } from '../ui';
import { FirstSignIn } from './account';
import { firstPeriod, Payday } from './plan';

const COMMON: [string, CatId][] = [['إيجار', 'home'], ['أمبير', 'power'], ['كهربا', 'power'], ['نت', 'net'], ['موبايل', 'net'], ['نادي', 'fun']];
interface Row { name: string; cat: CatId; amount: number | null; cur: Cur }

/** The first page. The daily figure at the foot is worked out as the lines are filled. */
export function Setup() {
  const today = useToday();
  const wide = useWide();
  const [income, setIncome] = useState<number | null>(null);
  const [payday, setPayday] = useState(1);
  const [typedRate, setRate] = useState<number | null>(null);
  const [bills, setBills] = useState<Row[]>([]);
  const [save, setSave] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [typedPot, setPot] = useState<number | null | undefined>();

  const rate = typedRate && fixRate(typedRate);
  const p = firstPeriod(payday, today);
  const left = daysBetween(today, p.end) + 1;
  const priced = bills.filter((b) => b.amount);
  const fixed = rate ? priced.reduce((t, b) => t + cash({ amount: b.amount!, cur: b.cur, rate }).usd, 0) : 0;
  const month = (income ?? 0) - fixed - (save ?? 0);
  // Part of the month is gone, so its money is too: a fair first guess, open to correction.
  const guess = Math.max(0, Math.round((month * left) / p.days));
  const pot = p.passed ? (typedPot === undefined ? guess : typedPot ?? 0) : month;
  const ready = !!income && !!rate && month > 0 && pot > 0;

  const patch = (i: number, x: Partial<Row>) => setBills(bills.map((b, k) => (k === i ? { ...b, ...x } : b)));
  const start = () => {
    if (!ready) return;
    const s = useStore.getState();
    const now = Date.now();
    s.replace({
      spends: [], goal: { name: name.trim(), start: 0 }, started: true,
      bills: priced.map((b, i) => ({ id: crypto.randomUUID(), name: b.name, amount: b.amount!, cur: b.cur, cat: b.cat, order: now + i })),
      months: p.passed ? { [p.key]: { pot } } : {},
      settings: { ...s.settings, income: income!, payday, save: save ?? 0, rate: rate!, rateAt: today },
    });
    setDigits(s.settings.digits);
    window.scrollTo(0, 0);
  };

  const glass = (
    <Glass level={ready ? 1 : 0} aria-live="polite">
      {ready
        ? <p>فيك تصرف اليوم <b>{money((pot / left) * rate!, 'syp')}</b></p>
        : <p>اكتب دخلك وسعر الدولار، وبتنعبّى الكاسة بالمبلغ اللي فيك تصرفه اليوم.</p>}
    </Glass>
  );
  const form = (
    <form className="setup" onSubmit={(e) => { e.preventDefault(); start(); }}>
      <header><h1>وين راحوا؟</h1><p>دفتر صغير لمصروفك. عبّي هالسطور مرة وحدة، وبعدها بس اكتب شو صرفت.</p></header>

      <Line label="دخلك بالشهر"><NumberInput autoFocus={wide} value={income} onChange={setIncome} cur="usd" placeholder={num(500)} /></Line>
      <Line label="بتقبض يوم" hint="منه بيبلش شهرك"><Payday value={payday} onChange={setPayday} /></Line>
      <Line label="الدولار بكم ليرة؟" hint={typedRate && rate !== typedRate ? `يعني ${num(rate!, 2)} جديدة` : 'على السعر اللي بتصرّف عليه'}>
        <NumberInput value={typedRate} onChange={setRate} cur="syp" placeholder={num(145)} />
      </Line>

      <fieldset>
        <legend>شو بتدفع كل شهر؟</legend>
        {bills.map((b, i) => (
          <div className="line bill-line" key={b.name}>
            <span className="line-label">{b.name}</span>
            <NumberInput value={b.amount} onChange={(amount) => patch(i, { amount })} aria-label={`مبلغ ${b.name}`} autoFocus />
            <Choice label={`عملة ${b.name}`} value={b.cur} options={[['syp', 'ليرة'], ['usd', '$']]} onChange={(cur) => patch(i, { cur })} />
            <button type="button" className="icon-btn" aria-label={`شيل ${b.name}`} onClick={() => setBills(bills.filter((_, k) => k !== i))}><X aria-hidden /></button>
          </div>
        ))}
        <div className="usual">
          {COMMON.filter(([n]) => !bills.some((b) => b.name === n)).map(([n, cat]) => (
            <button key={n} type="button" onClick={() => setBills([...bills, { name: n, cat, amount: null, cur: n === 'إيجار' ? 'usd' : 'syp' }])}>{n}</button>
          ))}
        </div>
      </fieldset>

      <Line label="قديش بدك توفر بالشهر؟" hint="فيك تخليه فاضي"><NumberInput value={save} onChange={setSave} cur="usd" placeholder={num(50)} /></Line>
      {!!save && (
        <label className="line"><span className="line-label">لشو؟</span><i className="dots" aria-hidden />
          <input type="text" className="text" value={name} maxLength={60} placeholder="لابتوب، سفرة، احتياط…" onChange={(e) => setName(e.target.value)} /></label>
      )}
      {p.passed && !!income && !!rate && month > 0 && (
        <Line label="معك لحد القبضة الجاية" hint="لمصروفك بس، بلا الفواتير. عدّله إذا غير هيك">
          <NumberInput value={typedPot === undefined ? guess : typedPot} onChange={setPot} cur="usd" />
        </Line>
      )}
      {!!income && !!rate && month <= 0 && <p className="late" role="alert">الفواتير والتوفير أكتر من دخلك. خفف واحد منهم.</p>}

      <div className="setup-end">
        {!wide && glass}
        <button type="submit" className="btn big" disabled={!ready}>افتح الدفتر</button>
      </div>

      {CAN_SIGN_IN && <FirstSignIn />}
    </form>
  );
  // On the laptop the glass on the counter fills up while the page beside it is filled in.
  return wide ? <><div className="stand">{glass}</div><div className="page">{form}</div></> : form;
}
