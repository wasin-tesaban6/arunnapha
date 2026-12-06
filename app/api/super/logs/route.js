import { requireSuper } from '@/lib/auth';
import { ok, fail } from '@/lib/api';
import { record } from '@/lib/audit';
import { parseFilter, scan, describe, bkkDay } from '@/lib/superdata';

export const dynamic = 'force-dynamic';
const csvCell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // กันสูตรอันตรายเมื่อเปิดใน Excel
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET(req) {
  const s = await requireSuper();
  if (!s) return fail('ไม่มีสิทธิ์', 401);
  const sp = new URL(req.url).searchParams;
  const f = parseFilter(sp);
  if (sp.get('format') === 'csv') {
    const { items } = await scan(f, { limit: 20000, maxScan: 100000, chunk: 1000 });
    await record({ session: s, act: 'export', title: `ดาวน์โหลดประวัติ ${items.length} รายการ`, meta: { filter: Object.fromEntries(sp) } });
    const head = ['เวลา', 'ผู้ใช้', 'ประเภท', 'ชื่อผู้ใช้', 'การกระทำ', 'ส่วน', 'รายการ', 'IP', 'ตำแหน่งโดยประมาณ', 'อุปกรณ์', 'รายละเอียด'];
    const rows = items.map((e) => { const d = describe(e); return [d.time, d.who, d.whoType, d.username, d.action, d.section, d.title, d.ip, d.place, d.device, d.detail]; });
    const csv = '﻿' + [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="crms6-activity-${bkkDay(Date.now())}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  }
  const cursor = Math.max(0, parseInt(sp.get('cursor') || '0', 10) || 0);
  const limit = Math.min(200, Math.max(10, parseInt(sp.get('limit') || '100', 10) || 100));
  return ok({ ok: true, ...(await scan(f, { cursor, limit })) });
}
