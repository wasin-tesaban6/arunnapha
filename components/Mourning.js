'use client';
import { useEffect, useRef, useState } from 'react';

// ริบบิ้นไว้ทุกข์ (มุมซ้ายบน): แถบเฉียงสีเทาเข้ม + วงกลมสีขาว + โบว์ไว้ทุกข์
export function MourningRibbon({ className = 'mourn-ribbon' }) {
  return (
    <svg className={className} viewBox="0 0 150 150" aria-hidden="true">
      <polygon points="74,0 108,0 0,108 0,74" fill="#3d3d3d" />
      <path d="M74 0 L0 74 M108 0 L0 108" stroke="rgba(255,255,255,.55)" strokeWidth="1.5" />
      <circle cx="45.5" cy="45.5" r="25" fill="#fff" stroke="#9a9a9a" strokeWidth="2" />
      <g transform="translate(34.3 28.7) scale(.224)">
        <path d="M50 18 C 72 18, 76 48, 60 70 L 26 138" fill="none" stroke="#4a4a4a" strokeWidth="16" />
        <path d="M50 18 C 28 18, 24 48, 40 70 L 74 138" fill="none" stroke="#5c5c5c" strokeWidth="16" />
        <path d="M50 18 C 72 18, 76 48, 60 70" fill="none" stroke="#4a4a4a" strokeWidth="16" />
      </g>
    </svg>
  );
}

// โหมดไว้อาลัยบนหน้าเว็บ: ป๊อปอัปภาพ (แสดง 1 ครั้งต่อการเข้าเว็บ) + ริบบิ้น
// การลดสีทั้งหน้าทำด้วย CSS (html:has(.mourn-gray)) จึงมีผลตั้งแต่โหลดหน้า ไม่กระพริบ
export default function Mourning({ m }) {
  const key = `mourn-seen-${m.updatedAt || 0}`;
  const [open, setOpen] = useState(false);
  const btn = useRef(null);
  const hasPopup = m.popup && (m.image || m.message);
  const lvl = Math.min(100, Math.max(10, Number(m.level) || 60)) / 100;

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
      {m.grayscale ? (
        <>
          <style>{`html:has(.mourn-gray:not(.paused)){filter:grayscale(${lvl})}.mourn-pop{-webkit-backdrop-filter:grayscale(${lvl});backdrop-filter:grayscale(${lvl})}`}</style>
          <span className={`mourn-gray ${open ? 'paused' : ''}`} hidden />
        </>
      ) : null}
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
