import type { Data } from '../types';
import { fold } from './cats';

/* Joining two copies of the notebook, field by field, against the last copy both had seen.
   Whatever only one side changed is kept. Nothing here knows about Firebase or the screen. */

type J = unknown;
type Obj = Record<string, J>;
type RowOf = Obj & { id: string };

/** What the account keeps: all but what belongs to one device (day or night look). */
export type Shared = Omit<Data, 'settings'> & { settings: Partial<Data['settings']> };

/** Drops undefined fields, so "not there" is always the same thing. */
export const clean = <T>(x: T): T => JSON.parse(JSON.stringify(x));

export function shared(d: Data | Shared): Shared {
  const { theme: _theme, ...settings } = d.settings;
  return clean({ ...d, settings });
}

const isObj = (x: J): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);

/** Deep equality for plain JSON; the order of keys does not matter. */
export function eq(a: J, b: J): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const x = Object.keys(a);
  return x.length === Object.keys(b).length && x.every((k) => k in b && eq((a as Obj)[k], (b as Obj)[k]));
}

const ROWS = new Set(['spends', 'bills']);
/** 90 liras here and 5 dollars there must never join into 90 dollars: a price moves as one. */
const PRICE = ['amount', 'cur', 'rate'];
const price = (x: J) => PRICE.map((k) => (isObj(x) ? x[k] : undefined));

function join(base: J, mine: J, theirs: J, lead: 'mine' | 'theirs', path: string[]): J {
  if (eq(mine, theirs) || eq(mine, base)) return theirs;
  if (eq(theirs, base)) return mine;
  // Both sides changed it.
  const key = path.at(-1) ?? '';
  if (ROWS.has(key)) return joinRows(base, mine, theirs, lead, path);
  // Deleted here, edited there: the edit stays.
  if (mine === undefined && isObj(theirs)) return theirs;
  if (theirs === undefined && isObj(mine)) return mine;
  if (isObj(mine) && isObj(theirs)) {
    const out: Obj = {};
    for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
      const v = join(isObj(base) ? base[k] : undefined, mine[k], theirs[k], lead, [...path, k]);
      if (v !== undefined) out[k] = v;
    }
    if ('cur' in out && !eq(price(mine), price(base)) && !eq(price(theirs), price(base))) {
      const from = lead === 'mine' ? mine : theirs;
      for (const k of PRICE) if (k in from) out[k] = from[k];
    }
    return out;
  }
  return lead === 'mine' ? mine : theirs;
}

function joinRows(base: J, mine: J, theirs: J, lead: 'mine' | 'theirs', path: string[]): RowOf[] {
  const [b, m, t] = [base, mine, theirs].map((x) => new Map(((x as RowOf[] | undefined) ?? []).map((r) => [r.id, r])));
  // Their order, with rows only we have put back after the row they followed here.
  const ids = [...t.keys()];
  let before: string | null = null;
  for (const id of m.keys()) {
    if (!t.has(id)) ids.splice(before === null ? 0 : ids.indexOf(before) + 1, 0, id);
    before = id;
  }
  return ids.map((id) => join(b.get(id), m.get(id), t.get(id), lead, [...path, id])).filter((r) => r !== undefined) as RowOf[];
}

/** `base` is the last copy both sides had. If both changed the same field, ours wins. */
export const merge = <T extends Shared>(base: T, mine: T, theirs: T): T => join(base, mine, theirs, 'mine', []) as T;

/** First time this device meets the account: everything from both, and the account leads.
    A bill set up on both under one name is one bill. */
export function adopt(untouched: Shared, mine: Shared, theirs: Shared): Shared {
  const same = new Map<string, string>();
  for (const b of mine.bills) {
    const t = theirs.bills.find((x) => x.id !== b.id && fold(x.name).trim() === fold(b.name).trim());
    if (t) same.set(b.id, t.id);
  }
  const ours: Shared = same.size === 0 ? mine : {
    ...mine,
    bills: mine.bills.filter((b) => !same.has(b.id)),
    spends: mine.spends.map((s) => (s.billId && same.has(s.billId) ? { ...s, billId: same.get(s.billId) } : s)),
  };
  return join(untouched, ours, theirs, 'theirs', []) as Shared;
}

/* The account holds one compressed copy. */
const through = async (part: BlobPart, t: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([part]).stream().pipeThrough(t)).arrayBuffer());
export const pack = (d: unknown) => through(JSON.stringify(d), new CompressionStream('gzip'));
export const unpack = async (bytes: Uint8Array): Promise<unknown> =>
  JSON.parse(new TextDecoder().decode(await through(bytes as Uint8Array<ArrayBuffer>, new DecompressionStream('gzip'))));
