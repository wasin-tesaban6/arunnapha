import { requireAdmin } from '@/lib/auth';
import { ok, fail, body } from '@/lib/api';
import { getMaintenance, saveMaintenance } from '@/lib/maintenance';

export const dynamic = 'force-dynamic';
export async function GET() {
  if (!(await requireAdmin())) return fail('ไม่มีสิทธิ์', 401);
  return ok({ ok: true, maintenance: await getMaintenance() });
}
export async function POST(req) {
  const s = await requireAdmin();
  if (!s) return fail('ไม่มีสิทธิ์', 401);
  return ok({ ok: true, maintenance: await saveMaintenance(s, await body(req), `แอดมิน: ${s.name || ''}`) });
}
