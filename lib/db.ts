import 'server-only';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_PUBLISHABLE_KEY;

async function call(path: string, init?: RequestInit & { next?: { revalidate: number } }) {
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/rest/v1/${path}`, { ...init, headers: { apikey: key, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(5000) });
    return res.ok ? await res.json() : null;
  } catch { return null; }
}
export const select = <T,>(query: string, revalidate = 300) => call(query, { next: { revalidate } }) as Promise<T[] | null>;
export const rpc = <T,>(fn: string, args: object) => call(`rpc/${fn}`, { method: 'POST', body: JSON.stringify(args), cache: 'no-store' }) as Promise<T | null>;
