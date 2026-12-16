// ระบบบันทึกกิจกรรม (Audit log) สำหรับ /superadmin
// - บันทึกทุกการเข้าสู่ระบบ / ออกจากระบบ / เพิ่ม-แก้-ลบ / อัปโหลด / ส่งฟอร์ม
// - เก็บ: ใคร, ทำอะไร, กับข้อมูลไหน, ข้อมูลก่อน-หลังแก้, IP, ตำแหน่งโดยประมาณ (จาก Vercel), อุปกรณ์/เบราว์เซอร์, เวลา
// - เก็บถาวร (ไม่ลบอัตโนมัติ) ใน Redis: log (ทั้งหมด), log:a:<ผู้ใช้> (รายคน), alerts (แจ้งเตือน), actors (สรุปรายคน)
// - การบันทึกล้มเหลวจะไม่ทำให้การใช้งานปกติล้ม
import crypto from 'crypto';
import { headers } from 'next/headers';
import { db, logs, counter, newId } from './db';

export const LOG_ALL = 'log';
export const LOG_ACTOR = (k) => `log:a:${k}`;
export const LOG_ALERTS = 'alerts';

export const ACTIONS = {
  login: 'เข้าสู่ระบบ',
  login_fail: 'เข้าสู่ระบบไม่สำเร็จ',
  logout: 'ออกจากระบบ',
  create: 'เพิ่มข้อมูล',
  update: 'แก้ไขข้อมูล',
  delete: 'ลบข้อมูล',
  upload: 'อัปโหลดไฟล์',
  settings: 'แก้ไขตั้งค่าเว็บไซต์',
  password: 'เปลี่ยนรหัสผ่าน',
  import: 'นำเข้าสมาชิก (CSV)',
  answer: 'ตอบคำถาม',
  profile: 'แก้ไขโปรไฟล์',
  submit: 'ส่งฟอร์ม',
  force_logout: 'บังคับออกจากระบบ',
  suspend: 'ระงับบัญชี',
  unsuspend: 'ยกเลิกการระงับบัญชี',
  export: 'ดาวน์โหลดประวัติ',
  open: 'เปิดหน้าจัดการ',
  maintenance: 'ปิด/เปิดเว็บชั่วคราว',
  mourning: 'โหมดไว้อาลัย',
};
export const ACTOR_TYPES = { system: 'ระบบอัตโนมัติ', super: 'ซูเปอร์แอดมิน', admin: 'แอดมิน', member: 'สมาชิกพรรค', public: 'ผู้เข้าชมทั่วไป', unknown: 'ไม่ทราบบัญชี' };
export const COL_LABELS = {
  members: 'สมาชิก', events: 'กิจกรรม/ปฏิทิน', questions: 'คำถาม', issues: 'เรื่องแจ้งปัญหา', market: 'ตลาดนัด',
  volunteer: 'จิตอาสาวิชาการ', opportunities: 'ศูนย์รวมผลงาน', settings: 'ตั้งค่าเว็บไซต์', admins: 'บัญชีแอดมิน', files: 'ไฟล์',
};

/* ---------- ข้อมูลคำขอ: IP / ตำแหน่ง / อุปกรณ์ ---------- */
export function parseUA(ua = '') {
  const u = String(ua);
  const type = /iPad|Tablet|SM-T|Tab(?!le)/i.test(u) || (/Android/i.test(u) && !/Mobile/i.test(u)) ? 'แท็บเล็ต'
    : /Mobi|iPhone|iPod|Android/i.test(u) ? 'มือถือ'
      : /bot|crawl|spider|curl|python|wget|node-fetch|axios|HeadlessChrome/i.test(u) ? 'บอท/โปรแกรม' : 'คอมพิวเตอร์';
  let os = 'ไม่ทราบ';
  let m;
  if ((m = /iPhone OS (\d+)/.exec(u)) || (m = /CPU OS (\d+)/.exec(u))) os = `iOS ${m[1]}`;
  else if ((m = /Android (\d+)/.exec(u))) os = `Android ${m[1]}`;
  else if (/Windows NT 10/.test(u)) os = 'Windows 10/11';
  else if (/Windows/.test(u)) os = 'Windows';
  else if (/CrOS/.test(u)) os = 'ChromeOS';
  else if (/Mac OS X/.test(u)) os = 'macOS';
  else if (/Linux/.test(u)) os = 'Linux';
  let browser = 'ไม่ทราบ';
  if (/Line\//i.test(u)) browser = 'LINE (ในแอป)';
  else if (/FBAN|FBAV/.test(u)) browser = 'Facebook (ในแอป)';
  else if (/Instagram/.test(u)) browser = 'Instagram (ในแอป)';
  else if (/TikTok|musical_ly/i.test(u)) browser = 'TikTok (ในแอป)';
  else if ((m = /Edg(?:A|iOS)?\/(\d+)/.exec(u))) browser = `Edge ${m[1]}`;
  else if ((m = /SamsungBrowser\/(\d+)/.exec(u))) browser = `Samsung Internet ${m[1]}`;
  else if ((m = /OPR\/(\d+)/.exec(u))) browser = `Opera ${m[1]}`;
  else if ((m = /(?:Firefox|FxiOS)\/(\d+)/.exec(u))) browser = `Firefox ${m[1]}`;
  else if ((m = /(?:Chrome|CriOS)\/(\d+)/.exec(u))) browser = `Chrome ${m[1]}`;
  else if ((m = /Version\/(\d+).*Safari/.exec(u))) browser = `Safari ${m[1]}`;
  else if (/curl|python|wget|node/i.test(u)) browser = u.split('/')[0].slice(0, 30);
  return { type, os, browser };
}
const devLabel = (d) => `${d.browser} · ${d.os} (${d.type})`;

let regionNames = null;
export function countryName(code) {
  if (!code) return '';
  try { regionNames ||= new Intl.DisplayNames(['th'], { type: 'region' }); return regionNames.of(code) || code; } catch { return code; }
}
const dec = (v) => { try { return decodeURIComponent(v || ''); } catch { return v || ''; } };
export const geoLabel = (g) => (g ? [g.city, g.country ? countryName(g.country) : ''].filter(Boolean).join(', ') : '') || 'ไม่ทราบตำแหน่ง';

async function reqInfo() {
  let h;
  try { h = await headers(); } catch { return { ip: '', geo: null, ua: '', dev: parseUA('') }; }
  const ip = (h.get('x-real-ip') || (h.get('x-forwarded-for') || '').split(',')[0] || '').trim().slice(0, 64);
  const country = h.get('x-vercel-ip-country') || '';
  const geo = country ? {
    country,
    region: h.get('x-vercel-ip-country-region') || '',
    city: dec(h.get('x-vercel-ip-city')),
    lat: h.get('x-vercel-ip-latitude') || '',
    lon: h.get('x-vercel-ip-longitude') || '',
  } : null;
  const ua = String(h.get('user-agent') || '').slice(0, 300);
  return { ip, geo, ua, dev: parseUA(ua) };
}

/* ---------- ผู้กระทำ (actor) ---------- */
// session → actor
export function actorOf(s) {
  if (!s) return { k: '', type: 'public', name: 'ผู้เข้าชมทั่วไป' };
  if (s.role === 'super') return { k: `super:${String(s.u).toLowerCase()}`, type: 'super', name: s.u, ref: s.u };
  if (s.role === 'admin') return { k: `admin:${s.aid}`, type: 'admin', name: s.name || 'แอดมิน', ref: s.aid, username: s.admin?.username };
  if (s.role === 'member') return { k: `member:${s.id}`, type: 'member', name: s.member?.name || s.name || 'สมาชิก', ref: s.id, username: s.member?.username };
  return { k: '', type: 'public', name: 'ผู้เข้าชมทั่วไป' };
}

/* ---------- ข้อมูลก่อน-หลังแก้ ---------- */
const SKIP = new Set(['updatedAt', 'createdAt', 'id', 'manageCode', 'timeline']);
function short(v) {
  if (v == null || v === '') return '';
  let s = typeof v === 'string' ? v : JSON.stringify(v);
  s = s.replace(/data:[a-z/+.-]+;base64,[A-Za-z0-9+/=]{20,}/g, '[ไฟล์ฝังในข้อมูล]');
  return s.length > 400 ? s.slice(0, 400) + '…' : s;
}
// ค่าว่างแบบต่าง ๆ (ไม่มี / '' / [] / {} / false) ถือว่าไม่ได้เปลี่ยน
const blank = (v) => v == null || v === '' || v === false || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
export function diff(before, after) {
  const b = before || {}, a = after || {};
  const out = [];
  for (const f of new Set([...Object.keys(b), ...Object.keys(a)])) {
    if (SKIP.has(f)) continue;
    if (f === 'passwordHash') {
      if ((b[f] || '') !== (a[f] || '')) out.push({ f: 'รหัสผ่าน', b: b[f] ? '••••••' : '', a: a[f] ? '•••••• (ตั้งใหม่)' : '(ลบ)' });
      continue;
    }
    const x = short(b[f]), y = short(a[f]);
    if (x !== y && !(blank(b[f]) && blank(a[f]))) out.push({ f, b: x, a: y });
    if (out.length >= 40) break;
  }
  return out;
}

/* ---------- สรุปรายผู้ใช้ ---------- */
const CAP = 40;
function bump(map, sig, extra, t) {
  const e = map[sig] || { first: t, n: 0, ...extra };
  e.n += 1; e.last = t;
  map[sig] = e;
  const keys = Object.keys(map);
  if (keys.length > CAP) {
    keys.sort((p, q) => map[p].last - map[q].last).slice(0, keys.length - CAP).forEach((k) => delete map[k]);
  }
}
async function updateActor(e) {
  const a = e.a;
  if (!a.k) return { newDevice: false };
  const cur = (await db.get('actors', a.k)) || {
    id: a.k, type: a.type, ref: a.ref, firstSeen: e.t, devices: {}, places: {}, counts: {},
  };
  cur.name = a.name; if (a.username) cur.username = a.username;
  cur.lastSeen = e.t; cur.lastIp = e.ip; cur.lastGeo = e.geo; cur.lastDevice = e.dev; cur.lastAct = e.act;
  cur.counts[e.act] = (cur.counts[e.act] || 0) + 1;
  const devSig = devLabel(e.dev);
  const hadDevices = Object.keys(cur.devices || {}).length;
  const newDevice = !(cur.devices || {})[devSig];
  if (e.act !== 'login_fail') {
    bump(cur.devices ||= {}, devSig, { label: devSig }, e.t);
    if (e.ip) bump(cur.places ||= {}, e.ip, { ip: e.ip, label: geoLabel(e.geo), geo: e.geo }, e.t);
  }
  await db.put('actors', cur);
  return { newDevice: newDevice && hadDevices > 0 };
}

/* ---------- แจ้งเตือนกิจกรรมน่าสงสัย ---------- */
async function alert(e, kind, text, level = 'warn') {
  const x = { id: newId('al'), t: Date.now(), kind, level, text, a: e.a, ip: e.ip, geo: e.geo, dev: e.dev, logId: e.id };
  await logs.push([[LOG_ALERTS, x]]);
}
async function detect(e, info) {
  const who = e.a.name || e.meta?.username || 'ไม่ทราบชื่อ';
  if (e.act === 'login_fail') {
    const n = await counter.incr(`sus:fail:${e.ip}`, 15 * 60);
    if (e.a.type === 'super' || e.meta?.target === 'super') await alert(e, 'super_fail', `มีคนพยายามเข้า /superadmin แต่รหัสผิด (ชื่อผู้ใช้ที่ใส่: ${e.meta?.username || '-'})`, 'danger');
    else if (n === 3) await alert(e, 'fail_many', `ใส่รหัสผ่านผิด 3 ครั้งภายใน 15 นาที จาก IP ${e.ip || '-'} (ล่าสุดใช้ชื่อผู้ใช้: ${e.meta?.username || '-'})`);
    else if (n === 8) await alert(e, 'fail_lock', `ใส่รหัสผ่านผิด 8 ครั้ง — IP ${e.ip || '-'} ถูกล็อก 15 นาที`, 'danger');
    if (e.meta?.reason === 'suspended') await alert(e, 'suspended_try', `บัญชีที่ถูกระงับ (${who}) พยายามเข้าสู่ระบบ`);
  }
  if (e.act === 'login') {
    if (e.geo?.country && e.geo.country !== 'TH') await alert(e, 'abroad', `${who} เข้าสู่ระบบจากต่างประเทศ: ${geoLabel(e.geo)}`, 'danger');
    if (info.newDevice) await alert(e, 'new_device', `${who} เข้าสู่ระบบจากอุปกรณ์ใหม่: ${devLabel(e.dev)}`, 'info');
    if (e.dev?.type === 'บอท/โปรแกรม') await alert(e, 'bot_login', `${who} เข้าสู่ระบบจากโปรแกรมอัตโนมัติ (${e.dev.browser})`, 'danger');
  }
  if (e.act === 'delete' && e.a.k) {
    const n = await counter.incr(`sus:del:${e.a.k}`, 10 * 60);
    if (n === 5) await alert(e, 'mass_delete', `${who} ลบข้อมูล 5 รายการภายใน 10 นาที`, 'danger');
  }
  if (e.act === 'upload' && e.a.type === 'public') {
    const n = await counter.incr(`sus:up:${e.ip}`, 10 * 60);
    if (n === 15) await alert(e, 'upload_burst', `มีการอัปโหลดไฟล์จากผู้เข้าชมทั่วไป 15 ครั้งใน 10 นาที (IP ${e.ip || '-'})`);
  }
}

/* ---------- บันทึก ---------- */
// record({ session | actor, act, col, rid, title, before, after, meta })
export async function record(x) {
  try {
    // เหตุการณ์ของระบบ (เช่น ปิด-เปิดเว็บตามเวลา) ไม่ผูกกับ IP/อุปกรณ์ของผู้เข้าชมที่บังเอิญเข้ามาตอนนั้น
    const info = x.system ? { ip: '', geo: null, ua: '', dev: { type: 'ระบบ', os: '-', browser: 'อัตโนมัติ' } } : await reqInfo();
    const a = x.actor || actorOf(x.session);
    const e = {
      id: newId('lg'), t: Date.now(), a, act: x.act, col: x.col || '', rid: x.rid || '', title: short(x.title || '').slice(0, 160),
      ip: info.ip, geo: info.geo, dev: info.dev, ua: info.ua,
    };
    if (x.before !== undefined || x.after !== undefined) {
      const d = diff(x.before, x.after);
      if (d.length) e.diff = d;
    }
    if (x.meta) e.meta = x.meta;
    const pairs = [[LOG_ALL, e]];
    if (a.k) pairs.push([LOG_ACTOR(a.k), e]);
    await logs.push(pairs);
    const r = await updateActor(e).catch((err) => { console.error('audit actor', err); return {}; });
    await detect(e, r).catch((err) => console.error('audit detect', err));
  } catch (err) {
    console.error('audit record failed', err?.message || err);
  }
}

/* ---------- ความปลอดภัยของบัญชี: บังคับออก / ระงับ ---------- */
let secCache = { t: 0, v: null };
export async function getSec(fresh = false) {
  if (!fresh && secCache.v && Date.now() - secCache.t < 3000) return secCache.v;
  const v = (await db.getDoc('sec')) || {};
  v.revoked ||= {}; v.suspended ||= {};
  secCache = { t: Date.now(), v };
  return v;
}
export async function saveSec(v) { await db.setDoc('sec', v); secCache = { t: Date.now(), v }; }

// แฮช IP สำหรับแสดงแบบย่อ (ไม่ใช้ในการบันทึกจริง)
export const shortHash = (s) => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 8);

// บันทึก "เปิดหน้าจัดการ" (ไม่เกิน 1 ครั้ง / 30 นาที / คน) — ให้เห็นการเข้าใช้งานแม้ไม่ได้ล็อกอินใหม่
export async function recordOpen(session, page) {
  const a = actorOf(session);
  if (!a.k) return;
  try { if ((await counter.incr(`open:${a.k}`, 30 * 60)) !== 1) return; } catch { return; }
  await record({ session, act: 'open', title: page });
}
