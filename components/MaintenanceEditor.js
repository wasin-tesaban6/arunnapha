'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import ImageUpload from './ImageUpload';
import MaintenanceNotice from './MaintenanceNotice';
import { Loading, toast } from './portal/ui';

const fmt = (t) => (t ? new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(t)) : '');

// ใช้ร่วมกันทั้ง /admin และ /superadmin (ต่างกันแค่ endpoint)
export default function MaintenanceEditor({ endpoint }) {
  const [m, setM] = useState(null);
  const [saved, setSaved] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { api(endpoint).then((r) => { setM(r.maintenance); setSaved(r.maintenance); }).catch((x) => setErr(x.message)); }, [endpoint]);
  if (!m) return err ? <div className="alert err">{err}</div> : <Loading />;
  const set = (k) => (e) => setM((p) => ({ ...p, [k]: e.target.value }));

  async function save(on) {
    const next = { ...m, on };
    if (on && !saved.on && !window.confirm('ยืนยันปิดเว็บไซต์ชั่วคราว?\nผู้เข้าชมจะเห็นหน้าต่างแจ้งเตือนและข่าวสาร และกดอะไรในเว็บไม่ได้')) return;
    if (!on && saved.on && !window.confirm('ยืนยันเปิดเว็บไซต์ให้ใช้งานตามปกติ?')) return;
    setBusy(true); setErr('');
    try {
      const r = await api(endpoint, next);
      setM(r.maintenance); setSaved(r.maintenance);
      toast(on === saved.on ? 'บันทึกข่าวสารแล้ว ✓' : on ? 'ปิดเว็บไซต์ชั่วคราวแล้ว' : 'เปิดเว็บไซต์ตามปกติแล้ว ✓');
    } catch (x) { setErr(x.message); }
    setBusy(false);
  }

  return (
    <div className="stack">
      <div className="top">
        <div>
          <h2 style={{ margin: 0 }}>ปิดเว็บชั่วคราว</h2>
          <div className="muted">หน้าเว็บยังเปิดดูได้ แต่จะมีหน้าต่างแจ้งเตือนพร้อมข่าวสารทับไว้ และกดปุ่มหรือส่งฟอร์มใด ๆ ไม่ได้ — หน้า /admin, /scmember, /superadmin ใช้งานได้ตามปกติ</div>
        </div>
      </div>

      <div className={`card pad mt-status ${saved.on ? 'is-on' : ''}`}>
        <div>
          <div className="small muted">สถานะตอนนี้</div>
          <div style={{ fontSize: 28 }}>{saved.on ? '🔴 ปิดเว็บชั่วคราวอยู่' : '🟢 เปิดใช้งานตามปกติ'}</div>
          {saved.updatedAt ? <div className="xs muted">แก้ไขล่าสุด {fmt(saved.updatedAt)}{saved.updatedBy ? ` · ${saved.updatedBy}` : ''}</div> : null}
        </div>
        {saved.on
          ? <button className="btn" disabled={busy} onClick={() => save(false)}>เปิดเว็บตามปกติ</button>
          : <button className="btn danger" disabled={busy} onClick={() => save(true)}>ปิดเว็บชั่วคราว</button>}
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
          {err ? <div className="alert err">{err}</div> : null}
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn" disabled={busy} onClick={() => save(saved.on)}>{busy ? 'กำลังบันทึก…' : 'บันทึกข่าวสาร'}</button>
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
