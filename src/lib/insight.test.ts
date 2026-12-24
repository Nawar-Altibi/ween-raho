import { describe, expect, it } from 'vitest';
import type { Spend } from '../types';
import { addDays } from './dates';
import { data, spend } from './fixtures';
import { insight, sameDaysBefore } from './insight';

const run = (from: string, days: number, make: (date: string, i: number) => Spend[]) => Array.from({ length: days }, (_, i) => make(addDays(from, i), i)).flat();

describe('the weekly observation', () => {
  it('waits for enough lines', () => {
    expect(insight(data(), '2026-12-24')).toEqual({ kind: 'wait' });
    expect(insight(data({ spends: run('2026-12-20', 5, (d) => [spend('خضرة', 90, d), spend('x', 9, d)]) }), '2026-12-24')).toEqual({ kind: 'wait' });
  });
  it('names the category that rose against the same days last month', () => {
    const spends = [
      ...run('2026-11-01', 30, (d) => [spend('خضرة', 145, d)]),
      ...run('2026-12-01', 23, (d, i) => [spend('خضرة', 145, d), ...(i % 3 ? [] : [spend(`مطعم ${i}`, 290, d, { cat: 'cafe' })])]),
    ];
    // Full weeks run to Friday the 18th: days 0, 3 … 15 are six dinners.
    expect(insight(data({ spends }), '2026-12-24')).toEqual({ kind: 'up', cat: 'cafe', by: { syp: 1740, usd: 12 }, days: 18 });
  });
  it('does not compare with a month that was only half tracked', () => {
    const spends = run('2026-11-20', 30, (d) => [spend('خضرة', 145, d)]);
    expect(sameDaysBefore(data({ spends }), '2026-12-01', 18)).toBeNull();
    expect(insight(data({ spends }), '2026-12-24').kind).toBe('top');
  });
  it('counts a small habit', () => {
    const spends = run('2026-12-05', 14, (d, i) => [spend('خضرة', 100, d), ...(i % 2 ? [] : [spend('قهوة', 35, d, { cat: 'cafe' })])]);
    expect(insight(data({ spends }), '2026-12-24')).toMatchObject({ kind: 'often', title: 'قهوة', times: 7, total: { syp: 245 }, once: { syp: 140 }, days: 14 });
  });
  it('holds still through the week', () => {
    const spends = run('2026-11-01', 54, (d, i) => [spend('خضرة', 100 + i, d), spend('تكسي', 40, d, { cat: 'transport' })]);
    const all = ['2026-12-19', '2026-12-21', '2026-12-25'].map((t) => JSON.stringify(insight(data({ spends }), t)));
    expect(new Set(all).size).toBe(1);
  });
});
