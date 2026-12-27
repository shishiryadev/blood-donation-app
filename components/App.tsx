'use client';
import { useState } from 'react';
import '@fontsource-variable/instrument-sans';
import '@fontsource-variable/newsreader';
import { App, Shell, Tools } from './shell';
import { Samples, Empty, useCopy, download } from './extras';
import { supabase } from './auth';
import LatticeLoader from './bits/LatticeLoader';
import ElasticSlider from './bits/ElasticSlider';
import CountUp from './bits/CountUp';
import { SAMPLES } from './samples';
import { fromCsv } from './csv';
import './app.css';

type Theme = { name: string; quotes: string[]; impact: number; effort: number };
type Data = { text: string; themes: Theme[]; briefs: Record<string, string>; scored: boolean };

const shell: Shell<Data> = {
  id: 'groundswell', name: 'Groundswell', color: '#5b34b5', soft: '#f2eefb', aurora: '#ffb5a0',
  promise: 'Hear what many customers are saying. Decide what to build first.', steps: ['Paste feedback', 'Score the themes', 'Share the roadmap'],
  tabs: ['Feedback', 'Opportunity map', 'Roadmap'],
  tour: [{ tab: 'Feedback', title: 'Paste what customers said', text: 'Reviews, tickets or interview notes, one comment on each line, or try a sample.' },
    { tab: 'Opportunity map', title: 'Score the themes', text: 'Each circle is a theme. Adjust its impact and effort.' },
    { tab: 'Roadmap', title: 'Get your roadmap', text: 'Themes are ordered into Now, Next and Later. Write a brief for any of them.' },
    { tab: '', title: 'Need this again?', text: 'Press the question mark at any time to replay the tour.' }],
  initial: { text: '', themes: [], briefs: {}, scored: false },
  checklist: d => [['Add feedback', d.themes.length > 0], ['Adjust a score', d.scored], ['Write a brief', Object.keys(d.briefs).length > 0]],
};
const score = (t: Theme) => Math.round(t.quotes.length * t.impact / t.effort * 10) / 10;
const reqs = (t: Theme) => t.quotes.map(q => `Fix this for customers: ${q}`).join('\n');

export default function Root(p: { url: string; dbKey: string }) {
  return <App s={shell} {...p}>{t => <Screens {...t} {...p} />}</App>;
}

function Screens({ tab, go, data, update, log, api, url, dbKey }: Tools<Data> & { url: string; dbKey: string }) {
  const [busy, setBusy] = useState(false); const [note, setNote] = useState('');
  const [sel, setSel] = useState(0); const [doc, setDoc] = useState(''); const [writing, setWriting] = useState('');
  const [link, setLink] = useState('');
  const [copied, copy] = useCopy();
  const { themes, text } = data;
  const total = themes.reduce((a, t) => a + t.quotes.length, 0);
  const ranked = [...themes].sort((a, b) => score(b) - score(a));
  const cur = themes[Math.min(sel, themes.length - 1)];
  const chosen = themes.find(t => t.name === doc);
  const set = (p: Partial<Theme>) => update(d => ({ ...d, scored: true, themes: d.themes.map(t => t.name === cur.name ? { ...t, ...p } : t) }));
  const group = async () => {
    const lines = text.split(/\n+/).map(x => x.trim().slice(0, 300)).filter(Boolean);
    if (total + lines.length > 400) return setNote('A board holds up to 400 comments. Clear the board to start again.');
    const comments = lines.slice(0, 150);
    setBusy(true); setNote('');
    try {
      const r = await api<{ themes: { name: string; items: number[]; impact: number; effort: number }[]; mode: string; model?: string }>('/api/themes', { comments, existing: themes.map(t => t.name) });
      update(d => {
        const next = d.themes.map(t => ({ ...t, quotes: [...t.quotes] }));
        r.themes.forEach(g => { const old = next.find(t => t.name === g.name); const quotes = g.items.map(i => comments[i]); if (old) old.quotes.push(...quotes); else next.push({ name: g.name, quotes, impact: g.impact, effort: g.effort }); });
        return { ...d, themes: next, text: lines.slice(150).join('\n') };
      });
      setNote((r.mode === 'ai' ? `Grouped by ${r.model}. The scores are suggestions for you to adjust.` : 'AI is unavailable right now, so comments were grouped by keyword.') + (lines.length > 150 ? ' The first 150 comments were grouped; run again for the rest.' : ''));
      log('Grouped feedback'); setSel(0); go('Opportunity map');
    } catch (e) { setNote((e as Error).message); }
    setBusy(false);
  };
  const write = async (t: Theme) => {
    setDoc(t.name); setLink('');
    if (data.briefs[t.name]) return;
    setWriting(t.name); setNote('');
    try {
      const r = await api<{ markdown: string }>('/api/brief', { name: t.name, quotes: t.quotes.slice(0, 30), count: t.quotes.length, impact: t.impact, effort: t.effort });
      update(d => ({ ...d, briefs: { ...d.briefs, [t.name]: r.markdown } })); log('Wrote a brief');
    } catch (e) { setNote((e as Error).message); setDoc(''); }
    setWriting('');
  };
  const share = async () => {
    const snapshot = { themes: ranked.map(t => ({ name: t.name, count: t.quotes.length, score: score(t) })) };
    const { data: row, error } = await supabase(url, dbKey).from('pf_shares').insert({ data: snapshot }).select('id').single();
    if (error) return setNote('The share link was not created. Try again.');
    const l = `${location.origin}/share/${row.id}`; setLink(l); copy('link', l); log('Shared a roadmap');
  };
  const slider = (label: string, k: 'impact' | 'effort') => <div key={label + cur.name}><p><b>{label}: {cur[k]} of 5</b></p><div className="slider"><ElasticSlider thumb leftIcon={null} rightIcon={null} className="wide" startingValue={1} maxValue={5} value={cur[k]} isStepped stepSize={1} valuePosition="none" onChange={(v: number) => { if (Math.round(v) !== cur[k]) set({ [k]: Math.round(v) }); }} trackColor="#e6e0f4" rangeColor="#5b34b5" /></div></div>;
  const status = note && <p className="sub" role="status">{note}</p>;

  if (tab === 'Feedback') return <><h1 className="page">Bring in the feedback</h1><p className="sub">Reviews, support tickets or interview notes, one comment on each line.</p>
    <div className="stack intake"><textarea rows={11} value={text} maxLength={60000} onChange={e => update(d => ({ ...d, text: e.target.value }))} placeholder="Paste comments here" aria-label="Customer feedback" />
      <div className="row"><button className="primary" disabled={busy || !text.trim()} onClick={group}>Find themes</button>{busy && <LatticeLoader status="working" label="Grouping comments" color="#5b34b5" />}
        <label className="csv">Or upload a CSV<input type="file" accept=".csv,.txt" onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (f.size > 1_000_000) return setNote('Choose a file under 1 MB.'); const rows = fromCsv(await f.text()); update(d => ({ ...d, text: rows.join('\n').slice(0, 60000) })); setNote(`${rows.length} comments read from ${f.name}.`); }} /></label></div>{status}</div>
    {total > 0 && <div className="row count"><p><CountUp to={total} duration={1} /> comments in {themes.length} themes so far</p><button onClick={() => { if (confirm('Clear all themes and briefs?')) update(d => ({ ...d, themes: [], briefs: {} })); }}>Clear the board</button></div>}
    {!text && !themes.length && <Samples items={SAMPLES} pick={i => { update(d => ({ ...d, text: SAMPLES[i].text })); log('Used a sample'); }} />}</>;

  if (!themes.length) return <><h1 className="page">{tab}</h1><Empty title="No themes yet" text="Add feedback first. Themes appear once there is something to group."><button className="primary" onClick={() => go('Feedback')}>Add feedback</button></Empty></>;

  if (tab === 'Opportunity map') return <><h1 className="page">Where is the biggest win?</h1><p className="sub">Bigger circles have more comments. Pick a circle and adjust its position.</p>{status}
    <div className="mapwrap"><div><div className="map"><span className="z a">Do first</span><span className="z b">Plan carefully</span><span className="z c">Quick extras</span><span className="z d">Leave for now</span>
      {themes.map((t, i) => { const size = 34 + Math.min(t.quotes.length, 8) * 9, tie = themes.slice(0, i).filter(x => x.effort === t.effort && x.impact === t.impact).length; return <button key={t.name} className={'dot' + (t === cur ? ' on' : '')} aria-pressed={t === cur} title={t.name} onClick={() => setSel(i)}
        style={{ width: size, height: size, left: `calc(${10 + (t.effort - 1) * 20}% + ${tie * 26}px)`, bottom: `calc(${10 + (t.impact - 1) * 20}% + ${tie * 14}px)` }}>{t.quotes.length} <em>{t.name}</em></button>; })}</div>
      <div className="axis"><span>Less effort</span><span>More effort</span></div></div>
      <div className="panel stack"><h2>{cur.name}</h2>{slider('Impact', 'impact')}{slider('Effort', 'effort')}
        <p>Priority score <b className="big">{score(cur)}</b></p><p className="small">Comments × impact ÷ effort</p>
        <ul>{cur.quotes.slice(0, 12).map((q, i) => <li key={i}>{q}</li>)}</ul></div></div></>;

  const md = data.briefs[doc];
  return <><h1 className="page">Roadmap</h1><p className="sub">Ordered by priority score. It updates when you change a score.</p>
    <div className="row tools noprint"><button onClick={share}>{copied === 'link' ? 'Link copied' : 'Create share link'}</button><button onClick={() => print()}>Save as PDF</button></div>
    {link && <p className="sub noprint">Anyone with this link sees the theme names and scores: <a href={link}>{link}</a></p>}{status}
    <div className="lanes">{['Now', 'Next', 'Later'].map((l, k) => <section key={l}><h2>{l}</h2>{ranked.filter((_, i) => (i < 2 ? 0 : i < 4 ? 1 : 2) === k).map(t => <div className="item" key={t.name}><b>{t.name}</b><span>Score {score(t)}, from {t.quotes.length} comment{t.quotes.length > 1 ? 's' : ''}</span><q>{t.quotes[0]}</q><button disabled={!!writing} onClick={() => write(t)}>{data.briefs[t.name] ? 'Open brief' : 'Write brief'}</button></div>)}</section>)}</div>
    {writing && <p className="spin" role="status">Writing the brief for {writing}…</p>}
    {chosen && md && <article className="brief noprint" aria-label="Product brief"><div className="row"><button className="primary" onClick={() => copy('brief', md)}>{copied === 'brief' ? 'Copied' : 'Copy brief'}</button><button onClick={() => download('product-brief.md', md)}>Download</button><button onClick={() => copy('reqs', reqs(chosen))}>{copied === 'reqs' ? 'Copied. Paste into Planline' : 'Copy for Planline'}</button><button onClick={() => update(d => { const b = { ...d.briefs }; delete b[doc]; return { ...d, briefs: b }; })}>Discard</button><button onClick={() => setDoc('')}>Close</button></div>
      <textarea rows={18} aria-label="Brief text" value={md} onChange={e => update(d => ({ ...d, briefs: { ...d.briefs, [doc]: e.target.value } }))} /></article>}</>;
}
