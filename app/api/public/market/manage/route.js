import { closedFail } from '@/lib/maintenance';
import { record } from '@/lib/audit';
import { db } from '@/lib/db';
import { ok, fail, body, refresh, rateLimit } from '@/lib/api';
import { MARKET_STATUS } from '@/lib/constants';
import { normalizeCode } from '@/lib/codes';

// ผู้ขายจัดการประกาศเองด้วย "รหัสจัดการประกาศ"
export async function POST(req) {
  const closed = await closedFail();
  if (closed) return closed;
  if (!(await rateLimit(req, 'manage', 20, 600))) return fail('ลองใหม่อีกครั้งภายหลัง', 429);
  const { id, code, action } = await body(req);
  const all = await db.list('market');
  const x = all.find((p) => (id ? p.id === id : true) && p.manageCode && normalizeCode(code).length >= 6 && p.manageCode === normalizeCode(code));
  if (!x) return fail('รหัสจัดการประกาศไม่ถูกต้อง', 404);
  if (action === 'check') return ok({ ok: true, item: { id: x.id, title: x.title, status: x.status, statusLabel: MARKET_STATUS[x.status]?.label, adminNote: x.adminNote || '' } });
  if (action === 'sold') { if (x.status !== 'approved') return fail('ประกาศนี้ยังไม่ได้อยู่ในสถานะกำลังขาย'); await db.put('market', { ...x, status: 'sold', updatedAt: Date.now() }); }
  else if (action === 'renew') { if (x.status !== 'approved') return fail('ต่ออายุได้เฉพาะประกาศที่กำลังขาย'); await db.put('market', { ...x, expiresAt: Date.now() + 30 * 864e5, updatedAt: Date.now() }); }
  else if (action === 'delete') await db.del('market', x.id);
  else return fail('คำสั่งไม่ถูกต้อง');
  await record({ actor: { k: '', type: 'public', name: 'ผู้เข้าชมทั่วไป' }, act: action === 'delete' ? 'delete' : 'update', col: 'market', rid: x.id, title: x.title,
    meta: { form: { sold: 'ผู้ขายแจ้งขายแล้ว', renew: 'ผู้ขายต่ออายุประกาศ', delete: 'ผู้ขายลบประกาศ' }[action] } });
  refresh();
  return ok();
}
