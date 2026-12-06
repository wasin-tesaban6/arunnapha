import { requireSuper } from '@/lib/auth';
import { ok, fail } from '@/lib/api';
import { overview } from '@/lib/superdata';

export const dynamic = 'force-dynamic';
export async function GET() {
  if (!(await requireSuper())) return fail('ไม่มีสิทธิ์', 401);
  return ok({ ok: true, ...(await overview()) });
}
