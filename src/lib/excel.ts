import type { Data } from '../types';
import { CATS } from './cats';
import { cash } from './money';

/** Every spend, oldest first, as a right-to-left sheet with real dates and numbers. */
export async function excel(d: Data): Promise<Blob> {
  const { default: write } = await import('write-excel-file/browser');
  const head = ['التاريخ', 'شو', 'التصنيف', 'المبلغ', 'العملة', 'سعر الدولار', 'بالليرة', 'بالدولار', 'فاتورة ثابتة'].map((value) => ({ value, fontWeight: 'bold' as const }));
  const rows = d.spends.toSorted((a, b) => a.date.localeCompare(b.date) || a.order - b.order).map((s) => {
    const c = cash(s);
    return [
      { type: Date, value: new Date(`${s.date}T00:00:00Z`), format: 'yyyy-mm-dd' },
      { type: String, value: s.title },
      { type: String, value: CATS[s.cat] },
      { type: Number, value: s.amount },
      { type: String, value: s.cur === 'usd' ? 'دولار' : 'ليرة' },
      { type: Number, value: s.rate },
      { type: Number, value: Math.round(c.syp * 100) / 100 },
      { type: Number, value: Math.round(c.usd * 100) / 100 },
      { type: String, value: s.billId ? 'نعم' : '' },
    ];
  });
  return write([head, ...rows], {
    sheet: 'المصاريف', rightToLeft: true, stickyRowsCount: 1,
    columns: [12, 26, 16, 12, 9, 12, 12, 12, 12].map((width) => ({ width })),
  }).toBlob();
}
