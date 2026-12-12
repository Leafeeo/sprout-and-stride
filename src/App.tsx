import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { Ctx, type AppCtx } from './state';
import { Store } from './data/db';
import type { Profile } from './core/types';
import type { RedFlagMatch } from './core/redflags';
import { isAdult } from './core/safety';
import { clearHashFromAddressBar, importFromHash } from './healthSync';
import { METRIC_META } from './core/types';
import { Onboarding } from './ui/Onboarding';
import { Home } from './ui/Home';
import { LogScreen } from './ui/LogScreen';
import { LogSheet, type LogKind } from './ui/LogSheet';
import { DataScreen } from './ui/DataScreen';
import { Settings, STARTUP_TIMES } from './ui/Settings';
import { RedFlagScreen } from './ui/RedFlag';

type Tab = 'today' | 'log' | 'data' | 'settings';

export function App({ store: injected }: { store?: Store }) {
  const [store, setStore] = useState<Store | null>(injected ?? null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [tab, setTab] = useState<Tab>('today');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [flags, setFlags] = useState<RedFlagMatch[] | null>(null);
  const [sheet, setSheet] = useState<LogKind | null>(null);
  const [version, setVersion] = useState(0);
  const [fatal, setFatal] = useState<string | null>(null);

  const toast = useCallback((m: string) => {
    setToastMsg(m);
    window.setTimeout(() => setToastMsg((cur) => (cur === m ? null : cur)), 4500);
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const s = store ?? (await Store.open());
        const hashResult = await importFromHash(s, location.hash);
        clearHashFromAddressBar();
        const p = await s.getProfile();
        setStore(s);
        setProfile(p);
        if (hashResult.kind === 'error') toast(hashResult.message);
        else if (hashResult.kind === 'ok') {
          const names = Object.keys(hashResult.import.values).map((k) => METRIC_META[k as keyof typeof METRIC_META].label.toLowerCase());
          toast(
            hashResult.saved > 0
              ? `Updated from Apple Health: ${names.join(', ')}.${hashResult.import.warnings.length ? ' ' + hashResult.import.warnings.join(' ') : ''}`
              : hashResult.import.warnings.join(' '),
          );
        }
        // Start-up time: from navigation start to the first screen with data.
        requestAnimationFrame(async () => {
          const ms = performance.now();
          const prev = (await s.getMeta<number[]>(STARTUP_TIMES)) ?? [];
          await s.setMeta(STARTUP_TIMES, [ms, ...prev].slice(0, 5));
        });
      } catch (e) {
        setFatal(
          e instanceof Error && /indexedDB|IDB|storage/i.test(e.message + e.name)
            ? 'This browser is not letting the app store data. Private Browsing blocks it: open the app in a normal Safari tab.'
            : `The app could not start: ${(e as Error).message}`,
        );
      }
    })();
  }, []);

  // Safari may reuse an open tab and only change the '#' part when the Shortcut opens the app,
  // which does not reload the page, so imports also run on hash changes.
  useEffect(() => {
    if (!store) return;
    const onHash = async () => {
      const r = await importFromHash(store, location.hash);
      clearHashFromAddressBar();
      if (r.kind === 'error') toast(r.message);
      else if (r.kind === 'ok') {
        const names = Object.keys(r.import.values).map((k) => METRIC_META[k as keyof typeof METRIC_META].label.toLowerCase());
        toast(r.saved > 0 ? `Updated from Apple Health: ${names.join(', ')}.${r.import.warnings.length ? ' ' + r.import.warnings.join(' ') : ''}` : r.import.warnings.join(' '));
        setVersion((v) => v + 1);
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [store, toast]);

  const ctx: AppCtx | null = useMemo(
    () =>
      store && profile
        ? {
            store,
            profile,
            saveProfile: async (p: Profile) => {
              await store.saveProfile(p);
              setProfile(p);
            },
            toast,
            raiseRedFlags: (m) => setFlags(m),
            version,
            bump: () => setVersion((v) => v + 1),
            resetApp: async () => {
              await store.destroy();
              try {
                localStorage.clear();
              } catch {
                /* ignore */
              }
              location.reload();
            },
          }
        : null,
    [store, profile, version, toast],
  );

  if (fatal)
    return (
      <main class="screen">
        <h1>Something went wrong</h1>
        <p>{fatal}</p>
      </main>
    );
  if (!ctx) return <main class="screen" aria-busy="true" />;

  const needsOnboarding = !ctx.profile.onboardedAt || !isAdult(ctx.profile.ageBand);

  return (
    <Ctx.Provider value={ctx}>
      <div class="app">
        <div inert={sheet !== null || flags !== null ? true : undefined} aria-hidden={sheet !== null || flags !== null ? true : undefined}>
        {needsOnboarding ? (
          <Onboarding onFinished={() => setTab('today')} />
        ) : (
          <>
            {tab === 'today' && <Home openLog={setSheet} />}
            {tab === 'log' && <LogScreen openLog={setSheet} />}
            {tab === 'data' && <DataScreen />}
            {tab === 'settings' && <Settings />}
            <nav class="tabbar" aria-label="Main">
              {(
                [
                  ['today', 'Today', 'M4 11l8-7 8 7v9H4z'],
                  ['log', 'Log', 'M5 5h14M5 12h14M5 19h9'],
                  ['data', 'Data', 'M4 20V10M10 20V4M16 20v-7M22 20H2'],
                  ['settings', 'Settings', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z'],
                ] as [Tab, string, string][]
              ).map(([id, label, d]) => (
                <button aria-current={tab === id ? 'page' : undefined} onClick={() => { setTab(id); window.scrollTo(0, 0); }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d={d} />
                  </svg>
                  {label}
                </button>
              ))}
            </nav>
          </>
        )}
        </div>
        {sheet ? <LogSheet initial={sheet} onClose={() => setSheet(null)} /> : null}
        {toastMsg ? (
          <div class="toast" role="status" aria-live="polite">
            {toastMsg}
          </div>
        ) : null}
        {flags ? <RedFlagScreen matches={flags} onClose={() => setFlags(null)} /> : null}
      </div>
    </Ctx.Provider>
  );
}
