import { ExternalLink, RefreshCw, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Bill, Spend } from '../types';

import { CATS, guess } from '../lib/cats';
import { fixRate, num } from '../lib/money';
import { nearDay } from '../lib/words';
import { askRate, KEY_PAGE, useRate } from '../rate';
import { openSheet, toast, undoable, useStore, useUi } from '../store';
import { CatGrid, Choice, Line, NumberInput, Sheet, useToday } from '../ui';

const CURS = [['syp', 'ليرة'], ['usd', '$']] as ['syp' | 'usd', string][];

function SpendSheet({ spend }: { spend: Spend }) {
  const { patchSpend, removeSpend } = useStore.getState();
  const today = useToday();
  const [s, set] = useState(spend);
  const [amount, setAmount] = useState<number | null>(spend.amount);
  const [rate, setRate] = useState<number | null>(spend.rate);
  return (
    <Sheet title="عدّل السطر" onClose={() => openSheet(null)}>
      {(close) => (
        <form onSubmit={(e) => {
          e.preventDefault();
          if (!amount || !rate) return;
          patchSpend(spend.id, { title: s.title.trim(), amount, cur: s.cur, cat: s.cat, date: s.date || spend.date, rate: fixRate(rate) });
          close();
        }}>
          <label className="line"><span className="line-label">شو؟</span><i className="dots" aria-hidden />
            <input type="text" className="text" value={s.title} maxLength={120} placeholder={CATS[s.cat]} onChange={(e) => set({ ...s, title: e.target.value })} /></label>
          <div className="line"><span className="line-label">المبلغ</span>
            <NumberInput value={amount} onChange={setAmount} aria-label="المبلغ" />
            <Choice label="العملة" value={s.cur} options={CURS} onChange={(cur) => set({ ...s, cur })} /></div>
          <label className="line"><span className="line-label">إيمتى؟</span><i className="dots" aria-hidden />
            <input type="date" value={s.date} max={today} required onChange={(e) => set({ ...s, date: e.target.value })} /></label>
          <Line label="سعر الدولار يومها"><NumberInput value={rate} onChange={setRate} cur="syp" /></Line>
          <CatGrid value={s.cat} onPick={(cat) => set({ ...s, cat })} />
          <div className="row end">
            <button type="submit" className="btn" disabled={!amount || !rate}>احفظ</button>
            <button type="button" className="btn danger" onClick={() => { undoable('انمحى السطر', () => removeSpend(spend.id)); openSheet(null); }}><Trash2 aria-hidden />امحيه</button>
          </div>
        </form>
      )}
    </Sheet>
  );
}

function BillSheet({ bill }: { bill?: Bill }) {
  const { saveBill, removeBill, spends } = useStore.getState();
  const [name, setName] = useState(bill?.name ?? '');
  const [amount, setAmount] = useState<number | null>(bill?.amount ?? null);
  const [cur, setCur] = useState(bill?.cur ?? 'syp');
  const [picked, setCat] = useState(bill?.cat);
  const auto = guess(name, spends);
  const cat = picked ?? (auto === 'other' ? 'home' : auto);
  return (
    <Sheet title={bill ? 'عدّل الفاتورة' : 'فاتورة كل شهر'} onClose={() => openSheet(null)}>
      {(close) => (
        <form onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || !amount) return;
          saveBill({ id: bill?.id, name: name.trim(), amount, cur, cat });
          close();
        }}>
          <label className="line"><span className="line-label">شو؟</span><i className="dots" aria-hidden />
            <input type="text" className="text" value={name} maxLength={60} placeholder="إيجار، أمبير، نت…" onChange={(e) => setName(e.target.value)} /></label>
          <div className="line"><span className="line-label">قديش تقريباً؟<small>بتصلّحه وقت تدفع</small></span>
            <NumberInput value={amount} onChange={setAmount} aria-label="المبلغ" />
            <Choice label="العملة" value={cur} options={CURS} onChange={setCur} /></div>
          <CatGrid value={cat} onPick={setCat} />
          <div className="row end">
            <button type="submit" className="btn" disabled={!name.trim() || !amount}>احفظ</button>
            {bill && <button type="button" className="btn danger" onClick={() => { undoable(`انشالت: ${bill.name}`, () => removeBill(bill.id)); openSheet(null); }}><Trash2 aria-hidden />شيلها</button>}
          </div>
        </form>
      )}
    </Sheet>
  );
}

/** The price from the site. The first time, it needs a key of the person's own: two minutes, once. */
function AutoRate({ close }: { close: () => void }) {
  const { rate, rateAt, rateKey, rateAuto, digits } = useStore((s) => s.settings);
  const { busy, problem } = useRate();
  const today = useToday();
  const [key, setKey] = useState('');
  const [again, setAgain] = useState(false);
  useEffect(() => useRate.setState({ problem: null }), []);
  if (rateKey && rateAuto && !again) return (
    <>
      <p className="rate-now">{num(1)} $ = <b>{num(rate, 2)}</b> ليرة</p>
      <p className="muted">سعر الشراء بدمشق من «الليرة اليوم»، يعني قديش بيعطوك على الدولار. {rateAt && `هاد سعر ${nearDay(rateAt, today)}`}، وبيتجدد لحاله لحد {num(3)} مرات باليوم.</p>
      {problem && <p className="late" role="alert">{problem}</p>}
      <div className="row end">
        <button type="button" className="btn" disabled={busy} onClick={() => void askRate().then((ok) => { if (ok) { toast('تجدد السعر'); close(); } })}><RefreshCw aria-hidden />{busy ? 'عم نسأل…' : 'جدّده هلق'}</button>
        <button type="button" className="link" onClick={() => setAgain(true)}>غيّر المفتاح</button>
      </div>
    </>
  );
  return (
    <form onSubmit={(e) => { e.preventDefault(); void askRate(key.trim()).then((ok) => { if (ok) { toast('صار السعر يجي لحاله'); close(); } else setAgain(false); }); }}>
      <p className="muted">السعر من موقع «الليرة اليوم»، ببلاش. بيلزمه مفتاح خاص فيك، بتاخده مرة وحدة:</p>
      <ol className="steps" style={{ listStyleType: digits === 'arab' ? 'arabic-indic' : 'decimal' }}>
        <li><a className="link" href={KEY_PAGE} target="_blank" rel="noreferrer">افتح صفحة المفتاح<ExternalLink aria-hidden /></a> واكتب إيميلك.</li>
        <li>افتح الرابط يلي بيوصلك عالإيميل وانسخ المفتاح (API key).</li>
        <li>الصقه هون.</li>
      </ol>
      <label className="line"><span className="line-label">المفتاح</span>
        <input type="text" className="text key" dir="ltr" value={key} maxLength={200} autoComplete="off" autoCapitalize="off" spellCheck={false} onChange={(e) => setKey(e.target.value)} /></label>
      {problem && <p className="late" role="alert">{problem}</p>}
      <div className="row end"><button type="submit" className="btn" disabled={!key.trim() || busy}>{busy ? 'عم نجرّبه…' : 'شغّله'}</button></div>
    </form>
  );
}

function RateSheet() {
  const { settings, setSettings } = useStore();
  const today = useToday();
  const [way, setWay] = useState<'auto' | 'hand'>(settings.rateAuto ? 'auto' : 'hand');
  const [typed, setTyped] = useState<number | null>(settings.rate);
  const rate = typed && fixRate(typed);
  return (
    <Sheet title="سعر الدولار" onClose={() => openSheet(null)}>
      {(close) => (
        <>
          <Choice label="من وين السعر" value={way} options={[['hand', 'بكتبه بإيدي'], ['auto', 'بيجي لحاله']]} onChange={(w) => { setWay(w); if (w === 'auto' && settings.rateKey && !settings.rateAuto) { setSettings({ rateAuto: true }); void askRate(); } }} />
          {way === 'auto' ? <AutoRate close={close} /> : (
            <form onSubmit={(e) => { e.preventDefault(); if (!rate) return; setSettings({ rate, rateAt: today, rateAuto: false }); close(); }}>
              <Line label={`${num(1)} $ بكم ليرة؟`} hint={rate && rate !== typed ? `يعني ${num(rate, 2)} جديدة` : undefined}><NumberInput autoFocus value={typed} onChange={setTyped} cur="syp" /></Line>
              <p className="muted">اكتب السعر اللي صرّفت عليه. اللي سجلته قبل بيضل على سعره.</p>
              <div className="row end"><button type="submit" className="btn" disabled={!rate}>احفظ</button></div>
            </form>
          )}
        </>
      )}
    </Sheet>
  );
}

export function Sheets() {
  const sheet = useUi((u) => u.sheet);
  const { spends, bills } = useStore();
  if (!sheet) return null;
  if (sheet.type === 'rate') return <RateSheet key={sheet.n} />;
  if (sheet.type === 'bill') return <BillSheet key={sheet.n} bill={bills.find((b) => b.id === sheet.id)} />;
  const spend = spends.find((s) => s.id === sheet.id);
  return spend ? <SpendSheet key={sheet.n} spend={spend} /> : null;
}
