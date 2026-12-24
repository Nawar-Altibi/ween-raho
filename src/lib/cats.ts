import type { CatId, Spend } from '../types';

export const CATS: Record<CatId, string> = {
  food: 'أكل وخضرة', cafe: 'قهوة ومطاعم', transport: 'مواصلات', home: 'البيت', power: 'كهربا وأمبير', net: 'نت وموبايل',
  health: 'صحة', self: 'لبس وعناية', family: 'أهل وهدايا', study: 'شغل ودراسة', fun: 'تسلية ورياضة', other: 'غير شي',
};
export const CAT_IDS = Object.keys(CATS) as CatId[];

const MARK = /[\u064B-\u0652\u0640]/;
/** One spelling per letter: أ، إ، آ read as ا, and vowel marks are dropped. */
export const foldChar = (c: string) =>
  MARK.test(c) ? '' : 'أإآ'.includes(c) ? 'ا' : c === 'ة' ? 'ه' : c === 'ى' ? 'ي' : /[٠-٩]/.test(c) ? String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)) : c.toLowerCase();
export const fold = (s: string) => Array.from(s, foldChar).join('');

const WORDS: Partial<Record<CatId, string>> = {
  food: `خضره خضار خضرا خبز خبزات لحمه لحم جاج دجاج فروج سمك بندوره خيار بطاطا بصل توم فواكه فاكهه موز تفاح برتقال ليمون حليب لبن لبنه جبنه جبن بيض رز برغل عدس
    حمص سكر زيت زيتون سمنه شاي مته سمانه سمان بقاليه بقال سوبرماركت ماركت مول مونه معلبات تونه مرتديلا زعتر حلاوه مربى طحين معكرونه شعيريه بهارات ملح مي مياه عصير كولا
    بسكويت شيبس شوكولا مكسرات بزر اكل طعام غراض سوق مسبحه`,
  cafe: `قهوه كافيه مطعم مطاعم شاورما فلافل سندويش سندويشه سندويشات فطور ترويقه غدا غداء عشا عشاء بيتزا برغر بروستد فتايل معجنات مناقيش منقوشه صفيحه كنافه بوظه حلو حلويات كاتو
    اركيله ارجيله نرجيله نسكافيه كابتشينو اسبريسو وجبه توصيل دليفري سناك كشك فته فول`,
  transport: `تكسي تاكسي تكاسي باص سرفيس ميكرو مكرو سوزوكي بنزين مواصلات اجره طريق سياره موتور ماتور بسكليت دولاب كراج صف مصفات بولمان سفر كرنك يلاغو`,
  home: `ايجار اجار بيت غاز جره مازوت منظفات صابون جلي مسحوق كلور محارم تصليح سباك كهربجي نجار دهان اثاث فرشه مخده بطانيه طنجره صحون كاسات لمبه لمبات غساله براد مدفاه حصير سجاده خدمات بلديه`,
  power: `كهربا كهرباء امبير امبيرات اشتراك بطاريه بطاريات انفرتر لوح الواح طاقه ليدات عداد مولده`,
  net: `نت انترنت رصيد وحدات باقه جيغا غيغا سيريتل mtn موبايل جوال تلفون هاتف خط راوتر adsl شاحن كفر سماعه سماعات واي فاي`,
  health: `دوا دواء ادويه صيدليه دكتور طبيب معاينه كشفيه تحليل تحاليل مخبر اشعه صوره اسنان سنان نظاره نظارات عدسات مشفى مستشفى فيتامين حبوب ضماد`,
  self: `لبس تياب ثياب قميص بنطلون بلوزه كنزه جاكيت بوط حذاء صباط شحاطه جرابات حلاق حلاقه شعر عطر كريم شامبو معجون فرشايه مكياج ساعه جزدان شنته خياط كوي مصبغه`,
  family: `هديه هدايا اهل اهلي ماما بابا امي ابي اخي اختي عيديه صدقه تبرع زكاه عرس نقوط خطبه ورد ورده العاب لعبه ولاد عزيمه`,
  study: `كورس دوره كتاب كتب دفتر دفاتر قلم اقلام ورق طباعه تصوير قرطاسيه جامعه رسوم قسط امتحان استضافه دومين سيرفر برنامج لابتوب ماوس كيبورد شغل`,
  fun: `سينما نادي رياضه جيم ملعب مسبح بلياردو بلايستيشن نتفلكس يوتيوب لعب فيلم رحله سيران حفله دخان سجاير سيجاره معسل فحم`,
};
const BOOK = new Map<string, CatId>();
for (const [cat, words] of Object.entries(WORDS)) for (const w of words!.split(/\s+/)) if (!BOOK.has(w)) BOOK.set(w, cat as CatId);

export const known = (word: string) => BOOK.has(word);
function lookUp(word: string): CatId | undefined {
  if (BOOK.has(word)) return BOOK.get(word);
  // "الخضرة", "للبيت", "عالمطعم", "بالتكسي"
  const bare = word.replace(/^(?:بال|عال|لل|ال|ع|ل|ب)(?=\p{L}{2})/u, '');
  return BOOK.get(bare);
}

/** Your own last choice for the same words first, then the word list. */
export function guess(title: string, spends: Pick<Spend, 'title' | 'cat' | 'order'>[] = []): CatId {
  const f = fold(title).trim();
  if (!f) return 'other';
  let last: Pick<Spend, 'cat' | 'order'> | undefined;
  for (const s of spends) if ((!last || s.order > last.order) && fold(s.title).trim() === f) last = s;
  if (last) return last.cat;
  for (const w of f.split(/[^\p{L}\p{N}]+/u)) { const c = w && lookUp(w); if (c) return c; }
  return 'other';
}
