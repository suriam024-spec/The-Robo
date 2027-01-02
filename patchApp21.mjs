// บอทบนจอ — แพตช์ src/App.jsx (node patchApp21.mjs)
import { readFileSync, writeFileSync } from 'node:fs'

const FILE = 'src/App.jsx'
const original = readFileSync(FILE, 'utf8')
const eol = original.includes('\r\n') ? '\r\n' : '\n'
let text = original.replace(/\r\n/g, '\n')
if (text.includes('nextBotStep')) {
  console.log('แพตช์ไว้แล้ว ไม่ต้องทำซ้ำ')
  process.exit(0)
}
const missing = []
function swap(name, anchor, next) {
  if (text.split(anchor).length !== 2) missing.push(name)
  else text = text.replace(anchor, () => next)
}
const css = "import './styles/main.css'\n"
swap('import', css, `${css}import { nextBotStep } from './game/bots/driver.js'
import { chooseProgram, choosePlacement, chooseWarpUid } from './game/bots/bot.js'
import { botView } from './game/bots/simulate.js'
`)
swap('state', "  const [chooser, setChooser] = useState('')\n", `  const [chooser, setChooser] = useState('')
  const [botPaused, setBotPaused] = useState(false)
`)
swap('ชื่อบอท', '      name: player.name.trim() || `Player ${index + 1}`,\n    }))\n    const randomFirst', `      name: (player.name.trim() || \`Player \${index + 1}\`) + (player.bot ? ' 🤖' : ''),
      bot: player.bot || null,
    }))
    const randomFirst`)
swap('วางการ์ด', `  function handleConfirmPlace() {
    const hand`, `  function handleConfirmPlace(botChoice) {
    const chosenCard = botChoice?.bot ? botChoice.cardUid : selectedCardUid
    const chosenVirus = botChoice?.bot ? botChoice.virusUid : attachedVirusUid
    const hand`)
swap('การ์ดที่เลือก', `      cardUid: hasCard ? selectedCardUid : undefined,
      virusUid: hasCard ? attachedVirusUid : undefined,`, `      cardUid: hasCard ? chosenCard : undefined,
      virusUid: hasCard ? chosenVirus : undefined,`)
const autoEnd = '  }, [autoStep, autoKey, animation.moving])\n'
swap('ตัวขับบอท', autoEnd, `${autoEnd}
  // บอท: หาว่าตอนนี้ต้องกดแทนอะไร แล้วกดหลังหน่วงเวลา
  const botStep = animation.moving
    ? null
    : nextBotStep({
        phase, players, firstPlayerIndex, currentIndex, program, programStage, turnActive, pendingWarp,
        waiting: autoStep === 'wait',
        obstaclePlayerIndex,
        obstacleCount: phase === 'obstacle' ? currentObstacleHand.length : 0,
        hasPendingCell: Boolean(pendingCell),
        exchange, keeperReady, hack, hackStep: hackUi.step, draw, drawStep: drawUi.step,
      })
  const botKey = botStep
    ? [botStep.type, botStep.index, phase, obstacleTurn, program?.revealedCount, JSON.stringify(program?.slots?.length),
        exchange?.decidedCount, hack?.decidedCount, draw?.decidedCount, placedObstacles.length].join('|')
    : ''
  const botAction = useRef(null)
  useEffect(() => {
    botAction.current = () => {
      if (!botStep) return
      const { type, index } = botStep
      const level = players[index]?.bot
      const view = () => botView(currentGame(), index)
      const actions = {
        direction: () => (pendingTurnDirection ? handleConfirmTurnDirection() : setPendingTurnDirection(TURN_BOT_CHOICE)),
        obstacleStart: () => handleStartObstacleTurn(),
        obstaclePick: () => setPendingCell(choosePlacement(view(), level, Math.random)),
        obstacleConfirm: () => handleConfirmPlaceObstacle(),
        obstacleFinish: () => handleFinishObstacleTurn(),
        place: () => {
          const hand = cardState?.hands[index] ?? []
          const choice = hand.length > 0 ? chooseProgram(view(), level, Math.random) : {}
          setCurrentIndex(index)
          handleConfirmPlace({ ...choice, bot: true })
        },
        startTurn: () => handleStartTurn(),
        warp: () => handleChooseWarp(chooseWarpUid(view(), pendingWarp.destinations, level, Math.random)),
        endRound: () => handleEndTurn(),
        keepStart: () => handleStartKeep(),
        keep: () => {
          const hand = cardState.hands[index]
          const cardUids = hand.slice(0, getKeepQuota(exchange, hand.length)).map((card) => card.uid)
          const out = keepCardsAction(currentGame(), { cardUids })
          if (out.ok) applyTurnPatch(out.patch)
        },
        exchange: () => handlePerformExchange(),
        finishExchange: () => handleFinishExchange(),
        hackStart: () => handleHackStart(),
        hackSkip: () => handleHackSkip(),
        finishHack: () => handleFinishHack(),
        drawStart: () => handleDrawStart(),
        drawSkip: () => handleDrawSkip(),
        finishDraw: () => handleFinishDraw(),
        persistentSkip: () => handlePersistentDone(persistent),
      }
      actions[type]?.()
    }
  })
  const botDelay = botStep?.delay
  useEffect(() => {
    if (!botKey || botPaused) return undefined
    const timer = window.setTimeout(() => botAction.current(), botDelay)
    return () => window.clearTimeout(timer)
  }, [botKey, botDelay, botPaused, pendingTurnDirection])
  const botPlacing = programStage === 'placing' && Boolean(players[currentIndex]?.bot)
`)
swap('ซ่อน pop-up', 'moving={animation.moving || autoStep !== null}', 'moving={animation.moving || autoStep !== null || botPlacing}')
swap('ปุ่มหยุด', "      {phase === 'persistent' && (\n", `      {players.length > 0 && players.every((p) => p.bot) && !['home', 'setup', 'settings', 'log', 'test', 'gameover'].includes(phase) && (
        <button className="secondary-button bot-pause" type="button" onClick={() => setBotPaused(!botPaused)}>
          {botPaused ? '▶ เล่นต่อ' : '⏸ หยุดบอท'}
        </button>
      )}

      {phase === 'persistent' && (
`)
swap('เลือกคน/บอท', '            onRename={handleRenamePlayer}\n', `            onRename={handleRenamePlayer}
            onBot={(id, bot) => {
              setBotPaused(false)
              setSetupPlayers((list) => list.map((p) => (p.id === id ? { ...p, bot } : p)))
            }}
`)
swap('หยุดการเดินด้วย', "    if (!autoStep || autoStep === 'wait' || animation.moving) return undefined\n", "    if (!autoStep || autoStep === 'wait' || animation.moving || botPaused) return undefined\n")
swap('deps', "  }, [autoStep, autoKey, animation.moving])\n", "  }, [autoStep, autoKey, animation.moving, botPaused])\n")
swap('เกมใหม่ไม่ค้างหยุด', '    setTurnLog([])\n', '    setTurnLog([])\n    setBotPaused(false)\n')
const direction = text.match(/TURN_DIRECTIONS\b/) ? 'TURN_DIRECTIONS[0].id' : null
if (!direction) missing.push('ทิศวน')
else text = text.replace('TURN_BOT_CHOICE', direction)
for (const name of ['getKeepQuota', 'keepCardsAction', 'useRef', 'TURN_DIRECTIONS']) {
  if (!new RegExp(`import [^;]*?\\b${name}\\b[^;]*?from`, 's').test(text)) missing.push(`import ${name}`)
}
if (missing.length > 0) {
  console.error(`ไม่ได้แก้ไฟล์ใด ๆ: หาจุดแก้ไม่พบ: ${missing.join(', ')}`)
  process.exit(1)
}
writeFileSync(`${FILE}.bak`, original)
writeFileSync(FILE, text.replace(/\n/g, eol))
console.log('แพตช์บอทบนจอสำเร็จ (สำรองเดิมที่ src/App.jsx.bak)')
