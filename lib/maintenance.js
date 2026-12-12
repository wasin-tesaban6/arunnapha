// โหมด "ปิดเว็บชั่วคราว": หน้าเว็บสาธารณะยังเปิดดูได้ แต่มีหน้าต่างแจ้งเตือน + ข่าวสาร ทับไว้ และกดอะไรไม่ได้
// แอดมินและซูเปอร์แอดมินเปิด/ปิด และแก้ข่าวสาร (ข้อความ/รูป) ได้ — หน้า /admin /scmember /superadmin ใช้งานได้ตามปกติ
import { db } from './db';
import { fail, imgs, refresh } from './api';
import { record } from './audit';

export const MAINT_DEFAULT = { on: false, title: 'เว็บไซต์ปิดปรับปรุงชั่วคราว', message: '', images: [] };

export async function getMaintenance() {
  try { return { ...MAINT_DEFAULT, ...((await db.getDoc('maintenance')) || {}) }; } catch { return { ...MAINT_DEFAULT }; }
}

// ใช้ใน API ที่บุคคลทั่วไปส่งข้อมูล: ถ้าปิดเว็บอยู่ → ปฏิเสธ
export async function closedFail() {
  return (await getMaintenance()).on ? fail('ขณะนี้เว็บไซต์ปิดชั่วคราว ยังไม่เปิดรับข้อมูล', 503) : null;
}

export async function saveMaintenance(session, b, by) {
  const prev = await getMaintenance();
  const next = {
    on: Boolean(b.on),
    title: String(b.title || '').trim().slice(0, 120) || MAINT_DEFAULT.title,
    message: String(b.message || '').replace(/\r/g, '').slice(0, 5000),
    images: imgs(b.images, 10),
    updatedAt: Date.now(),
    updatedBy: by,
  };
  await db.setDoc('maintenance', next);
  const what = prev.on === next.on ? 'แก้ไขข่าวสารหน้าปิดเว็บ' : next.on ? 'ปิดเว็บไซต์ชั่วคราว' : 'เปิดเว็บไซต์ตามปกติ';
  const flat = (m) => ({ สถานะ: m.on ? 'ปิดเว็บชั่วคราว' : 'เปิดตามปกติ', หัวข้อ: m.title, ข้อความ: m.message, รูปภาพ: m.images });
  await record({ session, act: 'maintenance', col: 'settings', title: what, before: flat(prev), after: flat(next) });
  refresh();
  return next;
}
