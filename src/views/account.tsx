import { Cloud, CloudOff, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { accountError, loadCloud, useAccount } from '../account';
import { CAN_SIGN_IN } from '../firebase-config';
import { num } from '../lib/money';
import { toast, useStore } from '../store';

/** The sign-in button with its own busy and error states. */
export function SignIn({ label, quiet, onDone }: { label: string; quiet?: boolean; onDone: (found: boolean) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { loadCloud().catch(() => {}); }, []);
  const enter = async () => {
    setBusy(true);
    setError(null);
    try {
      onDone((await (await loadCloud()).signIn()).found);
    } catch (e) {
      setError(accountError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button type="button" className={`btn ${quiet ? 'quiet' : ''}`} disabled={busy} onClick={() => void enter()}><Cloud aria-hidden />{busy ? 'عم نفوت…' : label}</button>
      {error && <p className="late" role="alert">{error}</p>}
    </>
  );
}

/** On the first page. An account with no notebook yet leaves the form as it was, so this has to say who is in, and keep saying it. */
export function FirstSignIn() {
  const owner = useStore((s) => s.owner);
  const { ready, user } = useAccount();
  const [error, setError] = useState<string | null>(null);
  const leave = () => loadCloud().then((c) => c.signOut()).then(() => setError(null), (e) => setError(accountError(e)));
  return (
    <section className="have" aria-live="polite">
      {!owner || (ready && !user) ? (
        <>
          <p className="muted">عندك دفتر على جهاز تاني؟</p>
          <SignIn quiet label="فوت بحساب Google" onDone={() => {}} />
        </>
      ) : (
        <>
          <p className="sync-line"><Cloud aria-hidden />فتت بحسابك{user && <b dir="ltr">{user.email}</b>}</p>
          <p>ما في دفتر بهالحساب لسا. عبّي السطور فوق وافتح الدفتر، وبينحفظ فيه لحاله.</p>
          <button type="button" className="btn quiet" disabled={!user} onClick={() => void leave()}>مو هالحساب؟ اطلع</button>
          {error && <p className="late" role="alert">{error}</p>}
        </>
      )}
    </section>
  );
}

/** «هلق», «قبل ٣ دقايق», or the hour it happened. */
function ago(at: number, now: number) {
  const m = Math.floor((now - at) / 60_000);
  if (m < 1) return 'هلق';
  if (m === 1) return 'قبل دقيقة';
  if (m === 2) return 'قبل دقيقتين';
  if (m < 60) return `قبل ${num(m)} ${m <= 10 ? 'دقايق' : 'دقيقة'}`;
  const d = new Date(at);
  return `الساعة ${num(d.getHours() % 12 || 12)}:${num(Math.floor(d.getMinutes() / 10))}${num(d.getMinutes() % 10)} ${d.getHours() < 12 ? 'الصبح' : 'المسا'}`;
}

function Status() {
  const { sync, problem, syncedAt } = useAccount();
  const [now, setNow] = useState(Date.now());
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, [syncedAt]);
  if (sync === 'error') return <p className="late">{problem}</p>;
  if (sync === 'offline') return <p className="sync-line"><CloudOff aria-hidden />ما في إنترنت. كمّل شغلك، وبيتزامن لحاله لما يرجع.</p>;
  if (sync === 'busy' && !syncedAt) return <p className="sync-line"><Cloud aria-hidden />عم يتزامن…</p>;
  return syncedAt && <p className="sync-line"><Cloud aria-hidden />كل شي محفوظ بحسابك، آخر مزامنة {ago(syncedAt, now)}.</p>;
}

export function AccountSection() {
  const owner = useStore((s) => s.owner);
  const { ready, user, sync } = useAccount();
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const leave = async () => {
    try {
      await (await loadCloud()).signOut();
      toast('طلعت من حسابك. بياناتك محفوظة فيه.');
    } catch (e) {
      setError(accountError(e));
      setLeaving(false);
    }
  };
  if (!CAN_SIGN_IN) return (
    <section>
      <h2>موبايلك ولابتوبك سوا</h2>
      <p className="muted">المزامنة بتشتغل من الرابط المنشور: ween-raho.web.app. هون كل شي محفوظ على هالجهاز بس.</p>
    </section>
  );
  if (!owner) return (
    <section>
      <h2>موبايلك ولابتوبك سوا</h2>
      <p className="muted">فوت بحساب Google على كل جهاز، ويلي بتكتبه هون بتلاقيه هنيك. يلي عندك هلق بيضل، وبينضاف للحساب.</p>
      <SignIn label="فوت بحساب Google" onDone={(found) => toast(found ? 'رجعت بياناتك من حسابك' : 'صارت بياناتك محفوظة بحسابك')} />
    </section>
  );
  if (ready && !user) return (
    <section>
      <h2>حسابك</h2>
      <p className="muted">وقفت المزامنة لأنك طلعت من Google. يلي عم تكتبه محفوظ هون، وبيطلع لحسابك أول ما تفوت.</p>
      <SignIn label="فوت مرة تانية" onDone={() => toast('رجعت المزامنة')} />
    </section>
  );
  return (
    <section>
      <h2>حسابك</h2>
      <div className="account" aria-live="polite">
        {user && <p dir="ltr">{user.email}</p>}
        <Status />
      </div>
      {error && <p className="late" role="alert">{error}</p>}
      {leaving ? (
        <div className="confirm"><p>بيفضى الدفتر من هالجهاز، وبتضل بياناتك بحسابك وعلى أجهزتك التانية.</p>
          <div className="row"><button className="btn danger" onClick={() => void leave()}>اطلع</button><button className="btn quiet" onClick={() => setLeaving(false)}>لا، خليني</button></div>
        </div>
      ) : (
        <div className="row">
          <button className="btn quiet" disabled={sync === 'busy' || !user} onClick={() => { setError(null); void loadCloud().then((c) => c.sync()).catch(() => {}); }}><RefreshCw aria-hidden />زامن هلق</button>
          <button className="btn quiet" disabled={!user} onClick={() => setLeaving(true)}>اطلع من الحساب</button>
        </div>
      )}
    </section>
  );
}

/** A small mark on the settings icon when saving to the account needs the person. */
export function SyncMark() {
  const owner = useStore((s) => s.owner);
  const stuck = useAccount((a) => a.sync === 'error' || (a.ready && !a.user));
  return owner && stuck ? <i className="sync-mark" role="img" aria-label="المزامنة واقفة" /> : null;
}
