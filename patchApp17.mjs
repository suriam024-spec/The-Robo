// ปุ่มไปหน้าแลกการ์ด + Obstacle ไม่ชำรุดก่อนหุ่นถึง — แพตช์ src/App.jsx (node patchApp17.mjs)
import { readFileSync, writeFileSync } from 'node:fs'

const FILE = 'src/App.jsx'
const original = readFileSync(FILE, 'utf8')
const eol = original.includes('\r\n') ? '\r\n' : '\n'
let text = original.replace(/\r\n/g, '\n')
if (text.includes("'wait'")) {
  console.log('แพตช์ไว้แล้ว ไม่ต้องทำซ้ำ')
  process.exit(0)
}
const missing = []
function swap(name, anchor, next) {
  if (text.split(anchor).length !== 2) missing.push(name)
  else text = text.replace(anchor, () => next)
}
swap('รอกดปุ่ม', "  const autoStep = revealing && !pendingWarp ? (cardPlayed ? 'end' : 'reveal') : null\n", `  // ใบสุดท้ายของรอบ / Crash จบรอบ: หยุดรอให้กดปุ่มเอง
  const lastOfRound = programStage === 'done' || roundForcedEnd
  const autoStep = revealing && !pendingWarp ? (cardPlayed ? (lastOfRound ? 'wait' : 'end') : 'reveal') : null
`)
swap('หยุด timer', '    if (!autoStep || animation.moving) return undefined\n', "    if (!autoStep || autoStep === 'wait' || animation.moving) return undefined\n")
swap('obstacle ของอนิเมชัน', 'useRoboAnimation(robo, lastMove, pendingWarp, boardSize, stepDelay)', 'useRoboAnimation(robo, lastMove, pendingWarp, boardSize, stepDelay, placedObstacles)')
const start = text.indexOf("      {phase === 'board' && (\n")
const end = text.indexOf('          <GameSheet\n', start)
if (start < 0 || end < 0 || !text.slice(start, end).includes('obstacles={placedObstacles}')) missing.push('กระดาน')
else {
  const block = text.slice(start, end).replace('obstacles={placedObstacles}', 'obstacles={animation.obstacles}')
  text = text.slice(0, start) + block + `          {autoStep === 'wait' && !animation.moving && (
            <button className="primary-button sheet-fab" type="button" onClick={handleEndTurn}>
              ไปต่อ ▶ แลกการ์ด
            </button>
          )}
` + text.slice(end)
}
if (missing.length > 0) {
  console.error(`ไม่ได้แก้ไฟล์ใด ๆ: หาจุดแก้ไม่พบ: ${missing.join(', ')}`)
  process.exit(1)
}
writeFileSync(`${FILE}.bak`, original)
writeFileSync(FILE, text.replace(/\n/g, eol))
console.log('แพตช์สำเร็จ (สำรองเดิมที่ src/App.jsx.bak)')
