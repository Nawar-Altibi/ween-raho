import type { ISO, Settings } from '../types';
import { toISO } from './dates';
import { fixRate } from './money';

/* The market rate in Damascus, from the free API of «الليرة اليوم» (sp-today.com). */

/** A free key may ask 100 times a month: every eight hours is 93 at most. */
export const PAUSE = 8 * 3_600_000;

/** `rateAsked` ahead of the clock means the clock was moved: ask again. */
export const due = (s: Pick<Settings, 'rateKey' | 'rateAuto' | 'rateAsked'>, now: number) =>
  s.rateAuto && !!s.rateKey && (now - s.rateAsked >= PAUSE || s.rateAsked > now);

interface Overview { data?: { rates?: { code?: string; updated_at?: string; cities?: { damascus?: { buy?: unknown } } }[] } }

/** What a changer pays for a dollar, since that is what the income is turned into. null when the answer has no such price. */
export function readRate(x: unknown, today: ISO): { rate: number; at: ISO } | null {
  const rates = (x as Overview | null)?.data?.rates;
  const usd = Array.isArray(rates) ? rates.find((r) => r?.code === 'USD') : undefined;
  const buy = usd?.cities?.damascus?.buy;
  if (typeof buy !== 'number' || !(buy > 0) || !Number.isFinite(buy)) return null;
  const when = new Date(usd!.updated_at ?? NaN);
  const at = Number.isNaN(when.getTime()) ? today : toISO(when);
  return { rate: fixRate(buy), at: at > today ? today : at };
}

/** A price twice or half the last one is a slip somewhere, and every line written after it would carry it. */
export const odd = (rate: number, last: number) => last > 0 && (rate > last * 2 || rate < last / 2);
