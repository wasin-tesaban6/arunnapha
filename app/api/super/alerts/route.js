import { requireSuper } from '@/lib/auth';
import { db, logs } from '@/lib/db';
import { ok, fail } from '@/lib/api';
import { LOG_ALERTS } from '@/lib/audit';

export const dynamic = 'force-dynamic';
export async function GET(req) {
  if (!(await requireSuper())) return fail('ไม่มีสิทธิ์', 401);
  const cursor = Math.max(0, parseInt(new URL(req.url).searchParams.get('cursor') || '0', 10) || 0);
  const [items, seen, total] = await Promise.all([logs.range(LOG_ALERTS, cursor, cursor + 99), db.getDoc('alerts_seen'), logs.len(LOG_ALERTS)]);
  return ok({ ok: true, items, seenAt: Number(seen) || 0, total, next: cursor + items.length < total ? cursor + items.length : null });
}
// ทำเครื่องหมายว่าอ่านแล้ว
export async function POST() {
  if (!(await requireSuper())) return fail('ไม่มีสิทธิ์', 401);
  await db.setDoc('alerts_seen', Date.now());
  return ok();
}
