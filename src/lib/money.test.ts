import { beforeAll, describe, expect, it } from 'vitest';
import { daysBetween, periodOf, shiftPeriod, weekStart } from './dates';
import { bill, data, spend } from './fixtures';
import { budgetOf, closing, exact, fixRate, money, readNumber, savedSoFar, setDigits, sum, todayOf } from './money';

beforeAll(() => setDigits('latn'));

describe('money months', () => {
  it('runs from payday to the day before the next', () => {
    expect(periodOf('2026-12-24', 1)).toEqual({ key: '2026-12', start: '2026-12-01', end: '2026-12-31', days: 31 });
    expect(periodOf('2026-12-24', 25)).toEqual({ key: '2026-11', start: '2026-11-25', end: '2026-12-24', days: 30 });
    expect(periodOf('2026-12-25', 25)).toEqual({ key: '2026-12', start: '2026-12-25', end: '2027-01-24', days: 31 });
  });
  it('handles January and February', () => {
    expect(periodOf('2027-01-03', 25).key).toBe('2026-12');
    expect(periodOf('2027-02-26', 25)).toMatchObject({ start: '2027-02-25', end: '2027-03-24', days: 28 });
    expect(shiftPeriod(periodOf('2027-01-10', 1), -1, 1).key).toBe('2026-12');
  });
  it('never loses a day to a clock change, and weeks open on Saturday', () => {
    expect(daysBetween('2026-03-01', '2026-04-30')).toBe(60);
    expect(weekStart('2026-12-24')).toBe('2026-12-19');
    expect(weekStart('2026-12-19')).toBe('2026-12-19');
  });
});

describe('the budget', () => {
  const bills = [bill('rent', 'إيجار', 150), bill('net', 'نت', 8700, { cur: 'syp' })];
  const d = data({ bills });
  const dec = periodOf('2026-12-24', 1);
  it('is income less bills less saving, in dollars', () => {
    expect(budgetOf(d, dec)).toEqual({ income: 500, bills: 210, save: 50, total: 240, byHand: false });
  });
  it('uses what was really paid for a bill once it is paid', () => {
    const paid = data({ bills, spends: [spend('نت', 7250, '2026-12-03', { billId: 'net' })] });
    expect(budgetOf(paid, dec).total).toBe(250);
    expect(todayOf(paid, '2026-12-03').spent.usd).toBe(0);
  });
  it('still counts a paid bill that was deleted, and ignores one added later', () => {
    const d = data({ spends: [spend('نت', 60, '2026-12-03', { cur: 'usd', billId: 'gone' })] });
    expect(budgetOf(d, dec).total).toBe(390);
    expect(todayOf(d, '2026-12-03').spent.usd).toBe(0);
    expect(budgetOf(data({ bills: [bill('b', 'نت', 60, { order: Date.UTC(2027, 0, 5) })] }), dec).total).toBe(450);
  });
  it('takes a pot typed by hand, or a different income, for one month', () => {
    expect(budgetOf(data({ bills, months: { '2026-12': { pot: 80 } } }), dec)).toMatchObject({ total: 80, byHand: true });
    expect(budgetOf(data({ bills, months: { '2026-12': { income: 600 } } }), dec).total).toBe(340);
  });
});

describe('the daily number', () => {
  const pot = { months: { '2026-12': { pot: 80 } } };
  it('shares what is left over the days left', () => {
    const t = todayOf(data({ ...pot, spends: [spend('خضرة', 725, '2026-12-24')] }), '2026-12-24');
    expect(t).toMatchObject({ state: 'ok', days: 8, share: 10, left: 5, monthLeft: 75, spent: { syp: 725, usd: 5 } });
    expect(t.tomorrow).toBeCloseTo(75 / 7);
  });
  it('keeps the morning share when today goes over, and lowers tomorrow', () => {
    const t = todayOf(data({ ...pot, spends: [spend('بوط', 17, '2026-12-24', { cur: 'usd' })] }), '2026-12-24');
    expect(t).toMatchObject({ state: 'over', share: 10, left: -7, tomorrow: 9 });
  });
  it('says so when the month is spent', () => {
    expect(todayOf(data({ ...pot, spends: [spend('x', 90, '2026-12-20', { cur: 'usd' })] }), '2026-12-24')).toMatchObject({ state: 'out', monthLeft: -10 });
    expect(todayOf(data({ ...pot, spends: [spend('x', 90, '2026-12-24', { cur: 'usd' })] }), '2026-12-24').state).toBe('out');
  });
  it('has no tomorrow on the last day', () => {
    expect(todayOf(data(pot), '2026-12-31')).toMatchObject({ days: 1, share: 80, tomorrow: null });
  });
  it('spending exactly the share is not going over', () => {
    const rows = [0.1, 0.2, 9.7].map((a) => spend('x', a * 145, '2026-12-24'));
    expect(todayOf(data({ ...pot, spends: rows }), '2026-12-24').state).toBe('ok');
  });
  it('a new rate does not rewrite old spends', () => {
    const spends = [spend('خضرة', 1450, '2026-12-23')];
    expect(sum(spends).usd).toBe(10);
    expect(todayOf(data({ ...pot, spends }, { rate: 200 }), '2026-12-24').share).toBe(70 / 8);
  });
});

describe('month end', () => {
  const spends = [spend('x', 200, '2026-11-10', { cur: 'usd' })];
  it('offers what was left, once, in the first days', () => {
    const d = data({ spends });
    expect(closing(d, '2026-12-02')).toMatchObject({ left: 300, period: { key: '2026-11' } });
    expect(closing(d, '2026-12-15')).toBeNull();
    expect(closing({ ...d, months: { '2026-11': { closed: 0 } } }, '2026-12-02')).toBeNull();
    expect(closing(data(), '2026-12-02')).toBeNull();
    expect(closing(data({ spends: [spend('x', 5, '2026-12-20')] }), '2027-01-02')?.period.key).toBe('2026-12');
  });
  it('works with a late payday', () => {
    expect(closing(data({ spends }, { payday: 25 }), '2026-11-26')?.period).toMatchObject({ start: '2026-10-25', end: '2026-11-24' });
  });
  it('adds up the goal', () => {
    expect(savedSoFar(data({ goal: { name: 'لابتوب', start: 100 }, months: { a: { closed: 60 }, b: { closed: 15 }, c: {} } }))).toBe(175);
  });
});

describe('numbers', () => {
  it('reads both kinds of digits', () => {
    expect(readNumber('١٬٢٠٠٫٥')).toBe(1200.5);
    expect(readNumber('1,200')).toBe(1200);
    for (const bad of ['', '0', '-5', 'abc', '1.2.3', '١٢ا']) expect(readNumber(bad)).toBeNull();
  });
  it('reads a rate typed in old liras', () => {
    expect(fixRate(14500)).toBe(145);
    expect(fixRate(145)).toBe(145);
  });
  it('writes them', () => {
    expect(money(2402.6, 'syp')).toBe('2,403 ليرة');
    expect(money(9.499, 'usd')).toBe('9.5 $');
    expect(exact(7.5, 'syp')).toBe('7.5 ليرة');
    setDigits('arab');
    expect(money(12345.6, 'syp')).toBe('١٢٬٣٤٦ ليرة');
    setDigits('latn');
  });
});
