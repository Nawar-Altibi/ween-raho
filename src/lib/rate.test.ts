import { describe, expect, it } from 'vitest';
import { due, odd, PAUSE, readRate } from './rate';

const answer = (buy: unknown, updated_at?: string) => ({
  ok: true,
  data: { rates: [
    { code: 'EUR', cities: { damascus: { buy: 160, sell: 162 } } },
    { code: 'USD', updated_at, cities: { damascus: { buy, sell: 140.5 }, alhasakah: { buy: 140, sell: 141 } } },
  ] },
});

describe('the rate from sp-today', () => {
  it('takes what a dollar sells for in Damascus, and its day', () => {
    expect(readRate(answer(139.5, '2026-12-25T18:00:00+03:00'), '2026-12-26')).toEqual({ rate: 139.5, at: '2026-12-25' });
  });
  it('turns old liras into new ones', () => {
    expect(readRate(answer(13950), '2026-12-26')).toEqual({ rate: 139.5, at: '2026-12-26' });
  });
  it('never dates a price after today', () => {
    expect(readRate(answer(139.5, '2027-01-03T10:00:00+03:00'), '2026-12-26')?.at).toBe('2026-12-26');
  });
  it('refuses an answer without a price', () => {
    for (const x of [null, {}, { data: {} }, { data: { rates: [] } }, { data: { rates: {} } }, answer(0), answer('139'), answer(undefined), answer(NaN)]) expect(readRate(x, '2026-12-26')).toBeNull();
  });
  it('spots a slip in the price', () => {
    expect(odd(139.5, 145)).toBe(false);
    expect(odd(1395, 145)).toBe(true);
    expect(odd(13.9, 145)).toBe(true);
    expect(odd(139.5, 0)).toBe(false);
  });
});

describe('when to ask', () => {
  const s = { rateKey: 'k', rateAuto: true, rateAsked: 1e12 };
  it('waits eight hours, so a month stays under 100', () => {
    expect(due(s, 1e12 + PAUSE - 1)).toBe(false);
    expect(due(s, 1e12 + PAUSE)).toBe(true);
    expect((31 * 24 * 3_600_000) / PAUSE).toBeLessThan(100);
  });
  it('asks nothing without a key, or by hand', () => {
    expect(due({ ...s, rateKey: '' }, 2e12)).toBe(false);
    expect(due({ ...s, rateAuto: false }, 2e12)).toBe(false);
  });
  it('is not stuck by a clock that was ahead', () => {
    expect(due(s, 1e12 - 5)).toBe(true);
  });
});
