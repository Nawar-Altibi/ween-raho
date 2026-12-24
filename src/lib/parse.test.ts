import { describe, expect, it } from 'vitest';
import type { Unit } from '../types';
import { bill, spend } from './fixtures';
import { parseLine, type Context } from './parse';

const today = '2026-12-24';
const read = (s: string, unit: Unit = 'new', x: Partial<Context> = {}) => parseLine(s, { today, unit, ...x });
const short = (s: string, unit?: Unit) => read(s, unit).map((d) => [d.title, d.amount, d.cur]);

describe('one line, several spends', () => {
  it.each([
    ['خضرة 90، تكسي 50', [['خضرة', 90, 'syp'], ['تكسي', 50, 'syp']]],
    ['خضرة ٩٠، تكسي ٥٠', [['خضرة', 90, 'syp'], ['تكسي', 50, 'syp']]],
    ['خضرة 90 وتكسي 50', [['خضرة', 90, 'syp'], ['تكسي', 50, 'syp']]],
    ['خضرة 90 تكسي 50 خبز 8', [['خضرة', 90, 'syp'], ['تكسي', 50, 'syp'], ['خبز', 8, 'syp']]],
    ['90 خضرة، 50 تكسي', [['خضرة', 90, 'syp'], ['تكسي', 50, 'syp']]],
    ['90 خضرة 50 تكسي', [['خضرة', 90, 'syp'], ['تكسي', 50, 'syp']]],
    ['خضرة 90,تكسي 50', [['خضرة', 90, 'syp'], ['تكسي', 50, 'syp']]],
    ['خضرة 90, تكسي 50', [['خضرة', 90, 'syp'], ['تكسي', 50, 'syp']]],
    ['قهوة 35 ورق 20', [['قهوة', 35, 'syp'], ['ورق', 20, 'syp']]],
    ['خبز 8، و لبنة 40', [['خبز', 8, 'syp'], ['لبنة', 40, 'syp']]],
  ])('%s', (line, want) => expect(short(line)).toEqual(want));
});

describe('amounts', () => {
  it.each([
    ['لحمة 1,500', [['لحمة', 1500, 'syp']]],
    ['لحمة ١٬٥٠٠', [['لحمة', 1500, 'syp']]],
    ['خبز 7.5', [['خبز', 7.5, 'syp']]],
    ['خضرة بـ90', [['خضرة', 90, 'syp']]],
    ['خضرة ب 90', [['خضرة', 90, 'syp']]],
    ['خضرة ب90 ليرة', [['خضرة', 90, 'syp']]],
    ['استضافة 5$', [['استضافة', 5, 'usd']]],
    ['استضافة $5', [['استضافة', 5, 'usd']]],
    ['كورس 12 دولار', [['كورس', 12, 'usd']]],
    ['غدا مية وخمسين', [['غدا', 150, 'syp']]],
    ['تكسي بخمسين', [['تكسي', 50, 'syp']]],
    ['لحمة ألف وميتين', [['لحمة', 1200, 'syp']]],
    ['50', [['', 50, 'syp']]],
    ['دفعت 50 تكسي', [['تكسي', 50, 'syp']]],
    ['تكسي 50 للمزة', [['تكسي للمزة', 50, 'syp']]],
    ['غدا مع سامر 120 ليرة', [['غدا مع سامر', 120, 'syp']]],
  ])('%s', (line, want) => expect(short(line)).toEqual(want));
  it.each([
    ['2 كيلو بندورة 40', '2 كيلو بندورة', 40],
    ['بندورة 2 كيلو 40', 'بندورة 2 كيلو', 40],
    ['3 فلافل 45', '3 فلافل', 45],
  ])('keeps quantities in the name: %s', (line, title, amount) => expect(read(line)).toMatchObject([{ title, amount }]));
});

describe('old liras', () => {
  it('turns them into new ones', () => {
    expect(short('خضرة 9000', 'old')).toEqual([['خضرة', 90, 'syp']]);
    expect(short('خضرة 9000 قديمة')).toEqual([['خضرة', 90, 'syp']]);
    expect(short('تكسي 35 ألف قديمة، خبز 8')).toEqual([['تكسي', 350, 'syp'], ['خبز', 8, 'syp']]);
    expect(short('تكسي 35 ألف ونص', 'old')).toEqual([['تكسي', 355, 'syp']]);
    expect(short('تكسي 35 ألف و500', 'old')).toEqual([['تكسي', 355, 'syp']]);
  });
  it('a word beats the switch', () => {
    expect(short('خضرة 90 جديدة', 'old')).toEqual([['خضرة', 90, 'syp']]);
    expect(short('خضرة 90 ليرة', 'usd')).toEqual([['خضرة', 90, 'syp']]);
    expect(short('كورس 12$', 'old')).toEqual([['كورس', 12, 'usd']]);
  });
  it('asks instead of guessing when a new-lira amount looks old', () => {
    expect(read('تكسي 35 ألف')[0]).toMatchObject({ amount: 35000, maybeOld: true });
    expect(read('تكسي 35 ألف جديدة')[0].maybeOld).toBeUndefined();
    expect(read('تكسي 50')[0].maybeOld).toBeUndefined();
  });
});

describe('the rest of the line', () => {
  it('knows yesterday', () => {
    expect(read('مبارح تكسي 40، قهوة 30').map((d) => [d.title, d.date])).toEqual([['تكسي', '2026-12-23'], ['قهوة', '2026-12-23']]);
    expect(read('خبز 8، أول مبارح غدا 100').map((d) => d.date)).toEqual([today, '2026-12-22']);
    expect(read('مبارح تكسي 40، اليوم قهوة 30')[1].date).toBe(today);
  });
  it('never invents a price', () => {
    expect(read('خبز')).toMatchObject([{ title: 'خبز', amount: null }]);
    expect(read('خبز، تكسي 50').map((d) => d.amount)).toEqual([null, 50]);
    expect(read('خبز 0')[0].amount).toBeNull();
    expect(read('  ، ')).toEqual([]);
  });
  it('sorts by what you called it, and remembers your correction', () => {
    expect(read('خضرة 1، تكسي 1، أمبير 1، رصيد 1، دوا 1، قهوة 1، شي 1').map((d) => d.cat)).toEqual(['food', 'transport', 'power', 'net', 'health', 'cafe', 'other']);
    expect(read('الخضرة 90، عالمطعم 200').map((d) => d.cat)).toEqual(['food', 'cafe']);
    const spends = [spend('قهوة', 30, today, { cat: 'family', order: 5 }), spend('قهوة', 30, today, { cat: 'cafe', order: 2 })];
    expect(read('قهوه 40', 'new', { spends })[0].cat).toBe('family');
  });
  it('ties a line to a fixed bill once a month', () => {
    const bills = [bill('b', 'نت', 60, { cat: 'net' })];
    expect(read('نت 900', 'new', { bills })[0]).toMatchObject({ billId: 'b', cat: 'net' });
    expect(read('نت 900', 'new', { bills, paidBills: new Set(['b']) })[0].billId).toBeUndefined();
    expect(read('نت', 'new', { bills })[0].billId).toBeUndefined();
  });
});
