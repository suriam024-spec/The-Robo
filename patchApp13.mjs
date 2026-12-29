// UI รอบ 1: หน้าแรก / เริ่มเกม / ตั้งค่ารวม / ทดสอบ — แพตช์ src/App.jsx (node patchApp13.mjs)
import { readFileSync, writeFileSync } from 'node:fs'

const FILE = 'src/App.jsx'
const original = readFileSync(FILE, 'utf8')
const eol = original.includes('\r\n') ? '\r\n' : '\n'
let text = original.replace(/\r\n/g, '\n')
if (text.includes('HomeScreen')) {
  console.log('แพตช์ไว้แล้ว ไม่ต้องทำซ้ำ')
  process.exit(0)
}
const missing = []
function swap(name, anchor, next) {
  if (text.split(anchor).length !== 2) missing.push(name)
  else text = text.replace(anchor, () => next)
}
// แทนที่ตั้งแต่ start จนถึงก่อน end
function cut(name, start, end, next = '') {
  const a = text.indexOf(start)
  const b = text.indexOf(end, a)
  if (a < 0 || b < 0) missing.push(name)
  else text = text.slice(0, a) + next + text.slice(b)
}

swap('import summary', "import CardCountsSummary from './components/Cards/CardCountsSummary.jsx'\n", '')
swap('import settings', "import CardSettingsScreen from './components/Cards/CardSettingsScreen.jsx'\n", `import HomeScreen from './components/Menu/HomeScreen.jsx'
import SettingsScreen from './components/Menu/SettingsScreen.jsx'
`)
swap('import rules screen', "import RuleSettingsScreen from './components/Match/RuleSettingsScreen.jsx'\n", '')
swap('หน้าเริ่มต้น', "useState('setup')", "useState('home')")
cut('handler การ์ด', '  function handleChangeCardCount(', '  function handleChangeRules(', `  function handleSaveSettings({ movement, virus, rules: nextRules }) {
    setMovementCounts(movement)
    saveCounts(COUNTS_STORAGE_KEY, movement)
    setVirusCounts(virus)
    saveCounts(VIRUS_COUNTS_STORAGE_KEY, virus)
    handleChangeRules(nextRules)
  }

`)
cut('หน้าตั้งค่าการ์ดเดิม (handler)', '  // หน้าแยกตั้งค่าจำนวนการ์ด', '  function handleConfirmTurnDirection()')
const exit = /(function handleExitScenario\(\) \{[\s\S]*?)setPhase\('setup'\)/
if (exit.test(text)) text = text.replace(exit, (_, head) => `${head}setPhase('home')`)
else missing.push('ออกจากสถานการณ์')
swap('screen mode', "    phase === 'card-settings' ||\n    phase === 'rule-settings'\n", `    phase === 'home' ||
    phase === 'setup' ||
    phase === 'settings' ||
    phase === 'test'
`)
cut('หน้าเริ่มเกม', "      {phase === 'setup' && (\n", "      {phase === 'rule-settings' && (", `      {phase === 'home' && (
        <HomeScreen
          onStart={() => setPhase('setup')}
          onSettings={() => setPhase('settings')}
          onTest={import.meta.env.DEV ? () => setPhase('test') : null}
        />
      )}

      {phase === 'setup' && (
        <div className="menu-page">
          <PlayerSetupPanel
            players={setupPlayers}
            onAdd={handleAddPlayer}
            onRemove={handleRemovePlayer}
            onRename={handleRenamePlayer}
          />
          <BoardSizePanel boardSize={boardSize} onChange={setBoardSize} />
          <RoboDirectionPanel direction={direction} onChange={setDirection} />
          {(!canDealMovement(movementCounts, setupPlayers.length).ok ||
            !canDealVirus(virusCounts, setupPlayers.length).ok) && (
            <p className="screen-text">จำนวนการ์ดไม่พอสำหรับผู้เล่นเท่านี้ ปรับได้ที่ ตั้งค่าเกม</p>
          )}
          <div className="menu-bar">
            <button className="secondary-button" type="button" onClick={() => setPhase('home')}>← ย้อนกลับ</button>
            <button
              className="primary-button"
              type="button"
              disabled={
                !canDealMovement(movementCounts, setupPlayers.length).ok ||
                !canDealVirus(virusCounts, setupPlayers.length).ok
              }
              onClick={handleStartGame}
            >
              เริ่มเกม
            </button>
          </div>
        </div>
      )}

      {phase === 'settings' && (
        <SettingsScreen
          movementCounts={movementCounts}
          virusCounts={virusCounts}
          rules={rules}
          playerCount={setupPlayers.length}
          onSave={handleSaveSettings}
          onBack={() => setPhase('home')}
        />
      )}

      {phase === 'test' && (
        <div className="menu-page">
          <DevScenarioPanel scenarios={DEV_SCENARIOS} onStart={handleStartScenario} />
          <div className="menu-bar">
            <button className="secondary-button" type="button" onClick={() => setPhase('home')}>← ย้อนกลับ</button>
          </div>
        </div>
      )}

`)
cut('หน้าเก่า', "      {phase === 'rule-settings' && (", "      {phase === 'gameover'")
if (text.includes("{phase === 'card-settings' && (")) {
  cut('หน้าการ์ดเก่า', "      {phase === 'card-settings' && (", '\n      )}\n\n')
  swap('ปิดหน้าการ์ดเก่า', '\n\n\n      )}\n\n', '\n\n')
}
if (missing.length > 0) {
  console.error(`ไม่ได้แก้ไฟล์ใด ๆ: หาจุดแก้ไม่พบ: ${missing.join(', ')}`)
  process.exit(1)
}
writeFileSync(`${FILE}.bak`, original)
writeFileSync(FILE, text.replace(/\n/g, eol))
console.log('แพตช์หน้าเมนูสำเร็จ (สำรองเดิมที่ src/App.jsx.bak)')
