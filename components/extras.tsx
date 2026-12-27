'use client';
import { useState } from 'react';

export type Sample = { title: string; about: string };
export function Samples({ items, pick }: { items: Sample[]; pick: (i: number) => void }) {
  return <section className="samples"><h2>No document handy? Try a sample</h2>
    <div>{items.map((s, i) => <button key={s.title} onClick={() => pick(i)}><b>{s.title}</b><span>{s.about}</span><em>Use this sample</em></button>)}</div></section>;
}

export function Checklist({ items }: { items: [string, boolean][] }) {
  const n = items.filter(x => x[1]).length;
  return <div className="check" aria-live="polite"><b>{n === items.length ? 'You have tried it all' : `${n} of ${items.length} steps done`}</b>
    <div className="bar"><i style={{ width: `${n / items.length * 100}%` }} /></div>
    <ul>{items.map(([label, ok]) => <li key={label} className={ok ? 'ok' : ''}>{label}{ok && <span className="sr"> done</span>}</li>)}</ul></div>;
}

export function useCopy() {
  const [copied, set] = useState('');
  const copy = async (key: string, text: string) => {
    try { await navigator.clipboard.writeText(text); } catch {
      const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); document.execCommand('copy'); t.remove();
    }
    set(key); setTimeout(() => set(''), 2000);
  };
  return [copied, copy] as const;
}

export function download(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export const Empty = ({ title, text, children }: { title: string; text: string; children?: import('react').ReactNode }) => <div className="emptystate"><h2>{title}</h2><p>{text}</p>{children}</div>;
// quotes a CSV value and stops spreadsheet programs reading it as a formula
export const csvCell = (v: unknown) => `"${String(v).replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`;
