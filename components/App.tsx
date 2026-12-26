'use client';
import { useEffect, useState } from 'react';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import { About, Note, Skip, useView, calm } from './shared';
import Radar from './bits/Radar';
import RubberSegment from './bits/RubberSegment';
import StatusMark from './bits/StatusMark';
import ElectricBorder from './bits/ElectricBorder';
import MagicRings from './bits/MagicRings';
import ClickSpark from './bits/ClickSpark';
import Counter from './bits/Counter';
import './bloodlink.css';
import { message as template } from '../lib/request';
import type { Donor } from '../lib/donors';

// Red cell compatibility: recipient -> donor types that can give
const CAN: Record<string, string[]> = { 'O-': ['O-'], 'O+': ['O+', 'O-'], 'A-': ['A-', 'O-'], 'A+': ['A+', 'A-', 'O+', 'O-'], 'B-': ['B-', 'O-'], 'B+': ['B+', 'B-', 'O+', 'O-'], 'AB-': ['AB-', 'A-', 'B-', 'O-'], 'AB+': ['AB+', 'AB-', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-'] };
const RINGS = [5, 10, 15];
type Status = 'running' | 'done' | 'failed';

export default function App({ donors: DONORS }: { donors: Donor[] }) {
  const [request, setRequest] = useState('');
  const [reading, setReading] = useState(false);
  const [draft, setDraft] = useState<{ type: string; text: string } | null>(null);
  const [note, setNote] = useState('');
  const [view, setView] = useView(['Dispatch', 'Drives', 'What changes']);
  const [type, setType] = useState('B+');
  const [units, setUnits] = useState(2);
  const [wave, setWave] = useState(0);
  const [asked, setAsked] = useState<Record<string, Status>>({});
  const match = DONORS.filter(d => CAN[type].includes(d.type) && !d.resting);
  const inRing = (w: number) => match.filter(d => d.km <= RINGS[w] && !asked[d.name]).sort((a, b) => a.km - b.km).slice(0, 4);
  const next = inRing(Math.min(wave, 2));
  const confirmed = DONORS.filter(d => asked[d.name] === 'done').length;
  const waiting = Object.values(asked).includes('running');
  const covered = confirmed >= units;
  const reset = () => { setWave(0); setAsked({}); };

  // simulated replies arrive one by one
  useEffect(() => {
    const d = DONORS.find(x => asked[x.name] === 'running');
    if (!d) return;
    const t = setTimeout(() => setAsked(a => ({ ...a, [d.name]: d.yes ? 'done' : 'failed' })), 900);
    return () => clearTimeout(t);
  }, [asked]);

  const send = () => {
    setAsked(a => ({ ...a, ...Object.fromEntries(next.map(d => [d.name, 'running' as Status])) }));
    setWave(w => w + 1);
  };
  const read = async () => {
    if (!request.trim()) return;
    setReading(true); setNote('');
    try {
      const res = await fetch('/api/intake', { method: 'POST', body: JSON.stringify({ text: request }) });
      if (!res.ok) throw new Error();
      const r = await res.json();
      if (r.type) { setType(r.type); setDraft({ type: r.type, text: r.message }); }
      if (r.units) setUnits(Math.min(3, r.units));
      setNote(!r.type ? (r.clash ? 'The request mentions more than one blood type. Confirm with the ward and choose below.' : 'No blood type found. Choose it below.')
        : `${r.mode === 'ai' ? `Read by ${r.model}` : 'Read without AI'}. Check type and units before sending.${r.units > 3 ? ' This console handles 3 units at a time.' : ''}`);
    } catch { setNote('The request could not be read. Choose type and units below.'); }
    setReading(false);
  };
  const ring = RINGS[Math.min(Math.max(wave - 1, 0), 2)];

  const seg = { size: 'sm' as const, trackColor: '#eef0f3', thumbColor: '#b0102a', textColor: '#23262f', activeTextColor: '#ffffff' };

  return <>
    <Skip /><header><strong translate="no">BloodLink</strong>
      <RubberSegment {...seg} items={['Dispatch', 'Drives', 'What changes']} value={view} onChange={(v: any) => setView(String(v))} equalSlots={false} aria-label="Sections" />
      <span>City Care Hospital, Andheri (sample)</span></header>
    <main id="main" tabIndex={-1}><section className="console" hidden={view !== 'Dispatch'}>
      <ElectricBorder className="urgent" theme="light" color="#d0142f" borderRadius={22} active={!covered && view === 'Dispatch'} chaos={waiting ? 0.55 : 0.22} speed={waiting ? 1.6 : 0.7} glow={0.22} arcs={waiting ? 1 : 0} interactive={false}><aside>
        <div className="type">{type}</div>
        <h1 aria-label={covered ? 'Request covered' : `${units - confirmed} unit${units - confirmed > 1 ? 's' : ''} still needed`}>{covered ? 'Request covered' : <span aria-hidden="true" className="need"><Counter value={units - confirmed} fontSize={40} textColor="#b0102a" fontWeight={700} /> unit{units - confirmed > 1 ? 's' : ''} still needed</span>}</h1>
        <div className="bags" role="img" aria-label={`${Math.min(confirmed, units)} of ${units} units confirmed`}>{Array.from({ length: units }, (_, i) =>
          <svg key={i} viewBox="0 0 60 92" className={i < confirmed ? 'full' : ''}><path className="tube" d="M22 2v10M38 2v10" /><rect className="shell" x="5" y="12" width="50" height="70" rx="14" /><rect className="blood" x="9" y="16" width="42" height="62" rx="10" /><path className="tube" d="M30 82v8" /></svg>)}</div>
        {confirmed > units && <p className="fine">{confirmed - units} extra donor can stand by as backup.</p>}
        {!wave && <div className="intake"><textarea rows={2} maxLength={500} value={request} onChange={e => setRequest(e.target.value)} aria-label="Request from the ward" placeholder="Paste the ward's request, e.g. need 2 units B positive for surgery today" />
          <button onClick={read} disabled={reading || !request.trim()}>{reading ? 'Reading…' : 'Read request'}</button></div>}
        {note && <p className="fine" role="status">{note}</p>}
        <label>Blood type</label><RubberSegment {...seg} items={Object.keys(CAN)} value={type} onChange={(v: any) => { setType(String(v)); }} disabled={wave > 0} aria-label="Blood type needed" />
        {wave > 0 && !covered && <p className="fine">Blood type is locked once donors are asked. <button onClick={reset}>Cancel request</button></p>}
        <label>Units</label><RubberSegment {...seg} items={['1', '2', '3']} value={String(units)} onChange={(v: any) => { setUnits(Number(v)); }} aria-label="Units needed" />
        {covered ? <><p className="msg">No further donors will be asked.</p><button className="go" onClick={reset}>Start a new request</button></>
          : <><p className="msg">“{draft?.type === type ? draft.text : template(type)}”</p>
            <ClickSpark sparkColor="#b0102a" sparkCount={20} sparkRadius={80} sparkSize={14} ring><button className="go" disabled={waiting || !next.length} onClick={send}>{waiting ? 'Waiting for replies…' : next.length ? `Send to ${next.length} donors (wave ${wave + 1})` : 'No more donors in range'}</button></ClickSpark>
            {!waiting && !next.length && <p className="fine">Call partner blood banks, or <button onClick={reset}>start over</button>.</p>}</>}
      </aside></ElectricBorder>
      <div className="map">
        <div className="radar">
          <div className="radar-bg" aria-hidden="true"><Radar color="#d8475e" lightMode targets={0} clutter={0} grain={0} speed={0.6} paused={!waiting || calm()} mouseInteraction={false} intro={false} scale={1} spokeCount={8} ringCount={3} /></div>
          {covered && view === 'Dispatch' && <div className="covered-rings" aria-hidden="true"><MagicRings theme="light" color="#146c43" colorTwo="#4cc38a" ringCount={5} speed={0.8} baseRadius={0.12} radiusStep={0.09} followMouse={false} clickBurst={false} /></div>}
          <svg className="links" viewBox="0 0 100 100" aria-hidden="true">{match.filter(d => asked[d.name]).map(d => <path key={d.name} className={asked[d.name]} pathLength={1} d={`M50 50 Q${50 + Math.cos(d.angle - 25) * Math.sqrt(d.km / 15) * 26} ${50 + Math.sin(d.angle - 25) * Math.sqrt(d.km / 15) * 26} ${50 + Math.cos(d.angle) * Math.sqrt(d.km / 15) * 45} ${50 + Math.sin(d.angle) * Math.sqrt(d.km / 15) * 45}`} />)}</svg>
          <div className="reach" style={{ width: `${Math.sqrt(ring / 15) * 90}%`, height: `${Math.sqrt(ring / 15) * 90}%` }} />
          {match.map(d => <span key={d.name} title={`${d.name}, ${d.type}, ${d.km} km`} className={'dot ' + (asked[d.name] || '')}
            style={{ left: `${50 + Math.cos(d.angle) * Math.sqrt(d.km / 15) * 45}%`, top: `${50 + Math.sin(d.angle) * Math.sqrt(d.km / 15) * 45}%` }}>{asked[d.name] && <em>{d.name}</em>}</span>)}
          <span className="hub">✚</span>
        </div>
        <p className="fine">{match.length} compatible, rested donors within 15 km. {wave ? `Asking within ${ring} km.` : 'No one contacted yet.'}</p>
      </div>
      <div className="log" aria-live="polite">
        <h2>Replies</h2><p className="fine">Donors and replies are simulated. No messages are sent.</p>
        {!Object.keys(asked).length && <p className="fine">Replies appear here after you send the first wave.</p>}
        {DONORS.filter(d => asked[d.name]).sort((a, b) => Object.keys(asked).indexOf(b.name) - Object.keys(asked).indexOf(a.name)).map(d => <div className="reply" key={d.name}>
          <StatusMark status={asked[d.name]} label={`${d.name}, ${d.type}`} strike={false} /><span>{d.km} km, {asked[d.name] === 'done' ? 'coming' : asked[d.name] === 'failed' ? 'not today' : 'asked'}</span></div>)}
        <p className="fine">Matching is for red cells. Blood bank staff confirm medical fitness before donation.</p>
      </div>
    </section>
    <section className="page" hidden={view !== 'Drives'}><h1>Where the next drive should go</h1><p>Requests against available donors over 60 days. Sample figures.</p>
    <div className="areas">{([['Thane', 31, 10], ['Andheri', 44, 29], ['Dadar', 22, 20], ['Powai', 18, 25]] as const).map(([a, need, have]) => <div className="area" key={a}>
      <b>{a}</b><div><div className="bar"><i style={{ width: `${need / 44 * 100}%` }} /></div><div className="bar have"><i style={{ width: `${have / 44 * 100}%` }} /></div></div>
      <span className={'tag ' + (need > have ? 'warn' : 'ok')}>{need > have ? `Short by ${need - have}` : 'Covered'}</span></div>)}
      <p className="muted">Upper bar: units requested. Lower bar: donors available. Thane has the largest gap.</p></div>
    </section>
    <section className="page" hidden={view !== 'What changes'}><About users="Users: blood bank coordinators who need donors quickly, and donors who should be asked only when they can help."
      rows={[['Product', 'Separate donor, request and drive forms', 'Live dispatch console'], ['Stand-out', 'Broadcast alert to everyone', 'Wave dispatch that widens only when needed'], ['Matching', 'Exact type and distance', 'Compatibility and rest-period rules'], ['Privacy', 'Phone numbers listed without sign-in', 'No phone numbers stored or shown'], ['Reliability', 'Blood type menu shows code', 'Typed, tested screens']]}
      flow={[['Web app', 'Next.js on Vercel'], ['Donors', 'Supabase Postgres'], ['Matching', 'Fixed rules, no AI decides eligibility'], ['AI help', 'Reads requests, drafts alerts, via OpenRouter'], ['Next', 'Sign-in and real SMS']]} /></section>
    <div className="foot"><Note>Demo only, not for medical use. Request text goes to a third-party AI model, so do not include patient details.</Note></div></main>
  </>;
}
