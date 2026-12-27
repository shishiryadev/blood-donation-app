import { rpc } from '@/lib/db';
import { notFound } from 'next/navigation';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Shared roadmap, Groundswell', robots: { index: false } };

export default async function Share({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = /^[0-9a-f-]{36}$/.test(id) ? await rpc<{ themes?: { name: string; count: number; score: number }[] }>('pf_get_share', { p_id: id }) : null;
  if (!Array.isArray(data?.themes)) notFound();
  const themes = data.themes.slice(0, 30);
  return <main style={{ maxWidth: 900, margin: '0 auto', padding: 32, ['--h' as any]: 'Georgia, serif', ['--c' as any]: '#5b34b5', ['--soft' as any]: '#f2eefb' }}>
    <h1 className="page">Roadmap</h1><p className="sub">Shared from Groundswell. Themes are ordered by priority score.</p>
    <div className="lanes">{['Now', 'Next', 'Later'].map((l, k) => <section key={l}><h2>{l}</h2>{themes.filter((_, i) => (i < 2 ? 0 : i < 4 ? 1 : 2) === k).map((t, i) => <div className="item" key={i}><b>{String(t.name)}</b><span>Score {Number(t.score)}, from {Number(t.count)} comments</span></div>)}</section>)}</div>
  </main>;
}
