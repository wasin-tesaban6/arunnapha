import { closedFail } from '@/lib/maintenance';
import { record } from '@/lib/audit';
import { db } from '@/lib/db';
import { clean } from '@/lib/schema';
import { ok, fail, body, refresh, str, rateLimit } from '@/lib/api';

export async function POST(req) {
  const closed = await closedFail();
  if (closed) return closed;
  const b = await body(req);
  if (b.website) return ok();
  if (!(await rateLimit(req, 'question', 6, 600))) return fail('ส่งคำถามถี่เกินไป กรุณารอสักครู่', 429);
  const text = str(b.text, 1000);
  if (text.length < 3) return fail('กรุณาพิมพ์คำถาม');
  const ev = b.eventId ? await db.get('events', String(b.eventId)) : null;
  const q = clean.questions({ eventId: ev ? ev.id : '', name: b.name, role: b.role, text, answer: '' });
  await db.put('questions', q);
  await record({ actor: { k: '', type: 'public', name: 'ผู้เข้าชมทั่วไป' }, act: 'submit', col: 'questions', rid: q.id, title: q.text, after: q, meta: { form: 'ถามคำถาม' } });
  refresh();
  return ok({ ok: true, item: q });
}
