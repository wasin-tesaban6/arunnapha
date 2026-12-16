// ดึง/กรอง/สรุปประวัติการใช้งาน สำหรับ /superadmin
import { db, logs } from './db';
import { getAdmins } from './auth';
import { LOG_ALL, LOG_ACTOR, LOG_ALERTS, ACTIONS, ACTOR_TYPES, COL_LABELS, getSec, geoLabel } from './audit';

export const bkkDay = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date(t));
// วันที่ไทย (YYYY-MM-DD) → ช่วงเวลา ms
const dayStart = (d) => Date.parse(`${d}T00:00:00+07:00`);

const CHANGE = new Set(['create', 'update', 'delete', 'settings', 'import', 'answer', 'profile', 'password', 'maintenance', 'mourning']);

export function parseFilter(sp) {
  const g = (k) => String(sp.get(k) || '').trim();
  const from = /^\d{4}-\d{2}-\d{2}$/.test(g('from')) ? dayStart(g('from')) : 0;
  const to = /^\d{4}-\d{2}-\d{2}$/.test(g('to')) ? dayStart(g('to')) + 864e5 : 0;
  return {
    key: g('key').slice(0, 80), type: g('type'), act: g('act'), col: g('col'), q: g('q').toLowerCase().slice(0, 100), from, to,
    group: g('group'), // changes | logins | uploads | public
  };
}
function match(e, f) {
  if (f.to && e.t >= f.to) return false;
  if (f.type && e.a?.type !== f.type) return false;
  if (f.act && e.act !== f.act) return false;
  if (f.col && e.col !== f.col) return false;
  if (f.group === 'changes' && !CHANGE.has(e.act)) return false;
  if (f.group === 'logins' && !['login', 'login_fail', 'logout', 'open'].includes(e.act)) return false;
  if (f.group === 'uploads' && e.act !== 'upload') return false;
  if (f.q) {
    const hay = [e.a?.name, e.a?.username, e.title, e.ip, e.meta?.username, e.meta?.form, e.dev?.browser, e.dev?.os, e.geo?.city, e.rid]
      .filter(Boolean).join(' ').toLowerCase();
    if (!hay.includes(f.q)) return false;
  }
  return true;
}

// สแกนรายการจากใหม่ → เก่า
export async function scan(f, { cursor = 0, limit = 100, maxScan = 5000, chunk = 500 } = {}) {
  const key = f.key ? LOG_ACTOR(f.key) : LOG_ALL;
  const out = [];
  let i = cursor, scanned = 0, done = false;
  while (out.length < limit && scanned < maxScan) {
    const part = await logs.range(key, i, i + chunk - 1);
    let stop = false;
    for (const e of part) {
      if (f.from && e.t < f.from) { done = true; stop = true; break; }
      i += 1; scanned += 1;
      if (match(e, f)) { out.push(e); if (out.length >= limit) { stop = true; break; } }
    }
    if (stop) break;
    if (part.length < chunk) { done = true; break; }
  }
  return { items: out, next: done ? null : i, scanned };
}

export async function overview() {
  const now = Date.now();
  const since = now - 14 * 864e5;
  const days = {};
  for (let d = 13; d >= 0; d -= 1) days[bkkDay(now - d * 864e5)] = { login: 0, login_fail: 0, change: 0, upload: 0, submit: 0, users: new Set() };
  const recent = [];
  const top = {};
  let i = 0;
  outer: while (i < 20000) {
    const part = await logs.range(LOG_ALL, i, i + 499);
    if (!part.length) break;
    for (const e of part) {
      i += 1;
      if (e.t < since) break outer;
      if (recent.length < 15) recent.push(e);
      const d = days[bkkDay(e.t)];
      if (!d) continue;
      if (e.act === 'login') d.login += 1;
      else if (e.act === 'login_fail') d.login_fail += 1;
      else if (e.act === 'upload') d.upload += 1;
      else if (e.act === 'submit') d.submit += 1;
      else if (CHANGE.has(e.act)) d.change += 1;
      if (e.a?.k && e.act !== 'login_fail') {
        d.users.add(e.a.k);
        const t = (top[e.a.k] ||= { k: e.a.k, name: e.a.name, type: e.a.type, n: 0 });
        t.n += 1;
      }
    }
    if (part.length < 500) break;
  }
  const [total, alerts, seen, sec, admins, members] = await Promise.all([
    logs.len(LOG_ALL), logs.range(LOG_ALERTS, 0, 199), db.getDoc('alerts_seen'), getSec(true), getAdmins(), db.list('members'),
  ]);
  return {
    total,
    days: Object.entries(days).map(([day, v]) => ({ day, ...v, users: v.users.size })),
    recent,
    top: Object.values(top).sort((a, b) => b.n - a.n).slice(0, 8),
    unread: alerts.filter((a) => a.t > (Number(seen) || 0)).length,
    latestAlerts: alerts.slice(0, 5),
    accounts: { admins: admins.length, members: members.filter((m) => m.username).length, suspended: Object.keys(sec.suspended).length },
  };
}

// รายชื่อผู้ใช้ทั้งหมด (บัญชีจริง + ที่เคยมีประวัติ)
export async function actorList() {
  const [records, admins, members, sec] = await Promise.all([db.list('actors'), getAdmins(), db.list('members'), getSec(true)]);
  const map = new Map(records.map((r) => [r.id, r]));
  const rows = [];
  const push = (k, type, name, username, exists, extra = {}) => {
    const r = map.get(k) || {};
    map.delete(k);
    rows.push({
      k, type, name: name || r.name || '-', username: username || r.username || '', exists,
      suspended: sec.suspended[k] || null, revokedAt: sec.revoked[k] || null,
      firstSeen: r.firstSeen || null, lastSeen: r.lastSeen || null, lastIp: r.lastIp || '', lastPlace: r.lastGeo ? geoLabel(r.lastGeo) : '',
      lastDevice: r.lastDevice || null, lastAct: r.lastAct || '', counts: r.counts || {}, ...extra,
    });
  };
  for (const a of admins) push(`admin:${a.id}`, 'admin', a.name || a.username, a.username, true);
  for (const m of members) if (m.username) push(`member:${m.id}`, 'member', m.name, m.username, true, { position: m.position || '', active: m.active !== false });
  for (const r of map.values()) push(r.id, r.type, r.name, r.username, r.type === 'super');
  return rows;
}

export async function actorDetail(k) {
  const rows = await actorList();
  const row = rows.find((r) => r.k === k);
  if (!row) return null;
  const rec = (await db.get('actors', k)) || {};
  const sortBy = (o) => Object.values(o || {}).sort((a, b) => b.last - a.last);
  return { ...row, devices: sortBy(rec.devices), places: sortBy(rec.places), logCount: await logs.len(LOG_ACTOR(k)) };
}

// แปลงเป็นข้อความอ่านง่าย (ใช้ทั้ง CSV และหน้าเว็บ)
export function describe(e) {
  return {
    time: new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(e.t)),
    who: e.a?.name || '-',
    whoType: ACTOR_TYPES[e.a?.type] || e.a?.type || '-',
    username: e.a?.username || e.meta?.username || '',
    action: ACTIONS[e.act] || e.act,
    section: COL_LABELS[e.col] || e.col || '',
    title: e.title || '',
    ip: e.ip || '',
    place: geoLabel(e.geo),
    device: e.dev ? `${e.dev.browser} · ${e.dev.os} (${e.dev.type})` : '',
    detail: [
      e.meta?.form, e.meta?.reason && { wrong_password: 'รหัสผ่านผิด', no_user: 'ไม่พบชื่อผู้ใช้', suspended: 'บัญชีถูกระงับ', locked: 'ถูกล็อกชั่วคราว' }[e.meta.reason],
      e.meta?.url, e.meta?.size ? `${Math.round(e.meta.size / 1024)} KB` : '',
      ...(e.diff || []).map((d) => `${d.f}: "${d.b}" → "${d.a}"`),
    ].filter(Boolean).join(' | '),
  };
}
