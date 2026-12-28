'use client';
import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import RubberSegment from './bits/RubberSegment';
import { Empty, download, csvCell } from './extras';

type Ev = { id: number; user_id: string; email: string; name: string; app: string; action: string; at: string };
const APPS = ['All apps', 'Sourcebook', 'Planline', 'Groundswell'];
const when = (t: string) => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** The database only returns these rows to the owner's account. */
export default function Admin({ db }: { db: SupabaseClient }) {
  const [app, setApp] = useState(APPS[0]);
  const [all, setAll] = useState<Ev[] | null>(null);
  const [error, setError] = useState('');
  const load = async () => {
    setError('');
    const { data, error } = await db.from('pf_events').select('*').order('at', { ascending: false }).limit(1000);
    if (error) setError('The visit log did not load.'); else setAll(data as Ev[]);
  };
  useEffect(() => { load(); }, []);
  const rows = (all ?? []).filter(r => app === APPS[0] || r.app === app.toLowerCase());
  const people = [...new Map(rows.map(r => [r.user_id, r])).values()];
  const stats = [['People', people.length], ['Visits', rows.filter(r => r.action === 'Signed in').length], ['Actions', rows.filter(r => r.action !== 'Signed in').length]];
  return <div className="admin">
    <h1 className="page">Who came</h1><p className="sub">Only your account can read this. It covers all three apps{all?.length === 1000 ? ', showing the latest 1,000 events' : ''}.</p>
    <div className="row tools"><RubberSegment items={APPS} value={app} onChange={(v: any) => setApp(String(v))} equalSlots={false} trackColor="#f1f4fa" thumbColor="#1f4fd8" textColor="#17202e" activeTextColor="#fff" aria-label="Filter by app" />
      <button onClick={load}>Refresh</button>
      {rows.length > 0 && <button onClick={() => download('visitors.csv', [['Name', 'Email', 'App', 'Action', 'When'], ...rows.map(r => [r.name, r.email, r.app, r.action, r.at])].map(r => r.map(csvCell).join(',')).join('\n'))}>Export CSV</button>}</div>
    {error && <p className="error" role="alert">{error}</p>}
    <dl>{stats.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {all === null ? !error && <p>Loading…</p> : !rows.length ? <Empty title="No visitors yet" text="Share your portfolio link. Each person who signs in will appear here." />
      : <div className="scroll" tabIndex={0} role="region" aria-label="Visit log"><table><thead><tr><th>Name</th><th>Email</th><th>App</th><th>What they did</th><th>When</th></tr></thead>
        <tbody>{rows.map(r => <tr key={r.id}><td>{r.name}</td><td>{r.email}</td><td>{r.app}</td><td>{r.action}</td><td>{when(r.at)}</td></tr>)}</tbody></table></div>}
  </div>;
}
