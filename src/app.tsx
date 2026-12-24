import { ChartBarDecreasing, NotebookPen, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SyncMark } from './views/account';
import { Month } from './views/month';
import { Plan } from './views/plan';
import { Setup } from './views/setup';
import { Sheets } from './views/sheets';
import { TodayPage } from './views/today';
import { useStore } from './store';
import { Toast, useMedia } from './ui';

export type Tab = 'today' | 'month' | 'plan';
const TABS = [['today', 'اليوم', NotebookPen], ['month', 'وين راحوا', ChartBarDecreasing], ['plan', 'ميزانيتي', Wallet]] as const;
const fromHash = (): Tab => (TABS.find(([t]) => `#${t}` === location.hash)?.[0] ?? 'today');

function useTheme() {
  const theme = useStore((s) => s.settings.theme);
  const night = useMedia('(prefers-color-scheme: dark)');
  useEffect(() => {
    const dark = theme === 'dark' || (theme === 'auto' && night);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name=theme-color]')!.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--page').trim());
  }, [theme, night]);
}

export function App() {
  useTheme();
  useStore((s) => s.settings.digits); // every figure is redrawn when the digits change
  const started = useStore((s) => s.started);
  const wide = useMedia('(min-width: 1000px)');
  const [tab, setTab] = useState<Tab>(fromHash);
  useEffect(() => {
    const f = () => setTab(fromHash());
    window.addEventListener('hashchange', f); // so the phone's back button moves between pages
    return () => window.removeEventListener('hashchange', f);
  }, []);
  const go = (t: Tab) => { location.hash = t; };

  if (!started) return <><main className="page alone"><Setup /></main><Toast /></>;

  // Open on a laptop, today stays on the right page and the left page turns.
  const left = tab === 'plan' ? 'plan' : 'month';
  const tabs = wide ? TABS.slice(1) : TABS;
  const nav = (
    <nav className="tabs" aria-label="صفحات الدفتر">
      {tabs.map(([t, name, Icon]) => (
        <a key={t} href={`#${t}`} aria-current={(wide ? left : tab) === t ? 'page' : undefined}><Icon aria-hidden strokeWidth={1.75} />{name}{t === 'plan' && <SyncMark />}</a>
      ))}
    </nav>
  );
  return (
    <div className={wide ? 'book open' : 'book'}>
      {wide ? (
        <>
          <main className="page"><TodayPage go={go} /></main>
          <section className="page" key={left} aria-label={left === 'plan' ? 'ميزانيتي' : 'وين راحوا'}>{left === 'plan' ? <Plan /> : <Month />}</section>
        </>
      ) : (
        <main className="page" key={tab}>{tab === 'today' ? <TodayPage go={go} /> : tab === 'month' ? <Month /> : <Plan />}</main>
      )}
      {nav}
      <Sheets />
      <Toast />
    </div>
  );
}
