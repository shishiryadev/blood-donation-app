'use client';
import { ReactNode, useEffect, useState } from 'react';

// the open tab lives in the URL, so it can be linked to and survives reload
export function useView(views: string[]) {
  const slug = (v: string) => v.toLowerCase().replace(/ /g, '-');
  const read = () => views.find(v => '#' + slug(v) === location.hash) ?? views[0];
  const [view, set] = useState(read);
  useEffect(() => { const on = () => { if (location.hash !== '#main') set(read()); }; addEventListener('hashchange', on); return () => removeEventListener('hashchange', on); }, []);
  return [view, (v: string) => { set(v); location.hash = slug(v); }] as const;
}
export const Skip = () => <button className="skip" onClick={() => document.getElementById('main')?.focus()}>Skip to content</button>;
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const Note = ({ children }: { children: ReactNode }) => <p className="protonote">{children}</p>;

export function About({ users, rows, flow }: { users: string; rows: string[][]; flow: string[][] }) {
  return <div className="about">
    <h1>What changed in the rebuild</h1><p>{users}</p>
    <div className="scroll"><table><thead><tr><th>Area</th><th>Before</th><th>Now</th></tr></thead>
      <tbody>{rows.map(r => <tr key={r[0]}>{r.map(c => <td key={c}>{c}</td>)}</tr>)}</tbody></table></div>
    <h2>Architecture</h2>
    <dl>{flow.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
  </div>;
}
