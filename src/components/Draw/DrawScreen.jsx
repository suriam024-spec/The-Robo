// M5.5 (ชุด B): หน้าจอขั้นจั่ว Virus ปลายรอบ (ตรรกะอยู่ที่ game/turn/draw.js ไฟล์นี้แสดงผลอย่างเดียว)
// ทุกคนผ่านขั้นนี้ครบเหมือนกัน (แม้สลับไม่ได้) หน้าส่งอุปกรณ์เหมือนกันทุกคน / สลับได้เฉพาะคนที่มี Virus ตั้งแต่ 2 ใบขึ้นไปตอนถึงตา (ก่อนจั่วเติม)
// stage:
//   'handoff' = ส่งอุปกรณ์ให้ผู้เล่นที่ถึงคิว (ข้อความเหมือนกันทุกคน)
//   'choose'  = หน้าส่วนตัว: มือ Virus ของเขา ถ้าสลับได้เลือก 1 ใบแล้วกดสลับ หรือกดส่งต่อโดยไม่สลับ
//   'result'  = (เฉพาะผู้ที่สลับ) เห็นใบที่ใส่ใต้กองและใบที่จั่วได้ + มือใหม่ แล้วกดส่งต่อ
//   'summary' = สรุปสาธารณะ: มีกี่คนสลับ (ไม่บอกว่าใคร) แล้วกดจั่วเติมมือและเริ่มรอบใหม่
// ไม่เพิ่ม CSS: ใช้คลาสเดิม (screen-card / step-label / screen-text / private-card / private-note / test-command-* / primary-button)
import { getVirusType } from '../../game/cards/virusCards.js'
import HandoffScreen from '../HandoffScreen/HandoffScreen.jsx'

function labelOf(typeId) {
  const type = getVirusType(typeId)
  return type ? type.label : typeId
}

function DrawScreen({
  stage,
  players,
  drawNumber = 1,
  drawerName = '',
  hand = [],
  canSwap = false,
  selectedUid = null,
  result = null,
  swapCount = 0,
  onStart,
  onPick,
  onSwap,
  onSkip,
  onResultDone,
  onFinish,
}) {
  const total = players.length
  const label = `จั่ว VIRUS · ตาที่ ${drawNumber}/${total}`

  if (stage === 'handoff') {
    return (
      <HandoffScreen
        nextPlayerName={drawerName}
        onStartTurn={onStart}
        label={label}
        actionText="ดูมือ Virus"
        note="ทุกคนต้องผ่านขั้นจั่ว Virus ครบเหมือนกัน แม้สลับไม่ได้"
      />
    )
  }

  if (stage === 'choose') {
    return (
      <section className="screen-card" aria-labelledby="draw-title">
        <span className="step-label">{label}</span>
        <h2 id="draw-title">
          <span className="highlight-name">{drawerName}</span> สลับ Virus ใต้กองหรือไม่
        </h2>
        <p className="screen-text">
          {canSwap
            ? 'เลือก Virus 1 ใบไปไว้ใต้กอง แล้วจั่วใบบนสุดมาแทน (จำนวนในมือเท่าเดิม) หรือจะไม่สลับก็ได้'
            : 'สลับได้เฉพาะคนที่มี Virus ตั้งแต่ 2 ใบขึ้นไป คุณสลับไม่ได้ในรอบนี้ (ถ้ามีไม่ถึง 2 ใบ ระบบจะจั่วเติมให้ครบ 2 ใบตอนจบขั้น)'}{' '}
          (เห็นหน้านี้ได้เฉพาะ {drawerName})
        </p>
        <div className="private-card">
          <div className="private-card-title">
            VIRUS CARDS ({hand.length}) <span>{canSwap ? '· เลือก 1 ใบที่จะสลับ' : '· สลับไม่ได้'}</span>
          </div>
          {hand.length === 0 ? (
            <p className="private-note">มือ Virus ว่าง</p>
          ) : (
            <div className="test-command-grid">
              {hand.map((card) => {
                const type = getVirusType(card.typeId)
                const picked = card.uid === selectedUid
                return (
                  <button
                    className="test-command-button"
                    key={card.uid}
                    type="button"
                    aria-pressed={picked}
                    disabled={!canSwap}
                    onClick={() => onPick(card.uid)}
                  >
                    <span className="test-command-name">
                      {picked ? '✓ ' : ''}
                      {type ? type.label : card.typeId}
                    </span>
                    <span className="test-command-desc">{type ? type.summary : ''}</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
        <div className="screen-actions">
          {canSwap && (
            <button className="primary-button" type="button" disabled={!selectedUid} onClick={onSwap}>
              {selectedUid ? 'สลับใต้กอง + จั่วใหม่ 1 ใบ' : 'เลือก Virus ที่จะสลับก่อน'}
            </button>
          )}
          <button
            className={canSwap ? 'secondary-button' : 'primary-button'}
            type="button"
            onClick={onSkip}
          >
            {canSwap ? 'ไม่สลับ · ส่งต่อ' : 'ส่งต่อ'}
          </button>
        </div>
      </section>
    )
  }

  if (stage === 'result' && result) {
    return (
      <section className="screen-card" aria-labelledby="draw-title">
        <span className="step-label">{label}</span>
        <h2 id="draw-title">
          <span className="highlight-name">{drawerName}</span> สลับ Virus แล้ว
        </h2>
        <p className="screen-text">
          ใส่ใต้กอง: {labelOf(result.put.typeId)} · จั่วได้: {labelOf(result.drawn.typeId)}
          {result.sameCard ? ' (กองไม่มีใบอื่น ได้ใบเดิมกลับมา)' : ''}
        </p>
        <div className="private-card">
          <div className="private-card-title">
            VIRUS CARDS ({result.hand.length}) <span>· มือใหม่ · เห็นหน้านี้ได้เฉพาะ {drawerName}</span>
          </div>
          <div className="test-command-grid">
            {result.hand.map((card) => {
              const type = getVirusType(card.typeId)
              return (
                <div className="test-command-button" key={card.uid}>
                  <span className="test-command-name">{type ? type.label : card.typeId}</span>
                  <span className="test-command-desc">{type ? type.summary : ''}</span>
                </div>
              )
            })}
          </div>
        </div>
        <div className="screen-actions">
          <button className="primary-button" type="button" onClick={onResultDone}>
            รับทราบ · ส่งต่อ
          </button>
        </div>
      </section>
    )
  }

  // summary: สรุปสาธารณะ ไม่บอกว่าใครสลับ
  return (
    <section className="screen-card" aria-labelledby="draw-title">
      <span className="step-label">จั่ว VIRUS · สรุป</span>
      <h2 id="draw-title">จบขั้นจั่ว Virus</h2>
      <div className="private-card">
        <div className="private-card-title">
          การสลับ Virus รอบนี้ <span>· ไม่บอกว่าใคร</span>
        </div>
        <p className="private-note">
          {swapCount === 0 ? 'ไม่มีใครสลับ Virus' : `มีผู้เล่น ${swapCount} คนสลับ Virus ใต้กอง`}
        </p>
      </div>
      <p className="screen-text">
        กดต่อไปเพื่อจั่วเติมมือ (Virus ต่ำกว่า 2 ใบจั่วให้ครบ / Movement ว่างจั่ว 4 ใบ) แล้วเริ่ม Program รอบใหม่ที่ผู้เล่นคนแรก
      </p>
      <div className="screen-actions">
        <button className="primary-button" type="button" onClick={onFinish}>
          จั่วเติมมือ · เริ่มรอบใหม่
        </button>
      </div>
    </section>
  )
}

export default DrawScreen
