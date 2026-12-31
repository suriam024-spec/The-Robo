// Log Details — แพตช์ src/App.jsx (node patchApp19.mjs)
import { readFileSync, writeFileSync } from 'node:fs'

const FILE = 'src/App.jsx'
const original = readFileSync(FILE, 'utf8')
const eol = original.includes('\r\n') ? '\r\n' : '\n'
let text = original.replace(/\r\n/g, '\n')
if (text.includes('LogScreen')) {
  console.log('แพตช์ไว้แล้ว ไม่ต้องทำซ้ำ')
  process.exit(0)
}
const missing = []
function swap(name, anchor, next) {
  if (text.split(anchor).length !== 2) missing.push(name)
  else text = text.replace(anchor, () => next)
}
const css = "import './styles/main.css'\n"
swap('import', css, `${css}import LogScreen from './components/Menu/LogScreen.jsx'
import { buildRecord, saveRecord } from './data/gameHistory.js'
`)
swap('บันทึกตอนจบเกม', "      if (out.gameOver) {\n        setTurnActive(false)\n", `      if (out.gameOver) {
        // ไม่นับเกมจากสถานการณ์ทดสอบ
        if (!activeScenario) {
          saveRecord(buildRecord({
            match: out.patch.match,
            players,
            boardSize,
            order: getTurnOrder(firstPlayerIndex, players.length, turnDirectionInfo.step),
            crashCount,
            date: new Date().toISOString(),
          }))
        }
        setTurnActive(false)
`)
swap('screen mode', "    phase === 'home' ||\n", "    phase === 'home' ||\n    phase === 'log' ||\n")
swap('ปุ่มหน้าแรก', "          onSettings={() => setPhase('settings')}\n", `          onSettings={() => setPhase('settings')}
          onLog={() => setPhase('log')}
`)
swap('หน้า Log', "      {phase === 'settings' && (\n", `      {phase === 'log' && <LogScreen onBack={() => setPhase('home')} />}

      {phase === 'settings' && (
`)
if (missing.length > 0) {
  console.error(`ไม่ได้แก้ไฟล์ใด ๆ: หาจุดแก้ไม่พบ: ${missing.join(', ')}`)
  process.exit(1)
}
writeFileSync(`${FILE}.bak`, original)
writeFileSync(FILE, text.replace(/\n/g, eol))
console.log('แพตช์ Log Details สำเร็จ (สำรองเดิมที่ src/App.jsx.bak)')
