'use client';
import { useEffect, useRef, useState } from 'react';

// ริบบิ้นไว้ทุกข์ (มุมซ้ายบน): ใช้รูปที่ผู้ใช้กำหนด public/mourning-ribbon.webp
export function MourningRibbon({ className = 'mourn-ribbon' }) {
  return <img className={className} src="/mourning-ribbon.webp" alt="" aria-hidden="true" width={200} height={200} />;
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
