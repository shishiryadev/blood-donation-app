'use client';
// Sign-in and the saved workspace. One row per person, shared by the three apps, so work can move between them.
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import SoftAurora from '../bits/SoftAurora';
import ClickSpark from '../bits/ClickSpark';
import { supabase, ADMIN } from '../auth';
import { State, empty, parse, note } from './store';

export type AppName = 'Sourcebook' | 'Planline' | 'Groundswell';
export type Api = <R>(path: string, body: object) => Promise<R>;
type Db = ReturnType<typeof supabase>;
export type Cloud = { state: State; update: (fn: (d: State) => void) => void; saved: boolean; api: Api; log: (action: string) => void; name: string; email: string; admin: boolean; db: Db; signOut: () => void; wipe: () => void };
const Ctx = createContext<Cloud | null>(null);
export const useCloud = () => useContext(Ctx)!;
export function useStore() { const c = useCloud(); return [c.state, c.update, c.saved] as const; }

type Intro = { app: AppName; theme: string; promise: string; steps: string[]; color: string; aurora: string };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const TOO_BIG = 450000; // the database limit is 600 KB of its own, slightly larger, JSON

export function Gate({ url, dbKey, intro, children }: { url: string; dbKey: string; intro: Intro; children: ReactNode }) {
  const db = useMemo(() => supabase(url, dbKey), [url, dbKey]);
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [error, setError] = useState('');
  useEffect(() => {
    const q = new URLSearchParams(location.search);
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
  if (session === undefined) return <p className="loading">Loading…</p>;
  if (!session) return <div className={'app ' + intro.theme}><main className="gate">
    {!calm() && <div className="sky" aria-hidden="true"><SoftAurora lightMode color1={intro.aurora} color2={intro.color} speed={0.35} brightness={1} enableMouseInteraction={false} /></div>}
    <div className="gatein">
      <strong className="logo"><img src="/logo.svg" alt="" width={48} height={48} />{intro.app}</strong>
      <h1>{intro.promise}</h1>
      <ol>{intro.steps.map(x => <li key={x}>{x}</li>)}</ol>
      <ClickSpark sparkColor={intro.color} sparkCount={14} sparkRadius={44}><button className="primary google" onClick={signIn}>Continue with Google</button></ClickSpark>
      {error && <p className="error" role="alert">Sign-in did not work: {error}</p>}
      <p className="small">You get a private workspace. The site owner can see your name, email and which features you use. You can delete your saved work at any time. Text you submit may be processed by a third-party AI service, so do not add anything confidential.</p>
    </div>
  </main></div>;
  return <Workspace key={session.user.id} app={intro.app} db={db} session={session}>{children}</Workspace>;
}

function Workspace({ app, db, session, children }: { app: AppName; db: Db; session: Session; children: ReactNode }) {
  const user = session.user;
  const [state, setState] = useState<State | null>(null);
  const [saved, setSaved] = useState(true);
  const [failed, setFailed] = useState(false);
  const data = useRef<State>(empty());
  const version = useRef<string | null>(null);
  const pending = useRef<((d: State) => void)[]>([]);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = (d: State) => { data.current = d; setState(d); };
  const fetchRow = async () => {
    const { data: row, error } = await db.from('pf_state').select('data,updated_at').eq('app', 'workspace').maybeSingle();
    if (error) throw error;
    version.current = row?.updated_at ?? null;
    return parse(row ? JSON.stringify(row.data) : null) ?? empty();
  };
  const apply = (d: State, fns: ((d: State) => void)[]) => { for (const fn of fns) try { fn(d); } catch { /* the item it changed was removed elsewhere */ } return d; };

  // a write only succeeds if nobody else has written since we read; otherwise re-read and replay our changes
  const flush = () => {
    queue.current = queue.current.then(async () => {
      for (let tries = 0; tries < 3 && pending.current.length; tries++) {
        const batch = pending.current.splice(0);
        const stamp = new Date().toISOString();
        const row = { data: data.current, updated_at: stamp };
        const res = version.current
          ? await db.from('pf_state').update(row).eq('app', 'workspace').eq('updated_at', version.current).select('updated_at')
          : await db.from('pf_state').insert({ ...row, user_id: user.id, app: 'workspace' }).select('updated_at');
        if (!res.error && res.data?.length) { version.current = res.data[0].updated_at; continue; }
        pending.current.unshift(...batch);
        try { show(apply(await fetchRow(), pending.current)); } catch { break; }
      }
      setSaved(!pending.current.length);
    });
  };
  const update = useCallback((fn: (d: State) => void) => {
    const next = structuredClone(data.current);
    fn(next);
    if (new Blob([JSON.stringify(next)]).size > TOO_BIG) { dispatchEvent(new CustomEvent('toast', { detail: 'Your workspace is full. Delete something first.' })); return; }
    pending.current.push(fn);
    show(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 600);
  }, []);

  const log = useCallback((action: string) => { db.rpc('pf_log', { p_app: app.toLowerCase(), p_action: action }).then(() => {}); }, [db, app]);
  const load = async () => { setFailed(false); try { show(await fetchRow()); } catch { setFailed(true); } };
  useEffect(() => {
    load();
    const k = `seen-${app}-${user.id}`;
    if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, '1'); log('Signed in'); }
    const focus = () => { queue.current = queue.current.then(async () => { if (!pending.current.length) try { const d = await fetchRow(); if (!pending.current.length) show(d); } catch { /* keep what is on screen */ } }); };
    const leave = (e: BeforeUnloadEvent) => { if (pending.current.length) { flush(); e.preventDefault(); } };
    addEventListener('focus', focus); addEventListener('beforeunload', leave);
    return () => { removeEventListener('focus', focus); removeEventListener('beforeunload', leave); };
  }, []);

  const api = useCallback(async <R,>(path: string, body: object): Promise<R> => {
    const token = (await db.auth.getSession()).data.session?.access_token;
    const res = await fetch(path, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out.error ?? 'Something went wrong. Try again.');
    return out;
  }, [db]);
  const wipe = async () => {
    if (!confirm('Delete everything you have saved in Sourcebook, Planline and Groundswell? This cannot be undone.')) return;
    clearTimeout(timer.current); pending.current = [];
    await queue.current;
    const { error } = await db.from('pf_state').delete().eq('user_id', user.id);
    await db.from('pf_shares').delete().eq('user_id', user.id);
    if (error) return dispatchEvent(new CustomEvent('toast', { detail: 'Could not delete. Try again.' }));
    version.current = null; show(empty()); dispatchEvent(new CustomEvent('toast', { detail: 'Your data was deleted.' }));
  };

  if (failed) return <p className="loading">Your workspace did not load. Nothing has been changed. <button onClick={load}>Try again</button></p>;
  if (!state) return <p className="loading">Opening your workspace…</p>;
  const value: Cloud = { state, update, saved, api, log, db, wipe, signOut: () => db.auth.signOut(), name: user.user_metadata.full_name ?? user.email ?? 'You', email: user.email ?? '',
    admin: user.email === ADMIN && (user.app_metadata.providers ?? []).includes('google') };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
