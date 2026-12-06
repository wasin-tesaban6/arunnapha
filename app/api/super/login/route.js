import { loginSuper } from '@/lib/auth';
import { counter } from '@/lib/db';
import { ok, fail, body, clientIp, str } from '@/lib/api';
import { record } from '@/lib/audit';

export const dynamic = 'force-dynamic';
// เข้มกว่าแอดมินปกติ: ผิด 5 ครั้ง / 15 นาที / IP → ล็อก 15 นาที
const MAX_FAIL = 5;
const LOCKED = 'พยายามเข้าสู่ระบบผิดหลายครั้ง ระบบล็อกชั่วคราว 15 นาที';

export async function POST(req) {
  const { username, password } = await body(req);
  const u = str(username, 100);
  if (!u || !password || String(password).length > 200) return fail('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', 401);
  const key = `superfail:${clientIp(req)}`;
  try { if ((await counter.peek(key)) >= MAX_FAIL) return fail(LOCKED, 429); } catch { /* ignore */ }
  const res = await loginSuper(u, password);
  if (res.ok) {
    await counter.reset(key).catch(() => {});
    await record({ actor: { k: `super:${u.toLowerCase()}`, type: 'super', name: u, ref: u }, act: 'login', meta: { target: 'super' } });
    return ok({ ok: true, mustChange: res.mustChange });
  }
  await record({ actor: { k: '', type: 'unknown', name: u }, act: 'login_fail', meta: { target: 'super', username: u, reason: 'wrong_password' } });
  try { if ((await counter.incr(key, 15 * 60)) >= MAX_FAIL) return fail(LOCKED, 429); } catch { /* ignore */ }
  return fail('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', 401);
}
