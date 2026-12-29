import { ReactNode, useEffect, useRef, useState } from 'react';
import { State, Update } from './store';
import { useCloud, useStore } from './cloud';
import Admin from '../admin';
import { loadDemo, clearDemo, hasDemo } from './demo';
import './eco.css';

// each app has its own address; a preview build links to the other previews
const TEAM = '-shishir-yadavs-projects-1f7d70a2.vercel.app';
const preview = typeof location !== 'undefined' && location.host.includes('-git-');
export const URLS = {
  Portfolio: preview ? `https://shishir-yadav-portf-git-f5efac${TEAM}` : 'https://shishir-yadav-portfolio.vercel.app',
  Sourcebook: preview ? `https://sourcebook-policy-git-a-38411e${TEAM}` : 'https://sourcebook-policy.vercel.app',
  Planline: preview ? `https://planline-delivery-git-a-be872b${TEAM}` : 'https://planline-delivery.vercel.app',
  Groundswell: preview ? `https://bloodlink-dispatch-git-b23bef${TEAM}` : 'https://groundswell-roadmap.vercel.app',
};
export const download = (name: string, text: string, type = 'text/plain') => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
export const csv = (rows: unknown[][]) => rows.map(r => r.map(v => `"${String(v ?? '').replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`).join(',')).join('\r\n');
export const date = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const toast = (text: string) => dispatchEvent(new CustomEvent('toast', { detail: text }));

/** #view or #view/id, so other files can link straight to a thing. */
export function useRoute(first: string) {
  const read = () => { const [view, id] = location.hash.slice(1).split('/'); return { view: view || first, id: id || '' }; };
  const [r, set] = useState(read);
  useEffect(() => { const on = () => { if (location.hash !== '#main') { set(read()); scrollTo(0, 0); } }; addEventListener('hashchange', on); return () => removeEventListener('hashchange', on); }, []);
  return [r, (view: string, id = '') => { location.hash = id ? `${view}/${id}` : view; }] as const;
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} aria-label={title} onClose={onClose} onClick={e => e.target === ref.current && ref.current!.close()}>
    <div className="dbody"><div className="between"><h2>{title}</h2><button className="x" aria-label="Close" onClick={() => ref.current!.close()}>×</button></div>{children}</div></dialog>;
}
export const Empty = ({ title, text, children }: { title: string; text: string; children?: ReactNode }) => <div className="empty"><h2>{title}</h2><p>{text}</p>{children && <div className="row">{children}</div>}</div>;
export const Sim = ({ children = 'AI can be wrong. Check before you rely on it.' }: { children?: ReactNode }) => <p className="sim">{children}</p>;
/** Shows a short working state before a result, and blocks double submits. */
export function useWork() {
  const [busy, set] = useState('');
  return [busy, (label: string, fn: () => void) => { set(label); setTimeout(() => { try { fn(); } catch { toast('That did not work. Your data is unchanged.'); } set(''); }, 650); }] as const;
}
export const Busy = ({ label }: { label: string }) => <p className="busy" role="status"><i /><i /><i /> {label}</p>;

function Toasts() {
  const [t, set] = useState('');
  useEffect(() => { let id: any; const on = (e: any) => { set(e.detail); clearTimeout(id); id = setTimeout(() => set(''), 3200); }; addEventListener('toast', on); return () => removeEventListener('toast', on); }, []);
  return <div className="toast" role="status" aria-live="polite">{t && <p>{t}</p>}</div>;
}

export function Switcher({ current }: { current: string }) {
  return <nav className="eco" aria-label="Apps">{Object.entries(URLS).map(([n, f]) => <a key={n} href={f} aria-current={n === current ? 'page' : undefined}>{n}</a>)}</nav>;
}

type ShellProps = { app: 'Sourcebook' | 'Planline' | 'Groundswell'; theme: string; promise: string; nav: [string, string][]; view: string; go: (v: string) => void; tour: [string, string, string][]; state: State; update: Update; saved: boolean; children: ReactNode };
export function Shell({ app, theme, promise, nav, view, go, tour, state, update, saved, children }: ShellProps) {
  const cloud = useCloud();
  const tabs: [string, string][] = cloud.admin ? [...nav, ['admin', 'Admin']] : nav;
  const blank = !state.docs.length && !state.projects.length && !state.feedback.length;
  const [step, setStep] = useState(() => { try { return localStorage.getItem('tour-' + app) ? -1 : 0; } catch { return -1; } });
  const end = () => { setStep(-1); try { localStorage.setItem('tour-' + app, '1'); } catch { /* private mode */ } };
  useEffect(() => { if (step >= 0 && tour[step][0]) go(tour[step][0]); }, [step]);
  return <div className={'app ' + theme}>
    <a className="skip" href="#main">Skip to content</a>
    <div className="topline"><Switcher current={app} /><div className="me"><span>{cloud.email}</span><button onClick={cloud.signOut}>Sign out</button><button onClick={cloud.wipe}>Delete my data</button></div></div>
    <header className="bar"><div className="brand"><img src="/logo.svg" alt="" width={40} height={40} /><b>{app}</b><span>{promise}</span></div>
      <nav aria-label={app + ' sections'}>{tabs.map(([k, label]) => <a key={k} href={'#' + k} aria-current={view === k ? 'page' : undefined}>{label}</a>)}</nav>
      <div className="row tight">
        {hasDemo(state) ? <button onClick={() => { update(clearDemo); toast('Sample data removed. Your own data is kept.'); }}>Remove sample data</button> : blank ? <button onClick={() => { update(loadDemo); cloud.log('Loaded the sample workspace'); toast('Sample workspace loaded. It is fictional.'); }}>Load sample workspace</button> : null}
        <button className="round" aria-label="Show the guided tour" onClick={() => setStep(0)}>?</button></div></header>
    {hasDemo(state) && <aside className="demo" aria-label="Demonstration data">Includes fictional sample data (Harbour Market). It is not real business performance.</aside>}
    {!saved && <p className="demo" role="alert">Your latest change has not been saved yet. Check your connection before closing the page.</p>}
    <main id="main" tabIndex={-1}>{view === 'admin' && cloud.admin ? <Admin db={cloud.db} /> : children}</main>
    {step >= 0 && <aside className="tour" role="dialog" aria-label="Guided tour"><p className="small">Step {step + 1} of {tour.length}</p><h2>{tour[step][1]}</h2><p>{tour[step][2]}</p>
      <div className="row"><button className="primary" onClick={() => step + 1 < tour.length ? setStep(step + 1) : end()}>{step + 1 < tour.length ? 'Next' : 'Finish'}</button>{step > 0 && <button onClick={() => setStep(step - 1)}>Back</button>}<button onClick={end}>Skip tour</button></div></aside>}
    <Toasts />
  </div>;
}
export { useStore, useCloud };
