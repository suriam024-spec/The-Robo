// ตั้งค่าเกมรวม (จำนวนการ์ด + กติกา/ภารกิจ) แก้เป็นร่างก่อน กดบันทึกจึงมีผล
import { useState } from 'react'
import CardCountsPanel from '../Cards/CardCountsPanel.jsx'
import RuleSettingsScreen from '../Match/RuleSettingsScreen.jsx'
import { DEFAULT_MOVEMENT_COUNTS, validateMovementCounts } from '../../game/cards/movementCards.js'
import { DEFAULT_VIRUS_COUNTS, validateVirusCounts } from '../../game/cards/virusCards.js'
import { createRules } from '../../data/gameConfig.js'

const TABS = [
  ['rules', 'กติกา / ภารกิจ'],
  ['movement', 'การ์ด Movement'],
  ['virus', 'การ์ด Virus'],
]

function SettingsScreen({ movementCounts, virusCounts, rules, playerCount, onSave, onBack }) {
  const [draft, setDraft] = useState({ movement: movementCounts, virus: virusCounts, rules })
  const [saved, setSaved] = useState(false)
  const [tab, setTab] = useState('rules')
  const change = (patch) => {
    setDraft((current) => ({ ...current, ...patch }))
    setSaved(false)
  }
  const valid = validateMovementCounts(draft.movement).ok && validateVirusCounts(draft.virus).ok
  return (
    <div className="card-settings-page settings-page">
      <h2 className="menu-title">ตั้งค่าเกม</h2>
      <div className="settings-tabs" role="tablist">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      {!valid && <p className="screen-text">จำนวนการ์ดยังไม่ถูกต้อง ตรวจที่แท็บการ์ด</p>}
      {tab === 'rules' && (
        <RuleSettingsScreen rules={draft.rules} onChange={(next) => change({ rules: next })} />
      )}
      {tab === 'movement' && (
        <CardCountsPanel
          kind="movement"
          counts={draft.movement}
          playerCount={playerCount}
          onChange={(id, value) => change({ movement: { ...draft.movement, [id]: value } })}
          onReset={() => change({ movement: { ...DEFAULT_MOVEMENT_COUNTS } })}
        />
      )}
      {tab === 'virus' && (
        <CardCountsPanel
          kind="virus"
          counts={draft.virus}
          playerCount={playerCount}
          onChange={(id, value) => change({ virus: { ...draft.virus, [id]: value } })}
          onReset={() => change({ virus: { ...DEFAULT_VIRUS_COUNTS } })}
        />
      )}
      <div className="menu-bar">
        <button className="secondary-button" type="button" onClick={onBack}>← ย้อนกลับ</button>
        <button
          className="secondary-button"
          type="button"
          onClick={() => change({ movement: { ...DEFAULT_MOVEMENT_COUNTS }, virus: { ...DEFAULT_VIRUS_COUNTS }, rules: createRules() })}
        >
          คืนการตั้งค่า
        </button>
        <button
          className="primary-button"
          type="button"
          disabled={!valid}
          onClick={() => {
            onSave(draft)
            setSaved(true)
          }}
        >
          {saved ? '✓ บันทึกแล้ว' : 'บันทึกการตั้งค่า'}
        </button>
      </div>
    </div>
  )
}

export default SettingsScreen
