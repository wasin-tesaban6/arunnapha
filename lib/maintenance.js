// โหมด "ปิดเว็บชั่วคราว": หน้าเว็บสาธารณะยังเปิดดูได้ แต่มีหน้าต่างแจ้งเตือน + ข่าวสาร ทับไว้ และกดอะไรไม่ได้
// แอดมินและซูเปอร์แอดมินเปิด/ปิดเอง หรือตั้งเวลาปิด-เปิดอัตโนมัติ และแก้ข่าวสาร (ข้อความ/รูป) ได้
// หน้า /admin /scmember /superadmin ใช้งานได้ตามปกติ
//
// เก็บใน doc "maintenance": { on (ปิดด้วยมือ), title, message, images, schedule: [{id,start,end}], applied, updatedAt, updatedBy }
// สถานะจริง = ปิดด้วยมือ หรือ อยู่ในช่วงเวลาที่ตั้งไว้ (คำนวณทุกครั้งที่มีคนเข้าเว็บ ไม่ต้องใช้ cron)
import { db, counter, newId } from './db';
import { fail, imgs, refresh } from './api';
import { record } from './audit';

export const MAINT_DEFAULT = { on: false, title: 'เว็บไซต์ปิดปรับปรุงชั่วคราว', message: '', images: [], schedule: [] };
const MAX_WINDOWS = 20;

const thTime = (t) => new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(t));

// คำนวณสถานะจริง ณ เวลานี้
function effective(doc, now = Date.now()) {
  const schedule = (doc.schedule || []).filter((w) => w.end > now).sort((a, b) => a.start - b.start);
  const active = schedule.find((w) => w.start <= now && now < w.end) || null;
  const future = schedule.flatMap((w) => [w.start, w.end]).filter((t) => t > now);
  return {
    ...doc,
    schedule,
    manual: Boolean(doc.on),
    on: Boolean(doc.on) || Boolean(active),
    active,
    next: future.length ? Math.min(...future) : null, // เวลาที่สถานะจะเปลี่ยนครั้งถัดไป
  };
}

export async function getMaintenance() {
  let doc = {};
  try { doc = (await db.getDoc('maintenance')) || {}; } catch { /* ฐานข้อมูลขัดข้อง: ถือว่าเปิดเว็บ */ }
  return effective({ ...MAINT_DEFAULT, ...doc });
}

// เมื่อถึงเวลาปิด/เปิดตามกำหนด: ล้างแคชหน้าเว็บ + บันทึกประวัติ (ทำครั้งเดียวต่อการเปลี่ยนสถานะ)
export async function syncMaintenance() {
  try {
    const m = await getMaintenance();
    if (m.applied === undefined) { await db.setDoc('maintenance', { ...stripComputed(m), applied: m.on }); return m; }
    if (Boolean(m.applied) === m.on) return m;
    if ((await counter.incr(`maintsync:${m.on ? 1 : 0}:${m.active?.start || m.updatedAt || 0}`, 120)) !== 1) return m;
    const cur = await getMaintenance(); // อ่านใหม่ กันทับการแก้ไขที่เพิ่งเกิด
    await db.setDoc('maintenance', { ...stripComputed(cur), applied: cur.on });
    refresh();
    await record({
      system: true, actor: { k: '', type: 'system', name: 'ระบบอัตโนมัติ' }, act: 'maintenance', col: 'settings',
      title: cur.on ? `ปิดเว็บอัตโนมัติตามเวลา (ถึง ${cur.active ? thTime(cur.active.end) : '-'})` : 'เปิดเว็บอัตโนมัติตามเวลา',
    });
    return cur;
  } catch (e) {
    console.error('maintenance sync', e?.message || e);
    return null;
  }
}

// ใช้ใน API ที่บุคคลทั่วไปส่งข้อมูล: ถ้าปิดเว็บอยู่ → ปฏิเสธ
export async function closedFail() {
  return (await getMaintenance()).on ? fail('ขณะนี้เว็บไซต์ปิดชั่วคราว ยังไม่เปิดรับข้อมูล', 503) : null;
}

const stripComputed = ({ manual, active, next, ...doc }) => ({ ...doc, on: Boolean(manual) });

function cleanSchedule(list, now) {
  if (!Array.isArray(list)) return null;
  const out = [];
  for (const w of list.slice(0, 50)) {
    const start = Number(w?.start), end = Number(w?.end);
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
    if (end <= start || end <= now) continue; // ช่วงที่จบไปแล้ว → ตัดทิ้ง
    if (end - start > 366 * 864e5 || start > now + 2 * 366 * 864e5) continue;
    out.push({ id: typeof w.id === 'string' && /^[\w-]{1,40}$/.test(w.id) ? w.id : newId('mw'), start, end });
  }
  return out.sort((a, b) => a.start - b.start).slice(0, MAX_WINDOWS);
}

export async function saveMaintenance(session, b, by) {
  const now = Date.now();
  const prev = await getMaintenance();
  let schedule = cleanSchedule(b.schedule, now) ?? prev.schedule;
  // กด "เปิดเว็บตามปกติ" ระหว่างช่วงที่ตั้งเวลาปิดไว้ → ยกเลิกช่วงนั้น
  if (b.endActive) schedule = schedule.filter((w) => !(w.start <= now && now < w.end));
  const doc = {
    on: Boolean(b.on),
    title: String(b.title || '').trim().slice(0, 120) || MAINT_DEFAULT.title,
    message: String(b.message || '').replace(/\r/g, '').slice(0, 5000),
    images: imgs(b.images, 10),
    schedule,
    updatedAt: now,
    updatedBy: by,
  };
  const next = effective(doc, now);
  doc.applied = next.on;
  await db.setDoc('maintenance', doc);

  const what = prev.on !== next.on ? (next.on ? 'ปิดเว็บไซต์ชั่วคราว' : 'เปิดเว็บไซต์ตามปกติ')
    : JSON.stringify(prev.schedule.map((w) => [w.start, w.end])) !== JSON.stringify(next.schedule.map((w) => [w.start, w.end])) ? 'แก้ไขตารางปิด-เปิดอัตโนมัติ'
      : 'แก้ไขข่าวสารหน้าปิดเว็บ';
  const flat = (m) => ({
    สถานะ: m.manual ? 'ปิดเว็บ (ปิดเอง)' : m.on ? 'ปิดเว็บ (ตามเวลา)' : 'เปิดตามปกติ',
    หัวข้อ: m.title, ข้อความ: m.message, รูปภาพ: m.images,
    ตั้งเวลาปิดเปิด: m.schedule.map((w) => `${thTime(w.start)} → ${thTime(w.end)}`).join(' | '),
  });
  await record({ session, act: 'maintenance', col: 'settings', title: what, before: flat(prev), after: flat(next) });
  refresh();
  return next;
}
