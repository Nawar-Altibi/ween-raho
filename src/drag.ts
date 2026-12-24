import { useEffect, useRef, type PointerEvent, type RefObject } from 'react';

export const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** A small knock where the phone has one. */
export const knock = () => { navigator.vibrate?.(8); };

type Axis = 'x' | 'y';
interface On {
  /** Which ways are open, asked once the finger has shown where it is going. */
  can: (axis: Axis, way: 1 | -1) => boolean;
  move: (d: number, axis: Axis) => void;
  /** `d` is 0 when the phone took the finger away. */
  end: (d: number, speed: number, axis: Axis) => void;
}

/** Follows one finger along one axis. */
export function useDrag(on: On) {
  const g = useRef<{ x: number; y: number; d: number; at: number; v: number; axis?: Axis } | null>(null);
  const dragged = useRef(false);
  const stop = (go: boolean) => {
    const s = g.current;
    g.current = null;
    if (s?.axis) on.end(go ? s.d : 0, go ? s.v : 0, s.axis);
  };
  return {
    onPointerDown: (e: PointerEvent) => {
      dragged.current = false;
      if (e.isPrimary && !e.button) g.current = { x: e.clientX, y: e.clientY, d: 0, at: e.timeStamp, v: 0 };
    },
    onPointerMove: (e: PointerEvent) => {
      const s = g.current;
      if (!s || !e.isPrimary) return;
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      if (!s.axis) {
        if (Math.hypot(dx, dy) < 9) return;
        const axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
        if (!on.can(axis, (axis === 'x' ? dx : dy) > 0 ? 1 : -1)) { g.current = null; return; }
        s.axis = axis;
        dragged.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      const d = s.axis === 'x' ? dx : dy;
      s.v = 0.5 * s.v + (0.5 * (d - s.d)) / Math.max(1, e.timeStamp - s.at);
      s.d = d;
      s.at = e.timeStamp;
      on.move(d, s.axis);
    },
    onPointerUp: () => stop(true),
    onPointerCancel: () => stop(false),
    // Letting go of a drag is not a tap.
    onClickCapture: (e: { preventDefault: () => void; stopPropagation: () => void }) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); dragged.current = false; } },
  };
}

/** Safari lays its keyboard over the page. `--kb` is how much of the page it hides, so a box at the foot can stand on it. */
export function useKeyboard(box: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    const v = window.visualViewport;
    if (!v || !on) return;
    const el = box.current;
    const look = () => { if (v.scale === 1) el?.style.setProperty('--kb', `${Math.max(0, Math.round(innerHeight - v.height - v.offsetTop))}px`); };
    look();
    v.addEventListener('resize', look);
    v.addEventListener('scroll', look);
    return () => { v.removeEventListener('resize', look); v.removeEventListener('scroll', look); el?.style.removeProperty('--kb'); };
  }, [box, on]);
}

/** Tilt the phone and the juice stays level, as it would in the hand. Safari sends nothing without asking first, so there it holds still. */
export function useTilt(box: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    if (!on || still()) return;
    let at = 0;
    let frame = 0;
    const lean = (e: DeviceOrientationEvent) => {
      if (e.gamma === null) return;
      const to = Math.max(-7, Math.min(7, -e.gamma / 4));
      if (Math.abs(to - at) < 0.25) return;
      at += (to - at) * 0.2;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => box.current?.style.setProperty('--lean', `${at.toFixed(2)}deg`));
    };
    window.addEventListener('deviceorientation', lean);
    return () => { window.removeEventListener('deviceorientation', lean); cancelAnimationFrame(frame); };
  }, [box, on]);
}
