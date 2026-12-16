'use client';
import { useEffect, useRef, useState } from 'react';

// ริบบิ้นไว้ทุกข์สีดำ (มุมซ้ายบน)
export function MourningRibbon({ className = 'mourn-ribbon' }) {
  return (
    <svg className={className} viewBox="0 0 100 150" aria-hidden="true">
      <path d="M50 18 C 72 18, 76 48, 60 70 L 26 138" fill="none" stroke="#0b0b0b" strokeWidth="15" />
      <path d="M50 18 C 28 18, 24 48, 40 70 L 74 138" fill="none" stroke="#1c1c1c" strokeWidth="15" />
      <path d="M50 18 C 72 18, 76 48, 60 70" fill="none" stroke="#0b0b0b" strokeWidth="15" />
      <path d="M44 22 C 34 26, 32 44, 41 60" fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

// โหมดไว้อาลัยบนหน้าเว็บ: ป๊อปอัปภาพ (แสดง 1 ครั้งต่อการเข้าเว็บ) + ริบบิ้น
// สีขาวดำทั้งหน้าทำด้วย CSS (html:has(.mourn-gray)) จึงเป็นขาวดำตั้งแต่โหลดหน้า ไม่กระพริบ
export default function Mourning({ m }) {
  const key = `mourn-seen-${m.updatedAt || 0}`;
  const [open, setOpen] = useState(false);
  const btn = useRef(null);
  const hasPopup = m.popup && (m.image || m.message);

  useEffect(() => {
    if (!hasPopup) return;
    let seen = false;
    try { seen = sessionStorage.getItem(key) === '1'; } catch { /* ignore */ }
    if (!seen) setOpen(true);
  }, [hasPopup, key]);

  useEffect(() => {
    if (!open) return undefined;
    btn.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  function close() {
    try { sessionStorage.setItem(key, '1'); } catch { /* ignore */ }
    setOpen(false);
  }

  return (
    <>
      {m.grayscale ? <span className={`mourn-gray ${open ? 'paused' : ''}`} hidden /> : null}
      {m.ribbon ? <MourningRibbon /> : null}
      {open ? (
        <div className="mourn-pop" role="dialog" aria-modal="true" aria-label="ไว้อาลัย">
          <div className="mourn-box">
            {m.image ? <img src={m.image} alt="ภาพไว้อาลัย" className="mourn-img" /> : null}
            {m.message ? <div className="mourn-msg">{m.message}</div> : null}
            <button ref={btn} type="button" className="mourn-btn" onClick={close}>{m.button || 'ปิดหน้านี้'}</button>
          </div>
        </div>
      ) : null}
    </>
  );
}
