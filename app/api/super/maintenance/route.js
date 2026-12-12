import { requireSuper } from '@/lib/auth';
import { ok, fail, body } from '@/lib/api';
import { getMaintenance, saveMaintenance } from '@/lib/maintenance';

export const dynamic = 'force-dynamic';
export async function GET() {
  if (!(await requireSuper())) return fail('ไม่มีสิทธิ์', 401);
  return ok({ ok: true, maintenance: await getMaintenance() });
}
export async function POST(req) {
  const s = await requireSuper();
  if (!s) return fail('ไม่มีสิทธิ์', 401);
  return ok({ ok: true, maintenance: await saveMaintenance(s, await body(req), `ซูเปอร์แอดมิน: ${s.u}`) });
}
