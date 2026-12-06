import { requireSuper } from '@/lib/auth';
import { ok, fail, body, str } from '@/lib/api';
import { record, getSec, saveSec } from '@/lib/audit';
import { actorList } from '@/lib/superdata';

// บังคับออกจากระบบ / ระงับบัญชี / ยกเลิกระงับ — ใช้ได้กับบัญชีแอดมินและสมาชิกพรรค
export async function POST(req) {
  const s = await requireSuper();
  if (!s) return fail('ไม่มีสิทธิ์', 401);
  const b = await body(req);
  const key = str(b.key, 80);
  const op = b.op;
  if (!['force_logout', 'suspend', 'unsuspend'].includes(op)) return fail('คำสั่งไม่ถูกต้อง');
  const row = (await actorList()).find((r) => r.k === key && r.exists && (r.type === 'admin' || r.type === 'member'));
  if (!row) return fail('ไม่พบบัญชีนี้', 404);
  const sec = await getSec(true);
  const reason = str(b.reason, 300);
  if (op === 'force_logout') sec.revoked[key] = Date.now();
  if (op === 'suspend') { sec.suspended[key] = { at: Date.now(), by: s.u, reason }; sec.revoked[key] = Date.now(); }
  if (op === 'unsuspend') delete sec.suspended[key];
  await saveSec(sec);
  await record({ session: s, act: op, col: row.type === 'admin' ? 'admins' : 'members', rid: key, title: `${row.name}${row.username ? ` (${row.username})` : ''}`, meta: reason ? { form: `เหตุผล: ${reason}` } : undefined });
  return ok();
}
