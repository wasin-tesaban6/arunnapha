import { requireAdmin } from '@/lib/auth';
import { ok, fail, body } from '@/lib/api';
import { getMourning, saveMourning } from '@/lib/mourning';

export const dynamic = 'force-dynamic';
export async function GET() {
  if (!(await requireAdmin())) return fail('ไม่มีสิทธิ์', 401);
  return ok({ ok: true, mourning: await getMourning() });
}
export async function POST(req) {
  const s = await requireAdmin();
  if (!s) return fail('ไม่มีสิทธิ์', 401);
  return ok({ ok: true, mourning: await saveMourning(s, await body(req)) });
}
