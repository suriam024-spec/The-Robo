// M6.1 ชุด B — หน้าปรับตัวเลขกติกา (มีผลกับเกมที่เริ่มต่อจากนี้)
import { MOVEMENT_CARD_TYPES } from '../../game/cards/movementCards.js'
import { MISSION_IDS } from '../../utils/missionText.js'
import { MISSIONS } from '../../game/missions/missions.js'

function NumberField({ label, value, min, onChange }) {
  return (
    <label className="test-command-button">
      <span className="test-command-name">{label}</span>
      <input
        className="player-input"
        type="number"
        inputMode="numeric"
        min={min}
        max={999}
        value={value}
        onChange={(event) => {
          const parsed = Number.parseInt(event.target.value, 10)
          onChange(Number.isNaN(parsed) ? min : Math.min(999, Math.max(min, parsed)))
        }}
      />
    </label>
  )
}

function Toggle({ label, checked, onChange }) {
  return (
    <label className="screen-text">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /> {label}
    </label>
  )
}

function RuleSettingsScreen({ rules, onChange, onReset, onBack }) {
  const set = (patch) => onChange({ ...rules, ...patch })
  return (
    <div className="card-settings-page">
      <section className="screen-card">
        <span className="step-label">GAME SETUP · RULES</span>
        <h2>ปรับตัวเลขกติกา</h2>
        <p className="screen-text">ใช้กับเกมที่เริ่มต่อจากนี้ ค่าถูกจำไว้ในเบราว์เซอร์นี้</p>
        <div className="test-command-grid">
          <NumberField label="เป้าคะแนน" min={1} value={rules.scoreTarget} onChange={(v) => set({ scoreTarget: v })} />
          <NumberField label="Crash ครบแล้วจบเกม" min={1} value={rules.crashLimit} onChange={(v) => set({ crashLimit: v })} />
        </div>
        <div className="card-group-label">จำนวนที่ต้องทำของแต่ละภารกิจ</div>
        <div className="test-command-grid">
          {MISSION_IDS.map((id) => (
            <NumberField
              key={id}
              label={MISSIONS.find((item) => item.id === id).label}
              min={1}
              value={rules.missionNeeds[id]}
              onChange={(v) => set({ missionNeeds: { ...rules.missionNeeds, [id]: v } })}
            />
          ))}
        </div>
        <div className="card-group-label">คะแนนของการ์ด Movement</div>
        <div className="test-command-grid">
          {Object.entries(rules.cardPoints).map(([id, value]) => (
            <NumberField
              key={id}
              label={MOVEMENT_CARD_TYPES.find((item) => item.id === id)?.label ?? id}
              min={0}
              value={value}
              onChange={(v) => set({ cardPoints: { ...rules.cardPoints, [id]: v } })}
            />
          ))}
        </div>
        <Toggle label="การ์ดที่โดนโคตรไวรัสยกเลิกก็ได้คะแนน" checked={rules.scoreCancelledCard} onChange={(v) => set({ scoreCancelledCard: v })} />
        <Toggle label="No Movement ต้องเป็นรอบติดกัน" checked={rules.noMoveConsecutive} onChange={(v) => set({ noMoveConsecutive: v })} />
        <div className="screen-actions">
          <button className="secondary-button" type="button" onClick={onReset}>คืนค่าเริ่มต้น</button>
          <button className="primary-button" type="button" onClick={onBack}>← กลับหน้าตั้งค่า</button>
        </div>
      </section>
    </div>
  )
}

export default RuleSettingsScreen
