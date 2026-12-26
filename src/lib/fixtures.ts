import type { Bill, Data, Spend } from '../types';

let n = 0;
export const spend = (title: string, amount: number, date: string, x: Partial<Spend> = {}): Spend =>
  ({ id: `s${++n}`, title, amount, cur: 'syp', rate: 145, cat: 'food', date, order: n, ...x });
export const bill = (id: string, name: string, amount: number, x: Partial<Bill> = {}): Bill =>
  ({ id, name, amount, cur: 'usd', cat: 'home', order: 1, ...x });
export const data = (x: Partial<Data> = {}, s: Partial<Data['settings']> = {}): Data => ({
  spends: [], bills: [], months: {}, goal: { name: '', start: 0 }, started: true, ...x,
  settings: { income: 500, payday: 1, save: 50, rate: 145, rateAt: '2026-12-24', rateAuto: false, rateKey: '', rateAsked: 0, show: 'syp', unit: 'new', digits: 'latn', theme: 'auto', ...s },
});
