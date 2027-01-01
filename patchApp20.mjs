// Persistent Obstacle — แพตช์ src/App.jsx (node patchApp20.mjs)
import { readFileSync, writeFileSync } from 'node:fs'

const FILE = 'src/App.jsx'
const original = readFileSync(FILE, 'utf8')
const eol = original.includes('\r\n') ? '\r\n' : '\n'
let text = original.replace(/\r\n/g, '\n')
if (text.includes('PersistentScreen')) {
  console.log('แพตช์ไว้แล้ว ไม่ต้องทำซ้ำ')
  process.exit(0)
}
const missing = []
function swap(name, anchor, next) {
  if (text.split(anchor).length !== 2) missing.push(name)
  else text = text.replace(anchor, () => next)
}
const css = "import './styles/main.css'\n"
swap('import', css, `${css}import PersistentScreen from './components/Match/PersistentScreen.jsx'
import { toPlacedObstacles } from './game/obstacles/persistent.js'
`)
const state = '  const [match, setMatch] = useState(null)\n'
swap('state', state, `${state}  // Persistent Obstacle: ค้างข้ามเกมจนกว่าจะเริ่มชุดใหม่จากหน้าแรก
  const [persistent, setPersistent] = useState([])
  const [chooser, setChooser] = useState('')
`)
swap('เล่นต่อ', '  function handleStartGame() {\n', `  // ผู้ชนะ (ชนะร่วมสุ่ม 1 คน) เลือกอุปสรรคค้างสนาม
  function handlePlayAgain() {
    const { winners } = match.result
    setChooser(players[winners[Math.floor(Math.random() * winners.length)]].name)
    setPhase('persistent')
  }

  function handlePersistentDone(list) {
    setPersistent(list)
    resetCards()
    handleStartGame()
  }

  function handleStartGame() {
`)
swap('วางก่อน', `    startMatch(players, hands.flat().map((item) => item.typeId))
    setPlacedObstacles([])
`, `    startMatch(players, [...hands.flat(), ...persistent].map((item) => item.typeId))
    setPlacedObstacles(toPlacedObstacles(persistent))
`)
swap('เริ่มชุดใหม่', '              onClick={handleStartGame}\n', `              onClick={() => {
                setPersistent([])
                handleStartGame()
              }}
`)
swap('ปุ่มจบเกม', 'crashCount={crashCount} onBack={handleExitScenario} />', 'crashCount={crashCount} onBack={handleExitScenario} onAgain={activeScenario ? null : handlePlayAgain} />')
swap('หน้าเลือก', "      {phase === 'gameover' &&", `      {phase === 'persistent' && (
        <PersistentScreen chooser={chooser} list={persistent} boardSize={boardSize} onDone={handlePersistentDone} />
      )}

      {phase === 'gameover' &&`)
if (missing.length > 0) {
  console.error(`ไม่ได้แก้ไฟล์ใด ๆ: หาจุดแก้ไม่พบ: ${missing.join(', ')}`)
  process.exit(1)
}
writeFileSync(`${FILE}.bak`, original)
writeFileSync(FILE, text.replace(/\n/g, eol))
console.log('แพตช์ Persistent Obstacle สำเร็จ (สำรองเดิมที่ src/App.jsx.bak)')
