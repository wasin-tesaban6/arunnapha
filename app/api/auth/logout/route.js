import { clearSession, getSession } from '@/lib/auth';
import { ok } from '@/lib/api';
import { record } from '@/lib/audit';

export async function POST() {
  const s = await getSession();
  if (s) await record({ session: s, act: 'logout' });
  await clearSession();
  return ok();
}
