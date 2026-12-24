import {
  BookOpen, CarTaxiFront, Carrot, CircleEllipsis, Coffee, Gift, House, Pill, Shirt, Volleyball, Wifi, X, Zap, type LucideIcon,
} from 'lucide-react';
import { animate, useReducedMotion } from 'motion/react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type HTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import type { CatId, Cur, ISO } from './types';
import { CATS, CAT_IDS } from './lib/cats';
import { EASE, knock, still, useDrag, useTilt } from './drag';
import { cup, Tumbler } from './glass';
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

/** From here on the notebook lies open, two pages side by side. Below it, the phone's own layout. */
export const useWide = () => useMedia('(min-width: 1000px)');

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
const down = (level: number) => (level > 0 ? `translateY(${(1 - level) * 100}%)` : 'translateY(calc(100% + 24px))');
interface GlassProps extends HTMLAttributes<HTMLElement> { level: number; from?: number; label?: string; children: ReactNode }
/** Today's money as a glass of juice: it stands as high as what is left, and moves when a line is written.
    `from` is where it stood before the line being typed, and shows what the line would take. */
export const Glass = (props: GlassProps) => (useWide() ? <Tumbler {...props} /> : <Screenful {...props} />);

/** On a phone the screen itself is the glass. */
function Screenful({ level, from, label, children, ...rest }: GlassProps) {
  const [at, set] = useState(poured ? level : 0);
  const ref = useRef<HTMLElement>(null);
  useTilt(ref);
  useEffect(() => { poured = true; const f = requestAnimationFrame(() => set(level)); return () => cancelAnimationFrame(f); }, [level]);
  return (
    <section {...rest} ref={ref} className="glass">
      {from !== undefined && <div className="juice sip" aria-hidden style={{ transform: down(from) }}><i /></div>}
      <div className="juice" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={{ transform: down(at) }}>
        <i key={level} />
      </div>
      <div className="glass-in">{children}</div>
    </section>
  );
}

export interface Layer { g: string; name: string; usd: number; price: string }
const CUP = 148; // how wide the laptop's glass of layers is, and how much of it stands over the juice
const NECK = 46;
/** The same glass poured in layers: the more a thing took, the deeper it stands.
    On a phone it is as wide as the screen; on the laptop it stands beside its names, and each layer's edge runs on to be their line. */
export function Pour({ layers, label, children, ...rest }: { layers: Layer[]; label: string; children: ReactNode } & HTMLAttributes<HTMLElement>) {
  const wide = useWide();
  const all = layers.reduce((t, l) => t + l.usd, 0);
  // Poured once. A layer that changes places later does not go through it again.
  const [fresh, setFresh] = useState(true);
  useEffect(() => { const t = setTimeout(() => setFresh(false), 1200); return () => clearTimeout(t); }, []);
  const tall = Math.max(wide ? 220 : 186, layers.length * 44);
  const lean = 10;
  return (
    <section {...rest} className={wide ? 'pour stands' : 'pour'}>
      <div className="pour-in">{children}</div>
      {(wide || all > 0) && (
        <div className="pour-glass" style={{ minBlockSize: wide ? tall : undefined }}>
          {wide && (
            <svg aria-hidden style={{ inlineSize: CUP + 24, blockSize: tall + NECK + 58 }} viewBox={`-12 ${-NECK - 44} ${CUP + 24} ${tall + NECK + 58}`}>
              <path className="straw" d={`M${CUP * 0.42} ${tall - 20}L18 ${-NECK - 34}`} />
              <path className="shell" d={cup(-7, -NECK, CUP + 14, tall + NECK + 13, lean, 34)} />
              <path className="air" d={cup(0, -NECK, CUP, tall + NECK, lean, 26)} />
            </svg>
          )}
          {all > 0 && <ul className="pour-layers" aria-label={label} data-new={fresh || undefined} style={{ blockSize: tall, clipPath: wide ? `path('M${CUP} -40H4000V${tall + 40}H${CUP}Z${cup(0, -NECK, CUP, tall + NECK, lean, 26)}')` : undefined }}>
            {layers.map((l) => <li key={l.g} data-g={l.g} style={{ flexGrow: (l.usd / all) * 100 }}>{wide && <i aria-hidden />}<span>{l.name}</span><b>{l.price}</b></li>)}
          </ul>}
        </div>
      )}
    </section>
  );
}

/** Pulled sideways it moves in time. What is next waits on the left in Arabic, so the finger goes right for it. */
export function Flick({ can, onMove, children }: { can: (n: 1 | -1) => boolean; onMove: (n: 1 | -1) => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useDrag({
    can: (axis) => axis === 'x',
    move: (d) => { ref.current!.style.transform = `translateX(${can(d > 0 ? 1 : -1) ? d : d * 0.18}px)`; },
    end: (d, v) => {
      const el = ref.current!;
      const way = d > 0 ? 1 : -1;
      const at = el.style.transform || 'none';
      const go = can(way) && (Math.abs(d) > 90 || (Math.abs(d) > 20 && v * way > 0.35));
      el.style.transform = '';
      if (!go) { if (d) el.animate([{ transform: at }, { transform: 'none' }], { duration: still() ? 0 : 280, easing: EASE }); return; }
      const turn = () => {
        flushSync(() => onMove(way));
        el.animate([{ transform: `translateX(${-way * 56}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: still() ? 0 : 280, easing: EASE });
      };
      if (still()) turn();
      else el.animate([{ transform: at, opacity: 1 }, { transform: `translateX(${d + way * 40}px)`, opacity: 0 }], { duration: 90, easing: 'ease-in' }).onfinish = turn;
    },
  });
  return <div ref={ref} className="flick" {...drag}>{children}</div>;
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
  const leaving = useRef(0);
  useEffect(() => () => clearTimeout(leaving.current), []); // or it would take the next sheet with it
  // On a phone the sheet is pulled down by its head, and goes on from where the finger left it.
  const drag = useDrag({
    can: (axis, way) => axis === 'y' && way === 1 && !matchMedia('(min-width: 640px)').matches,
    move: (d) => { const s = ref.current!.style; s.transition = 'none'; s.translate = `0 ${Math.max(0, d)}px`; },
    end: (d, v) => {
      const el = ref.current!;
      el.style.transition = '';
      void el.offsetHeight;
      el.style.translate = '';
      if (d > 110 || (d > 24 && v > 0.5)) { knock(); close(); }
    },
  });
  return (
    <dialog
      ref={ref} className="sheet" aria-labelledby={id}
      onClose={() => { leaving.current = window.setTimeout(onClose, 220); }} // lets the way out play
      onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}
    >
      <div className="sheet-in">
        <header {...drag}><h2 id={id}>{title}</h2><button type="button" className="icon-btn" aria-label="سكّر" onClick={close}><X aria-hidden /></button></header>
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
