// เดินอัตโนมัติ + บันทึกเหตุการณ์ — แพตช์ src/App.jsx (node patchApp15.mjs)
import { readFileSync, writeFileSync } from 'node:fs'

const FILE = 'src/App.jsx'
const original = readFileSync(FILE, 'utf8')
const eol = original.includes('\r\n') ? '\r\n' : '\n'
let text = original.replace(/\r\n/g, '\n')
if (text.includes('TurnLog')) {
  console.log('แพตช์ไว้แล้ว ไม่ต้องทำซ้ำ')
  process.exit(0)
}
const missing = []
function swap(name, anchor, next) {
  if (text.split(anchor).length !== 2) missing.push(name)
  else text = text.replace(anchor, () => next)
}
const after = (name, anchor, add) => swap(name, anchor, anchor + add)

const css = "import './styles/main.css'\n"
after('import', css, `import TurnLog from './components/Game/TurnLog.jsx'
import { describeLastMove } from './utils/describe.js'
`)
const react = text.match(/import \{([^}]*)\} from 'react'/)
if (react) text = text.replace(react[0], () => `import {${react[1].trimEnd()}, useRef } from 'react'`)
else missing.push('useRef')

after('state', '  const [match, setMatch] = useState(null)\n', '  const [turnLog, setTurnLog] = useState([])\n')
after('เกมใหม่', '  function startMatch(list, obstacleTypeIds, preset = {}) {\n', '    setTurnLog([])\n')

swap('เปิดการ์ด', `    const out = revealNextAction(currentGame(), {})
    if (out.ok) applyTurnPatch(out.patch)
`, `    const out = revealNextAction(currentGame(), {})
    if (!out.ok) return
    applyTurnPatch(out.patch)
    const who = players[program.order[program.revealedCount]]?.name ?? ''
    const move = out.patch.lastMove
    setTurnLog((log) => [{ who, text: move ? describeLastMove(move) : 'ไม่มีการ์ดให้เปิด' }, ...log])
`)
swap('เลือก Hole', `    const out = chooseWarpAction(currentGame(), { destinationUid })
    if (out.ok) applyTurnPatch(out.patch)
`, `    const out = chooseWarpAction(currentGame(), { destinationUid })
    if (!out.ok) return
    applyTurnPatch(out.patch)
    if (out.patch.lastMove) {
      const moved = describeLastMove(out.patch.lastMove)
      setTurnLog((log) => log.map((entry, index) => (index === 0 ? { ...entry, text: moved } : entry)))
    }
`)
const endAnchor = '    if (out.decision.roundEnds || out.gameOver) {\n'
swap('จบตา', endAnchor, `    if (out.patch.match && match) {
      const gained = out.patch.match.scores[currentIndex] - match.scores[currentIndex]
      const result = [\`+\${gained} คะแนน\`, crashCount > 0 ? \`Crash สะสม \${crashCount}\` : '', out.gameOver ? 'จบเกม' : '']
        .filter(Boolean)
        .join(' · ')
      setTurnLog((log) => log.map((entry, index) => (index === 0 ? { ...entry, result } : entry)))
    }
${endAnchor}`)

// เดินอัตโนมัติ: เปิดใบถัดไปและจบตาให้เอง ยกเว้นตาสุดท้ายของรอบ / Crash จบรอบ / ต้องเลือก Hole
after('จุดวาง hook', "  const displayRobo = phase === 'setup' ? createRobo(boardSize, direction) : animation.robo\n", `  const autoStep =
    phase === 'board' && programStage === 'reveal' && !pendingWarp && !roundForcedEnd
      ? cardPlayed
        ? 'end'
        : 'reveal'
      : null
  const autoKey = \`\${autoStep}-\${program?.revealedCount}\`
  const autoAction = useRef(null)
  useEffect(() => {
    autoAction.current = autoStep === 'end' ? handleEndTurn : handleReveal
  })
  useEffect(() => {
    if (!autoStep || animation.moving) return undefined
    const timer = window.setTimeout(() => autoAction.current(), autoStep === 'reveal' ? 900 : 1600)
    return () => window.clearTimeout(timer)
  }, [autoStep, autoKey, animation.moving])
`)
swap('ซ่อน pop-up', 'moving={animation.moving}', 'moving={animation.moving || autoStep !== null}')
swap('แสดงบันทึก', `          <GameSheet
`, `          <TurnLog entries={turnLog} />
          <GameSheet
`)
// บันทึกอยู่เหนือกระดาน (จอแคบ) / ข้างกระดาน (จอกว้าง)
swap('ย้ายบันทึก', `          <TurnLog entries={turnLog} />
          <GameSheet
`, '          <GameSheet\n')
swap('บันทึกเหนือกระดาน', `crashCount={crashCount} />}
          <Board
`, `crashCount={crashCount} />}
          <TurnLog entries={turnLog} />
          <Board
`)
after('บันทึกตอนจบเกม', '            <GameOverScreen players={players} match={match} crashCount={crashCount} onBack={handleExitScenario} />\n', '            <TurnLog entries={turnLog} />\n')
if (missing.length > 0) {
  console.error(`ไม่ได้แก้ไฟล์ใด ๆ: หาจุดแก้ไม่พบ: ${missing.join(', ')}`)
  process.exit(1)
}
writeFileSync(`${FILE}.bak`, original)
writeFileSync(FILE, text.replace(/\n/g, eol))
console.log('แพตช์เดินอัตโนมัติและบันทึกสำเร็จ (สำรองเดิมที่ src/App.jsx.bak)')
