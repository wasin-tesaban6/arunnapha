import { ok } from '@/lib/api';
import { syncMaintenance, getMaintenance } from '@/lib/maintenance';

export const dynamic = 'force-dynamic';
// สถานะปิด/เปิดเว็บตอนนี้ (สาธารณะ) — หน้าเว็บใช้ตรวจตอนถึงเวลาที่ตั้งไว้
export async function GET() {
  const m = (await syncMaintenance()) || (await getMaintenance());
  return ok({ on: m.on, next: m.next });
}
