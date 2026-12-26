import { ChartBarDecreasing, NotebookPen, Wallet } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SyncMark } from './views/account';
import { Dock } from './views/dock';
import { Month } from './views/month';
import { Plan } from './views/plan';
import { Setup } from './views/setup';
import { Sheets } from './views/sheets';
import { TodayPage } from './views/today';
import { barsOver } from './native';
import { useStore } from './store';
import { useSwipe } from './swipe';
import { knock } from './drag';
import { Toast, useMedia, useWide } from './ui';

export type Tab = 'today' | 'month' | 'plan';
const TABS = [['today', 'اليوم', NotebookPen], ['month', 'وين راحوا', ChartBarDecreasing], ['plan', 'ميزانيتي', Wallet]] as const;
const fromHash = (): Tab => (TABS.find(([t]) => `#${t}` === location.hash)?.[0] ?? 'today');

function useTheme() {
  const theme = useStore((s) => s.settings.theme);
  const night = useMedia('(prefers-color-scheme: dark)');
  const dark = theme === 'dark' || (theme === 'auto' && night);
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; }, [dark]);
  // The phone's own bar takes the colour of what stands under it: the page, or the rim of the glass, red when the money is out.
  const last = useRef('');
  useEffect(() => {
    const now = getComputedStyle(document.documentElement).getPropertyValue('--bar').trim();
    if (now === last.current) return;
    document.querySelector('meta[name=theme-color]')!.setAttribute('content', (last.current = now));
    barsOver(now, dark ? '#000' : '#fff');
  });
}

export function App() {
  useTheme();
  const { started } = useStore(); // all of it: every figure is redrawn when the digits change, and the phone's bar follows the glass
  const wide = useWide();
  const [tab, setTab] = useState<Tab>(fromHash);
  useEffect(() => {
    const f = () => setTab(fromHash());
    window.addEventListener('hashchange', f); // so the phone's back button moves between pages
    return () => window.removeEventListener('hashchange', f);
  }, []);
  const go = (t: Tab) => { location.hash = t; };
  const page = useRef<HTMLElement>(null);
  useSwipe(page, { at: TABS.findIndex(([t]) => t === tab), of: TABS.length, on: !wide && started, go: (n) => { knock(); go(TABS[n][0]); } });
  // On the laptop today never leaves: it has the glass and the right page, and only the left page turns.
  const left = tab === 'plan' ? 'plan' : 'month';
  const far = useRef<HTMLElement>(null);
  useEffect(() => { far.current?.scrollTo(0, 0); }, [left]);

  const nav = (
    <nav className="tabs" aria-label="صفحات الدفتر">
      {TABS.slice(wide ? 1 : 0).map(([t, name, Icon]) => (
        <a key={t} href={`#${t}`} aria-current={(wide ? left : tab) === t ? 'page' : undefined}>
          {!wide && <Icon aria-hidden strokeWidth={1.75} />}{name}{wide && t === 'month' && '؟'}{t === 'plan' && <SyncMark />}
        </a>
      ))}
    </nav>
  );
  if (wide) return (
    <div className="shop">
      <i className="awning" aria-hidden />
      <i className="counter" aria-hidden />
      <main className="near">{started ? <TodayPage go={go} /> : <Setup />}</main>
      {started && (
        <section className="page far" ref={far} aria-label={left === 'plan' ? 'ميزانيتي' : 'وين راحوا'}>
          {nav}
          {left === 'plan' ? <Plan /> : <Month />}
        </section>
      )}
      <Sheets />
      <Toast />
    </div>
  );
  if (!started) return <><main className="page alone"><Setup /></main><Toast /></>;
  return (
    <div className="book">
      <main className="page" ref={page} key={tab}>{tab === 'today' ? <TodayPage go={go} /> : tab === 'month' ? <Month /> : <Plan />}</main>
      <Dock here={tab === 'today'}>{nav}</Dock>
      <Sheets />
      <Toast />
    </div>
  );
}
