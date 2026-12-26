import { create } from 'zustand';
import { useAccount } from './account';
import { todayISO } from './lib/dates';
import { due, odd, readRate } from './lib/rate';
import { useStore } from './store';

const API = 'https://api-v2.sp-today.com/api/v1/overview?lang=en';
/** Where a person gets a key of their own: an email, and nothing to pay. */
export const KEY_PAGE = 'https://api-v2.sp-today.com/api-dashboard/signup';

export const useRate = create<{ busy: boolean; problem: string | null }>(() => ({ busy: false, problem: null }));

let tried = 0; // the last try from this device, so a site that is down is not asked at every turn

/** Asks for today's price. With a new key, it is kept only once the site has taken it. */
export async function askRate(newKey?: string): Promise<boolean> {
  if (useRate.getState().busy) return false;
  const { settings, setSettings } = useStore.getState();
  const stop = (problem: string) => { useRate.setState({ busy: false, problem }); return false; };
  useRate.setState({ busy: true, problem: null });
  tried = Date.now();
  let res: Response;
  let body: unknown;
  try {
    res = await fetch(API, { headers: { 'X-API-Key': newKey ?? settings.rateKey, Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(12_000) });
    body = await res.json().catch(() => null);
  } catch {
    return stop(navigator.onLine ? 'ما قدرنا نوصل لموقع الليرة اليوم. منجرّب بعد شوي.' : 'ما في اتصال بالإنترنت. جرّب لما يرجع.');
  }
  const refused = res.status === 401;
  if (newKey && refused) return stop('الموقع ما قبل هالمفتاح. انسخه كامل من صفحته وجرّب مرة تانية.');
  // It answered, so it counts among the month's hundred whatever it said.
  setSettings({ rateAsked: tried, ...(newKey ? { rateKey: newKey, rateAuto: true } : {}) });
  if (refused) return stop('الموقع ما عاد يقبل مفتاحك. خود مفتاح جديد.');
  if (res.status === 429) return stop('خلصت طلباتك المجانية لهالفترة. السعر بيضل على آخر واحد، ومنسأل بعدين.');
  const now = res.ok ? readRate(body, todayISO()) : null;
  if (!now) return stop('الموقع ما عطانا سعر هلق. السعر بيضل على آخر واحد.');
  if (odd(now.rate, useStore.getState().settings.rate)) return stop('السعر يلي إجا بعيد كتير عن آخر سعر، فما أخدناه. إذا هو الصح، اكتبه بإيدك مرة.');
  setSettings({ rate: now.rate, rateAt: now.at });
  useRate.setState({ busy: false });
  return true;
}

/** Keeps the price fresh while the app is in use. */
export function keepRate() {
  const check = () => {
    const { owner, started, settings } = useStore.getState();
    const { syncedAt, sync } = useAccount.getState();
    // With an account, another device may have asked already: hear from it first.
    const heard = !owner || (sync !== 'busy' && (!!syncedAt || sync !== 'idle'));
    if (started && heard && !document.hidden && navigator.onLine && Date.now() - tried > 600_000 && due(settings, Date.now())) void askRate();
  };
  const soon = () => setTimeout(check, 1500); // the account is looked at on the same signal, and goes first
  soon();
  useAccount.subscribe(check);
  document.addEventListener('visibilitychange', soon);
  window.addEventListener('online', soon);
  setInterval(check, 900_000);
}
