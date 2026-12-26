import { select } from '@/lib/db';
export const dynamic = 'force-dynamic';
// a daily read keeps the free database from pausing
export async function GET() { return Response.json({ ok: !!(await select('bl_donors?select=name&limit=1', 0)) }); }
