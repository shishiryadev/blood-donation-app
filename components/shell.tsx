'use client';
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import SoftAurora from './bits/SoftAurora';
import ClickSpark from './bits/ClickSpark';
import { supabase, ADMIN } from './auth';
import { Tour, Stop } from './tour';
import Admin from './admin';
import { Checklist, Empty } from './extras';

export type Shell<D> = { id: 'sourcebook' | 'planline' | 'groundswell'; name: string; promise: string; steps: string[]; tabs: string[]; tour: Stop[]; color: string; soft: string; aurora: string; initial: D; checklist: (d: D) => [string, boolean][] };
export type Tools<D> = { tab: string; go: (t: string) => void; data: D; update: (f: (d: D) => D) => void; log: (action: string) => void; api: <R>(path: string, body: object) => Promise<R>; userName: string };
type Conn = { url: string; dbKey: string };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function App<D extends object>({ s, url, dbKey, children }: Conn & { s: Shell<D>; children: (t: Tools<D>) => ReactNode }) {
  const db = useMemo(() => supabase(url, dbKey), [url, dbKey]);
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [error, setError] = useState('');
  useEffect(() => {
    const q = new URLSearchParams(location.search + '&' + location.hash.slice(1));
    if (q.get('error_description')) setError(q.get('error_description')!);
    db.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = db.auth.onAuthStateChange((_e, now) => setSession(now));
    return () => data.subscription.unsubscribe();
  }, [db]);
  const signIn = async () => {
    setError('');
    const { error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } });
    if (error) setError(error.message);
  };
  const vars = { '--c': s.color, '--soft': s.soft } as any;
  if (session === undefined) return <p className="loading">Loading…</p>;
  if (!session) return <div style={vars}><main className="gate">
    {!calm() && <div className="sky" aria-hidden="true"><SoftAurora lightMode color1={s.aurora} color2={s.color} speed={0.35} brightness={1} enableMouseInteraction={false} /></div>}
    <div className="gatein">
      <strong className="logo">{s.name}</strong>
      <h1>{s.promise}</h1>
      <ol>{s.steps.map(x => <li key={x}>{x}</li>)}</ol>
      <ClickSpark sparkColor={s.color} sparkCount={14} sparkRadius={44}><button className="google" onClick={signIn}><G /> Continue with Google</button></ClickSpark>
      {error && <p className="error" role="alert">Sign-in did not work: {error}</p>}
      <p className="small">You get a private workspace. The site owner can see your name, email and which features you use. You can delete your saved work at any time. Text you submit is processed by a third-party AI service, so do not add anything confidential.</p>
    </div>
  </main></div>;
  return <div style={vars}><Workspace key={session.user.id} s={s} db={db} session={session}>{children}</Workspace></div>;
}

function Workspace<D extends object>({ s, db, session, children }: { s: Shell<D>; db: ReturnType<typeof supabase>; session: Session; children: (t: Tools<D>) => ReactNode }) {
  type Saved = D & { toured?: boolean };
  const user = session.user;
  const admin = user.email === ADMIN && (user.app_metadata.providers ?? []).includes('google');
  const name: string = user.user_metadata.full_name ?? user.email ?? 'You';
  const tabs = admin ? [...s.tabs, 'Admin'] : s.tabs;
  const [tab, setTab] = useState(s.tabs[0]);
  const [data, setData] = useState<Saved | null>(null);
  const [failed, setFailed] = useState(false);
  const [saveState, setSaveState] = useState('');
  const [touring, setTouring] = useState(false);
  const dirty = useRef(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const log = useCallback((action: string) => { db.rpc('pf_log', { p_app: s.id, p_action: action }).then(() => {}); }, [db, s.id]);
  const load = useCallback(async () => {
    setFailed(false);
    const { data: row, error } = await db.from('pf_state').select('data').eq('app', s.id).maybeSingle();
    if (error) return setFailed(true);
    const d = { ...s.initial, ...(row?.data ?? {}) } as Saved;
    setData(d); if (!d.toured) setTouring(true);
  }, [db, s]);
  useEffect(() => {
    load();
    const k = `seen-${s.id}-${user.id}`;
    if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, '1'); log('Signed in'); }
  }, []);
  const update = useCallback((f: (d: D) => D) => { dirty.current = true; setData(d => d && f(d) as Saved); }, []);
  const save = (d: Saved) => {
    queue.current = queue.current.then(async () => {
      const { error } = await db.from('pf_state').upsert({ user_id: user.id, app: s.id, data: d, updated_at: new Date().toISOString() });
      setSaveState(error ? 'Not saved. Your latest change may be lost.' : 'Saved');
    });
  };
  useEffect(() => {
    if (!data || !dirty.current) return;
    setSaveState('Saving…');
    const t = setTimeout(() => { dirty.current = false; save(data); }, 600);
    return () => clearTimeout(t);
  }, [data]);

  const api = useCallback(async <R,>(path: string, body: object): Promise<R> => {
    const token = (await db.auth.getSession()).data.session?.access_token;
    const res = await fetch(path, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out.error ?? 'Something went wrong. Try again.');
    return out;
  }, [db]);
  const endTour = () => { setTouring(false); update(d => ({ ...d, toured: true })); setTab(s.tabs[0]); setTimeout(() => document.querySelector<HTMLElement>('.help')?.focus()); };
  const wipe = async () => {
    if (!confirm('Delete everything you have saved in this app? This cannot be undone.')) return;
    await queue.current;
    const { error } = await db.from('pf_state').delete().eq('app', s.id);
    await db.from('pf_shares').delete().eq('user_id', user.id);
    if (error) return setSaveState('Could not delete. Try again.');
    dirty.current = false; setData({ ...s.initial, toured: true } as Saved); setTab(s.tabs[0]); setSaveState('Your data was deleted');
  };

  if (failed) return <main className="gate"><div className="gatein"><Empty title="Your workspace did not load" text="Nothing has been changed. Check your connection and try again."><button className="primary" onClick={load}>Try again</button></Empty></div></main>;
  if (!data) return <p className="loading">Opening your workspace…</p>;
  return <>
    <a className="skip" href="#main">Skip to content</a>
    <div className="shell" inert={touring}>
      <button className="help" aria-label="Show the guided tour" title="Show the guided tour" onClick={() => { setTab(s.tabs[0]); setTouring(true); }}>?</button>
      <aside>
        <strong className="logo">{s.name}</strong>
        <nav>{tabs.map(t => <button key={t} data-tour={t} aria-current={t === tab} onClick={() => setTab(t)}>{t}</button>)}</nav>
        <div className="foot"><Checklist items={s.checklist(data)} />
          <div className="me"><i aria-hidden="true">{name[0]?.toUpperCase()}</i><span>{name}<small>{user.email}</small></span><button onClick={() => db.auth.signOut()}>Sign out</button></div>
          <button className="link" onClick={wipe}>Delete my data</button>
          <p className="saved" role="status">{saveState}</p></div>
      </aside>
      <main id="main" tabIndex={-1}>{tab === 'Admin' ? <Admin db={db} /> : children({ tab, go: setTab, data, update, log, api, userName: name })}</main>
    </div>
    {touring && <Tour stops={s.tour} go={setTab} close={endTour} />}
  </>;
}
const G = () => <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" fill="#fff" /><text x="9" y="13" textAnchor="middle" fontSize="12" fontWeight="700" fill="#1a56c4">G</text></svg>;
