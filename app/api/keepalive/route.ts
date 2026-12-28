import { rpc } from '@/lib/db';
export const dynamic = 'force-dynamic';
// a daily database call keeps the free project from pausing
export async function GET() { return Response.json({ ok: (await rpc('pf_get_share', { p_id: '00000000-0000-0000-0000-000000000000' })) === null }); }
