import { describe, expect, it } from 'vitest';
import { bill, data as raw, spend } from './fixtures';
import { adopt, eq, merge, pack, shared, unpack, type Shared } from './sync';
import type { Data } from '../types';

const data = (x: Partial<Data> = {}, s: Partial<Data['settings']> = {}): Shared => shared(raw(x, s));
const row = (id: string, x: Parameters<typeof spend>[3] = {}) => spend(id, 90, '2026-12-24', { id, order: 1, ...x });
const ids = (d: Shared) => d.spends.map((s) => s.id);
const both = (base: Shared, a: Shared, b: Shared) => {
  const one = merge(base, a, b);
  expect(eq(merge(base, one, one), one)).toBe(true);
  return one;
};

describe('two devices', () => {
  const base = data({ spends: [row('a'), row('b')] });
  it('keeps the spends of both', () => {
    expect(ids(both(base, data({ spends: [row('a'), row('b'), row('phone')] }), data({ spends: [row('a'), row('b'), row('laptop')] }))).sort()).toEqual(['a', 'b', 'laptop', 'phone']);
  });
  it('joins different edits to one spend', () => {
    const m = both(base, data({ spends: [row('a', { cat: 'cafe' }), row('b')] }), data({ spends: [row('a', { title: 'جديد' }), row('b')] }));
    expect(m.spends[0]).toMatchObject({ cat: 'cafe', title: 'جديد' });
  });
  it('never mixes an amount from one with a currency from the other', () => {
    const m = both(base, data({ spends: [row('a', { amount: 95 }), row('b')] }), data({ spends: [row('a', { amount: 5, cur: 'usd' }), row('b')] }));
    expect(m.spends[0]).toMatchObject({ amount: 95, cur: 'syp' });
    const n = both(base, data({ spends: [row('a', { amount: 95 }), row('b')] }), data({ spends: [row('a', { cur: 'usd' }), row('b')] }));
    expect(n.spends[0]).toMatchObject({ amount: 95, cur: 'syp' });
  });
  it('deletes on both, unless the other one edited it', () => {
    expect(ids(both(base, data({ spends: [row('b')] }), base))).toEqual(['b']);
    expect(ids(both(base, data({ spends: [row('b')] }), data({ spends: [row('a', { title: 'x' }), row('b')] })))).toContain('a');
  });
  it('joins settings and months field by field', () => {
    const m = both(data(), data({ months: { '2026-12': { pot: 80 } } }, { rate: 150 }), data({ months: { '2026-12': { closed: 5 } } }, { income: 700 }));
    expect(m.settings).toMatchObject({ rate: 150, income: 700 });
    expect(m.months['2026-12']).toEqual({ pot: 80, closed: 5 });
  });
  it('leaves day or night to each device', () => expect(data().settings).not.toHaveProperty('theme'));
});

describe('first time on an account', () => {
  const fresh = data({}, { income: 0 });
  it('the account leads, and nothing written here is lost', () => {
    const m = adopt(fresh, data({ spends: [row('mine')] }, { income: 300 }), data({ spends: [row('theirs')] }, { income: 500 }));
    expect(ids(m).sort()).toEqual(['mine', 'theirs']);
    expect(m.settings.income).toBe(500);
  });
  it('a bill typed on both is one bill, and what was paid stays paid', () => {
    const m = adopt(fresh, data({ bills: [bill('b1', 'إيجار', 150), bill('b3', 'نت', 5)], spends: [row('p', { billId: 'b1' })] }), data({ bills: [bill('b2', 'ايجار', 160)] }));
    expect(m.bills.map((b) => b.id).sort()).toEqual(['b2', 'b3']);
    expect(m.spends[0].billId).toBe('b2');
  });
});

/** Three devices and an account, random edits, random sync order: they must agree and lose nothing. */
it('always settles on one copy', () => {
  let seed = 11;
  const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  for (let round = 0; round < 60; round++) {
    let cloud = data({ spends: [row('0')] });
    const devices = [0, 1, 2].map(() => ({ base: structuredClone(cloud), now: structuredClone(cloud) }));
    const made = new Set(['0']);
    const deleted = new Set<string>();
    const sync = (d: (typeof devices)[0]) => { cloud = merge(d.base, d.now, cloud); d.base = structuredClone(cloud); d.now = structuredClone(cloud); };
    for (let i = 0; i < 60; i++) {
      const d = devices[rnd(3)];
      const any = d.now.spends[rnd(Math.max(1, d.now.spends.length))];
      switch (rnd(6)) {
        case 0: case 1: { const id = `${round}-${i}`; made.add(id); d.now.spends.push(row(id)); break; }
        case 2: if (any) { deleted.add(any.id); d.now.spends = d.now.spends.filter((x) => x !== any); } break;
        case 3: if (any) { any.amount = i + 1; any.cur = rnd(2) ? 'usd' : 'syp'; } break;
        case 4: d.now.months[`m${rnd(3)}`] = { closed: i }; break;
        default: sync(d);
      }
    }
    devices.forEach(sync); devices.forEach(sync);
    for (const d of devices) expect(eq(d.now, cloud)).toBe(true);
    for (const id of made) if (!deleted.has(id)) expect(ids(cloud)).toContain(id);
    const settled = JSON.stringify(cloud);
    devices.forEach(sync);
    expect(JSON.stringify(cloud)).toBe(settled);
  }
});

it('packs and unpacks, with years of room under the 1 MB limit', async () => {
  const words = 'خضرة تكسي قهوة خبز لحمة دوا رصيد غاز أمبير شاورما كتاب حلاق'.split(' ');
  const year = data({ spends: Array.from({ length: 8 * 365 }, (_, i) => spend(words[(i * 7) % 12], (i * 37) % 900, `2027-${i % 12}-${i % 28}`, { id: crypto.randomUUID(), order: 1.8e12 + i * 7919 })) });
  const bytes = await pack(year);
  expect(await unpack(bytes)).toEqual(year);
  console.log(`a year of 8 spends a day: ${Math.round(bytes.length / 1000)} KB packed, ${Math.round(JSON.stringify(year).length / 1000)} KB plain`);
  expect(bytes.length).toBeLessThan(200_000);
});
