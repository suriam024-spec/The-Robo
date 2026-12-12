// M2: หน้าส่งต่ออุปกรณ์ให้ผู้เล่นคนถัดไป (ซ่อนข้อมูลของผู้เล่นคนก่อน)
// M5.1: ใช้กับขั้น Program (วางการ์ดคว่ำ) ได้ด้วย: label = ป้ายหัวข้อ, actionText = คำบนปุ่ม, note = ข้อความสรุปสั้น ๆ (ไม่บังคับ)

function HandoffScreen({
  nextPlayerName,
  onStartTurn,
  label = 'HANDOFF',
  actionText = 'เริ่มตา',
  note = '',
}) {
  return (
    <section className="screen-card handoff" aria-labelledby="handoff-title">
      <span className="step-label">{label}</span>
      <h2 id="handoff-title">
        ส่งอุปกรณ์ให้ <span className="highlight-name">{nextPlayerName}</span>
      </h2>
      <p className="screen-text">
        ข้อมูลของผู้เล่นคนก่อนถูกซ่อนไว้เรียบร้อยแล้ว
        เมื่อ {nextPlayerName} พร้อมแล้วให้กดปุ่มด้านล่างเพื่อ{actionText}
      </p>
      {note && <p className="private-note">{note}</p>}
      <div className="screen-actions">
        <button className="primary-button" type="button" onClick={onStartTurn}>
          ฉันคือ {nextPlayerName} · {actionText}
        </button>
      </div>
    </section>
  )
}

export default HandoffScreen