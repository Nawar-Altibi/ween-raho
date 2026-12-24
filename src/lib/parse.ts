import type { Bill, CatId, Cur, ISO, Spend, Unit } from '../types';
import { fold, foldChar, guess, known } from './cats';
import { addDays } from './dates';

export interface Draft {
  title: string;
  /** New liras or dollars. null when the line names something without a price. */
  amount: number | null;
  cur: Cur;
  cat: CatId;
  date: ISO;
  billId?: string;
  /** Read as new liras, but large enough that old ones may have been meant. */
  maybeOld?: boolean;
}

const WORD_NUMBERS: Record<string, number> = {
  خمسه: 5, عشره: 10, خمسطعش: 15, خمستعش: 15, عشرين: 20, تلاتين: 30, اربعين: 40, خمسين: 50, ستين: 60, سبعين: 70, تمانين: 80, تسعين: 90,
  ميه: 100, ميتين: 200, تلتميه: 300, تلاتميه: 300, اربعميه: 400, خمسميه: 500, ستميه: 600, سبعميه: 700, تمنميه: 800, تسعميه: 900,
  الف: 1000, الفين: 2000, مليون: 1e6,
};
const W = Object.keys(WORD_NUMBERS).sort((a, b) => b.length - a.length).join('|');
const L = '(?<![\\p{L}\\p{N}])';
const R = '(?![\\p{L}\\p{N}])';
const NUMBER = '\\d{1,3}(?:[,٬]\\d{3})+(?!\\d)|\\d+(?:[.٫]\\d+)?';
const AMOUNT = new RegExp(
  `(?<usd>\\$\\s*)?(?:(?<![a-z\\d.,٬٫])(?<n>${NUMBER})(?:\\s*(?<k>الف|الاف|مليون)${R})?(?:\\s*و\\s*(?<part>نص|ربع|[1-9]\\d\\d)${R})?|${L}ب?(?<w>(?:${W})(?:\\s+و\\s*(?:${W}))*)${R})`
  + `(?:\\s*(?<cur>دولار|\\$|usd${R}|ليرات|ليره|ل\\.?\\s?س\\.?${R}))?(?:\\s*(?<age>جديده|جديد|قديمه|قديم)${R})?`, 'gu');
/** «2 كيلو» is how much was bought, not what it cost. */
const UNIT = new RegExp(`^\\s*(?:كيلو|كغ|غرام|غ|حبه|حبات|علبه|علب|ربطه|ربطات|لتر|كاسه|كاسات|قطعه|قطع|سندويشه|سندويشات|شخص|اشخاص|مره|مرات|يوم|ايام|شهر|اشهر|وقيه|صحن|صحون|كيس|اكياس|بيضه|بيضات|جيغا|غيغا|جيجا|gb|امبير)${R}`, 'u');
const DATES: [RegExp, number][] = [
  [new RegExp(`${L}اول\\s+(?:مبارح|امبارح|امس)${R}`, 'u'), -2],
  [new RegExp(`${L}(?:مبارح|امبارح|امس)${R}`, 'u'), -1],
  [new RegExp(`${L}اليوم${R}`, 'u'), 0],
];
const VERBS = new RegExp(`^(?:دفعت|صرفت|اشتريت|شريت|جبت|حطيت)(?:\\s+(?:حق|على|ع))?${R}\\s*`, 'u');

interface Found { from: number; to: number; amount: number; cur: Cur; plain: boolean; old: boolean }

/** Folds a text while remembering where each letter came from, so titles keep the spelling typed. */
function folded(raw: string) {
  const at: number[] = [];
  let text = '';
  for (let i = 0; i < raw.length; i++) { const c = foldChar(raw[i]); if (c) { text += c; at.push(i); } }
  at.push(raw.length);
  return { text, cut: (a: number, b: number) => raw.slice(at[a], at[b]) };
}

function amounts(text: string, unit: Unit): Found[] {
  const out: Found[] = [];
  for (const m of text.matchAll(AMOUNT)) {
    const g = m.groups!;
    const from = m.index;
    const to = from + m[0].length;
    if (g.n && !g.k && !g.cur && !g.usd && UNIT.test(text.slice(from + m[0].length))) continue;
    let n: number;
    if (g.w) n = g.w.split(/\s+و\s*/).reduce((t, w) => t + WORD_NUMBERS[w.trim()], 0);
    else {
      const k = g.k === 'مليون' ? 1e6 : g.k ? 1000 : 1;
      n = Number(g.n.replace(/[,٬]/g, '').replace('٫', '.')) * k;
      if (g.part) n += g.part === 'نص' ? k / 2 : g.part === 'ربع' ? k / 4 : g.k ? Number(g.part) : NaN;
    }
    if (!(n > 0) || n > 1e12) continue;
    const usd = !!g.usd || /دولار|\$|usd/.test(g.cur ?? '') || (!g.cur && !g.age && unit === 'usd');
    const old = !usd && (g.age ? g.age.startsWith('قديم') : unit === 'old');
    out.push({ from, to, amount: old ? n / 100 : n, cur: usd ? 'usd' : 'syp', plain: !g.cur && !g.usd && !g.age, old: old || !!g.age });
  }
  return out;
}

function tidy(title: string, joined: boolean): string {
  let t = title.replace(/^[\s:.\-–=،,]+|[\s:.\-–=،,]+$/g, '').replace(/^و\s+/, '');
  // «وتكسي» is "and a taxi"; «ورق» is paper.
  if (joined && /^و\p{L}{2}/u.test(t) && !known(fold(t.split(/\s/)[0]))) t = t.slice(1);
  const verb = fold(t).match(VERBS);
  if (verb) t = t.split(/\s+/).slice(verb[0].trim().split(/\s+/).length).join(' ');
  return t.replace(/\s+بـ?$/u, '').replace(/^بـ?$/u, '').replace(/\s+/g, ' ').trim();
}

export interface Context { today: ISO; unit: Unit; spends?: Spend[]; bills?: Bill[]; paidBills?: Set<string> }

/** Reads «خضرة 90، تكسي 50» the way a shopkeeper would. */
export function parseLine(input: string, ctx: Context): Draft[] {
  const out: Draft[] = [];
  let date = ctx.today;
  const taken = new Set(ctx.paidBills);
  const push = (title: string, a: Found | null) => {
    const f = fold(title);
    const bill = title ? ctx.bills?.find((b) => !taken.has(b.id) && fold(b.name).trim() === f) : undefined;
    if (bill && a) taken.add(bill.id);
    out.push({
      title, date, amount: a?.amount ?? null, cur: a?.cur ?? 'syp', cat: bill?.cat ?? guess(title, ctx.spends),
      ...(bill && a ? { billId: bill.id } : {}),
      ...(a && a.cur === 'syp' && !a.old && a.amount >= 5000 ? { maybeOld: true } : {}),
    });
  };

  // A comma between digits belongs to the number: 1,500.
  for (const piece of input.split(/[،؛;\n+]|,(?!\d{3}(?!\d))|(?<!\d),/)) {
    let raw = piece;
    for (const [re, days] of DATES) {
      const f = folded(raw);
      const m = f.text.match(re);
      if (!m) continue;
      raw = `${f.cut(0, m.index!)} ${f.cut(m.index! + m[0].length, f.text.length)}`;
      date = addDays(ctx.today, days);
      break;
    }
    const f = folded(raw);
    let found = amounts(f.text, ctx.unit);
    const words = (a: number, b: number) => /\p{L}/u.test(f.text.slice(a, b));
    const end = f.text.length;
    if (!found.length) {
      const title = tidy(raw, out.length > 0);
      if (/[\p{L}]/u.test(title)) push(title, null);
      continue;
    }
    // «3 فلافل 45»: the first number counts, the last one is the price.
    if (found.length === 2 && found[0].plain && !words(0, found[0].from) && words(found[0].to, found[1].from) && !words(found[1].to, end)) found = [found[1]];
    if (words(0, found[0].from)) {
      found.forEach((a, i) => {
        const before = f.cut(i ? found[i - 1].to : 0, a.from);
        const after = i === found.length - 1 ? f.cut(a.to, end) : '';
        push(tidy(`${before.trim().replace(/\s+بـ?$/u, '')} ${after}`, out.length > 0), a);
      });
    } else {
      found.forEach((a, i) => push(tidy(f.cut(a.to, found[i + 1]?.from ?? end), out.length > 0), a));
    }
  }
  return out;
}
