'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import ImageUpload from '../ImageUpload';
import { MourningRibbon } from '../Mourning';
import { Loading, toast } from '../portal/ui';

export default function MourningEditor() {
  const [m, setM] = useState(null);
  const [saved, setSaved] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { api('/api/admin/mourning').then((r) => { setM(r.mourning); setSaved(r.mourning); }).catch((x) => setErr(x.message)); }, []);
  if (!m) return err ? <div className="alert err">{err}</div> : <Loading />;
  const set = (k) => (e) => setM((p) => ({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  async function save(on, msg) {
    if (on !== saved.on && !window.confirm(on ? 'ยืนยันเปิดโหมดไว้อาลัยบนหน้าเว็บ?' : 'ยืนยันปิดโหมดไว้อาลัย และกลับเป็นสีปกติ?')) return;
    setBusy(true); setErr('');
    try {
      const r = await api('/api/admin/mourning', { ...m, on });
      setM(r.mourning); setSaved(r.mourning);
      toast(msg);
    } catch (x) { setErr(x.message); }
    setBusy(false);
  }

  return (
    <div className="stack">
      <div className="top">
        <div>
          <h2 style={{ margin: 0 }}>โหมดไว้อาลัย</h2>
          <div className="muted">ลดสีหน้าเว็บลง ติดริบบิ้นสีดำมุมซ้ายบน และแสดงป๊อปอัปภาพเพื่อน้อมส่งเสด็จสู่สวรรคาลัย — มีผลกับหน้าเว็บสาธารณะทุกหน้า</div>
        </div>
      </div>

      <div className={`card pad mt-status ${saved.on ? 'is-on' : ''}`} style={saved.on ? { borderLeftColor: '#111', background: '#f6f6f6' } : undefined}>
        <div>
          <div className="small muted">สถานะตอนนี้</div>
          <div style={{ fontSize: 28 }}>{saved.on ? '🖤 เปิดโหมดไว้อาลัยอยู่' : 'ใช้สีตามปกติ'}</div>
        </div>
        {saved.on
          ? <button className="btn ghost" disabled={busy} onClick={() => save(false, 'ปิดโหมดไว้อาลัยแล้ว')}>ปิดโหมดไว้อาลัย</button>
          : <button className="btn" style={{ background: '#111' }} disabled={busy} onClick={() => save(true, 'เปิดโหมดไว้อาลัยแล้ว')}>เปิดโหมดไว้อาลัย</button>}
      </div>
      {err ? <div className="alert err">{err}</div> : null}

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16, alignItems: 'start' }}>
        <div className="card pad form">
          <h3 style={{ margin: 0 }}>ตั้งค่า</h3>
          <label className="row" style={{ gap: 10 }}><input type="checkbox" checked={m.grayscale} onChange={set('grayscale')} /> ลดสีหน้าเว็บลง (ดรอปสี)</label>
          {m.grayscale ? (
            <label className="f">ระดับการลดสี: <b>{m.level ?? 60}%</b> <span className="hint">ยิ่งมากสียิ่งจาง · 100% = ขาวดำ</span>
              <input type="range" min={10} max={100} step={5} value={m.level ?? 60} onChange={(e) => setM((p) => ({ ...p, level: Number(e.target.value) }))} />
              <div className="mourn-swatch" style={{ filter: `grayscale(${(m.level ?? 60) / 100})` }}><span style={{ background: '#1f86e8' }} /><span style={{ background: '#f7b538' }} /><span style={{ background: '#16a34a' }} /><span style={{ background: '#dc2626' }} /><span className="xs muted">ตัวอย่างสีหลังลด</span></div>
            </label>
          ) : null}
          <label className="row" style={{ gap: 10 }}><input type="checkbox" checked={m.ribbon} onChange={set('ribbon')} /> แสดงริบบิ้นไว้อาลัยมุมซ้ายบน</label>
          <label className="row" style={{ gap: 10 }}><input type="checkbox" checked={m.popup} onChange={set('popup')} /> แสดงป๊อปอัปเมื่อเข้าเว็บ (1 ครั้งต่อการเข้าเว็บ)</label>
          <div className="f">รูปภาพในป๊อปอัป <span className="hint">แสดงกลางหน้าจอ เป็นสีตามรูปจริง</span>
            <ImageUpload folder="hero" size={1600} wide value={m.image} onChange={(v) => setM((p) => ({ ...p, image: v }))} label="อัปโหลดรูป" />
          </div>
          <label className="f">ข้อความใต้ภาพ <span className="hint">ไม่บังคับ</span>
            <textarea className="textarea" value={m.message} onChange={set('message')} maxLength={1000} placeholder="เช่น ข้าพระพุทธเจ้า คณะกรรมการสภานักเรียน… น้อมส่งเสด็จสู่สวรรคาลัย" />
          </label>
          <label className="f">ข้อความบนปุ่ม
            <input className="input" value={m.button} onChange={set('button')} maxLength={40} list="mourn-btn-opts" />
            <datalist id="mourn-btn-opts"><option value="ปิดหน้านี้" /><option value="เข้าสู่เว็บไซต์" /><option value="กลับไปยังเว็บไซต์" /></datalist>
          </label>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn" disabled={busy} onClick={() => save(saved.on, 'บันทึกแล้ว ✓')}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
          </div>
          <div className="xs muted">หลังบันทึก ผู้ที่เคยปิดป๊อปอัปไปแล้วจะเห็นป๊อปอัปใหม่อีกครั้ง</div>
        </div>
        <div className="stack">
          <div className="small muted">ตัวอย่างป๊อปอัป</div>
          <div className="mourn-preview">
            {m.ribbon ? <MourningRibbon className="mourn-preview-ribbon" /> : null}
            <div className="mourn-box">
              {m.image ? <img src={m.image} alt="" className="mourn-img" style={{ maxHeight: 360 }} /> : <div className="mourn-msg" style={{ opacity: .6 }}>(ยังไม่มีรูป)</div>}
              {m.message ? <div className="mourn-msg">{m.message}</div> : null}
              <span className="mourn-btn">{m.button || 'ปิดหน้านี้'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
