// โหมดไว้อาลัย: ลดสีหน้าเว็บลง (ปรับระดับได้) + ริบบิ้นดำมุมซ้ายบน + ป๊อปอัปภาพ (น้อมส่งเสด็จสู่สวรรคาลัย)
// ตั้งค่าได้ที่ /admin → โหมดไว้อาลัย  (มีผลเฉพาะหน้าเว็บสาธารณะ)
import { db } from './db';
import { img, refresh } from './api';
import { record } from './audit';

export const MOURN_DEFAULT = {
  on: false,
  grayscale: true,
  level: 60, // ลดสีลงกี่ % (ไม่ใช่ขาวดำทั้งหมด)
  ribbon: true,
  popup: true,
  image: '',
  message: '',
  button: 'ปิดหน้านี้',
};

export async function getMourning() {
  try { return { ...MOURN_DEFAULT, ...((await db.getDoc('mourning')) || {}) }; } catch { return { ...MOURN_DEFAULT }; }
}

export async function saveMourning(session, b) {
  const prev = await getMourning();
  const next = {
    on: Boolean(b.on),
    grayscale: b.grayscale !== false,
    level: Math.min(100, Math.max(10, Math.round(Number(b.level) || MOURN_DEFAULT.level))),
    ribbon: b.ribbon !== false,
    popup: b.popup !== false,
    image: img(b.image, 900),
    message: String(b.message || '').replace(/\r/g, '').slice(0, 1000),
    button: String(b.button || '').trim().slice(0, 40) || MOURN_DEFAULT.button,
    updatedAt: Date.now(),
  };
  await db.setDoc('mourning', next);
  const yes = (v) => (v ? 'เปิด' : 'ปิด');
  const flat = (m) => ({
    โหมดไว้อาลัย: yes(m.on), ลดสีหน้าเว็บ: m.grayscale ? `${m.level ?? MOURN_DEFAULT.level}%` : 'ปิด', ริบบิ้นดำ: yes(m.ribbon), ป๊อปอัป: yes(m.popup),
    รูปป๊อปอัป: m.image, ข้อความ: m.message, ปุ่ม: m.button,
  });
  const what = prev.on !== next.on ? (next.on ? 'เปิดโหมดไว้อาลัย' : 'ปิดโหมดไว้อาลัย') : 'แก้ไขโหมดไว้อาลัย';
  await record({ session, act: 'mourning', col: 'settings', title: what, before: flat(prev), after: flat(next) });
  refresh();
  return next;
}
