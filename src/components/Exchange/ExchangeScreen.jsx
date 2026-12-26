// M5.3 (ชุด B): หน้าจอขั้นแลกการ์ดปลายรอบ (ตรรกะอยู่ที่ game/turn/exchange.js ไฟล์นี้แสดงผลอย่างเดียว)
// stage:
//   'keep-handoff' = The Protect ทำงาน: ส่งอุปกรณ์ให้ผู้เล่นที่ถึงคิวเลือกเก็บการ์ด (ใช้หน้าส่งอุปกรณ์เดิม ซ่อนข้อมูลคนก่อน)
//   'keep'         = ผู้เล่นคนนั้นเลือกการ์ดที่ต้องเก็บ (ครบสิทธิ์พอดีจึงกดยืนยันได้) เห็นได้เฉพาะเขา
//   'ready'        = ทุกคนเลือกเก็บครบแล้ว (หรือรอบนี้ไม่มี Protect) ดูร่วมกันได้ ไม่มีข้อมูลลับ กดแลกการ์ด
//   'summary'      = แลกเสร็จแล้ว สรุปจำนวนใบ (ไม่บอกชื่อการ์ด) แล้วกดไปขั้น Hack (M5.4 ชุด B)
// ไม่เพิ่ม CSS: ใช้คลาสเดิม (screen-card / step-label / screen-text / private-card / private-note / test-command-* / primary-button)
import { getCardCommand } from '../../game/cards/movementCards.js'
import { getExchangeRecipient } from '../../game/turn/exchange.js'
import { describeCommand } from '../../utils/describe.js'
import HandoffScreen from '../HandoffScreen/HandoffScreen.jsx'

function ExchangeScreen({
  stage,
  players,
  exchange,
  keeperName = '',
  keeperHand = [],
  keepQuota = 0,
  keepSelection = [],
  keepNumber = 1,
  onStartKeep,
  onToggleKeep,
  onConfirmKeep,
  onPerform,
  onFinish,
}) {
  const total = players.length
  const keepLimit = exchange ? exchange.keepLimit : 0
  const protectNote =
    keepLimit > 0
      ? `The Protect ทำงาน ${keepLimit} ครั้งในรอบนี้ · ทุกคนเก็บ Movement ไว้ ${keepLimit} ใบ (ถ้ามือมีไม่ถึง เก็บเท่าที่มี) ใบที่เก็บจะไม่ถูกส่งต่อ`
      : ''

  if (stage === 'keep-handoff') {
    return (
      <HandoffScreen
        nextPlayerName={keeperName}
        onStartTurn={onStartKeep}
        label={`EXCHANGE · The Protect · เลือกเก็บการ์ด ${keepNumber}/${total}`}
        actionText="เลือกการ์ดที่จะเก็บ"
        note={protectNote}
      />
    )
  }

  if (stage === 'keep') {
    return (
      <section className="screen-card" aria-labelledby="keep-title">
        <span className="step-label">
          EXCHANGE · The Protect · เลือกเก็บการ์ด {keepNumber}/{total}
        </span>
        <h2 id="keep-title">
          <span className="highlight-name">{keeperName}</span> เลือกการ์ดที่จะเก็บไว้ {keepQuota} ใบ
        </h2>
        <p className="screen-text">
          ใบที่เก็บจะไม่ถูกส่งต่อให้เพื่อน ส่วนใบที่เหลือในมือทั้งหมดจะถูกส่งต่อ
          (เห็นหน้านี้ได้เฉพาะ {keeperName})
        </p>
        <div className="private-card hand-card">
          <div className="private-card-title">
            HAND <span>· เก็บให้ครบ {keepQuota} ใบ (เลือกแล้ว {keepSelection.length}/{keepQuota})</span>
          </div>
          <div className="test-command-grid">
            {keeperHand.map((card) => {
              const command = getCardCommand(card)
              const picked = keepSelection.includes(card.uid)
              return (
                <button
                  className="test-command-button"
                  key={card.uid}
                  type="button"
                  aria-pressed={picked}
                  onClick={() => onToggleKeep(card.uid)}
                >
                  <span className="test-command-name">
                    {picked ? '✓ ' : ''}
                    {command ? command.label : card.typeId}
                  </span>
                  <span className="test-command-desc">{command ? describeCommand(command) : ''}</span>
                </button>
              )
            })}
          </div>
        </div>
        <div className="screen-actions">
          <button
            className="primary-button"
            type="button"
            disabled={keepSelection.length !== keepQuota}
            onClick={onConfirmKeep}
          >
            {keepSelection.length === keepQuota
              ? 'ยืนยันเก็บการ์ด · ส่งต่อ'
              : `เลือกให้ครบ ${keepQuota} ใบก่อน`}
          </button>
        </div>
      </section>
    )
  }

  if (stage === 'ready') {
    return (
      <section className="screen-card" aria-labelledby="exchange-title">
        <span className="step-label">EXCHANGE · แลกการ์ด</span>
        <h2 id="exchange-title">ถึงเวลาแลกการ์ด</h2>
        <p className="screen-text">
          ทุกคนส่ง Movement ที่เหลือในมือทั้งหมดให้ผู้เล่นข้างเคียง (ทิศตรงข้ามกับทิศการเล่น)
          และรับของจากอีกฝั่งมาแทน Virus ไม่ถูกแลก
        </p>
        {protectNote && <p className="private-note">{protectNote} · ทุกคนเลือกเก็บครบแล้ว</p>}
        <div className="private-card">
          <div className="private-card-title">
            ใครส่งให้ใคร <span>· ไม่มีข้อมูลลับ ดูร่วมกันได้</span>
          </div>
          {players.map((player, index) => (
            <p className="private-note" key={player.id}>
              {player.name} → {players[getExchangeRecipient(index, total, exchange.step)].name}
            </p>
          ))}
        </div>
        <div className="screen-actions">
          <button className="primary-button" type="button" onClick={onPerform}>
            แลกการ์ด
          </button>
        </div>
      </section>
    )
  }

  const report = exchange.report
  return (
    <section className="screen-card" aria-labelledby="exchange-title">
      <span className="step-label">EXCHANGE · สรุปการแลก</span>
      <h2 id="exchange-title">แลกการ์ดเสร็จแล้ว</h2>
      <div className="private-card">
        <div className="private-card-title">
          จำนวนใบ <span>· ไม่บอกชื่อการ์ด</span>
        </div>
        {players.map((player, index) => (
          <p className="private-note" key={player.id}>
            {player.name} ส่ง {report.sent[index]} ใบให้ {players[report.recipients[index]].name} · เก็บไว้{' '}
            {report.kept[index]} ใบ · ได้รับ {report.received[index]} ใบ
          </p>
        ))}
      </div>
      <p className="screen-text">กดต่อไปเพื่อเข้าขั้น Hack (ทุกคนผ่านครบ) แล้วจึงจั่วเติมมือและเริ่ม Program รอบใหม่</p>
      <div className="screen-actions">
        <button className="primary-button" type="button" onClick={onFinish}>
          ไปขั้น Hack
        </button>
      </div>
    </section>
  )
}

export default ExchangeScreen
