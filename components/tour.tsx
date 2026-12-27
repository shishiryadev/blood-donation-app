'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export type Stop = { tab: string; title: string; text: string };

export function Tour({ stops, go, close }: { stops: Stop[]; go: (t: string) => void; close: () => void }) {
  const [i, setI] = useState(0);
  const [box, setBox] = useState<DOMRect | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const stop = stops[i], last = i === stops.length - 1;
  const find = () => document.querySelector<HTMLElement>(stop.tab ? `[data-tour="${stop.tab}"]` : '.help');
  useLayoutEffect(() => {
    if (stop.tab) go(stop.tab);
    const place = () => setBox(find()?.getBoundingClientRect() ?? null);
    find()?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); place();
    addEventListener('resize', place); addEventListener('scroll', place, true);
    return () => { removeEventListener('resize', place); removeEventListener('scroll', place, true); };
  }, [i]);
  useEffect(() => { card.current?.focus(); }, [i, box === null]);
  if (!box) return null;
  const width = Math.min(320, innerWidth - 24);
  const left = Math.max(12, Math.min(box.left, innerWidth - width - 12));
  return <div className="tour" onKeyDown={e => e.key === 'Escape' && close()}>
    <div className="spot" style={{ top: box.top - 6, left: box.left - 6, width: box.width + 12, height: box.height + 12 }} />
    <div className="tip" role="dialog" aria-modal="true" aria-labelledby="tiph" tabIndex={-1} ref={card} style={{ top: box.bottom + 16, left, width }}>
      <h2 id="tiph">{stop.title}</h2><p>{stop.text}</p>
      <div className="row"><span>{i + 1} of {stops.length}</span>
        <button onClick={close}>{last ? 'Close' : 'Skip tour'}</button>
        {i > 0 && <button onClick={() => setI(i - 1)}>Back</button>}
        <button className="primary" onClick={() => last ? close() : setI(i + 1)}>{last ? 'Finish' : 'Next'}</button></div>
    </div>
  </div>;
}
