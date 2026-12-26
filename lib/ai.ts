import 'server-only';
import { createHash } from 'node:crypto';
import { rpc } from './db';

const MODEL = process.env.OPENROUTER_MODEL || 'openrouter/free';

/** Per-visitor and whole-app caps, so one visitor cannot drain the key. */
export async function allowed(req: Request, app: string) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  const who = createHash('sha256').update(app + ip).digest('hex').slice(0, 24);
  const mine = await rpc<boolean>('hit_limit', { p_bucket: `${app}:${who}`, p_max: 8, p_window_secs: 60 });
  if (mine === false) return false;
  return (await rpc<boolean>('hit_limit', { p_bucket: `${app}:all`, p_max: 300, p_window_secs: 86400 })) !== false;
}

/** Ask the model for one JSON object. Returns null on any failure so callers can fall back. */
export async function askJson(system: string, user: string): Promise<{ data: any; model: string } | null> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: MODEL, temperature: 0.1, max_tokens: 2000, messages: [{ role: 'system', content: system + ' Reply with one JSON object and nothing else.' }, { role: 'user', content: user }] }),
      signal: AbortSignal.timeout(25000),
      cache: 'no-store',
    });
    if (!res.ok) { console.error('openrouter', res.status); return null; }
    const body = await res.json();
    const text: string = body.choices?.[0]?.message?.content ?? '';
    return { data: JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)), model: String(body.model ?? MODEL) };
  } catch (e) {
    console.error('openrouter', e instanceof Error ? e.message : e);
    return null;
  }
}

export async function body(req: Request): Promise<any> {
  const text = await req.text();
  if (text.length > 6000) return {};
  try { return JSON.parse(text); } catch { return {}; }
}
