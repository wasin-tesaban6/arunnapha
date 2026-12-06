import { requireSuper } from '@/lib/auth';
import { ok, fail } from '@/lib/api';
import { actorList, actorDetail } from '@/lib/superdata';

export const dynamic = 'force-dynamic';
export async function GET(req) {
  if (!(await requireSuper())) return fail('ไม่มีสิทธิ์', 401);
  const key = new URL(req.url).searchParams.get('key');
  if (key) {
    const d = await actorDetail(key);
    return d ? ok({ ok: true, actor: d }) : fail('ไม่พบผู้ใช้', 404);
  }
  return ok({ ok: true, items: await actorList() });
}
