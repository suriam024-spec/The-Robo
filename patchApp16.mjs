// ช่วงเปิดการ์ดไม่มี pop-up เดินจนครบแล้วไปหน้าแลกการ์ด — แพตช์ src/App.jsx (node patchApp16.mjs)
import { readFileSync, writeFileSync } from 'node:fs'

const FILE = 'src/App.jsx'
const original = readFileSync(FILE, 'utf8')
const eol = original.includes('\r\n') ? '\r\n' : '\n'
let text = original.replace(/\r\n/g, '\n')
if (text.includes('revealing &&')) {
  console.log('แพตช์ไว้แล้ว ไม่ต้องทำซ้ำ')
  process.exit(0)
}
const missing = []
function swap(name, anchor, next) {
  if (text.split(anchor).length !== 2) missing.push(name)
  else text = text.replace(anchor, () => next)
}
swap('เดินจนครบรอบ', `  const autoStep =
    phase === 'board' && programStage === 'reveal' && !pendingWarp && !roundForcedEnd
      ? cardPlayed
        ? 'end'
        : 'reveal'
      : null
`, `  // ช่วงเปิดการ์ด: เดินและจบตาเองทุกใบ (รวมใบสุดท้ายและตอน Crash จบรอบ) หยุดเฉพาะตอนต้องเลือก Hole
  const revealing = phase === 'board' && (programStage === 'reveal' || programStage === 'done')
  const autoStep = revealing && !pendingWarp ? (cardPlayed ? 'end' : 'reveal') : null
`)
swap('บันทึกหน้าแลกการ์ด', "      {phase === 'handoff' && (\n", `      {phase === 'exchange' && <TurnLog entries={turnLog} />}

      {phase === 'handoff' && (
`)
if (missing.length > 0) {
  console.error(`ไม่ได้แก้ไฟล์ใด ๆ: หาจุดแก้ไม่พบ: ${missing.join(', ')}`)
  process.exit(1)
}
writeFileSync(`${FILE}.bak`, original)
writeFileSync(FILE, text.replace(/\n/g, eol))
console.log('แพตช์สำเร็จ (สำรองเดิมที่ src/App.jsx.bak)')
