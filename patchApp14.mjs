// UI รอบ 2: หน้าเกมแบบ pop-up — แพตช์ src/App.jsx (node patchApp14.mjs)
import { readFileSync, writeFileSync } from 'node:fs'

const FILE = 'src/App.jsx'
const original = readFileSync(FILE, 'utf8')
const eol = original.includes('\r\n') ? '\r\n' : '\n'
let text = original.replace(/\r\n/g, '\n')
if (text.includes('GameSheet')) {
  console.log('แพตช์ไว้แล้ว ไม่ต้องทำซ้ำ')
  process.exit(0)
}
const missing = []
function swap(name, anchor, next) {
  if (text.split(anchor).length !== 2) missing.push(name)
  else text = text.replace(anchor, () => next)
}
const css = "import './styles/main.css'\n"
swap('import', css, `${css}import GameSheet from './components/Game/GameSheet.jsx'
import BoardPeek from './components/Game/BoardPeek.jsx'
`)
swap('class', "`game-shell ${isScreenMode ? 'screen-mode' : ''}", "`game-shell ${isScreenMode ? 'screen-mode' : ''} ${phase === 'board' ? 'board-page' : ''}")

const start = text.indexOf("      {phase === 'board' && (\n")
const end = text.indexOf("      {phase === 'exchange'", start)
if (start < 0 || end < 0) missing.push('หน้ากระดาน')
else {
  let block = text.slice(start, end)
  const score = '            {match && <ScorePanel players={players} match={match} crashCount={crashCount} />}\n'
  if (!block.includes(score) || !block.includes('          <div className="side-stack">\n') || !block.includes('            />\n          </div>\n        </>')) missing.push('โครง pop-up')
  block = block
    .replace(score, '')
    .replace('        <>\n          <Board\n', `        <>
          {match && <ScorePanel players={players} match={match} crashCount={crashCount} />}
          <Board
`)
    .replace('          <div className="side-stack">\n', `          <GameSheet
            key={\`\${currentIndex}-\${turnActive}-\${programStage}\`}
            title={\`ตาของ \${players[currentIndex].name}\`}
            moving={animation.moving}
          >
`)
    .replace('            />\n          </div>\n        </>', '            />\n          </GameSheet>\n        </>')
  text = text.slice(0, start) + block + text.slice(end)
}
swap('ปุ่มดูบอร์ด', "      {phase === 'handoff' && (\n", `      {['handoff', 'exchange', 'hack', 'draw'].includes(phase) && (
        <BoardPeek robo={robo} boardSize={boardSize} obstacles={placedObstacles} />
      )}

      {phase === 'handoff' && (
`)
if (missing.length > 0) {
  console.error(`ไม่ได้แก้ไฟล์ใด ๆ: หาจุดแก้ไม่พบ: ${missing.join(', ')}`)
  process.exit(1)
}
writeFileSync(`${FILE}.bak`, original)
writeFileSync(FILE, text.replace(/\n/g, eol))
console.log('แพตช์ pop-up สำเร็จ (สำรองเดิมที่ src/App.jsx.bak)')
