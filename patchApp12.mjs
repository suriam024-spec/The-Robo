// อนิเมชันหุ่น — แพตช์ src/App.jsx (รันที่โฟลเดอร์โปรเจกต์: node patchApp12.mjs)
import { readFileSync, writeFileSync } from 'node:fs'

const FILE = 'src/App.jsx'
const original = readFileSync(FILE, 'utf8')
const eol = original.includes('\r\n') ? '\r\n' : '\n'
let text = original.replace(/\r\n/g, '\n')
if (text.includes('useRoboAnimation')) {
  console.log('แพตช์ไว้แล้ว ไม่ต้องทำซ้ำ')
  process.exit(0)
}
const missing = []
function swap(name, anchor, next) {
  if (text.split(anchor).length !== 2) missing.push(name)
  else text = text.replace(anchor, () => next)
}
const css = "import './styles/main.css'\n"
swap('import', css, `${css}import { useRoboAnimation } from './utils/useRoboAnimation.js'\n`)
swap('state', '  const [match, setMatch] = useState(null)\n', `  const [match, setMatch] = useState(null)
  const [stepDelay, setStepDelay] = useState(350) // ความเร็วหุ่น (มิลลิวินาทีต่อช่อง) 0 = ปิด
`)
const display = "  const displayRobo = phase === 'setup' ? createRobo(boardSize, direction) : robo\n"
swap('หุ่นที่แสดง', display, `  const animation = useRoboAnimation(robo, lastMove, pendingWarp, boardSize, stepDelay)
  // จอแคบ: เลื่อนให้เห็นกระดานตอนหุ่นเริ่มเดิน
  useEffect(() => {
    if (animation.moving) document.querySelector('.board-section')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [animation.moving])
  const displayRobo = phase === 'setup' ? createRobo(boardSize, direction) : animation.robo
`)
swap('class', "`game-shell ${isScreenMode ? 'screen-mode' : ''}`", "`game-shell ${isScreenMode ? 'screen-mode' : ''} ${animation.moving ? 'robo-moving' : ''}`")
swap('footer', '<footer className="game-footer">\n', `<footer className="game-footer">
          <label>
            ความเร็วหุ่น{' '}
            <select className="speed-select" value={stepDelay} onChange={(event) => setStepDelay(Number(event.target.value))}>
              <option value={600}>ช้า</option>
              <option value={350}>ปกติ</option>
              <option value={200}>เร็ว</option>
              <option value={0}>ปิด</option>
            </select>
          </label>
`)
if (!/import \{[^}]*\buseEffect\b[^}]*\} from 'react'/.test(text)) {
  const found = text.match(/import \{([^}]*)\} from 'react'/)
  if (found) text = text.replace(found[0], () => `import {${found[1].trimEnd()}, useEffect } from 'react'`)
  else missing.push('useEffect')
}
if (missing.length > 0) {
  console.error(`ไม่ได้แก้ไฟล์ใด ๆ: หาจุดแก้ไม่พบ: ${missing.join(', ')}`)
  process.exit(1)
}
writeFileSync(`${FILE}.bak`, original)
writeFileSync(FILE, text.replace(/\n/g, eol))
console.log('แพตช์อนิเมชันหุ่นสำเร็จ (สำรองเดิมที่ src/App.jsx.bak)')
