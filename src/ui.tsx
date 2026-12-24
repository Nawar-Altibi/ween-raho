import {
  BookOpen, CarTaxiFront, Carrot, CircleEllipsis, Coffee, Gift, House, Pill, Shirt, Volleyball, Wifi, X, Zap, type LucideIcon,
} from 'lucide-react';
import { animate, useReducedMotion } from 'motion/react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type HTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import type { CatId, Cur, ISO } from './types';
import { CATS, CAT_IDS } from './lib/cats';
import { todayISO } from './lib/dates';
import { fig, num, readNumber, type Cash } from './lib/money';
import { useStore, useUi } from './store';

/** Today's date, refreshed when midnight passes or the app is opened again. */
export function useToday(): ISO {
  const [today, set] = useState(todayISO);
  useEffect(() => {
    const check = () => set(todayISO());
    const t = setInterval(check, 30_000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', check); };
  }, []);
  return today;
}

export function useMedia(query: string): boolean {
  const [on, set] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query);
    const f = () => set(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [query]);
  return on;
}

/** Dollars at today's rate, in both currencies. */
export const useBoth = () => {
  const rate = useStore((s) => s.settings.rate);
  return (usd: number): Cash => ({ usd, syp: usd * rate });
};

/* ---------- categories ---------- */

const ICONS: Record<CatId, LucideIcon> = {
  food: Carrot, cafe: Coffee, transport: CarTaxiFront, home: House, power: Zap, net: Wifi,
  health: Pill, self: Shirt, family: Gift, study: BookOpen, fun: Volleyball, other: CircleEllipsis,
};
/** Twelve categories share six colours, by what they are about. The name is always beside the colour. */
const GROUPS: Record<CatId, string> = {
  food: 'food', cafe: 'food', transport: 'road', home: 'home', power: 'home', net: 'home',
  health: 'self', self: 'self', family: 'people', fun: 'people', study: 'other', other: 'other',
};
export const groupOf = (cat: CatId) => GROUPS[cat] ?? 'other';
export function CatIcon({ cat }: { cat: CatId }) {
  const Icon = ICONS[cat] ?? CircleEllipsis;
  return <span className="chip" data-g={groupOf(cat)} aria-hidden><Icon strokeWidth={1.9} /></span>;
}
export function CatGrid({ value, onPick }: { value: CatId; onPick: (c: CatId) => void }) {
  return (
    <div className="cats" role="group" aria-label="التصنيف">
      {CAT_IDS.map((c) => (
        <button key={c} type="button" aria-pressed={c === value} onClick={() => onPick(c)}><CatIcon cat={c} />{CATS[c]}</button>
      ))}
    </div>
  );
}

/* ---------- the glass ---------- */

let poured = false; // the glass fills once, when the app opens
/** Today's money as a glass of juice: it stands as high as what is left, and moves when a line is written. */
export function Glass({ level, label, children, ...rest }: { level: number; label?: string; children: ReactNode } & HTMLAttributes<HTMLElement>) {
  const [at, set] = useState(poured ? level : 0);
  useEffect(() => { poured = true; const f = requestAnimationFrame(() => set(level)); return () => cancelAnimationFrame(f); }, [level]);
  return (
    <section {...rest} className="glass">
      <div className="juice" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={{ transform: at > 0 ? `translateY(${(1 - at) * 100}%)` : 'translateY(calc(100% + 24px))' }}>
        <i key={level} />
      </div>
      <div className="glass-in">{children}</div>
    </section>
  );
}

/* ---------- figures ---------- */

/** A large figure that counts to its new value when a spend changes it. */
export function Rolling({ value, cur }: { value: number; cur: Cur }) {
  const still = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const last = useRef({ value, cur });
  const digits = useStore((st) => st.settings.digits);
  useLayoutEffect(() => {
    const from = last.current;
    last.current = { value, cur };
    const el = ref.current!;
    if (still || from.cur !== cur || from.value === value) { el.textContent = fig(value, cur); return; }
    el.textContent = fig(from.value, cur);
    const run = animate(from.value, value, {
      duration: 0.5, ease: [0.23, 1, 0.32, 1],
      onUpdate: (v) => { el.textContent = fig(v, cur); },
      onComplete: () => { el.textContent = fig(value, cur); },
    });
    return () => run.stop();
  }, [value, cur, digits, still]);
  return <span ref={ref}>{fig(value, cur)}</span>;
}

/* ---------- form pieces ---------- */

export function Choice<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  );
}

/** One line of the notebook with its label at the start and the answer at the end. */
export function Line({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="line">
      <span className="line-label">{label}{hint && <small>{hint}</small>}</span>
      <i className="dots" aria-hidden />
      {children}
    </label>
  );
}

type NumberProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: number | null | undefined;
  /** null once the field is cleared or holds something that is not a number. */
  onChange: (n: number | null) => void;
  cur?: Cur;
};
/** Takes Arabic and Latin digits, and never fights what is being typed. */
export function NumberInput({ value, onChange, cur, className, ...rest }: NumberProps) {
  const write = (n: number | null | undefined) => (n ? num(n, 2) : '');
  const [text, setText] = useState(() => write(value));
  const typed = useRef(value ?? null);
  useEffect(() => {
    if ((value ?? null) !== typed.current) { typed.current = value ?? null; setText(write(value)); }
  }, [value]);
  const bad = text.trim() !== '' && readNumber(text) === null && !/^[0٠]+$/.test(text.trim());
  return (
    <span className={`number ${className ?? ''}`} data-bad={bad || undefined}>
      <input
        {...rest} type="text" inputMode="decimal" autoComplete="off" dir="ltr" value={text} aria-invalid={bad || undefined}
        onChange={(e) => { const n = readNumber(e.target.value); setText(e.target.value); typed.current = n; onChange(n); }}
        onBlur={() => { if (!bad) setText(write(typed.current)); }}
      />
      {cur && <b>{cur === 'usd' ? '$' : 'ليرة'}</b>}
    </span>
  );
}

/* ---------- layers ---------- */

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: (close: () => void) => ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); }, []);
  const close = () => ref.current?.close();
  return (
    <dialog
      ref={ref} className="sheet" aria-labelledby={id}
      onClose={() => setTimeout(onClose, 220)} // lets the way out play
      onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}
    >
      <div className="sheet-in">
        <header><h2 id={id}>{title}</h2><button type="button" className="icon-btn" aria-label="سكّر" onClick={close}><X aria-hidden /></button></header>
        {children(close)}
      </div>
    </dialog>
  );
}

export function Toast() {
  const t = useUi((u) => u.toast);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!t) return;
    // A popover sits above an open sheet, which nothing else can do.
    ref.current?.showPopover?.();
    const timer = setTimeout(() => useUi.setState({ toast: null }), t.undo ? 7000 : 4000);
    return () => clearTimeout(timer);
  }, [t]);
  return (
    <div className="live" role="status">
      {t && (
        <div key={t.id} ref={ref} className="toast" popover="manual">
          <span>{t.text}</span>
          {t.undo && <button type="button" onClick={() => { t.undo!(); useUi.setState({ toast: null }); }}>رجّعها</button>}
        </div>
      )}
    </div>
  );
}
