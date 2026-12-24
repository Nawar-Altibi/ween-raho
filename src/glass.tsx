import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import { still } from './drag';

/** A glass from the front: wide at the rim, narrower at the foot, round at its corners. */
export function cup(x: number, y: number, w: number, h: number, lean: number, r: number) {
  const k = lean * (1 - r / h);
  return `M${x} ${y}H${x + w}L${x + w - k} ${y + h - r}Q${x + w - lean} ${y + h} ${x + w - lean - r} ${y + h}H${x + lean + r}Q${x + lean} ${y + h} ${x + k} ${y + h - r}Z`;
}

const N = 28; // springs across the surface
const WALL = 9;
const FOOT = 24;

/** Juice as a row of springs. A push in one place travels, rocks the ice and the straw, and dies down.
    It is drawn only while something moves: a page left open costs nothing. */
function juice(el: HTMLElement, first: boolean) {
  const part = (name: string) => el.querySelector<SVGElement>(`[data-p='${name}']`)!;
  const [svg, front, back, sip, straw, ice, cube] = ['svg', 'front', 'back', 'sip', 'straw', 'ice', 'cube'].map(part);
  const quiet = still();
  const up = new Float64Array(N + 1); // how high each point stands over the level
  const v = new Float64Array(N + 1);
  let w = 0, h = 0, rim = 0, floor = 0, slant = 0;
  let level = 0, from: number | undefined;
  let at = 0, speed = 0; // where the level is, in pixels from the top
  let phase = 0, stir = 0, until = 0, frame = 0, last = 0;
  let px = 0, py = 0;

  /** A full glass stops under its rim; an empty one shows nothing. */
  const line = (l: number) => (l > 0 ? floor - 8 - l * (floor - 8 - rim - Math.min(30, (floor - rim) * 0.08)) : floor + 24);
  const wave = (top: number, sign: number, high: number, wide: number, turn: number) => {
    let d = '', x0 = 0, y0 = 0;
    for (let i = 0; i <= N; i++) {
      const x = (i / N) * w;
      const y = top - sign * up[i] - high * Math.sin((i / N) * wide + turn);
      d += i ? `Q${x0.toFixed(1)} ${y0.toFixed(1)} ${((x0 + x) / 2).toFixed(1)} ${((y0 + y) / 2).toFixed(1)}` : `M0 ${y.toFixed(1)}`;
      [x0, y0] = [x, y];
    }
    return `${d}L${w} ${y0.toFixed(1)}V${h}H0Z`;
  };
  const float = (g: SVGElement, share: number, size: number, turn: number) => {
    const i = Math.round(share * N);
    const slope = Math.atan2(up[i - 2] - up[i + 2], (4 / N) * w) * 57;
    const y = Math.min(at - up[i] - size * 0.1, floor - size * 0.58);
    g.setAttribute('transform', `translate(${(share * w).toFixed(1)} ${y.toFixed(1)}) rotate(${(turn + slope + 3 * Math.sin(phase + share * 9)).toFixed(1)})`);
  };
  const draw = () => {
    front.setAttribute('d', wave(at, 1, 3.4, 6.6, phase));
    back.setAttribute('d', wave(at - 6, -0.7, 4.6, 5.2, 1.9 - phase * 0.8));
    sip.setAttribute('d', from === undefined ? '' : wave(line(from), 1, 3.4, 6.6, phase));
    const lean = Math.max(-5, Math.min(5, (up[4] - up[N - 6]) * 0.16));
    straw.setAttribute('transform', `translate(${(w * 0.215).toFixed(1)} ${floor - 12}) rotate(${(slant + lean).toFixed(2)})`);
    float(ice, 0.2, 46, -9);
    float(cube, 0.36, 36, 14);
  };
  const advance = (dt: number) => {
    speed += ((line(level) - at) * 30 - speed * 9.4) * dt;
    at += speed * dt;
    let mean = 0;
    for (let i = 0; i <= N; i++) v[i] += ((up[i ? i - 1 : 1] + up[i < N ? i + 1 : N - 1] - 2 * up[i]) * 1100 - up[i] * 30 - v[i] * 2.3) * dt;
    for (let i = 0; i <= N; i++) { up[i] = Math.max(-26, Math.min(26, up[i] + v[i] * dt)); mean += up[i] / (N + 1); }
    for (let i = 0; i <= N; i++) up[i] -= mean; // a wave takes from one side what it gives the other
  };
  const step = (t: number) => {
    const dt = Math.min(34, t - last) / 1000;
    last = t;
    stir += ((t < until ? 1 : 0) - stir) * Math.min(1, dt * 1.6);
    phase += dt * 1.15 * stir;
    for (let k = 0; k < 4; k++) advance(dt / 4);
    draw();
    const busy = stir > 0.02 || Math.abs(line(level) - at) > 0.2 || Math.abs(speed) > 1 || v.some((x) => Math.abs(x) > 1.5);
    frame = busy ? requestAnimationFrame(step) : 0;
  };
  const wake = () => { if (!frame && !quiet) { last = performance.now(); frame = requestAnimationFrame(step); } };
  const push = (share: number, force: number, reach = 2.2) => {
    const c = share * N;
    for (let i = 0; i <= N; i++) v[i] += force * Math.exp(-((i - c) ** 2) / (2 * reach * reach));
  };

  const size = () => {
    w = el.clientWidth;
    h = el.clientHeight;
    rim = Math.min(104, Math.round(h * 0.18));
    floor = h - FOOT;
    const lean = Math.min(w * 0.055, (h - rim) * 0.1);
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    part('shell').setAttribute('d', cup(3, rim, w - 6, h - rim, lean, 46));
    for (const p of ['clip', 'air']) part(p).setAttribute('d', cup(WALL, rim, w - WALL * 2, floor - rim, lean - 2, 34));
    part('foot').setAttribute('d', `M${lean + 44} ${h - 11}H${w - lean - 44}`);
    part('shine').setAttribute('d', `M${w - 25} ${rim + 60}L${w - 25 - lean * 0.4} ${rim + 60 + (h - rim) * 0.34}M${w - 25 - lean * 0.46} ${rim + 84 + (h - rim) * 0.34}l-1 18`);
    part('fruit').setAttribute('transform', `translate(${w - 7} ${rim - 10})`);
    // The straw stands on the floor of the glass and leans on its rim.
    const angle = Math.atan((w * 0.215 - WALL - 14) / (floor - 12 - rim));
    const long = Math.round((floor - 20) / Math.cos(angle));
    slant = -angle * 57.3;
    straw.firstElementChild!.setAttribute('y', String(-long));
    straw.firstElementChild!.setAttribute('height', String(long));
    el.style.setProperty('--rim-at', `${rim}px`);
  };

  size();
  at = first && !quiet ? floor + 24 : line(level);
  const resized = new ResizeObserver(() => {
    if (el.clientWidth === w && el.clientHeight === h) return;
    size();
    at = line(level);
    speed = 0;
    draw();
  });
  resized.observe(el);

  const move = (e: PointerEvent) => {
    until = performance.now() + 5000; // while someone is here, the juice is not quite still
    const box = el.getBoundingClientRect();
    const [x, y] = [e.clientX - box.left, e.clientY - box.top];
    const [dx, dy] = [x - px, y - py];
    [px, py] = [x, y];
    if (e.pointerType === 'mouse' && x > 0 && x < w && y > rim && y < h && Math.hypot(dx, dy) < 120) {
      const near = Math.exp(-((Math.max(0, y - at) / 150) ** 2)) * (y < at - 26 ? 0 : 1); // the deeper, the less the surface feels it
      push(x / w + Math.sign(dx) * 0.07, Math.min(46, Math.abs(dx) * 2.4) * near);
      push(x / w - Math.sign(dx) * 0.07, -Math.min(46, Math.abs(dx) * 2.4) * near);
      push(x / w, Math.max(-40, Math.min(40, -dy * 2)) * near);
    }
    wake();
  };
  const tap = (e: PointerEvent) => { const box = el.getBoundingClientRect(); push((e.clientX - box.left) / w, -190, 1.8); until = performance.now() + 5000; wake(); };
  window.addEventListener('pointermove', move, { passive: true });
  el.addEventListener('pointerdown', tap);
  draw();

  return {
    pour: (l: number, was?: number) => {
      const gone = line(l) - line(level);
      level = l;
      from = was;
      if (quiet) { at = line(l); draw(); return; }
      if (Math.abs(gone) > 1) { // the whole surface rocks when some of it is taken
        const force = Math.sign(gone) * Math.min(150, 40 + Math.abs(gone) * 1.4);
        for (let i = 0; i <= N; i++) v[i] += force * Math.cos((Math.PI * i) / N);
      }
      until = performance.now() + 4000;
      wake();
    },
    stop: () => {
      cancelAnimationFrame(frame);
      resized.disconnect();
      window.removeEventListener('pointermove', move);
      el.removeEventListener('pointerdown', tap);
    },
  };
}

let poured = false; // it fills once, when the app opens
/** On the laptop: a tall glass standing on the shop's counter, with the day's money in it. */
export function Tumbler({ level, from, label, children, ...rest }: { level: number; from?: number; label?: string; children: ReactNode } & HTMLAttributes<HTMLElement>) {
  const box = useRef<HTMLElement>(null);
  const live = useRef<ReturnType<typeof juice> | null>(null);
  const [first] = useState(!poured);
  const id = useId();
  useLayoutEffect(() => {
    poured = true;
    const j = live.current = juice(box.current!, first);
    return j.stop;
  }, [first]);
  useLayoutEffect(() => { live.current!.pour(level, from); }, [level, from]);
  return (
    <section {...rest} ref={box} className="glass tumbler" style={{ '--lit': level } as CSSProperties}>
      <svg data-p="svg" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
        <defs>
          <clipPath id={`${id}in`}><path data-p="clip" /></clipPath>
          <pattern id={`${id}stripe`} width="16" height="34" patternUnits="userSpaceOnUse"><path className="straw-a" d="M0 0h16v34H0z" /><path className="straw-b" d="M0 12 16 0v17L0 29z" /></pattern>
        </defs>
        <path data-p="shell" className="shell" />
        <path data-p="air" className="air" />
        <g data-p="straw" className="straw"><rect x="-8" width="16" rx="4" fill={`url(#${id}stripe)`} /></g>
        <g clipPath={`url(#${id}in)`}>
          <path data-p="sip" className="sip" />
          <path data-p="back" className="foam" />
          <g data-p="ice" className="ice"><rect x="-23" y="-23" width="46" height="46" rx="11" /><path d="M-12-13h13" /></g>
          <g data-p="cube" className="ice"><rect x="-18" y="-18" width="36" height="36" rx="9" /><path d="M-9-10h9" /></g>
          <path data-p="front" className="wet" />
        </g>
        <path data-p="foot" className="foot" />
        <path data-p="shine" className="shine" />
        <g data-p="fruit" className="fruit">
          <circle r="35" className="skin" /><circle r="29" className="flesh" />
          <path className="pit" d="M-9-13C-17-4-15 9-4 14 7 18 17 9 15-3 13-14-1-22-9-13z" />
          <path className="cut" d="M-4 12h8v26h-8z" />
          <path className="leaf" d="M-14-30C-20-50-42-54-58-46-52-30-34-22-14-30z" /><path className="vein" d="M-20-32C-30-40-42-44-52-44" />
        </g>
      </svg>
      <div className="glass-in">{children}</div>
    </section>
  );
}
