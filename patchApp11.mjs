// M6.1 ชุด B — แพตช์ src/App.jsx (รันที่โฟลเดอร์โปรเจกต์: node patchApp11.mjs)
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const FILE = 'src/App.jsx'
if (!existsSync(FILE)) fail('ไม่พบ src/App.jsx (ต้องรันที่โฟลเดอร์โปรเจกต์)')
const original = readFileSync(FILE, 'utf8')
const eol = original.includes('\r\n') ? '\r\n' : '\n'
let text = original.replace(/\r\n/g, '\n')

function fail(message) {
  console.error(`ไม่ได้แก้ไฟล์ใด ๆ: ${message}`)
  process.exit(1)
}
if (text.includes('GameOverScreen')) {
  console.log('แพตช์ M6.1 ชุด B ไว้แล้ว ไม่ต้องทำซ้ำ')
  process.exit(0)
}
if (!text.includes('handleFinishDraw')) fail('ยังไม่ได้แพตช์ patchApp10.mjs')

const missing = []
function edit(name, anchor, make) {
  if (text.split(anchor).length !== 2) missing.push(name)
  else text = text.replace(anchor, () => make(anchor))
}
const after = (name, anchor, add) => edit(name, anchor, (a) => a + add)
const before = (name, anchor, add) => edit(name, anchor, (a) => add + a)
const swap = (name, anchor, next) => edit(name, anchor, () => next)

swap('ลบ CRASH_LIMIT', '  CRASH_LIMIT,\n', '')
swap('import', "import { dealPlaceholders } from './data/placeholders.js'\n", `import { loadRules, saveRules } from './data/ruleSettings.js'
import { createRules } from './data/gameConfig.js'
import { createMatch } from './game/rules/victory.js'
import { describeMission, describeProgress } from './utils/missionText.js'
import RuleSettingsScreen from './components/Match/RuleSettingsScreen.jsx'
import ScorePanel from './components/Match/ScorePanel.jsx'
import GameOverScreen from './components/Match/GameOverScreen.jsx'
`)
before('state', '  // Obstacle Setup (M3.2)\n', `  // ภารกิจ คะแนน และจบเกม (M6.1)
  const [match, setMatch] = useState(null)
  const [rules, setRules] = useState(loadRules)

`)
before('resetRobo', '  function resetRobo() {\n', `  function handleChangeRules(next) {
    setRules(next)
    saveRules(next)
  }

  // สร้างเกม: แจกภารกิจตามชนิด Obstacle ของเกมนี้ แล้วเขียนข้อความภารกิจลงผู้เล่น
  function startMatch(list, obstacleTypeIds, preset = {}) {
    const matchRules = createRules(preset.rules ?? rules)
    const created = { ...createMatch({ playerCount: list.length, obstacleTypeIds, rules: matchRules }), ...preset, rules: matchRules }
    setMatch(created)
    setPlayers(list.map((player, index) => ({ ...player, mission: describeMission(created.missionIds[index], matchRules) })))
  }

`)
after('resetCards', '  function resetCards() {\n', '    setMatch(null)\n')
after('currentGame', '      draw,\n      cardLog,\n', '      match,\n')
after('turnSetters', '    draw: setDraw,\n', '    match: setMatch,\n')
swap('เริ่มเกม: ผู้เล่น', `      ...dealPlaceholders(index),
    }))
    const randomFirst`, `    }))
    const randomFirst`)
after('เริ่มเกม: ล้าง', '    setActiveScenario(null)\n    setCardState(createCardState(', '')
before('เริ่มเกม: match', '    setPlayers(readyPlayers)\n    setFirstPlayerIndex(randomFirst)\n', '    setMatch(null)\n')
swap('สถานการณ์: ผู้เล่น', `      ...dealPlaceholders(index),
    }))

    setBoardSize(scenario.boardSize)`, `    }))

    setBoardSize(scenario.boardSize)`)
swap('สถานการณ์: match', `    setPlayers(readyPlayers)
    setFirstPlayerIndex(0)`, `    startMatch(readyPlayers, scenario.obstacles.map((item) => item.typeId), scenario.match)
    setCrashCount(scenario.crashCount ?? 0)
    setFirstPlayerIndex(0)`)
swap('แจก Obstacle', '    setObstacleHands(dealObstacles(players.length, boardSize))\n', `    const hands = dealObstacles(players.length, boardSize)
    setObstacleHands(hands)
    startMatch(players, hands.flat().map((item) => item.typeId))
`)
after('จบตา', '    applyTurnPatch(out.patch)\n    if (out.decision.roundEnds) {\n', `      if (out.gameOver) {
        setTurnActive(false)
        hidePrivateInfo()
        setPhase('gameover')
        return
      }
`)
// จบเกมกลางรอบ (ยังไม่ครบรอบ) ก็ต้องไปหน้าจบเกม
swap('จบกลางรอบ', '    if (out.decision.roundEnds) {\n      if (out.gameOver) {', '    if (out.decision.roundEnds || out.gameOver) {\n      if (out.gameOver) {')
swap('screen mode', "    phase === 'card-settings'\n", "    phase === 'card-settings' ||\n    phase === 'rule-settings'\n")
after('ปุ่มปรับกติกา', '              onOpen={handleOpenCardSettings}\n            />\n', `            <button className="secondary-button" type="button" onClick={() => setPhase('rule-settings')}>
              ปรับตัวเลขกติกา (เป้า {rules.scoreTarget} คะแนน)
            </button>
`)
before('หน้าใหม่', "      {phase === 'card-settings' && (\n", `      {phase === 'rule-settings' && (
        <RuleSettingsScreen
          rules={rules}
          onChange={handleChangeRules}
          onReset={() => handleChangeRules(createRules())}
          onBack={handleBackToSetup}
        />
      )}

      {phase === 'gameover' && match?.result && (
        <>
          <Board robo={displayRobo} boardSize={boardSize} obstacles={placedObstacles} />
          <div className="side-stack">
            <GameOverScreen players={players} match={match} crashCount={crashCount} onBack={handleExitScenario} />
          </div>
        </>
      )}

`)
before('คะแนนบนกระดาน', '            <TurnPanel\n', `            {match && <ScorePanel players={players} match={match} crashCount={crashCount} />}
`)
after('ความคืบหน้า', '              missionOpen={missionOpen}\n', `              missionProgress={match ? describeProgress(match, currentIndex) : ''}
              crashLimit={match?.rules.crashLimit}
`)
swap('footer', '{crashCount} / {CRASH_LIMIT}', '{crashCount} / {match?.rules.crashLimit ?? rules.crashLimit}')

if (missing.length > 0) fail(`หาจุดแก้ไม่พบ: ${missing.join(', ')}`)
writeFileSync(`${FILE}.bak`, original)
writeFileSync(FILE, text.replace(/\n/g, eol))
console.log('แพตช์ M6.1 ชุด B สำเร็จ (สำรองเดิมที่ src/App.jsx.bak)')
