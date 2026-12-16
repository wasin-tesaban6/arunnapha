'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '../Icon';
import { api } from '@/lib/client';
import { Modal, Toaster, toast, useForm, useSubmit, Loading } from '../portal/ui';
import MaintenanceEditor from '../MaintenanceEditor';

/* ---------- ป้ายกำกับ ---------- */
const ACTIONS = {
  login: 'เข้าสู่ระบบ', login_fail: 'เข้าสู่ระบบไม่สำเร็จ', logout: 'ออกจากระบบ', open: 'เปิดหน้าจัดการ',
  create: 'เพิ่มข้อมูล', update: 'แก้ไขข้อมูล', delete: 'ลบข้อมูล', upload: 'อัปโหลดไฟล์', settings: 'แก้ไขตั้งค่าเว็บไซต์',
  password: 'เปลี่ยนรหัสผ่าน', import: 'นำเข้าสมาชิก (CSV)', answer: 'ตอบคำถาม', profile: 'แก้ไขโปรไฟล์', submit: 'ส่งฟอร์ม',
  maintenance: 'ปิด/เปิดเว็บชั่วคราว', mourning: 'โหมดไว้อาลัย', force_logout: 'บังคับออกจากระบบ', suspend: 'ระงับบัญชี', unsuspend: 'ยกเลิกการระงับบัญชี', export: 'ดาวน์โหลดประวัติ',
};
const ACT_COLOR = {
  login: '#16a34a', open: '#0ea5e9', logout: '#64748b', login_fail: '#dc2626', create: '#1f86e8', update: '#7c3aed', delete: '#dc2626',
  upload: '#0891b2', settings: '#7c3aed', password: '#b45309', import: '#1f86e8', answer: '#0d9488', profile: '#7c3aed', submit: '#ea580c',
  maintenance: '#b45309', mourning: '#111111', force_logout: '#b91c1c', suspend: '#b91c1c', unsuspend: '#16a34a', export: '#475569',
};
const TYPES = { system: 'ระบบอัตโนมัติ', super: 'ซูเปอร์แอดมิน', admin: 'แอดมิน', member: 'สมาชิกพรรค', public: 'ผู้เข้าชมทั่วไป', unknown: 'ไม่ทราบบัญชี' };
const TYPE_STYLE = {
  system: { background: '#fef3c7', color: '#92400e' }, super: { background: '#1e1b4b', color: '#fff' }, admin: { background: '#0b3477', color: '#fff' }, member: { background: '#e3f0ff', color: '#0b3477' },
  public: { background: '#fff3d6', color: '#8a5a00' }, unknown: { background: '#fee2e2', color: '#991b1b' },
};
const COLS = {
  members: 'สมาชิก', events: 'กิจกรรม/ปฏิทิน', questions: 'คำถาม', issues: 'เรื่องแจ้งปัญหา', market: 'ตลาดนัด',
  volunteer: 'จิตอาสาวิชาการ', opportunities: 'ศูนย์รวมผลงาน', settings: 'ตั้งค่าเว็บไซต์', admins: 'บัญชีแอดมิน', files: 'ไฟล์',
};
const REASONS = { wrong_password: 'รหัสผ่านผิด', no_user: 'ไม่พบชื่อผู้ใช้', suspended: 'บัญชีถูกระงับ', locked: 'ถูกล็อกชั่วคราว' };
const LEVEL = { danger: ['#fee2e2', '#991b1b', 'สำคัญมาก'], warn: ['#fff3d6', '#8a5a00', 'ควรตรวจสอบ'], info: ['#e3f0ff', '#0b3477', 'แจ้งให้ทราบ'] };

const fmt = (t) => (t ? new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(t)) : '-');
const ago = (t) => {
  if (!t) return 'ไม่เคย';
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'เมื่อสักครู่';
  if (s < 3600) return `${Math.floor(s / 60)} นาทีที่แล้ว`;
  if (s < 86400) return `${Math.floor(s / 3600)} ชั่วโมงที่แล้ว`;
  return `${Math.floor(s / 86400)} วันที่แล้ว`;
};
const geo = (g) => (g ? [g.city, g.country ? regionName(g.country) : ''].filter(Boolean).join(', ') : '') || 'ไม่ทราบตำแหน่ง';
let rn = null;
const regionName = (c) => { try { rn ||= new Intl.DisplayNames(['th'], { type: 'region' }); return rn.of(c); } catch { return c; } };
const dev = (d) => (d ? `${d.browser} · ${d.os} (${d.type})` : '-');
const n = (v) => Number(v || 0).toLocaleString('th-TH');

function TypeBadge({ type }) {
  return <span className="badge" style={{ ...TYPE_STYLE[type], fontSize: 15, padding: '1px 10px' }}>{TYPES[type] || type}</span>;
}
function ActBadge({ act }) {
  return <span className="badge" style={{ background: `${ACT_COLOR[act] || '#64748b'}1a`, color: ACT_COLOR[act] || '#334155', fontSize: 15, padding: '1px 10px' }}>{ACTIONS[act] || act}</span>;
}

/* ---------- เข้าสู่ระบบ / เปลี่ยนรหัสครั้งแรก ---------- */
export function SuperLogin() {
  const [f, set] = useForm({ username: '', password: '' });
  const { busy, err, onSubmit } = useSubmit(async () => { await api('/api/super/login', f); window.location.reload(); });
  return (
    <div className="login-wrap" style={{ background: 'linear-gradient(160deg,#0b1a3a,#1e1b4b)' }}>
      <form className="card login-card form" onSubmit={onSubmit}>
        <div style={{ fontSize: 46 }}>🛡️</div>
        <div><h2 style={{ fontSize: 34, margin: 0 }}>Super Admin</h2><div className="muted small">ภาพรวม ประวัติการใช้งาน และความปลอดภัยของระบบ</div></div>
        <label className="f" style={{ textAlign: 'left' }}>ชื่อผู้ใช้<input className="input" value={f.username} onChange={set('username')} autoComplete="username" required autoFocus /></label>
        <label className="f" style={{ textAlign: 'left' }}>รหัสผ่าน<input className="input" type="password" value={f.password} onChange={set('password')} autoComplete="current-password" required /></label>
        {err ? <div className="alert err">{err}</div> : null}
        <button className="btn block" disabled={busy}><Icon name="lock" size={20} /> {busy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}</button>
        <div className="xs muted">ทุกการเข้าสู่ระบบ (รวมถึงที่ไม่สำเร็จ) จะถูกบันทึก</div>
      </form>
    </div>
  );
}

function AccountForm({ first }) {
  const [f, set] = useForm({ current: '', username: '', password: '', confirm: '' });
  const { busy, err, onSubmit } = useSubmit(async () => {
    if (f.password !== f.confirm) throw new Error('รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน');
    await api('/api/super/account', f);
    if (first) window.location.reload(); else toast('บันทึกเรียบร้อย ✓');
  });
  return (
    <form className="card pad form" onSubmit={onSubmit} style={{ maxWidth: 560 }}>
      <h3 style={{ margin: 0 }}>{first ? 'ตั้งชื่อผู้ใช้และรหัสผ่านใหม่' : 'เปลี่ยนชื่อผู้ใช้ / รหัสผ่าน'}</h3>
      {first ? <div className="alert warn small">กำลังใช้บัญชีเริ่มต้น <b>admin / password</b> ซึ่งใครก็เดาได้ — ต้องตั้งใหม่ก่อนจึงจะดูข้อมูลได้</div> : null}
      <label className="f">รหัสผ่านปัจจุบัน<input className="input" type="password" value={f.current} onChange={set('current')} autoComplete="current-password" required /></label>
      <label className="f">ชื่อผู้ใช้ใหม่<input className="input" value={f.username} onChange={set('username')} autoComplete="username" required /></label>
      <label className="f">รหัสผ่านใหม่ <span className="hint">อย่างน้อย 10 ตัว มีทั้งตัวอักษรและตัวเลข</span><input className="input" type="password" value={f.password} onChange={set('password')} autoComplete="new-password" required /></label>
      <label className="f">ยืนยันรหัสผ่านใหม่<input className="input" type="password" value={f.confirm} onChange={set('confirm')} autoComplete="new-password" required /></label>
      {err ? <div className="alert err">{err}</div> : null}
      <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" disabled={busy}>{busy ? 'กำลังบันทึก...' : 'บันทึก'}</button></div>
    </form>
  );
}
export function SuperFirstChange() {
  return (
    <div className="login-wrap" style={{ background: 'linear-gradient(160deg,#0b1a3a,#1e1b4b)' }}>
      <div style={{ width: 'min(560px, 100%)' }}><AccountForm first /></div>
    </div>
  );
}

/* ---------- แถวประวัติ ---------- */
function LogRow({ e, onUser }) {
  const [open, setOpen] = useState(false);
  const reason = e.meta?.reason ? REASONS[e.meta.reason] : '';
  return (
    <div className="sa-row" data-open={open || undefined}>
      <button type="button" className="sa-row-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="sa-time">{fmt(e.t)}</span>
        <span className="sa-who">
          <TypeBadge type={e.a?.type} /> <b>{e.a?.name || '-'}</b>
          {e.a?.username ? <span className="muted xs"> ({e.a.username})</span> : null}
        </span>
        <span className="sa-what">
          <ActBadge act={e.act} /> {e.col ? <span className="muted small">{COLS[e.col] || e.col}</span> : null}
          {e.title ? <span className="small"> · {e.title}</span> : null}
          {reason ? <span className="small" style={{ color: '#b91c1c' }}> · {reason}</span> : null}
          {e.meta?.form ? <span className="small muted"> · {e.meta.form}</span> : null}
        </span>
        <span className="sa-where xs muted">{dev(e.dev)}<br />{geo(e.geo)} · {e.ip || '-'}</span>
      </button>
      {open ? (
        <div className="sa-row-body">
          <div className="sa-kv">
            <div><span>เวลา</span>{fmt(e.t)}</div>
            <div><span>ผู้ใช้</span>{e.a?.name || '-'} {e.a?.username ? `(${e.a.username})` : ''} · {TYPES[e.a?.type]}
              {e.a?.k && onUser ? <button type="button" className="btn sm ghost" style={{ marginLeft: 8 }} onClick={() => onUser(e.a.k)}>ดูข้อมูลผู้ใช้</button> : null}</div>
            <div><span>การกระทำ</span>{ACTIONS[e.act] || e.act}{e.col ? ` · ${COLS[e.col] || e.col}` : ''}{e.rid ? ` · รหัส ${e.rid}` : ''}</div>
            {e.meta?.username && e.act === 'login_fail' ? <div><span>ชื่อผู้ใช้ที่ใส่</span>{e.meta.username}</div> : null}
            <div><span>IP</span>{e.ip || '-'}</div>
            <div><span>ตำแหน่งโดยประมาณ</span>{geo(e.geo)}{e.geo?.lat ? <> · <a href={`https://www.google.com/maps?q=${e.geo.lat},${e.geo.lon}`} target="_blank" rel="noopener noreferrer">ดูแผนที่</a></> : null}</div>
            <div><span>อุปกรณ์</span>{dev(e.dev)}</div>
            {e.ua ? <div><span>User-Agent</span><code className="xs">{e.ua}</code></div> : null}
            {e.meta?.url ? <div><span>ไฟล์</span><a href={e.meta.url} target="_blank" rel="noopener noreferrer">{e.meta.url}</a>{e.meta.size ? ` · ${Math.round(e.meta.size / 1024)} KB` : ''}</div> : null}
            {e.meta?.kind && !e.meta?.url ? <div><span>ไฟล์</span>{e.meta.kind} {e.meta.size ? `· ${Math.round(e.meta.size / 1024)} KB` : ''} (เก็บในฐานข้อมูล)</div> : null}
            {e.meta?.rows ? <div><span>รายการที่นำเข้า</span><div className="xs">{e.meta.rows.join(' · ')}</div></div> : null}
          </div>
          {e.meta?.url && /\.(webp|png|jpe?g|gif)$/i.test(e.meta.url) ? <img src={e.meta.url} alt="" className="sa-thumb" loading="lazy" /> : null}
          {e.diff?.length ? (
            <div className="sa-diff">
              <div className="sa-diff-h"><b>ช่อง</b><b>ก่อนแก้</b><b>หลังแก้</b></div>
              {e.diff.map((d, i) => (
                <div key={i} className="sa-diff-r"><span className="small"><b>{d.f}</b></span><span className="sa-b">{d.b || <i className="muted">(ว่าง)</i>}</span><span className="sa-a">{d.a || <i className="muted">(ว่าง)</i>}</span></div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/* ---------- ประวัติ + ตัวกรอง ---------- */
function LogView({ fixedKey, onUser, compact }) {
  const [f, set, setF] = useForm({ type: '', group: '', act: '', q: '', from: '', to: '' });
  const [applied, setApplied] = useState(f);
  const [items, setItems] = useState(null);
  const [next, setNext] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const qs = useMemo(() => {
    const p = new URLSearchParams();
    if (fixedKey) p.set('key', fixedKey);
    for (const [k, v] of Object.entries(applied)) if (v) p.set(k, v);
    return p;
  }, [applied, fixedKey]);
  const load = useCallback(async (cursor = 0) => {
    setBusy(true); setErr('');
    try {
      const p = new URLSearchParams(qs); p.set('cursor', cursor); p.set('limit', '100');
      const r = await api(`/api/super/logs?${p}`);
      setItems((old) => (cursor ? [...(old || []), ...r.items] : r.items));
      setNext(r.next);
    } catch (x) { setErr(x.message); if (!cursor) setItems([]); }
    setBusy(false);
  }, [qs]);
  useEffect(() => { load(0); }, [load]);
  const csv = `/api/super/logs?${new URLSearchParams([...qs, ['format', 'csv']])}`;

  return (
    <div className="stack">
      <form className="card pad sa-filter" onSubmit={(e) => { e.preventDefault(); setApplied({ ...f }); }}>
        {!fixedKey ? (
          <label className="f">ผู้ใช้
            <select className="select" value={f.type} onChange={set('type')}>
              <option value="">ทุกประเภท</option>{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        ) : null}
        <label className="f">หมวด
          <select className="select" value={f.group} onChange={set('group')}>
            <option value="">ทั้งหมด</option><option value="logins">การเข้า-ออกระบบ</option><option value="changes">การแก้ไขข้อมูล</option><option value="uploads">การอัปโหลด</option>
          </select>
        </label>
        <label className="f">การกระทำ
          <select className="select" value={f.act} onChange={set('act')}>
            <option value="">ทั้งหมด</option>{Object.entries(ACTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="f">ค้นหา<input className="input" value={f.q} onChange={set('q')} placeholder="ชื่อ, IP, รายการ, เมือง…" /></label>
        <label className="f">ตั้งแต่<input className="input" type="date" value={f.from} onChange={set('from')} /></label>
        <label className="f">ถึง<input className="input" type="date" value={f.to} onChange={set('to')} /></label>
        <div className="row" style={{ gap: 8, gridColumn: '1 / -1', justifyContent: 'flex-end' }}>
          <button className="btn"><Icon name="search" size={18} /> กรอง</button>
          <button type="button" className="btn ghost" onClick={() => { const e = { type: '', group: '', act: '', q: '', from: '', to: '' }; setF(e); setApplied(e); }}>ล้าง</button>
          <a className="btn ghost" href={csv}><Icon name="down" size={18} /> CSV</a>
        </div>
      </form>
      {err ? <div className="alert err">{err}</div> : null}
      {items == null ? <Loading /> : (
        <div className={`card sa-list ${compact ? 'compact' : ''}`}>
          {items.length ? items.map((e) => <LogRow key={e.id} e={e} onUser={onUser} />) : <div className="muted pad">ไม่พบประวัติตามเงื่อนไข</div>}
        </div>
      )}
      {next != null ? <div className="center"><button className="btn ghost" disabled={busy} onClick={() => load(next)}>{busy ? 'กำลังโหลด…' : 'โหลดเพิ่ม'}</button></div> : null}
    </div>
  );
}

/* ---------- ภาพรวม ---------- */
function Dash({ data, go, onUser }) {
  if (!data) return <Loading />;
  const today = data.days[data.days.length - 1] || {};
  const sum = (k) => data.days.reduce((a, d) => a + d[k], 0);
  const max = Math.max(1, ...data.days.map((d) => d.login + d.change + d.upload + d.submit + d.login_fail));
  return (
    <div className="stack">
      <div className="top"><div><h2 style={{ margin: 0 }}>ภาพรวมระบบ</h2><div className="muted">ข้อมูล 14 วันล่าสุด · เวลาประเทศไทย</div></div></div>
      {data.unread ? (
        <div className="alert err row between"><span><b>🔔 มีแจ้งเตือนใหม่ {data.unread} รายการ</b> — {data.latestAlerts[0]?.text}</span><button className="btn sm" onClick={() => go('alerts')}>ดูแจ้งเตือน</button></div>
      ) : null}
      <div className="grid kpis">
        {[
          ['ผู้ใช้งานวันนี้', today.users, 'users'], ['เข้าสู่ระบบวันนี้', today.login, 'logs'], ['เข้าไม่สำเร็จวันนี้', today.login_fail, 'logs'],
          ['แก้ไขข้อมูล (14 วัน)', sum('change'), 'logs'], ['อัปโหลด (14 วัน)', sum('upload'), 'logs'], ['ฟอร์มจากคนทั่วไป (14 วัน)', sum('submit'), 'logs'],
          ['บัญชีแอดมิน', data.accounts.admins, 'users'], ['บัญชีสมาชิก', data.accounts.members, 'users'], ['บัญชีที่ถูกระงับ', data.accounts.suspended, 'users'],
          ['ประวัติทั้งหมด', data.total, 'logs'],
        ].map(([l, v, k]) => (
          <button key={l} className="card hover kpi" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => go(k)}>
            <div className="v">{n(v)}</div><div className="l">{l}</div>
          </button>
        ))}
      </div>
      <div className="card pad">
        <h3 style={{ fontSize: 26 }}>กิจกรรมรายวัน</h3>
        <div className="sa-legend small">
          {[['#16a34a', 'เข้าสู่ระบบ'], ['#7c3aed', 'แก้ไขข้อมูล'], ['#0891b2', 'อัปโหลด'], ['#ea580c', 'ฟอร์มคนทั่วไป'], ['#dc2626', 'เข้าไม่สำเร็จ']].map(([c, t]) => <span key={t}><i style={{ background: c }} />{t}</span>)}
        </div>
        <div className="sa-chart" role="img" aria-label="กราฟกิจกรรมรายวัน 14 วันล่าสุด">
          {data.days.map((d) => (
            <div key={d.day} className="sa-bar" title={`${d.day}\nเข้าสู่ระบบ ${d.login} · แก้ไข ${d.change} · อัปโหลด ${d.upload} · ฟอร์ม ${d.submit} · เข้าไม่สำเร็จ ${d.login_fail} · ผู้ใช้ ${d.users} คน`}>
              <div className="sa-stack">
                {[['login_fail', '#dc2626'], ['submit', '#ea580c'], ['upload', '#0891b2'], ['change', '#7c3aed'], ['login', '#16a34a']].map(([k, c]) => (
                  d[k] ? <span key={k} style={{ height: `${(d[k] / max) * 100}%`, background: c }} /> : null
                ))}
              </div>
              <div className="xs muted">{d.day.slice(8)}/{d.day.slice(5, 7)}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
        <div className="card pad">
          <h3 style={{ fontSize: 24 }}>ใช้งานมากที่สุด (14 วัน)</h3>
          {data.top.length ? data.top.map((t) => (
            <button key={t.k} type="button" className="sa-line" onClick={() => onUser(t.k)}>
              <span><TypeBadge type={t.type} /> {t.name}</span><b>{n(t.n)}</b>
            </button>
          )) : <div className="muted">ยังไม่มีข้อมูล</div>}
        </div>
        <div className="card pad">
          <h3 style={{ fontSize: 24 }}>แจ้งเตือนล่าสุด</h3>
          {data.latestAlerts.length ? data.latestAlerts.map((a) => (
            <div key={a.id} className="sa-line"><span className="small"><span className="badge" style={{ background: LEVEL[a.level]?.[0], color: LEVEL[a.level]?.[1], fontSize: 13 }}>{LEVEL[a.level]?.[2]}</span> {a.text}</span><span className="xs muted">{ago(a.t)}</span></div>
          )) : <div className="muted">ยังไม่มีแจ้งเตือน</div>}
        </div>
      </div>
      <div className="card pad">
        <div className="row between"><h3 style={{ fontSize: 24, margin: 0 }}>กิจกรรมล่าสุด</h3><button className="btn sm ghost" onClick={() => go('logs')}>ดูทั้งหมด</button></div>
        <div className="sa-list compact" style={{ marginTop: 10 }}>{data.recent.length ? data.recent.map((e) => <LogRow key={e.id} e={e} onUser={onUser} />) : <div className="muted">ยังไม่มีประวัติ</div>}</div>
      </div>
    </div>
  );
}

/* ---------- ผู้ใช้ ---------- */
function Users({ onUser }) {
  const [items, setItems] = useState(null);
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  useEffect(() => { api('/api/super/actors').then((r) => setItems(r.items)).catch((x) => { alert(x.message); setItems([]); }); }, []);
  if (!items) return <Loading />;
  const rows = items
    .filter((r) => (!type || r.type === type) && (!q || `${r.name} ${r.username} ${r.lastIp} ${r.lastPlace}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0));
  return (
    <div className="stack">
      <div className="top"><div><h2 style={{ margin: 0 }}>ผู้ใช้ทั้งหมด</h2><div className="muted">แอดมินและสมาชิกพรรคที่มีบัญชี · คลิกเพื่อดูข้อมูลเชิงลึก</div></div></div>
      <div className="card pad sa-filter">
        <label className="f">ค้นหา<input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ชื่อ, ชื่อผู้ใช้, IP, เมือง…" /></label>
        <label className="f">ประเภท
          <select className="select" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">ทั้งหมด</option><option value="admin">แอดมิน</option><option value="member">สมาชิกพรรค</option><option value="super">ซูเปอร์แอดมิน</option>
          </select>
        </label>
      </div>
      <div className="card sa-table-wrap">
        <table className="sa-table">
          <thead><tr><th>ผู้ใช้</th><th>สถานะ</th><th>ใช้งานล่าสุด</th><th>อุปกรณ์ล่าสุด</th><th>ตำแหน่ง / IP ล่าสุด</th><th>เข้าระบบ</th><th>แก้ไข</th><th>อัปโหลด</th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const c = r.counts || {};
              const changes = ['create', 'update', 'delete', 'settings', 'import', 'answer', 'profile', 'password'].reduce((a, k) => a + (c[k] || 0), 0);
              return (
                <tr key={r.k} onClick={() => onUser(r.k)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onUser(r.k)}>
                  <td><TypeBadge type={r.type} /> <b>{r.name}</b>{r.username ? <div className="xs muted">{r.username}</div> : null}</td>
                  <td>{r.suspended ? <span className="badge" style={{ background: '#fee2e2', color: '#991b1b' }}>ระงับอยู่</span> : !r.exists && r.type !== 'super' ? <span className="badge" style={{ background: '#f1f5f9', color: '#475569' }}>ถูกลบแล้ว</span> : <span className="badge" style={{ background: '#dcfce7', color: '#166534' }}>ปกติ</span>}</td>
                  <td>{ago(r.lastSeen)}<div className="xs muted">{r.lastAct ? ACTIONS[r.lastAct] : ''}</div></td>
                  <td className="small">{dev(r.lastDevice)}</td>
                  <td className="small">{r.lastPlace || '-'}<div className="xs muted">{r.lastIp}</div></td>
                  <td>{n(c.login)}{c.login_fail ? <div className="xs" style={{ color: '#b91c1c' }}>ผิด {n(c.login_fail)}</div> : null}</td>
                  <td>{n(changes)}</td>
                  <td>{n(c.upload)}</td>
                </tr>
              );
            })}
            {!rows.length ? <tr><td colSpan={8} className="muted">ไม่พบผู้ใช้</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function UserDetail({ k, onBack, onUser }) {
  const [d, setD] = useState(null);
  const [ask, setAsk] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api(`/api/super/actors?key=${encodeURIComponent(k)}`).then((r) => setD(r.actor)).catch((x) => alert(x.message)), [k]);
  useEffect(() => { setD(null); load(); }, [load]);
  if (!d) return <Loading />;
  const c = d.counts || {};
  const canControl = d.exists && (d.type === 'admin' || d.type === 'member');
  const doOp = async () => {
    setBusy(true);
    try { await api('/api/super/control', { key: k, op: ask, reason }); toast('ดำเนินการแล้ว ✓'); setAsk(null); setReason(''); await load(); } catch (x) { alert(x.message); }
    setBusy(false);
  };
  const OPS = {
    force_logout: ['บังคับออกจากระบบ', 'ผู้ใช้จะถูกออกจากระบบทุกอุปกรณ์ทันที แต่ยังเข้าสู่ระบบใหม่ได้'],
    suspend: ['ระงับบัญชี', 'ผู้ใช้จะถูกออกจากระบบทันที และเข้าสู่ระบบไม่ได้จนกว่าจะยกเลิกการระงับ'],
    unsuspend: ['ยกเลิกการระงับ', 'ผู้ใช้จะกลับมาเข้าสู่ระบบได้ตามปกติ'],
  };
  return (
    <div className="stack">
      <div className="top">
        <div>
          <button className="btn sm ghost" onClick={onBack}>← ผู้ใช้ทั้งหมด</button>
          <h2 style={{ margin: '8px 0 0' }}>{d.name} <TypeBadge type={d.type} /></h2>
          <div className="muted">{d.username ? `ชื่อผู้ใช้: ${d.username} · ` : ''}{d.position ? `${d.position} · ` : ''}ใช้งานครั้งแรก {fmt(d.firstSeen)} · ล่าสุด {fmt(d.lastSeen)}</div>
        </div>
        {canControl ? (
          <div className="row" style={{ gap: 8 }}>
            <button className="btn ghost" onClick={() => setAsk('force_logout')}><Icon name="logout" size={18} /> บังคับออกจากระบบ</button>
            {d.suspended
              ? <button className="btn" onClick={() => setAsk('unsuspend')}><Icon name="check" size={18} /> ยกเลิกการระงับ</button>
              : <button className="btn danger" onClick={() => setAsk('suspend')}><Icon name="lock" size={18} /> ระงับบัญชี</button>}
          </div>
        ) : null}
      </div>
      {d.suspended ? <div className="alert err">บัญชีนี้ถูกระงับเมื่อ {fmt(d.suspended.at)} โดย {d.suspended.by}{d.suspended.reason ? ` · เหตุผล: ${d.suspended.reason}` : ''}</div> : null}
      {d.revokedAt && !d.suspended ? <div className="alert info small">ถูกบังคับออกจากระบบล่าสุดเมื่อ {fmt(d.revokedAt)}</div> : null}
      <div className="grid kpis">
        {[['เข้าสู่ระบบ', c.login], ['เข้าไม่สำเร็จ', c.login_fail], ['เพิ่มข้อมูล', c.create], ['แก้ไขข้อมูล', (c.update || 0) + (c.settings || 0) + (c.profile || 0) + (c.answer || 0)], ['ลบข้อมูล', c.delete], ['อัปโหลด', c.upload], ['ประวัติทั้งหมด', d.logCount]].map(([l, v]) => (
          <div key={l} className="card kpi"><div className="v">{n(v)}</div><div className="l">{l}</div></div>
        ))}
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
        <div className="card pad">
          <h3 style={{ fontSize: 24 }}>อุปกรณ์ที่ใช้</h3>
          {d.devices.length ? d.devices.map((x) => (
            <div key={x.label} className="sa-line"><span className="small">{x.label}</span><span className="xs muted">{n(x.n)} ครั้ง · ล่าสุด {ago(x.last)}</span></div>
          )) : <div className="muted">ยังไม่มีข้อมูล</div>}
        </div>
        <div className="card pad">
          <h3 style={{ fontSize: 24 }}>สถานที่ / IP ที่เข้าใช้</h3>
          {d.places.length ? d.places.map((x) => (
            <div key={x.ip} className="sa-line"><span className="small">{x.label}<div className="xs muted">{x.ip}</div></span><span className="xs muted">{n(x.n)} ครั้ง · ล่าสุด {ago(x.last)}</span></div>
          )) : <div className="muted">ยังไม่มีข้อมูล</div>}
          <div className="xs muted" style={{ marginTop: 8 }}>ตำแหน่งคำนวณจาก IP จึงเป็นค่าโดยประมาณ (ระดับเมือง) — เน็ตมือถืออาจแสดงเป็นกรุงเทพฯ</div>
        </div>
      </div>
      <h3 style={{ fontSize: 26, margin: '6px 0 0' }}>ประวัติการใช้งานของ {d.name}</h3>
      <LogView fixedKey={k} onUser={onUser} />
      {ask ? (
        <Modal title={OPS[ask][0]} onClose={() => setAsk(null)}>
          <div className="stack">
            <div>{OPS[ask][1]}</div>
            <div className="small muted">บัญชี: <b>{d.name}</b> {d.username ? `(${d.username})` : ''}</div>
            {ask !== 'unsuspend' ? <label className="f">เหตุผล (ไม่บังคับ)<input className="input" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} /></label> : null}
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn ghost" onClick={() => setAsk(null)}>ยกเลิก</button>
              <button className={`btn ${ask === 'unsuspend' ? '' : 'danger'}`} disabled={busy} onClick={doOp}>{busy ? 'กำลังดำเนินการ…' : `ยืนยัน${OPS[ask][0]}`}</button>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

/* ---------- แจ้งเตือน ---------- */
function Alerts({ onSeen, onUser }) {
  const [items, setItems] = useState(null);
  const [seenAt, setSeenAt] = useState(0);
  const [next, setNext] = useState(null);
  const load = async (cursor = 0) => {
    const r = await api(`/api/super/alerts?cursor=${cursor}`);
    setItems((o) => (cursor ? [...(o || []), ...r.items] : r.items)); setNext(r.next);
    if (!cursor) { setSeenAt(r.seenAt); await api('/api/super/alerts', {}); onSeen(); }
  };
  useEffect(() => { load(0).catch((x) => { alert(x.message); setItems([]); }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!items) return <Loading />;
  return (
    <div className="stack">
      <div className="top"><div><h2 style={{ margin: 0 }}>แจ้งเตือนกิจกรรมน่าสงสัย</h2>
        <div className="muted">ใส่รหัสผิดหลายครั้ง · เข้าจากต่างประเทศ · อุปกรณ์ใหม่ · ลบข้อมูลจำนวนมาก · บัญชีที่ถูกระงับพยายามเข้า · มีคนพยายามเข้า /superadmin</div></div></div>
      <div className="card sa-list">
        {items.length ? items.map((a) => (
          <div key={a.id} className="sa-alert" data-new={a.t > seenAt || undefined}>
            <span className="badge" style={{ background: LEVEL[a.level]?.[0], color: LEVEL[a.level]?.[1] }}>{LEVEL[a.level]?.[2]}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div>{a.text}{a.t > seenAt ? <span className="badge gold" style={{ marginLeft: 6, fontSize: 13 }}>ใหม่</span> : null}</div>
              <div className="xs muted">{fmt(a.t)} · {dev(a.dev)} · {geo(a.geo)} · {a.ip || '-'}</div>
            </div>
            {a.a?.k ? <button className="btn sm ghost" onClick={() => onUser(a.a.k)}>ดูผู้ใช้</button> : null}
          </div>
        )) : <div className="muted pad">ยังไม่มีแจ้งเตือน 🎉</div>}
      </div>
      {next != null ? <div className="center"><button className="btn ghost" onClick={() => load(next)}>โหลดเพิ่ม</button></div> : null}
    </div>
  );
}

/* ---------- แอปหลัก ---------- */
const TABS = [['dash', 'ภาพรวม', 'home'], ['logs', 'ประวัติทั้งหมด', 'clock'], ['users', 'ผู้ใช้', 'users'], ['alerts', 'แจ้งเตือน', 'alert'], ['maintenance', 'ปิดเว็บชั่วคราว', 'lock'], ['account', 'บัญชีของฉัน', 'settings']];

export default function SuperApp({ name }) {
  const [tab, setTab] = useState('dash');
  const [user, setUser] = useState(null);
  const [data, setData] = useState(null);
  const refresh = useCallback(() => api('/api/super/overview').then(setData).catch((x) => alert(x.message)), []);
  useEffect(() => { refresh(); }, [refresh]);
  const go = (t) => { setUser(null); setTab(t); window.scrollTo({ top: 0 }); };
  const openUser = (k) => { setUser(k); setTab('users'); window.scrollTo({ top: 0 }); };
  const logout = async () => { await api('/api/super/logout', {}); window.location.reload(); };
  return (
    <div className="portal sa">
      <aside>
        <div className="brand row" style={{ gap: 10 }}><div style={{ fontSize: 34 }}>🛡️</div>
          <div><div className="t1" style={{ fontSize: 22 }}>Super Admin</div><div className="t2">{name}</div></div></div>
        {TABS.map(([k, t, ic]) => (
          <button key={k} className={`tab ${tab === k ? 'on' : ''}`} onClick={() => go(k)}>
            <span className="row" style={{ gap: 10 }}><Icon name={ic} size={20} /> {t}</span>
            {k === 'alerts' && data?.unread ? <span className="cnt" style={{ background: '#ef4444', color: '#fff' }}>{data.unread}</span> : null}
          </button>
        ))}
        <div className="spacer" style={{ flex: 1 }} />
        <button className="tab" onClick={() => { refresh(); toast('อัปเดตข้อมูลแล้ว'); }}><span className="row" style={{ gap: 10 }}><Icon name="arrow" size={20} /> รีเฟรชข้อมูล</span></button>
        <button className="tab" onClick={logout}><span className="row" style={{ gap: 10 }}><Icon name="logout" size={20} /> ออกจากระบบ</span></button>
      </aside>
      <main>
        {tab === 'dash' ? <Dash data={data} go={go} onUser={openUser} /> : null}
        {tab === 'logs' ? (
          <div className="stack">
            <div className="top"><div><h2 style={{ margin: 0 }}>ประวัติการใช้งานทั้งหมด</h2><div className="muted">ใคร · ทำอะไร · เมื่อไหร่ · จากที่ไหน · ด้วยอุปกรณ์อะไร — คลิกแต่ละแถวเพื่อดูข้อมูลก่อน-หลังแก้</div></div></div>
            <LogView onUser={openUser} />
          </div>
        ) : null}
        {tab === 'users' ? (user ? <UserDetail k={user} onBack={() => setUser(null)} onUser={openUser} /> : <Users onUser={openUser} />) : null}
        {tab === 'alerts' ? <Alerts onSeen={() => setData((d) => (d ? { ...d, unread: 0 } : d))} onUser={openUser} /> : null}
        {tab === 'maintenance' ? <MaintenanceEditor endpoint="/api/super/maintenance" /> : null}
        {tab === 'account' ? <div className="stack"><div className="top"><h2 style={{ margin: 0 }}>บัญชีของฉัน</h2></div><AccountForm /></div> : null}
      </main>
      <Toaster />
    </div>
  );
}
