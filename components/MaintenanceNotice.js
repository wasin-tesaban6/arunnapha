// เนื้อหาหน้าต่าง "เว็บไซต์ปิดชั่วคราว" (ใช้ทั้งหน้าเว็บจริงและตัวอย่างในหน้าแอดมิน)
export default function MaintenanceNotice({ m, logo, name }) {
  return (
    <div className="mt-card">
      <div className="mt-head">
        {logo ? <img src={logo} alt="" className="mt-logo" /> : null}
        <div>
          <span className="mt-badge">● ปิดชั่วคราว</span>
          <h2 className="mt-title">{m.title || 'เว็บไซต์ปิดปรับปรุงชั่วคราว'}</h2>
          {name ? <div className="mt-sub">{name}</div> : null}
        </div>
      </div>
      {m.message ? <div className="mt-msg">{m.message}</div> : null}
      {(m.images || []).length ? (
        <div className="mt-imgs">
          {m.images.map((u, i) => <img key={i} src={u} alt={`ข่าวสาร ${i + 1}`} loading={i ? 'lazy' : 'eager'} />)}
        </div>
      ) : null}
      {!m.message && !(m.images || []).length ? <div className="mt-msg muted">ขออภัยในความไม่สะดวก แล้วพบกันเร็ว ๆ นี้</div> : null}
    </div>
  );
}
