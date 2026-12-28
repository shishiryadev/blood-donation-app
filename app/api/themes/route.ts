import { askJson, guard } from '@/lib/server';
export const maxDuration = 60;
const GROUPS: [string, RegExp, number, number][] = [['Sign-in and accounts', /log ?in|sign ?in|password|otp|account/i, 4, 2], ['Speed and reliability', /slow|crash|lag|load|error|freez/i, 5, 4], ['Payments and invoices', /pay|invoice|refund|bill|charg/i, 4, 3], ['Search and navigation', /search|find|filter|menu|navigat/i, 3, 3], ['Notifications', /notif|email|alert|remind/i, 3, 1], ['Order tracking', /track|order|deliver|status/i, 5, 2]];
const level = (n: any) => Math.min(5, Math.max(1, Math.round(Number(n)) || 3));

export async function POST(req: Request) {
  const g = await guard(req, 'groundswell', 60000);
  if (g.error) return g.error;
  const comments: string[] = (Array.isArray(g.body.comments) ? g.body.comments : []).slice(0, 150).map((c: any) => String(c).slice(0, 300));
  const existing: string[] = (Array.isArray(g.body.existing) ? g.body.existing : []).slice(0, 20).map((c: any) => String(c).slice(0, 60));
  if (!comments.length) return Response.json({ error: 'Add some comments first.' }, { status: 400 });
  const ai = g.ai ? await askJson(`You are a product manager grouping customer feedback into at most 8 themes. JSON shape: {"themes":[{"name": short theme name, "items": [comment numbers], "impact": 1-5, "effort": 1-5}]}. Put every comment number in exactly one theme.${existing.length ? ' Reuse these theme names where they fit: ' + JSON.stringify(existing) : ''}`,
    comments.map((c, i) => `${i}. ${c}`).join('\n')) : null;
  const left = new Set(comments.map((_, i) => i));
  const themes = new Map<string, { name: string; items: number[]; impact: number; effort: number }>();
  const add = (name: string, i: number, impact: number, effort: number) => {
    const t = themes.get(name) ?? { name, items: [], impact, effort }; t.items.push(i); themes.set(name, t); left.delete(i);
  };
  for (const t of Array.isArray(ai?.data?.themes) ? ai!.data.themes.slice(0, 10) : [])
    for (const i of Array.isArray(t?.items) ? t.items : []) if (left.has(i) && t.name) add(String(t.name).slice(0, 60), i, level(t.impact), level(t.effort));
  const used = themes.size > 0;
  for (const i of [...left]) {
    const found = used ? undefined : GROUPS.find(x => x[1].test(comments[i]));
    add(found?.[0] ?? 'Everything else', i, found?.[2] ?? 2, found?.[3] ?? 3);
  }
  return Response.json({ themes: [...themes.values()], mode: used ? 'ai' : 'local', model: used ? ai!.model : undefined });
}
