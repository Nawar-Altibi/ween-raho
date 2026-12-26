/** A calendar day, "2026-12-24". */
export type ISO = string;
/** Liras are always stored as new liras; old ones are divided by 100 when they are typed. */
export type Cur = 'syp' | 'usd';
export type Unit = 'new' | 'old' | 'usd';
export type CatId = 'food' | 'cafe' | 'transport' | 'home' | 'power' | 'net' | 'health' | 'self' | 'family' | 'study' | 'fun' | 'other';

export interface Spend {
  id: string;
  title: string;
  amount: number;
  cur: Cur;
  /** New liras for one dollar on the day it was paid. */
  rate: number;
  cat: CatId;
  date: ISO;
  order: number;
  /** Set when this pays a fixed bill: it stays out of the daily number. */
  billId?: string;
}

export interface Bill { id: string; name: string; amount: number; cur: Cur; cat: CatId; order: number }

export interface Month {
  /** This month's income, when it differs from the usual one. Dollars. */
  income?: number;
  /** Spending money typed by hand, for the first part-month. Dollars. */
  pot?: number;
  /** What was put toward the goal when the month ended. Dollars. */
  closed?: number;
}

export interface Goal { name: string; target?: number; start: number }

export interface Settings {
  /** Dollars a month. */
  income: number;
  /** Day of the month the money comes in, 1 to 28. */
  payday: number;
  /** Dollars to keep each month. */
  save: number;
  rate: number;
  rateAt: ISO;
  /** The rate comes from sp-today.com by itself, with the person's own free key. */
  rateAuto: boolean;
  rateKey: string;
  /** When the site was last asked, from any device. Milliseconds. */
  rateAsked: number;
  /** Currency of the large figures. */
  show: Cur;
  /** What a bare number means in the entry line. */
  unit: Unit;
  digits: 'arab' | 'latn';
  theme: 'auto' | 'light' | 'dark';
}

export interface Data {
  spends: Spend[];
  bills: Bill[];
  /** Keyed by the month the period starts in, "2026-12". */
  months: Record<string, Month>;
  goal: Goal;
  settings: Settings;
  started: boolean;
}
