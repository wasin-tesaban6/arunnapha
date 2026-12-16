import Header from '@/components/Header';
import Footer from '@/components/Footer';
import BackToTop from '@/components/BackToTop';
import { getSettings } from '@/lib/data';
import { getMaintenance } from '@/lib/maintenance';
import MaintenanceNotice from '@/components/MaintenanceNotice';
import MaintenanceWatcher from '@/components/MaintenanceWatcher';
import Mourning from '@/components/Mourning';
import { getMourning } from '@/lib/mourning';

export default async function SiteLayout({ children }) {
  const [s, m, mo] = await Promise.all([getSettings(), getMaintenance(), getMourning()]);
  const mourning = mo.on ? <Mourning m={mo} /> : null;
  const site = (
    <>
      <Header s={s} />
      <main>{children}</main>
      <Footer s={s} />
      <BackToTop />
      {m.next ? <MaintenanceWatcher on={m.on} /> : null}
    </>
  );
  if (!m.on) return <div className="lg">{site}{mourning}</div>;
  // ปิดเว็บชั่วคราว: หน้าเว็บด้านหลังยังเห็นแต่กดไม่ได้ (inert) + หน้าต่างข่าวสารทับด้านบน
  return (
    <div className="lg">
      <div className="mt-behind" inert aria-hidden="true">{site}</div>
      <div className="mt-overlay" role="dialog" aria-modal="true" aria-label={m.title}>
        <MaintenanceNotice m={m} logo={s.logoUrl} name={`${s.councilName || ''} ${s.schoolName || ''}`.trim()} />
      </div>
      {mourning}
    </div>
  );
}
