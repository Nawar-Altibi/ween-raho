import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Bill, CatId, Data, Goal, ISO, Month, Settings, Spend } from './types';
import { todayISO } from './lib/dates';
import { handToPhone, onPhone } from './native';
import { setDigits } from './lib/money';
import type { Draft } from './lib/parse';
import { clean, merge, type Shared } from './lib/sync';

const KEY = 'ween-raho';

export const emptyData = (): Data => ({
  spends: [], bills: [], months: {},
  goal: { name: '', start: 0 },
  settings: { income: 0, payday: 1, save: 0, rate: 0, rateAt: '', rateAuto: false, rateKey: '', rateAsked: 0, show: 'syp', unit: 'new', digits: 'arab', theme: 'auto' },
  started: false,
});

/** Which account this device is linked to, and the last copy both had (as JSON).
    Kept in the same record as the data, so the two can never drift apart, even across tabs. */
interface Link { owner: string | null; base: string | null }

interface Actions {
  /** Writes drafts into the notebook at today's rate. Those without a price are skipped. */
  log: (drafts: Draft[]) => string[];
  patchSpend: (id: string, change: Partial<Spend>) => void;
  removeSpend: (id: string) => void;
  saveBill: (bill: Omit<Bill, 'id' | 'order'> & { id?: string }) => void;
  removeBill: (id: string) => void;
  setMonth: (key: string, change: Partial<Month>) => void;
  setGoal: (change: Partial<Goal>) => void;
  setSettings: (change: Partial<Settings>) => void;
  replace: (data: Data) => void;
  /** After a sync: notes what the account holds, and takes in what came from it (null: nothing new). */
  link: (owner: string, base: string, data: Shared | null) => void;
  /** Signing out leaves the device empty. */
  unlink: () => void;
}

const safeStorage = {
  getItem: (k: string) => localStorage.getItem(k),
  removeItem: (k: string) => localStorage.removeItem(k),
  setItem: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      toast('ما انحفظ آخر تعديل، المساحة ممتلئة. نزّل نسخة احتياطية من ميزانيتي.');
    }
  },
};

export const useStore = create<Data & Link & Actions>()(
  persist(
    (set, get) => ({
      ...emptyData(),
      owner: null,
      base: null,
      log: (drafts) => {
        const { rate } = get().settings;
        const now = Date.now();
        const rows: Spend[] = drafts.filter((d) => d.amount !== null).map((d, i) => ({
          id: crypto.randomUUID(), title: d.title, amount: d.amount!, cur: d.cur, rate, cat: d.cat as CatId, date: d.date, order: now + i,
          ...(d.billId ? { billId: d.billId } : {}),
        }));
        set((s) => ({ spends: [...s.spends, ...rows] }));
        return rows.map((r) => r.id);
      },
      patchSpend: (id, change) => set((s) => ({ spends: s.spends.map((r) => (r.id === id ? { ...r, ...change } : r)) })),
      removeSpend: (id) => set((s) => ({ spends: s.spends.filter((r) => r.id !== id) })),
      saveBill: ({ id, ...b }) => set((s) => ({
        bills: id ? s.bills.map((r) => (r.id === id ? { ...r, ...b } : r)) : [...s.bills, { ...b, id: crypto.randomUUID(), order: Date.now() }],
      })),
      removeBill: (id) => set((s) => ({ bills: s.bills.filter((r) => r.id !== id) })),
      setMonth: (key, change) => set((s) => ({ months: { ...s.months, [key]: { ...s.months[key], ...change } } })),
      setGoal: (change) => set((s) => ({ goal: { ...s.goal, ...change } })),
      setSettings: (change) => set((s) => ({ settings: { ...s.settings, ...change } })),
      replace: (data) => set(data),
      link: (owner, base, data) => set((s) => (data ? { ...data, settings: { ...s.settings, ...data.settings }, owner, base } : { owner, base })),
      unlink: () => set((s) => ({ ...emptyData(), settings: { ...emptyData().settings, theme: s.settings.theme }, owner: null, base: null })),
    }),
    {
      name: KEY,
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      merge: (saved, now) => {
        const s = saved as Partial<Data> | undefined;
        return { ...now, ...s, settings: { ...now.settings, ...s?.settings } };
      },
    },
  ),
);

/* Digits are read outside React by the formatters, so keep them in step before any render. */
setDigits(useStore.getState().settings.digits);
useStore.subscribe((s) => setDigits(s.settings.digits));

/* A second tab must not write an old copy over a newer one. */
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key === KEY) void useStore.persist.rehydrate(); });
}

export const snapshot = (): Data => {
  const { spends, bills, months, goal, settings, started } = useStore.getState();
  return { spends, bills, months, goal, settings, started };
};

/* ---------- files ---------- */

export function download(blob: Blob, name: string) {
  if (onPhone) {
    void handToPhone('save', blob, name).then((done) => { if (done) toast('انحفظ الملف'); }, () => toast('ما قدرنا نحفظ الملف. جرّب مكان تاني.'));
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** The key to the rate stays out of it: files get passed around. */
export const downloadBackup = () => {
  const data = snapshot();
  download(new Blob([JSON.stringify({ app: KEY, version: 1, data: { ...data, settings: { ...data.settings, rateKey: '' } } })], { type: 'application/json' }), `ween-raho-${todayISO()}.json`);
};

/** Checks a backup file and returns its data, or null if it is not one of ours. */
export function readBackup(text: string): Data | null {
  try {
    const file = JSON.parse(text);
    const data = file?.app === KEY ? parseData(file.data) : null;
    return data && { ...data, started: true };
  } catch {
    return null;
  }
}

/** Data from outside (a file, the account), checked and with any missing setting filled in. */
export function parseData(x: unknown): Data | null {
  try {
    const d = x as Data;
    const priced = (r: Spend | Bill) => typeof r.id === 'string' && r.amount > 0 && (r.cur === 'syp' || r.cur === 'usd');
    const isDay = (s: unknown): s is ISO => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
    if (![d.spends, d.bills].every(Array.isArray) || !d.months || typeof d.months !== 'object') return null;
    if (!d.spends.every((s) => priced(s) && s.rate > 0 && isDay(s.date) && typeof s.title === 'string')) return null;
    if (!d.bills.every((b) => priced(b) && typeof b.name === 'string')) return null;
    const base = emptyData();
    return { ...base, ...d, goal: { ...base.goal, ...d.goal }, settings: { ...base.settings, ...d.settings } };
  } catch {
    return null;
  }
}

/* ---------- what is open on screen ---------- */

export type SheetState = { type: 'spend'; id: string } | { type: 'bill'; id?: string } | { type: 'rate' };
interface Ui {
  /** `n` tells one opening from the next. */
  sheet: (SheetState & { n: number }) | null;
  toast: { id: number; text: string; undo?: () => void } | null;
  /** The lines just written, drawn in once. */
  fresh: string[];
  /** Dollars in the line being typed, so the glass shows them before they are written. */
  about: number;
}
export const useUi = create<Ui>()(() => ({ sheet: null, toast: null, fresh: [], about: 0 }));
let opened = 0;
export const openSheet = (sheet: SheetState | null) => useUi.setState({ sheet: sheet && { ...sheet, n: ++opened } });

export function toast(text: string, undo?: () => void) {
  useUi.setState({ toast: { id: Date.now(), text, undo } });
}
/** Runs a change and offers to take it back. */
export function undoable(text: string, change: () => void) {
  const before = clean(snapshot());
  change();
  const after = clean(snapshot());
  // Takes back this change alone: whatever was done since, here or on another device, stays.
  toast(text, () => useStore.getState().replace(merge(after, before, clean(snapshot()))));
}
