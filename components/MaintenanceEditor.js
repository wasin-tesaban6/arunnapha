'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import ImageUpload from './ImageUpload';
import MaintenanceNotice from './MaintenanceNotice';
import { Loading, toast } from './portal/ui';

// datetime-local (เวลาไทย) ↔ ms
const toMs = (v) => (v ? Date.parse(`${v}:00+07:00`) : NaN);
const toLocal = (t) => new Date(t + 7 * 3600e3).toISOString().slice(0, 16);
const fmt = (t) => (t ? new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(t)) : '');

// ใช้ร่วมกันทั้ง /admin และ /superadmin (ต่างกันแค่ endpoint)
export default function MaintenanceEditor({ endpoint }) {
  const [m, setM] = useState(null);
  const [saved, setSaved] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [win, setWin] = useState({ start: '', end: '' });
  useEffect(() => { api(endpoint).then((r) => { setM(r.maintenance); setSaved(r.maintenance); }).catch((x) => setErr(x.message)); }, [endpoint]);
  if (!m) return err ? <div className="alert err">{err}</div> : <Loading />;
  const set = (k) => (e) => setM((p) => ({ ...p, [k]: e.target.value }));

  // on = ปิดด้วยมือ, extra = { schedule, endActive }
  async function save(on, extra = {}, msg) {
    const next = { ...m, schedule: saved.schedule, ...extra, on };
    setBusy(true); setErr('');
    try {
      const r = await api(endpoint, next);
      setM(r.maintenance); setSaved(r.maintenance);
      toast(msg || 'บันทึกแล้ว ✓');
    } catch (x) { setErr(x.message); }
    setBusy(false);
  }
  const closeNow = () => {
    if (!window.confirm('ยืนยันปิดเว็บไซต์ชั่วคราว?\nผู้เข้าชมจะเห็นหน้าต่างแจ้งเตือนและข่าวสาร และกดอะไรในเว็บไม่ได้')) return;
    save(true, {}, 'ปิดเว็บไซต์ชั่วคราวแล้ว');
  };
  const openNow = () => {
    if (!window.confirm(saved.active && !saved.manual
      ? `ยืนยันเปิดเว็บไซต์ตอนนี้?\nช่วงปิดอัตโนมัติที่กำลังทำงานอยู่ (ถึง ${fmt(saved.active.end)}) จะถูกยกเลิก`
      : 'ยืนยันเปิดเว็บไซต์ให้ใช้งานตามปกติ?')) return;
    save(false, { endActive: true }, 'เปิดเว็บไซต์ตามปกติแล้ว ✓');
  };
  const addWindow = () => {
    const start = toMs(win.start), end = toMs(win.end);
    if (!Number.isFinite(start) || !Number.isFinite(end)) return setErr('กรุณาเลือกวันเวลาปิดและวันเวลาเปิดให้ครบ');
    if (end <= start) return setErr('เวลาเปิดต้องอยู่หลังเวลาปิด');
    if (end <= Date.now()) return setErr('ช่วงเวลานี้ผ่านไปแล้ว');
    if (saved.schedule.some((w) => start < w.end && w.start < end)) return setErr('ช่วงเวลานี้ซ้อนกับช่วงที่ตั้งไว้แล้ว');
    save(saved.manual, { schedule: [...saved.schedule, { start, end }] }, 'เพิ่มเวลาปิด-เปิดอัตโนมัติแล้ว ✓').then(() => setWin({ start: '', end: '' }));
  };
  const removeWindow = (id) => {
    if (!window.confirm('ลบช่วงเวลานี้?')) return;
    save(saved.manual, { schedule: saved.schedule.filter((w) => w.id !== id) }, 'ลบช่วงเวลาแล้ว');
  };
  const now = Date.now();

  return (
    <div className="stack">
      <div className="top">
        <div>
          <h2 style={{ margin: 0 }}>ปิดเว็บชั่วคราว</h2>
          <div className="muted">ปิดเองทันที หรือตั้งเวลาปิด-เปิดอัตโนมัติ · หน้าเว็บยังเปิดดูได้ แต่จะมีหน้าต่างแจ้งเตือนพร้อมข่าวสารทับไว้ และกดปุ่มหรือส่งฟอร์มใด ๆ ไม่ได้ — หน้า /admin, /scmember, /superadmin ใช้งานได้ตามปกติ</div>
        </div>
      </div>

      <div className={`card pad mt-status ${saved.on ? 'is-on' : ''}`}>
        <div>
          <div className="small muted">สถานะตอนนี้</div>
          <div style={{ fontSize: 28 }}>{saved.manual ? '🔴 ปิดเว็บชั่วคราวอยู่' : saved.active ? '🔴 ปิดเว็บอัตโนมัติตามเวลา' : '🟢 เปิดใช้งานตามปกติ'}</div>
          {saved.active && !saved.manual ? <div className="small">จะเปิดอัตโนมัติเมื่อ <b>{fmt(saved.active.end)}</b></div> : null}
          {!saved.on && saved.schedule[0] ? <div className="small">ปิดอัตโนมัติครั้งถัดไป <b>{fmt(saved.schedule[0].start)}</b> → เปิด {fmt(saved.schedule[0].end)}</div> : null}
          {saved.updatedAt ? <div className="xs muted">แก้ไขล่าสุด {fmt(saved.updatedAt)}{saved.updatedBy ? ` · ${saved.updatedBy}` : ''}</div> : null}
        </div>
        {saved.on
          ? <button className="btn" disabled={busy} onClick={openNow}>เปิดเว็บตามปกติ</button>
          : <button className="btn danger" disabled={busy} onClick={closeNow}>ปิดเว็บชั่วคราว</button>}
      </div>

      {err ? <div className="alert err">{err}</div> : null}

      <div className="card pad form">
        <h3 style={{ margin: 0 }}>⏰ ตั้งเวลาปิด-เปิดอัตโนมัติ</h3>
        <div className="small muted">เลือกวันเวลาที่จะปิดเว็บ และวันเวลาที่จะเปิดกลับ (เวลาประเทศไทย) — ระบบจะปิดและเปิดให้เองตามเวลา ตั้งได้หลายช่วง</div>
        {saved.schedule.length ? (
          <div className="mt-sched">
            {saved.schedule.map((w) => {
              const live = w.start <= now && now < w.end;
              return (
                <div key={w.id} className={`mt-win ${live ? 'is-live' : ''}`}>
                  <span className="badge" style={live ? { background: '#fee2e2', color: '#b91c1c' } : { background: '#e3f0ff', color: '#0b3477' }}>{live ? 'กำลังปิดอยู่' : 'รอถึงเวลา'}</span>
                  <span>ปิด <b>{fmt(w.start)}</b> → เปิด <b>{fmt(w.end)}</b></span>
                  <button type="button" className="btn sm ghost" disabled={busy} onClick={() => removeWindow(w.id)}>ลบ</button>
                </div>
              );
            })}
          </div>
        ) : <div className="muted small">ยังไม่มีการตั้งเวลา</div>}
        <div className="mt-add">
          <label className="f">วันเวลาที่ปิดเว็บ<input className="input" type="datetime-local" value={win.start} min={toLocal(now)} onChange={(e) => setWin((p) => ({ ...p, start: e.target.value }))} /></label>
          <label className="f">วันเวลาที่เปิดเว็บกลับ<input className="input" type="datetime-local" value={win.end} min={win.start || toLocal(now)} onChange={(e) => setWin((p) => ({ ...p, end: e.target.value }))} /></label>
          <button type="button" className="btn" disabled={busy} onClick={addWindow}>+ เพิ่มช่วงเวลา</button>
        </div>
        <div className="xs muted">เมื่อถึงเวลา หน้าเว็บที่คนเปิดค้างไว้จะเปลี่ยนเองภายในไม่กี่วินาที · ระหว่างช่วงปิดอัตโนมัติ กด “เปิดเว็บตามปกติ” ด้านบนเพื่อเปิดก่อนเวลาได้</div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16, alignItems: 'start' }}>
        <div className="card pad form">
          <h3 style={{ margin: 0 }}>ข่าวสารที่จะแสดง</h3>
          <label className="f">หัวข้อ<input className="input" value={m.title} onChange={set('title')} maxLength={120} /></label>
          <label className="f">ข้อความ <span className="hint">เว้นว่างได้ ถ้าจะใช้แค่รูป</span>
            <textarea className="textarea" style={{ minHeight: 180 }} value={m.message} onChange={set('message')} maxLength={5000} placeholder="เช่น ขณะนี้กำลังปรับปรุงระบบ จะเปิดให้ใช้งานอีกครั้งวันที่ ... ติดตามข่าวสารได้ที่ IG ของพรรค" />
          </label>
          <div className="f">รูปภาพ / โปสเตอร์ <span className="hint">สูงสุด 10 รูป ใช้ปุ่ม ‹ › จัดลำดับได้</span>
            <ImageUpload multiple reorder wide max={10} folder="hero" size={1600} value={m.images} onChange={(v) => setM((p) => ({ ...p, images: v }))} />
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn" disabled={busy} onClick={() => save(saved.manual, {}, 'บันทึกข่าวสารแล้ว ✓')}>{busy ? 'กำลังบันทึก…' : 'บันทึกข่าวสาร'}</button>
          </div>
          <div className="xs muted">แก้ข่าวสารได้ทั้งตอนปิดและเปิดเว็บ — ถ้าเว็บปิดอยู่ ผู้เข้าชมจะเห็นข่าวสารใหม่ภายในไม่กี่วินาที</div>
        </div>
        <div className="stack">
          <div className="small muted">ตัวอย่างที่ผู้เข้าชมจะเห็น</div>
          <div className="mt-preview"><MaintenanceNotice m={m} logo="/api/icon" /></div>
        </div>
      </div>
    </div>
  );
}
