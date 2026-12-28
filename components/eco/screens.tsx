'use client';
import { useState } from 'react';
import '@fontsource-variable/instrument-sans';
import '@fontsource-variable/newsreader';
import { Shell, useStore, useCloud, URLS, useRoute, useWork, Busy, Sim, Empty, Modal, download, csv, date, toast } from './ui';
import { State, Update, Theme, Item, Stage, uid, now, note } from './store';
import { GROUPS, groupOf, theme, analyse, toStory } from './ai';
import './groundswell.css';

const STAGES: Stage[] = ['Now', 'Next', 'Later'];
const STATUSES = ['Idea', 'Validating', 'Planned', 'In delivery', 'Shipped', 'Dropped'];
const SAMPLE = 'The app crashes when I open my statements\nI cannot log in since the last update\nRefund for a failed transfer took ten days\nNo alert when my card was charged\nSearch in transaction history does not work\nOTP never arrives on time\nBill payment screen is very slow\nPlease remind me before my bill is due';
const CRITERIA = [['impact', 'Customer impact'], ['value', 'Business value'], ['align', 'Strategic alignment'], ['confidence', 'Confidence in evidence'], ['effort', 'Implementation effort']] as const;
export const score = (t: Theme) => Math.round((t.impact + t.value + t.align) * t.confidence / t.effort * 10) / 10;
export const reasoning = (t: Theme) => {
  const call = t.confidence <= 2 ? 'Validate before building: the evidence is thin.' : t.effort >= 4 && t.impact >= 4 ? 'Worth it, but split it: high impact at high cost.' : score(t) >= 15 ? 'A strong candidate to do now.' : score(t) >= 8 ? 'A reasonable next step, behind stronger options.' : 'Not yet: the return does not justify the effort.';
  return `${call} ${t.fb.length} comment${t.fb.length === 1 ? '' : 's'}; impact ${t.impact}, value ${t.value}, alignment ${t.align}, confidence ${t.confidence}, effort ${t.effort}.`;
};
const conf = (n: number) => n >= 4 ? 'High' : n === 3 ? 'Medium' : 'Low';

type Placed = { name: string; impact?: number; effort?: number };
/** Put new comments into themes. Scores a person has already set are kept. */
function regroup(d: State, added: { id: string; text: string }[], placed: Map<string, Placed>) {
  for (const f of added) {
    const to = placed.get(f.text) ?? { name: groupOf(f.text) }; let t = d.themes.find(t => t.name === to.name);
    if (!t) { t = { id: uid(), name: to.name, fb: [], impact: to.impact ?? 3, value: 3, align: 3, effort: to.effort ?? 3, confidence: 1 }; d.themes.push(t); }
    t.fb.push(f.id);
  }
  // confidence starts from the amount of evidence; the person can change it
  d.themes.forEach(t => { if (added.some(f => t.fb.includes(f.id))) t.confidence = Math.max(t.confidence, Math.min(4, t.fb.length)); });
}

function Root() {
  const [s, update, saved] = useStore();
  const { api, log } = useCloud();
  const [grouping, setGrouping] = useState(false);
  const [r, go] = useRoute('feedback');
  const [busy, work] = useWork();
  const [text, setText] = useState(''); const [q, setQ] = useState(''); const [filter, setFilter] = useState('All');
  const [tid, setTid] = useState(''); const [deciding, setDeciding] = useState<{ itemId: string; move?: Stage } | null>(null);
  const [tracing, setTracing] = useState('');
  const themes = [...s.themes].sort((a, b) => score(b) - score(a));
  const t = s.themes.find(x => x.id === (tid || r.id)) ?? themes[0];
  const fb = (id: string) => s.feedback.find(f => f.id === id);
  const quotes = (t: Theme) => t.fb.map(fb).filter(Boolean) as State['feedback'];
  const themeOf = (id: string) => s.themes.find(t => t.fb.includes(id));

  const add = (raw: string, source: string) => {
    const list = raw.split(/\r?\n/).map(x => x.replace(/^["']|["']$/g, '').trim()).filter(x => x.length > 4).slice(0, 300);
    if (!list.length) return toast('Add at least one comment with a few words in it.');
    const have = new Set(s.feedback.map(f => f.text.toLowerCase()));
    const fresh = list.filter(x => !have.has(x.toLowerCase())).map(x => ({ id: uid(), text: x.slice(0, 400), source }));
    if (!fresh.length) return toast('Those comments are already here.');
    group(fresh);
  };
  const group = async (fresh: { id: string; text: string; source: string }[]) => {
    if (grouping) return;
    setGrouping(true); log('Grouped comments');
    const placed = new Map<string, Placed>(); let mode = 'local';
    try {
      const names = [...new Set([...s.themes.map(t => t.name), ...GROUPS.map(g => g.name)])].slice(0, 20);
      const sent = fresh.slice(0, 150);
      const out = await api<{ themes: { name: string; items: number[]; impact: number; effort: number }[]; mode: string }>('/api/themes', { comments: sent.map(f => f.text), existing: names });
      mode = out.mode;
      if (mode === 'ai') out.themes.forEach(t => t.items.forEach(i => sent[i] && placed.set(sent[i].text, t)));
    } catch (e) { toast((e as Error).message); }
    update(d => {
      const have = new Set(d.feedback.map(f => f.text.toLowerCase()));
      const add = fresh.filter(f => !have.has(f.text.toLowerCase()));
      d.feedback.push(...add); regroup(d, add, placed); note(d, 'Groundswell', `${add.length} comments analysed`);
    });
    setText(''); setGrouping(false);
    toast(`${fresh.length} comments added and grouped ${mode === 'ai' ? 'with AI' : 'by wording, not AI'}.`);
  };
  const toRoadmap = (t: Theme) => { const g = theme(t.name); update(d => { d.items.push({ id: uid(), themeId: t.id, name: g.opportunity, problem: g.pain, outcome: g.outcome, stage: 'Later', status: 'Idea' }); note(d, 'Groundswell', `Added to roadmap: ${g.opportunity}`); }); toast('Added to Later. Move it when you have decided why.'); };
  const move = (i: Item, stage: Stage) => {
    if (stage === 'Now' && s.settings.requireDecision && !s.decisions.some(d => d.itemId === i.id)) return setDeciding({ itemId: i.id, move: stage });
    update(d => { d.items.find(x => x.id === i.id)!.stage = stage; note(d, 'Groundswell', `Roadmap: “${i.name}” moved to ${stage}`); });
  };
  const patch = (id: string, v: Partial<Item>) => update(d => { const x = d.items.find(x => x.id === id)!; Object.assign(x, v); if (v.status) note(d, 'Groundswell', `“${x.name}” is now ${v.status}`); });
  const plan = (i: Item) => {
    const th = s.themes.find(t => t.id === i.themeId); const id = uid();
    update(d => {
      const notes = (th ? quotes(th) : []).map(f => `Customers need a fix for: ${f.text}`).join('\n');
      d.projects.push({ id, name: i.name, objective: i.outcome, stakeholders: '', milestones: [], notes, themeId: i.themeId, docIds: [], demo: i.demo });
      analyse(notes).forEach(x => { const rid = uid(); d.reqs.push({ id: rid, projectId: id, ...x }); d.stories.push({ id: uid(), projectId: id, reqId: rid, ...toStory(x.text), priority: 'Should', status: 'Backlog', blocked: '', reach: 100, impact: 2, confidence: 50 }); });
      const item = d.items.find(x => x.id === i.id)!; item.projectId = id; item.status = 'Planned'; note(d, 'Planline', `Project created from the roadmap: ${i.name}`);
    });
    toast('Project created in Planline, with the customer comments as notes.');
  };
  const evidenceFirst = <Empty title="Start with what customers said" text="Themes, opportunities and the roadmap are all built from feedback."><button className="primary" onClick={() => go('feedback')}>Add feedback</button></Empty>;
  const shown = s.feedback.filter(f => f.text.toLowerCase().includes(q.toLowerCase()) && (filter === 'All' || themeOf(f.id)?.id === filter));

  return <Shell app="Groundswell" theme="groundswell" promise="Evidence in, decisions out" view={r.view} go={go} state={s} update={update} saved={saved}
    nav={[['feedback', 'Feedback'], ['themes', 'Themes'], ['opportunities', 'Opportunities'], ['roadmap', 'Roadmap'], ['decisions', 'Decisions'], ['trace', 'Trace']]}
    tour={[['feedback', 'Feedback is evidence', 'Paste or import comments. A request is not yet a feature.'], ['themes', 'Look for the problem', 'Each theme shows the pain behind the words and who said them.'], ['opportunities', 'Weigh the options', 'Score five criteria. The reasoning updates with the numbers.'], ['roadmap', 'Commit with a reason', 'Moving something into Now asks you to record the decision.'], ['trace', 'Show your working', 'Follow any roadmap item back to real comments.']]}>
    {(busy || grouping) && <Busy label={busy || 'Grouping comments'} />}

    {r.view === 'feedback' && <><h1>What customers said</h1><p className="sub">Comments are input to strategy, not a to-do list. Add them first; decide later.</p>
      <div className="cols"><div className="stack"><textarea rows={8} value={text} onChange={e => setText(e.target.value)} aria-label="Paste customer feedback" placeholder="One comment on each line" />
        <div className="row"><button className="primary" disabled={!!busy || grouping || !text.trim()} onClick={() => add(text, 'Pasted')}>Analyse feedback</button><button onClick={() => add(SAMPLE, 'Sample: banking app')}>Import sample</button></div>
        <label>Or upload a .txt or .csv file, one comment per row<input type="file" accept=".txt,.csv" onChange={async e => { const f = e.target.files?.[0]; if (!f) return; if (f.size > 500_000) return toast('Keep the file under 500 KB.'); add(await f.text(), f.name); e.target.value = ''; }} /></label><Sim>AI groups the comments. Move any that are misplaced.</Sim></div>
        <div>{!s.feedback.length ? <Empty title="No feedback yet" text="Paste comments, import the sample or load the sample workspace." /> : <>
          <div className="row filters"><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={`Search ${s.feedback.length} comments`} aria-label="Search comments" /><select aria-label="Filter by theme" value={filter} onChange={e => setFilter(e.target.value)}><option value="All">All themes</option>{themes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
          <ul className="feed">{shown.map(f => <li key={f.id}><p>“{f.text}”</p><span className="small">{f.source}</span>
            <select aria-label={'Theme for ' + f.text} value={themeOf(f.id)?.id} onChange={e => update(d => { d.themes.forEach(t => t.fb = t.fb.filter(x => x !== f.id)); d.themes.find(t => t.id === e.target.value)?.fb.push(f.id); })}>{s.themes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
            <button aria-label={'Delete ' + f.text} onClick={() => update(d => { d.feedback = d.feedback.filter(x => x.id !== f.id); d.themes.forEach(t => t.fb = t.fb.filter(x => x !== f.id)); })}>Delete</button></li>)}</ul>{!shown.length && <p className="small">No comment matches.</p>}</>}</div></div></>}

    {r.view === 'themes' && (!themes.length ? evidenceFirst : <><h1>Themes</h1><div className="split"><ul className="themes">{[...s.themes].sort((a, b) => b.fb.length - a.fb.length).map(x => <li key={x.id}><button aria-pressed={x.id === t!.id} onClick={() => setTid(x.id)}><b>{x.name}</b><span>{x.fb.length}</span><i style={{ width: `${x.fb.length / Math.max(1, ...s.themes.map(y => y.fb.length)) * 100}%` }} /></button></li>)}</ul>
      <article className="stack"><h2>{t!.name}</h2><p className="lead">{theme(t!.name).pain}</p><p className="small">{t!.fb.length} supporting comment{t!.fb.length !== 1 && 's'}</p>
        <div className="quotes">{quotes(t!).slice(0, 4).map(f => <blockquote key={f.id}>{f.text}<cite>{f.source}</cite></blockquote>)}</div>
        <h3>Possible business implication (a hypothesis)</h3><p>{theme(t!.name).implication}</p><h3>Product opportunity</h3><p>{theme(t!.name).opportunity}</p>
        <div className="row"><button className="primary" onClick={() => go('opportunities', t!.id)}>Assess this opportunity</button></div></article></div></>)}

    {r.view === 'opportunities' && (!themes.length ? evidenceFirst : <><h1>Opportunities</h1><p className="sub">Score = (impact + value + alignment) × confidence ÷ effort. Starting scores are placeholders until you set them.</p>
      <div className="opps">{themes.map((x, n) => <details key={x.id} className="panel" open={x.id === (r.id || themes[0].id)}><summary><span className="rank">{n + 1}</span><b>{theme(x.name).opportunity}</b><span className="tag">Score {score(x)}</span></summary>
        <p className="why">{reasoning(x)}</p><div className="sliders">{CRITERIA.map(([k, label]) => <label key={k}>{label}: {x[k]} of 5<input type="range" min={1} max={5} value={x[k]} onChange={e => update(d => { d.themes.find(t => t.id === x.id)![k] = +e.target.value; })} /></label>)}</div>
        {s.items.some(i => i.themeId === x.id) ? <button onClick={() => go('roadmap')}>On the roadmap, view it</button> : <button className="primary" onClick={() => toRoadmap(x)}>Add to roadmap</button>}</details>)}</div></>)}

    {r.view === 'roadmap' && <><div className="between"><h1>Roadmap</h1>{s.items.length > 0 && <button onClick={() => download('roadmap.csv', csv([['Stage', 'Opportunity', 'Problem', 'Evidence (comments)', 'Expected outcome', 'Score', 'Confidence', 'Status'], ...s.items.map(i => { const x = s.themes.find(t => t.id === i.themeId); return [i.stage, i.name, i.problem, x?.fb.length ?? 0, i.outcome, x ? score(x) : '', x ? conf(x.confidence) : '', i.status]; })]), 'text/csv')}>Export CSV</button>}</div>
      {!s.items.length ? <Empty title="Nothing committed yet" text="Assess an opportunity, then add it here."><button className="primary" onClick={() => go('opportunities')}>See opportunities</button></Empty> : <div className="lanes">{STAGES.map(stage => <section key={stage}><h2>{stage}</h2>{s.items.filter(i => i.stage === stage).map(i => { const x = s.themes.find(t => t.id === i.themeId); return <article className="item" key={i.id}>
        <h3>{i.name}</h3><p>{i.problem}</p><dl><dt>Evidence</dt><dd>{x?.fb.length ?? 0} comment{x?.fb.length === 1 ? '' : 's'}</dd><dt>Priority</dt><dd>{x ? score(x) : 'Theme removed'}</dd><dt>Confidence</dt><dd>{x ? conf(x.confidence) : 'Unknown'}</dd></dl>
        <label>Expected outcome<textarea rows={2} value={i.outcome} onChange={e => patch(i.id, { outcome: e.target.value })} /></label>
        <label>Stage<select value={i.stage} onChange={e => move(i, e.target.value as Stage)}>{STAGES.map(v => <option key={v}>{v}</option>)}</select></label>
        <label>Status<select value={i.status} onChange={e => patch(i.id, { status: e.target.value })}>{STATUSES.map(v => <option key={v}>{v}</option>)}</select></label>
        <div className="row tight"><button onClick={() => setDeciding({ itemId: i.id })}>Record decision</button><button onClick={() => { setTracing(i.id); go('trace'); }}>Trace</button>
          {i.projectId && s.projects.some(p => p.id === i.projectId) ? <a className="btn" href={URLS.Planline + '/#overview/' + i.projectId}>Open in Planline</a> : <button onClick={() => plan(i)}>Start in Planline</button>}
          <button onClick={() => { if (confirm('Remove from the roadmap? Its decisions are removed too.')) update(d => { d.items = d.items.filter(y => y.id !== i.id); d.decisions = d.decisions.filter(y => y.itemId !== i.id); }); }}>Remove</button></div></article>; })}{!s.items.some(i => i.stage === stage) && <p className="small">Nothing here.</p>}</section>)}</div>}</>}

    {r.view === 'decisions' && <><div className="between"><div><h1>Decision log</h1><p className="sub">What was decided, what was not, and what that costs. Future you will ask.</p></div>{s.decisions.length > 0 && <button onClick={() => download('decision-log.md', s.decisions.map(d => `## ${d.what}\n${date(d.at)}\n\nWhy: ${d.why}\nAlternatives: ${d.alternatives}\nTrade-off: ${d.tradeoff}\nExpected: ${d.expected}\n`).join('\n'))}>Export</button>}</div>
      {!s.decisions.length ? <Empty title="No decisions recorded" text="Record one from any roadmap item. Moving an item into Now asks for it."><button className="primary" onClick={() => go('roadmap')}>Go to roadmap</button></Empty> : <ol className="log">{[...s.decisions].reverse().map(d => { const i = s.items.find(x => x.id === d.itemId), x = s.themes.find(t => t.id === i?.themeId); return <li key={d.id}><time>{date(d.at)}</time><div><h2>{d.what}</h2><dl>
        <dt>Why</dt><dd>{d.why}</dd><dt>Customer insight</dt><dd>{x ? `${x.name}: ${x.fb.length} comments` : 'Theme removed'}</dd><dt>Alternatives considered</dt><dd>{d.alternatives}</dd><dt>Trade-off accepted</dt><dd>{d.tradeoff}</dd><dt>Expected outcome</dt><dd>{d.expected}</dd></dl>
        <button onClick={() => { if (confirm('Delete this decision?')) update(st => { st.decisions = st.decisions.filter(y => y.id !== d.id); }); }}>Delete</button></div></li>; })}</ol>}</>}

    {r.view === 'trace' && (!s.items.length ? <Empty title="Nothing to trace yet" text="The trail appears once something is on the roadmap."><button className="primary" onClick={() => go('opportunities')}>See opportunities</button></Empty> : (() => {
      const i = s.items.find(x => x.id === tracing) ?? s.items[0], x = s.themes.find(t => t.id === i.themeId), ds = s.decisions.filter(d => d.itemId === i.id);
      return <><h1>From comment to decision</h1><label className="tracepick">Roadmap item<select value={i.id} onChange={e => setTracing(e.target.value)}>{s.items.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
        <ol className="chain"><li><b>Customer feedback</b>{x ? quotes(x).map(f => <p key={f.id}>“{f.text}”</p>) : <p>The theme was removed.</p>}</li><li><b>Theme</b><p>{x?.name}</p></li><li><b>Opportunity</b><p>{i.problem}</p></li><li><b>Prioritised feature</b><p>{i.name}. {x && reasoning(x)}</p></li><li><b>Roadmap decision</b><p>{i.stage}, {i.status}. {ds.length ? ds.at(-1)!.why : 'No reason recorded yet.'}</p></li></ol></>;
    })())}

    {deciding && <DecisionForm item={s.items.find(i => i.id === deciding.itemId)!} move={deciding.move} update={update} close={() => setDeciding(null)} />}
  </Shell>;
}

function DecisionForm({ item, move, update, close }: { item: Item; move?: Stage; update: Update; close: () => void }) {
  const [err, setErr] = useState('');
  const F = [['what', 'What was decided'], ['why', 'Why'], ['alternatives', 'Alternatives considered'], ['tradeoff', 'Trade-off accepted'], ['expected', 'Expected outcome']] as const;
  return <Modal title={move ? `Before moving to ${move}, say why` : 'Record a decision'} onClose={close}><form className="stack" onSubmit={e => {
    e.preventDefault(); const v = new FormData(e.currentTarget), x = Object.fromEntries(F.map(([k]) => [k, String(v.get(k)).trim()])) as Record<(typeof F)[number][0], string>;
    if (Object.values(x).some(a => a.length < 3)) return setErr('Fill in all five. A decision without alternatives or a trade-off is only a wish.');
    update(d => { d.decisions.push({ id: uid(), itemId: item.id, at: now(), ...x }); if (move) d.items.find(i => i.id === item.id)!.stage = move; note(d, 'Groundswell', `Decision recorded: ${x.what}`); }); toast('Decision recorded.'); close(); }}>
    {F.map(([k, label]) => <label key={k}>{label}<textarea name={k} aria-label={label} rows={2} defaultValue={k === 'what' ? `${move ? 'Do now: ' : ''}${item.name}` : k === 'expected' ? item.outcome : ''} /></label>)}
    {err && <p className="tag bad" role="alert">{err}</p>}<div className="row"><button className="primary">Save decision</button></div></form></Modal>;
}
export default Root;
