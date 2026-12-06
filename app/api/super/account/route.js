import { requireSuper, getSuper, changeSuper, verifyPassword, ADMIN_USERNAME_RE } from '@/lib/auth';
import { ok, fail, body, str } from '@/lib/api';
import { record } from '@/lib/audit';

// เปลี่ยนชื่อผู้ใช้ / รหัสผ่านซูเปอร์แอดมิน (บังคับทำตอนเข้าครั้งแรกด้วยบัญชีเริ่มต้น)
export async function POST(req) {
  const s = await requireSuper({ allowDefault: true });
  if (!s) return fail('ไม่มีสิทธิ์', 401);
  const b = await body(req);
  const acc = await getSuper();
  if (!verifyPassword(String(b.current || ''), acc.passwordHash)) return fail('รหัสผ่านปัจจุบันไม่ถูกต้อง');
  const username = str(b.username, 100);
  if (!ADMIN_USERNAME_RE.test(username)) return fail('ชื่อผู้ใช้ใช้ได้เฉพาะ A-Z a-z 0-9 . _ @ + - (3–100 ตัว)');
  if (username.toLowerCase() === 'admin') return fail('กรุณาตั้งชื่อผู้ใช้ใหม่ที่ไม่ใช่ admin');
  const pw = String(b.password || '');
  if (pw.length < 10 || pw.length > 200) return fail('รหัสผ่านใหม่ต้องยาว 10–200 ตัวอักษร');
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return fail('รหัสผ่านใหม่ต้องมีทั้งตัวอักษรและตัวเลข');
  if (pw.toLowerCase().includes('password') || pw === b.current) return fail('รหัสผ่านใหม่ง่ายเกินไป กรุณาตั้งใหม่');
  await changeSuper(username, pw);
  await record({ actor: { k: `super:${username.toLowerCase()}`, type: 'super', name: username, ref: username }, act: 'password', col: 'admins', title: 'ซูเปอร์แอดมิน',
    before: { username: acc.username }, after: { username } });
  return ok();
}
