import type { Cur, ISO } from '../types';
import { CATS } from './cats';
import { addDays, DAYS, MONTHS, weekday, type Period } from './dates';
import type { Insight } from './insight';
import { money, num, type Cash } from './money';

/* Arabic counts: one, two, a few (3 to 10), many. */
const count = (n: number, [one, two, few, many]: [string, string, string, string]) =>
  n === 1 ? one : n === 2 ? two : `${num(n)} ${n % 100 >= 3 && n % 100 <= 10 ? few : many}`;
export const daysWord = (n: number) => count(n, ['يوم واحد', 'يومين', 'أيام', 'يوم']);
export const timesWord = (n: number) => count(n, ['مرة', 'مرتين', 'مرات', 'مرة']);

const parts = (iso: ISO) => iso.split('-').map(Number);
export const dayMonth = (iso: ISO) => { const [, m, d] = parts(iso); return `${num(d)} ${MONTHS[m - 1]}`; };
export const fullDay = (iso: ISO) => `${DAYS[weekday(iso)]} ${dayMonth(iso)}`;
export function nearDay(iso: ISO, today: ISO): string {
  if (iso === today) return 'اليوم';
  if (iso === addDays(today, -1)) return 'مبارح';
  if (iso === addDays(today, -2)) return 'أول مبارح';
  return fullDay(iso);
}
const year = (y: number) => num(y).replace(/[٬,]/g, '');
/** The calendar month by name, or the two dates when payday is not the first. */
export function periodName(p: Period, today: ISO): string {
  const [y, m] = parts(p.start);
  const other = y !== parts(today)[0] ? ` ${year(y)}` : '';
  return p.start.endsWith('-01') ? `${MONTHS[m - 1]}${other}` : `${dayMonth(p.start)} لـ ${dayMonth(p.end)}${other}`;
}
export const monthYear = (iso: ISO) => { const [y, m] = parts(iso); return `${MONTHS[m - 1]} ${year(y)}`; };

export function insightText(i: Insight, show: Cur): string {
  const say = (c: Cash) => money(c[show], show);
  switch (i.kind) {
    case 'wait': return 'أول ملاحظة بتطلع السبت، بعد ما يتجمع أسبوع من مصروفك.';
    case 'up': return `زاد مصروف «${CATS[i.cat]}» ${say(i.by)} عن نفس الأيام من الشهر الماضي. لو رجع متل ما كان، بيضلوا معك.`;
    case 'often': return `«${i.title}» ${timesWord(i.times)} بآخر ${daysWord(i.days)}، يعني ${say(i.total)}. مرة أقل بالأسبوع بتوفرلك تقريباً ${say(i.once)} كل ٤ أسابيع.`.replace('٤', num(4));
    case 'down': return `صرفت أقل بـ ${say(i.by)} من نفس الأيام من الشهر الماضي. حطهم عالتوفير قبل ما يروحوا.`;
    case 'top': return `أكتر شي راح على «${CATS[i.cat]}»: ${num(Math.round(i.part * 100))}٪ من مصروفك بآخر ${daysWord(i.days)}، يعني ${say(i.total)}.`;
  }
}
