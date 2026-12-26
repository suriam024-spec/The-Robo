// M5.4 (ชุด B): หน้าจอขั้น Hack ปลายรอบ (ตรรกะอยู่ที่ game/turn/hack.js ไฟล์นี้แสดงผลอย่างเดียว)
// ทุกคนผ่านขั้นนี้ครบเหมือนกัน (แม้ไม่มีการ์ด Hack) เพื่อให้บลัฟกันได้: หน้าส่งอุปกรณ์และหน้าเลือกหน้าตาเหมือนกันทุกคน
// stage:
//   'handoff'        = ส่งอุปกรณ์ให้ผู้เล่นที่ถึงคิว (ข้อความเหมือนกันทุกคน ไม่บอกว่ามี Hack หรือไม่)
//   'choose'         = หน้าส่วนตัว: มือ Virus ของเขา เลือกการ์ด Hack หรือกด "ไม่ใช้ Hack"
//   'target'         = เลือกเป้าหมาย (เฉพาะผู้เล่นที่ใช้ได้กับการ์ดใบนั้น)
//   'give'           = ฉันขอละนะ: เลือกใบ Movement ของตัวเองที่จะให้
//   'take'           = ฉันขอละนะ: เห็นมือ Movement ของเป้าหมาย เลือก 1 ใบที่จะเอา
//   'confirm'        = ยืนยันการใช้ (เปลี่ยนกับฉัน / เปลี่ยนกับฉันซะ / ยอดสายลับ)
//   'target-handoff' = ส่งไวรัสมา: ส่งอุปกรณ์ให้เป้าหมายเพื่อเลือก Virus ที่จะส่ง
//   'pick-virus'     = เลือก Virus 1 ใบ (ส่งไวรัสมา: เป้าหมายเลือกจากมือตัวเอง / ม้าโทรจัน: ผู้ใช้เลือกจากมือตัวเอง)
//   'spy'            = ยอดสายลับ: แสดง Secret Mission ของเป้าหมาย (ผู้ใช้เห็นคนเดียว)
//   'summary'        = สรุปสาธารณะ: ใครใช้อะไรกับใคร (ไม่บอกใบที่แลก) แล้วกดไปขั้นจั่ว Virus (M5.5 ชุด B)
// ไม่เพิ่ม CSS: ใช้คลาสเดิม (screen-card / step-label / screen-text / private-card / private-note / test-command-* / primary-button / secondary-button)
import { getCardCommand } from '../../game/cards/movementCards.js'
import { getVirusType } from '../../game/cards/virusCards.js'
import { describeCommand } from '../../utils/describe.js'
import HandoffScreen from '../HandoffScreen/HandoffScreen.jsx'

const CONFIRM_TEXT = {
  'swap-with-me': (name) => `สลับ Movement ทั้งมือกับ ${name}`,
  'swap-with-me-now': (name) => `สลับ Movement ทั้งมือ และ Virus ทั้งมือ (หลังหักใบที่ใช้) กับ ${name}`,
  'super-spy': (name) => `ดู Secret Mission ของ ${name}`,
}

function ExtraButtons({ onBack, backLabel = '← กลับ' }) {
  return onBack ? (
    <button className="secondary-button" type="button" onClick={onBack}>
      {backLabel}
    </button>
  ) : null
}

function MovementButtons({ cards, pickedUid, onPick }) {
  return (
    <div className="test-command-grid">
      {cards.map((card) => {
        const command = getCardCommand(card)
        const picked = card.uid === pickedUid
        return (
          <button
            className="test-command-button"
            key={card.uid}
            type="button"
            aria-pressed={picked}
            onClick={() => onPick(card.uid)}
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
  )
}

function HackScreen({
  stage,
  players,
  hackNumber = 1,
  hackerName = '',
  options = [],
  virusHand = [],
  selected = null,
  targets = [],
  targetName = '',
  myHand = [],
  theirHand = [],
  giveUid = null,
  takeUid = null,
  pickerName = '',
  pickList = [],
  pickUid = null,
  spyMission = '',
  uses = [],
  onStart,
  onChooseCard,
  onSkip,
  onBack,
  onChooseTarget,
  onChooseGive,
  onChooseTake,
  onChoosePick,
  onConfirm,
  onTargetStart,
  onFinish,
}) {
  const total = players.length
  const label = `HACK · ตาที่ ${hackNumber}/${total}`

  if (stage === 'handoff') {
    return (
      <HandoffScreen
        nextPlayerName={hackerName}
        onStartTurn={onStart}
        label={label}
        actionText="ดูการ์ด Hack"
        note="ทุกคนต้องผ่านขั้น Hack ครบเหมือนกัน แม้ไม่มีการ์ด Hack ในมือ"
      />
    )
  }

  if (stage === 'target-handoff') {
    return (
      <HandoffScreen
        nextPlayerName={pickerName}
        onStartTurn={onTargetStart}
        label="HACK · เลือก Virus ที่จะส่ง"
        actionText="เลือก Virus"
        note=""
      />
    )
  }

  if (stage === 'choose') {
    return (
      <section className="screen-card" aria-labelledby="hack-title">
        <span className="step-label">{label}</span>
        <h2 id="hack-title">
          <span className="highlight-name">{hackerName}</span> ใช้ Hack หรือไม่
        </h2>
        <p className="screen-text">ใช้ได้ 1 ใบต่อรอบ หรือจะไม่ใช้ก็ได้ (เห็นหน้านี้ได้เฉพาะ {hackerName})</p>
        <div className="private-card">
          <div className="private-card-title">
            VIRUS CARDS ({virusHand.length}) <span>· การ์ด Hack กดเลือกได้ถ้าใช้ได้</span>
          </div>
          {virusHand.length === 0 ? (
            <p className="private-note">มือ Virus ว่าง</p>
          ) : (
            <div className="test-command-grid">
              {virusHand.map((card) => {
                const type = getVirusType(card.typeId)
                const option = options.find((item) => item.cardUid === card.uid)
                const isHack = Boolean(option)
                return (
                  <button
                    className="test-command-button"
                    key={card.uid}
                    type="button"
                    disabled={!isHack || !option.usable}
                    onClick={() => onChooseCard(card.uid)}
                  >
                    <span className="test-command-name">{type ? type.label : card.typeId}</span>
                    <span className="test-command-desc">
                      {isHack
                        ? option.usable
                          ? type.summary
                          : 'ตอนนี้ไม่มีเป้าหมายที่ใช้ได้'
                        : 'ใช้ในขั้น Hack ไม่ได้'}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
        <div className="screen-actions">
          <button className="primary-button" type="button" onClick={onSkip}>
            ไม่ใช้ Hack · ส่งต่อ
          </button>
        </div>
      </section>
    )
  }

  if (stage === 'target') {
    return (
      <section className="screen-card" aria-labelledby="hack-title">
        <span className="step-label">{label}</span>
        <h2 id="hack-title">
          {selected ? selected.label : 'Hack'} · เลือกเป้าหมาย
        </h2>
        <p className="screen-text">{selected ? selected.summary : ''}</p>
        <div className="test-command-grid">
          {targets.map((target) => (
            <button
              className="test-command-button"
              key={target.index}
              type="button"
              onClick={() => onChooseTarget(target.index)}
            >
              <span className="test-command-name">{target.name}</span>
            </button>
          ))}
        </div>
        <div className="screen-actions">
          <ExtraButtons onBack={onBack} />
        </div>
      </section>
    )
  }

  if (stage === 'give') {
    return (
      <section className="screen-card" aria-labelledby="hack-title">
        <span className="step-label">{label}</span>
        <h2 id="hack-title">
          ฉันขอละนะ · เลือกใบของคุณที่จะให้ <span className="highlight-name">{targetName}</span>
        </h2>
        <div className="private-card hand-card">
          <div className="private-card-title">
            HAND <span>· เลือก 1 ใบ</span>
          </div>
          <MovementButtons cards={myHand} pickedUid={giveUid} onPick={onChooseGive} />
        </div>
        <div className="screen-actions">
          <button className="primary-button" type="button" disabled={!giveUid} onClick={onConfirm}>
            {giveUid ? 'ต่อไป · ดูมือของ ' + targetName : 'เลือกใบที่จะให้ก่อน'}
          </button>
          <ExtraButtons onBack={onBack} />
        </div>
      </section>
    )
  }

  if (stage === 'take') {
    return (
      <section className="screen-card" aria-labelledby="hack-title">
        <span className="step-label">{label}</span>
        <h2 id="hack-title">
          มือของ <span className="highlight-name">{targetName}</span> · เลือก 1 ใบที่จะเอา
        </h2>
        <p className="screen-text">
          {targetName} เปิดมือให้ {hackerName} ดู (ใบของคุณที่ให้ไปยังไม่อยู่ในมือเขา) เห็นหน้านี้ได้เฉพาะ {hackerName}
        </p>
        <div className="private-card hand-card">
          <div className="private-card-title">
            HAND ของ {targetName} <span>· เลือก 1 ใบ</span>
          </div>
          <MovementButtons cards={theirHand} pickedUid={takeUid} onPick={onChooseTake} />
        </div>
        <div className="screen-actions">
          <button className="primary-button" type="button" disabled={!takeUid} onClick={onConfirm}>
            {takeUid ? 'ยืนยันสลับการ์ด · ส่งต่อ' : 'เลือกใบที่จะเอาก่อน'}
          </button>
          <ExtraButtons onBack={onBack} />
        </div>
      </section>
    )
  }

  if (stage === 'pick-virus') {
    return (
      <section className="screen-card" aria-labelledby="hack-title">
        <span className="step-label">{label}</span>
        <h2 id="hack-title">
          <span className="highlight-name">{pickerName}</span> เลือก Virus 1 ใบที่จะส่ง
        </h2>
        <p className="screen-text">
          {selected ? selected.label : ''} · ส่งไปให้ {selected && selected.typeId === 'send-virus' ? hackerName : targetName}
          (เห็นหน้านี้ได้เฉพาะ {pickerName})
        </p>
        <div className="private-card">
          <div className="private-card-title">
            VIRUS CARDS <span>· เลือก 1 ใบ</span>
          </div>
          <div className="test-command-grid">
            {pickList.map((card) => {
              const type = getVirusType(card.typeId)
              const picked = card.uid === pickUid
              return (
                <button
                  className="test-command-button"
                  key={card.uid}
                  type="button"
                  aria-pressed={picked}
                  onClick={() => onChoosePick(card.uid)}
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
        </div>
        <div className="screen-actions">
          <button className="primary-button" type="button" disabled={!pickUid} onClick={onConfirm}>
            {pickUid ? 'ยืนยันส่ง Virus · ส่งต่อ' : 'เลือก Virus ก่อน'}
          </button>
          <ExtraButtons onBack={onBack} />
        </div>
      </section>
    )
  }

  if (stage === 'confirm') {
    const text = selected && CONFIRM_TEXT[selected.typeId] ? CONFIRM_TEXT[selected.typeId](targetName) : ''
    return (
      <section className="screen-card" aria-labelledby="hack-title">
        <span className="step-label">{label}</span>
        <h2 id="hack-title">
          {selected ? selected.label : 'Hack'} กับ <span className="highlight-name">{targetName}</span>
        </h2>
        <p className="screen-text">{text}</p>
        <p className="private-note">ยืนยันแล้วเปลี่ยนกลับไม่ได้</p>
        <div className="screen-actions">
          <button className="primary-button" type="button" onClick={onConfirm}>
            ยืนยันใช้ Hack · ส่งต่อ
          </button>
          <ExtraButtons onBack={onBack} />
        </div>
      </section>
    )
  }

  if (stage === 'spy') {
    return (
      <section className="screen-card" aria-labelledby="hack-title">
        <span className="step-label">{label}</span>
        <h2 id="hack-title">
          Secret Mission ของ <span className="highlight-name">{targetName}</span>
        </h2>
        <div className="private-card mission-card">
          <div className="private-card-title">
            SECRET MISSION <span>· ข้อมูลทดสอบชั่วคราว · เห็นหน้านี้ได้เฉพาะ {hackerName}</span>
          </div>
          <div className="mission-name">{spyMission}</div>
        </div>
        <div className="screen-actions">
          <button className="primary-button" type="button" onClick={onConfirm}>
            รับทราบ · ส่งต่อ
          </button>
        </div>
      </section>
    )
  }

  // summary: สรุปสาธารณะ ไม่บอกว่าแลกใบอะไร
  return (
    <section className="screen-card" aria-labelledby="hack-title">
      <span className="step-label">HACK · สรุป</span>
      <h2 id="hack-title">จบขั้น Hack</h2>
      <div className="private-card">
        <div className="private-card-title">
          การใช้ Hack รอบนี้ <span>· ไม่บอกว่าแลกใบอะไร</span>
        </div>
        {uses.length === 0 ? (
          <p className="private-note">ไม่มีใครใช้ Hack</p>
        ) : (
          uses.map((use, index) => (
            <p className="private-note" key={index}>
              {players[use.by].name} ใช้ {getVirusType(use.typeId)?.label ?? use.typeId} กับ {players[use.target].name}
            </p>
          ))
        )}
      </div>
      <p className="screen-text">กดต่อไปเพื่อเข้าขั้นจั่ว Virus (ทุกคนผ่านครบ ผู้ที่มี Virus ตั้งแต่ 2 ใบสลับใต้กองได้) แล้วจึงจั่วเติมมือและเริ่ม Program รอบใหม่</p>
      <div className="screen-actions">
        <button className="primary-button" type="button" onClick={onFinish}>
          ไปขั้นจั่ว Virus
        </button>
      </div>
    </section>
  )
}

export default HackScreen
