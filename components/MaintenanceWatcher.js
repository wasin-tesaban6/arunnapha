'use client';
import { useEffect } from 'react';

// เมื่อมีการตั้งเวลาปิด-เปิดเว็บ: ตรวจสถานะจริงจากเซิร์ฟเวอร์ ถ้าไม่ตรงกับหน้าที่แสดงอยู่ (แคชเก่า หรือถึงเวลาแล้ว) → โหลดหน้าใหม่
export default function MaintenanceWatcher({ on }) {
  useEffect(() => {
    let timer;
    let stop = false;
    const check = async () => {
      try {
        const r = await (await fetch('/api/maintenance', { cache: 'no-store' })).json();
        if (stop) return;
        if (Boolean(r.on) !== Boolean(on)) {
          const k = `mt-reload-${r.on ? 1 : 0}`;
          const last = Number(sessionStorage.getItem(k) || 0);
          if (Date.now() - last > 20000) { sessionStorage.setItem(k, String(Date.now())); setTimeout(() => window.location.reload(), 800); return; }
        }
        if (r.next) {
          const wait = r.next - Date.now() + 1500;
          if (wait > 0 && wait < 24 * 3600 * 1000) timer = setTimeout(check, wait);
        }
      } catch { /* ignore */ }
    };
    check();
    return () => { stop = true; clearTimeout(timer); };
  }, [on]);
  return null;
}
