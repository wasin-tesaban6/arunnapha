import { clearSuper, requireSuper } from '@/lib/auth';
import { ok } from '@/lib/api';
import { record } from '@/lib/audit';

export async function POST() {
  const s = await requireSuper({ allowDefault: true });
  if (s) await record({ session: s, act: 'logout' });
  await clearSuper();
  return ok();
}
