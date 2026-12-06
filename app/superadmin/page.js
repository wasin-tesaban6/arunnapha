import { requireSuper } from '@/lib/auth';
import SuperApp, { SuperLogin, SuperFirstChange } from '@/components/super/SuperApp';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Super Admin', robots: { index: false, follow: false } };

export default async function SuperAdminPage() {
  const s = await requireSuper({ allowDefault: true });
  if (!s) return <SuperLogin />;
  if (s.mustChange) return <SuperFirstChange />;
  return <SuperApp name={s.u} />;
}
