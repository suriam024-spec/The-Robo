import { useState } from 'react'
import './styles/main.css'
import Board from './components/Board/Board.jsx'
import BoardSizePanel from './components/Board/BoardSizePanel.jsx'
import CardCountsSummary from './components/Cards/CardCountsSummary.jsx'
import CardSettingsScreen from './components/Cards/CardSettingsScreen.jsx'
import DevScenarioBanner from './components/Dev/DevScenarioBanner.jsx'
import DevScenarioPanel from './components/Dev/DevScenarioPanel.jsx'
import HandoffScreen from './components/HandoffScreen/HandoffScreen.jsx'
import ObstacleHandoffScreen from './components/HandoffScreen/ObstacleHandoffScreen.jsx'
import ObstaclePlacementPanel from './components/Obstacles/ObstaclePlacementPanel.jsx'
import PlayerSetupPanel from './components/Player/PlayerSetupPanel.jsx'
import TurnDirectionScreen from './components/Player/TurnDirectionScreen.jsx'
import TurnPanel from './components/Player/TurnPanel.jsx'
import RoboDirectionPanel from './components/Robo/RoboDirectionPanel.jsx'
import {
  CRASH_LIMIT,
  DEFAULT_BOARD_SIZE,
  DEFAULT_PLAYER_COUNT,
  MAX_PLAYERS,
  MIN_PLAYERS,
  TURN_DIRECTIONS,
} from './data/constants.js'
import {
  DEV_SCENARIOS,
  buildScenarioCardState,
  buildScenarioObstacles,
  buildScenarioVirusState,
} from './data/devScenarios.js'
import { dealPlaceholders } from './data/placeholders.js'
import {
  createRobo,
  finishHoleWarp,
  getStartPosition,
} from './game/movement/movement.js'
import {
  canPlaceObstacle,
  dealObstacles,
  placeObstacle,
} from './game/obstacles/obstacles.js'
import {
  DEFAULT_MOVEMENT_COUNTS,
  MOVEMENT_HAND_SIZE,
  buildMovementDeck,
  canDealMovement,
  getCardCommand,
  validateMovementCounts,
} from './game/cards/movementCards.js'
import {
  DEFAULT_VIRUS_COUNTS,
  VIRUS_HAND_SIZE,
  buildVirusDeck,
  canDealVirus,
  getVirusType,
  validateVirusCounts,
} from './game/cards/virusCards.js'
import { createCardState, playCard, refillHand, swapUnderDeck, topUpHand } from './game/cards/deck.js'
import { createVirusState, isAttachableVirus, playWithVirus } from './game/viruses/virusPlay.js'
import { createDefaultSetupPlayers, getTurnOrder } from './game/players.js'
import {
  applyDamageUids,
  nextBoostBuff,
  resolveDeferredVirus,
  resolvePlay,
  withBoostBuff,
} from './game/turn/playResolution.js'
import { applyCardEvents } from './game/turn/cardEffects.js'
import { crashEndsRound, decideNextTurn, finishRound } from './game/turn/roundEnd.js'
import { getDirectionInfo } from './utils/describe.js'

// จำค่าจำนวนการ์ดที่ตั้งไว้ในเบราว์เซอร์นี้ (ถ้าอ่านไม่ได้หรือค่าไม่ผ่านการตรวจ ใช้ค่าเริ่มต้น)
const COUNTS_STORAGE_KEY = 'therobo.movementCounts.v1' // Movement (M4.1)
const VIRUS_COUNTS_STORAGE_KEY = 'therobo.virusCounts.v1' // Virus (M4.2)

function loadCounts(storageKey, validate, defaults) {
  try {
    const raw = window.localStorage.getItem(storageKey)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (validate(parsed).ok) return parsed
    }
  } catch {
    // อ่านไม่ได้ → ใช้ค่าเริ่มต้น
  }
  return { ...defaults }
}

function saveCounts(storageKey, counts) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(counts))
  } catch {
    // เก็บไม่ได้ก็ใช้ต่อได้ แค่ไม่ถูกจำไว้
  }
}

const loadMovementCounts = () =>
  loadCounts(COUNTS_STORAGE_KEY, validateMovementCounts, DEFAULT_MOVEMENT_COUNTS)
const loadVirusCounts = () =>
  loadCounts(VIRUS_COUNTS_STORAGE_KEY, validateVirusCounts, DEFAULT_VIRUS_COUNTS)

// M4.3 กลุ่ม 3 (ชุด B): แปลงผลดิบของเอนจินเดิน/Virus เป็นฟิลด์ของ lastMove (ข้อความที่แสดงอยู่ใน utils/describe.js)
// movement = ผล movement ของ resolvePlay { cancelled, command, engine }
// รายชื่อ Booster / Booster+ ที่ทำงานตามลำดับ (จาก triggers ของผลดิบ) ใช้แสดงข้อความ (M4.4a)
function boosterIds(engine) {
  return engine.triggers
    .filter((trigger) => trigger.typeId === 'booster' || trigger.typeId === 'booster-plus')
    .map((trigger) => trigger.typeId)
}

function buildMovementFields(label, movement, facingWhenCancelled) {
  if (movement.cancelled) {
    // Movement ถูกยกเลิกทั้งใบ (โคตรไวรัส / โคตรไวรัส+): ไม่เรียกตัวเดิน Robo อยู่ที่เดิมและ Magnet ไม่ทำงานจากการ์ดใบนี้
    return {
      label,
      cancelled: true,
      steps: 0,
      turn: 'NONE',
      reversed: false,
      jumped: false,
      stepsTaken: 0,
      crashed: false,
      blocked: false,
      returnedToStart: false,
      stoppedBy: null,
      destroyed: false,
      extraSteps: 0,
      retreatSteps: 0,
      bounces: [],
      warp: null,
      pendingWarp: false,
      magnetEvents: [],
      boostGained: 0,
      boosters: [],
      facingAfterTurn: facingWhenCancelled,
    }
  }
  const { command, engine } = movement
  return {
    label: command.label,
    steps: command.steps,
    turn: command.turn,
    reversed: command.reverse === true,
    jumped: command.jump === true,
    cancelled: false,
    stepsTaken: engine.stepsTaken,
    crashed: engine.crashed,
    blocked: engine.blocked,
    returnedToStart: engine.returnedToStart,
    stoppedBy: engine.stoppedBy,
    destroyed: engine.destroyed,
    extraSteps: engine.extraSteps,
    retreatSteps: engine.retreatSteps,
    bounces: engine.bounces,
    warp: engine.warp,
    pendingWarp: Boolean(engine.pendingWarp),
    magnetEvents: engine.magnetEvents,
    boostGained: engine.boostGained,
    boosters: boosterIds(engine),
    facingAfterTurn: engine.facingAfterTurn,
  }
}

// สรุปผลของ Virus กลุ่ม 3 (ผลของ applyObstacleVirus ภายใน resolvePlay / resolveDeferredVirus) เก็บใน lastMove.virusResult
function summarizeVirus(virus, ownerName) {
  const engine = virus.immediate ? virus.immediate.engine : null
  return {
    typeId: virus.typeId,
    label: getVirusType(virus.typeId)?.label ?? virus.typeId,
    ownerName,
    targets: virus.targets,
    changes: virus.changes,
    effect: engine
      ? {
          kind: virus.immediate.kind, // 'enter' = ทำงานเหมือน Robo เพิ่งก้าวลง / 'settle' = ขั้น Magnet หลังเดินจบ
          crashed: engine.crashed,
          destroyed: engine.destroyed,
          returnedToStart: engine.returnedToStart,
          stoppedBy: engine.stoppedBy,
          extraSteps: engine.extraSteps,
          retreatSteps: engine.retreatSteps,
          bounces: engine.bounces,
          warp: engine.warp,
          pendingWarp: Boolean(engine.pendingWarp),
          magnetEvents: engine.magnetEvents,
          boostGained: engine.boostGained,
          boosters: boosterIds(engine),
          cardEvents: engine.cardEvents,
        }
      : null,
  }
}

function App() {
  // phase: 'setup' | 'card-settings' | 'direction' | 'obstacle-handoff' | 'obstacle' | 'board' | 'handoff'
  const [phase, setPhase] = useState('setup')

  // Setup
  const [setupPlayers, setSetupPlayers] = useState(createDefaultSetupPlayers)
  const [nextPlayerId, setNextPlayerId] = useState(DEFAULT_PLAYER_COUNT + 1)
  const [direction, setDirection] = useState('RIGHT') // ทิศเริ่มต้นของ Robo (M1)
  const [boardSize, setBoardSize] = useState(DEFAULT_BOARD_SIZE)

  // Game
  const [players, setPlayers] = useState([])
  const [firstPlayerIndex, setFirstPlayerIndex] = useState(0)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [pendingTurnDirection, setPendingTurnDirection] = useState(null)
  const [turnDirection, setTurnDirection] = useState('RIGHT')

  // Robo (M3.1): ตำแหน่ง ทิศ ตัวนับ Crash และผลการเคลื่อนที่ล่าสุด
  const [robo, setRobo] = useState(() => createRobo(DEFAULT_BOARD_SIZE, 'RIGHT'))
  const [crashCount, setCrashCount] = useState(0)
  const [lastMove, setLastMove] = useState(null)
  const [pendingWarp, setPendingWarp] = useState(null) // รอผู้เล่นเลือกปลายทางของ The Hole (M3.3) — ถ้าเกิดจากผลของ Virus จะมี source: 'virus'
  const [deferredVirus, setDeferredVirus] = useState(null) // ผล Virus กลุ่ม 3 ที่รอผู้เล่นเลือกปลายทาง Hole ของ Movement ก่อน (M4.3)
  const [boostBuff, setBoostBuff] = useState(0) // บัพ Booster ที่ติดอยู่ (ก้าวที่บวกเข้า Movement ทุกใบจนจบเทิร์นหรือ Crash) (M4.4a)
  const [roundForcedEnd, setRoundForcedEnd] = useState(false) // มี Crash ในรอบนี้ → จบรอบทันทีเมื่อกดจบตา ข้ามผู้เล่นที่เหลือ (M4.4c)

  // Movement Cards (M4.1): จำนวนต่อชนิดที่ตั้งจากหน้า Setup, สถานะกอง/มือ, เล่นการ์ดตานี้แล้วหรือยัง, ข้อความเหตุการณ์ล่าสุด
  const [movementCounts, setMovementCounts] = useState(loadMovementCounts)
  const [cardState, setCardState] = useState(null) // { drawPile, discardPile, hands } (null ก่อนเริ่มเกม)
  const [cardPlayed, setCardPlayed] = useState(false)
  const [cardLog, setCardLog] = useState('')

  // Virus Cards (M4.2): จำนวนต่อชนิดที่ตั้งจากหน้า Setup, สถานะกอง/มือ Virus, สลับใต้กองตานี้แล้วหรือยัง (ตาละ 1 ครั้ง)
  const [virusCounts, setVirusCounts] = useState(loadVirusCounts)
  const [virusState, setVirusState] = useState(null) // { drawPile, discardPile, hands } (null ก่อนเริ่มเกม)
  const [virusSwapped, setVirusSwapped] = useState(false)

  // Virus WITH กลุ่ม 1-2 (M4.3): สถานะผลของ Virus ที่รอ { pending: คิวที่รอติดกับ Movement ใบถัดไป, blockNext: โล่แอนตี้ไวรัส, blockTurn: โล่แอนตี้ไวรัส+ }
  // และ Virus ที่ผู้เล่นเลือกแนบกับ Movement ของตานี้ (uid ของการ์ดในมือ) — ใช้ตอนกดเล่น Movement เท่านั้น
  const [virusPlay, setVirusPlay] = useState(createVirusState)
  const [attachedVirusUid, setAttachedVirusUid] = useState(null)

  // Obstacle Setup (M3.2)
  const [obstacleHands, setObstacleHands] = useState([]) // มือที่เหลือของผู้เล่นแต่ละคน
  const [placedObstacles, setPlacedObstacles] = useState([])
  const [obstacleTurn, setObstacleTurn] = useState(0) // ลำดับที่ในรอบวาง (0 = คนแรก)
  const [selectedObstacleUid, setSelectedObstacleUid] = useState(null)
  const [pendingCell, setPendingCell] = useState(null)
  const [placementMessage, setPlacementMessage] = useState('')

  // เครื่องมือทดสอบ (ชั่วคราว): สถานการณ์ที่กำลังทดสอบอยู่ (ใช้ได้เฉพาะตอน npm run dev)
  const [activeScenario, setActiveScenario] = useState(null)

  // Turn / Privacy
  const [turnActive, setTurnActive] = useState(false)
  const [handOpen, setHandOpen] = useState(false)
  const [missionOpen, setMissionOpen] = useState(false)

  const turnDirectionInfo = TURN_DIRECTIONS.find((item) => item.id === turnDirection)

  // ผู้เล่นที่กำลังวาง Obstacle (เรียงตามลำดับตาเริ่มจากผู้เล่นคนแรก)
  const inObstaclePhase = phase === 'obstacle' || phase === 'obstacle-handoff'
  const obstaclePlayerIndex = inObstaclePhase
    ? getTurnOrder(firstPlayerIndex, players.length, turnDirectionInfo.step)[obstacleTurn]
    : null
  const currentObstacleHand = inObstaclePhase ? (obstacleHands[obstaclePlayerIndex] ?? []) : []
  const selectedObstacle =
    currentObstacleHand.find((item) => item.uid === selectedObstacleUid) ?? null

  function hidePrivateInfo() {
    setHandOpen(false)
    setMissionOpen(false)
  }

  function handleAddPlayer() {
    if (setupPlayers.length >= MAX_PLAYERS) return
    setSetupPlayers([
      ...setupPlayers,
      { id: nextPlayerId, name: `Player ${setupPlayers.length + 1}` },
    ])
    setNextPlayerId(nextPlayerId + 1)
  }

  function handleRemovePlayer() {
    if (setupPlayers.length <= MIN_PLAYERS) return
    setSetupPlayers(setupPlayers.slice(0, -1))
  }

  function handleRenamePlayer(id, name) {
    setSetupPlayers(
      setupPlayers.map((player) => (player.id === id ? { ...player, name } : player)),
    )
  }

  function handleChangeCardCount(typeId, value) {
    const next = { ...movementCounts, [typeId]: value }
    setMovementCounts(next)
    if (validateMovementCounts(next).ok) saveCounts(COUNTS_STORAGE_KEY, next)
  }

  function handleResetCardCounts() {
    const next = { ...DEFAULT_MOVEMENT_COUNTS }
    setMovementCounts(next)
    saveCounts(COUNTS_STORAGE_KEY, next)
  }

  function handleChangeVirusCount(typeId, value) {
    const next = { ...virusCounts, [typeId]: value }
    setVirusCounts(next)
    if (validateVirusCounts(next).ok) saveCounts(VIRUS_COUNTS_STORAGE_KEY, next)
  }

  function handleResetVirusCounts() {
    const next = { ...DEFAULT_VIRUS_COUNTS }
    setVirusCounts(next)
    saveCounts(VIRUS_COUNTS_STORAGE_KEY, next)
  }

  function resetRobo() {
    setRobo(createRobo(boardSize, direction))
    setCrashCount(0)
    setLastMove(null)
    setPendingWarp(null)
    setDeferredVirus(null)
    setBoostBuff(0)
    setRoundForcedEnd(false)
  }

  function resetCards() {
    setCardState(null)
    setCardPlayed(false)
    setCardLog('')
    setVirusState(null)
    setVirusSwapped(false)
    setVirusPlay(createVirusState())
    setAttachedVirusUid(null)
  }

  // เล่นการ์ด Movement จากมือผู้เล่นปัจจุบัน: การ์ดไปกองทิ้ง แล้วเดินตามคำสั่งของการ์ด (ตาละ 1 ใบ)
  function handlePlayCard(cardUid) {
    if (!cardState || pendingWarp || cardPlayed) return // ต้องเลือกปลายทางของ Hole ให้เสร็จก่อน / เล่นได้ตาละ 1 ใบ

    const card = cardState.hands[currentIndex].find((item) => item.uid === cardUid)
    const command = card ? getCardCommand(card) : null
    if (!command) return

    // Virus ที่ผู้เล่นแนบ (ถ้ามี): Virus ที่ค้างอยู่ทำงานกับ Movement นี้ก่อน แล้ว Virus ที่แนบถูกตรวจว่าถูกยกเลิกหรือไม่
    // ถ้าไม่ถูกยกเลิกจึงเข้าคิว/ตั้งโล่ (Movement → Virus)
    const attachedCard =
      virusState && attachedVirusUid
        ? (virusState.hands[currentIndex].find((item) => item.uid === attachedVirusUid) ?? null)
        : null
    // บัพ Booster ที่ติดอยู่ถูกบวกเข้าก้าวของ Movement ใบนี้ก่อน แล้ว Virus (เช่น ขาหัก) ค่อยปรับต่อ (M4.4a)
    const boostedCommand = withBoostBuff(command, boostBuff)
    const withVirus = playWithVirus(virusPlay, boostedCommand, attachedCard, currentIndex)

    const played = playCard(cardState, currentIndex, cardUid)
    setCardPlayed(true)
    // Virus ที่แนบไปกองทิ้ง (แม้ถูกยกเลิก) และจะถูกจั่วเติมให้ครบ 2 ใบตอนจบตา
    // สถานะมือ/กองหลังเล่นใบนี้ตั้งค่าด้านล่างหลังรู้เหตุการณ์จาก Obstacle ที่ผูกการ์ด (M4.4b)
    const virusAfterPlay = attachedCard
      ? playCard(virusState, currentIndex, attachedCard.uid).state
      : virusState
    setVirusPlay(withVirus.state)
    setAttachedVirusUid(null)

    const nameOf = (index) => players[index]?.name ?? '?'
    const info = {
      viruses: withVirus.applied.map((item) => ({ ...item, ownerName: nameOf(item.ownerIndex) })),
      attached:
        withVirus.virus && withVirus.virus.cancelled
          ? {
              label: withVirus.virus.label,
              cancelledBy: withVirus.virus.cancelledBy.map((item) => ({
                ...item,
                ownerName: nameOf(item.ownerIndex),
              })),
            }
          : null,
    }

    // M4.3 กลุ่ม 3: เล่น Movement (หรือถูกยกเลิก) แล้ว Virus กลุ่ม 3 ที่ไม่ถูกยกเลิกทำงานที่ตำแหน่งสุดท้ายของ Robo
    // ถ้า Movement จบที่ Hole ที่ต้องเลือกปลายทาง ผลของ Virus จะรอ (deferredVirus) จนเลือกเสร็จ
    const result = resolvePlay({ robo, obstacles: placedObstacles, boardSize, withVirus })
    setRobo(result.robo)
    setPlacedObstacles(result.obstacles)
    // Crash จาก Movement และจาก Virus นับรวมกัน (ตกแมพ/พังจาก Destroyer = +1 ต่อครั้ง)
    if (result.crashes > 0) setCrashCount(crashCount + result.crashes)
    // Hole ที่รอเลือกเพราะผลของ Virus ติดป้าย source เพื่อแยกจากของ Movement
    setPendingWarp(
      result.pendingWarp && result.virus ? { ...result.pendingWarp, source: 'virus' } : result.pendingWarp,
    )
    setDeferredVirus(result.deferred)
    // บัพ Booster: หยุดบน Booster (จาก Movement หรือ Virus ที่ทำงานทันที) ได้บัพเพิ่ม / Crash ล้างบัพทั้งหมด
    const nextBuff = nextBoostBuff({ buff: boostBuff, gained: result.boostGained, crashes: result.crashes })
    setBoostBuff(nextBuff)
    // Crash ทุกแบบ (ตกแมพ / Destroyer / Crash จาก Virus) บังคับจบรอบ เมื่อผู้เล่นกดจบตา (M4.4c)
    if (crashEndsRound(result.crashes)) setRoundForcedEnd(true)
    // เหตุการณ์การ์ดจาก Shuffler / Blue Screen / Support / Reset (M4.4b): ใช้กับมือและกองการ์ดของทุกคนต่อจากการเล่นใบนี้
    const cardEffects = applyCardEvents({
      events: result.cardEvents,
      cardState: played.state,
      virusState: virusAfterPlay,
    })
    setCardState(cardEffects.cardState)
    setVirusState(cardEffects.virusState)
    const virusOwner = nameOf(currentIndex)
    setLastMove({
      ...buildMovementFields(command.label, result.movement, robo.facing),
      cardReport: cardEffects.report,
      roundForcedEnd: crashEndsRound(result.crashes),
      boostApplied: result.movement.cancelled ? 0 : boostBuff,
      boostTotal: nextBuff,
      boostCleared: result.crashes > 0 && boostBuff + result.boostGained > 0,
      viruses: info.viruses,
      attached: info.attached,
      virusResult: result.virus ? summarizeVirus(result.virus, virusOwner) : null,
      virusDeferred: result.deferred
        ? { label: getVirusType(result.deferred.typeId)?.label ?? result.deferred.typeId, ownerName: virusOwner }
        : null,
    })
  }

  // เลือก/ยกเลิก Virus ที่จะแนบกับ Movement ของตานี้ (แนบได้ตาละ 1 ใบ เฉพาะ Virus ที่ทำงานแล้ว (กลุ่ม 1-2) และก่อนเล่น Movement)
  function handleToggleAttachVirus(cardUid) {
    if (!virusState || cardPlayed || pendingWarp) return
    const card = virusState.hands[currentIndex].find((item) => item.uid === cardUid)
    if (!card || !isAttachableVirus(card.typeId)) return
    setAttachedVirusUid(attachedVirusUid === cardUid ? null : cardUid)
  }

  // สลับ Virus ใต้กอง (GDD หัวข้อ 25): ใบที่เลือกไปใต้กอง แล้วจั่วใบบนสุดมาแทน ตาละ 1 ครั้ง เฉพาะตอนมี Virus ครบ 2 ใบ
  // ข้อความเหตุการณ์ไม่บอกชื่อการ์ด (บรรทัดสถานะผู้เล่นคนอื่นอาจเห็น)
  function handleSwapVirus(cardUid) {
    if (!virusState || virusSwapped) return
    if (virusState.hands[currentIndex].length < VIRUS_HAND_SIZE) return
    if (!virusState.hands[currentIndex].some((item) => item.uid === cardUid)) return

    const result = swapUnderDeck(virusState, currentIndex, cardUid)
    setVirusState(result.state)
    setVirusSwapped(true)
    if (attachedVirusUid === cardUid) setAttachedVirusUid(null) // ใบที่แนบไว้ถูกสลับไปใต้กอง
    const notes = []
    if (result.reshuffled) notes.push('สับกองทิ้งเป็นกองจั่วใหม่')
    if (result.drawn.uid === cardUid) notes.push('กองไม่มีใบอื่น ได้ใบเดิมกลับมา')
    setCardLog(
      `${players[currentIndex].name} สลับ Virus 1 ใบใต้กอง แล้วจั่วใหม่ 1 ใบ${notes.length > 0 ? ` (${notes.join(' · ')})` : ''}`,
    )
  }

  function handleChooseWarp(destinationUid) {
    if (!pendingWarp) return

    // วาร์ปเสร็จแล้วต่อด้วยขั้น Magnet (ถ้าปลายทางอยู่ในระยะ Magnet จะถูกดึง)
    const done = finishHoleWarp(robo, pendingWarp, destinationUid, placedObstacles, boardSize)
    const afterWarp = applyDamageUids(placedObstacles, done.damageUids)

    if (pendingWarp.source === 'virus') {
      // Hole ที่รอเลือกเกิดจากผลของ Virus กลุ่ม 3: เก็บผลวาร์ปไว้ในผลของ Virus
      setRobo(done.robo)
      setPlacedObstacles(afterWarp)
      setPendingWarp(null)
      setLastMove({
        ...lastMove,
        virusResult: {
          ...lastMove.virusResult,
          effect: {
            ...lastMove.virusResult.effect,
            pendingWarp: false,
            warp: done.warp,
            magnetEvents: done.magnetEvents,
          },
        },
      })
      return
    }

    if (deferredVirus) {
      // Movement จบด้วย Hole ที่ต้องเลือก: ตอนนี้วาร์ปเสร็จแล้ว ให้ Virus ที่รอทำงานที่ตำแหน่งหลังวาร์ป
      const ran = resolveDeferredVirus({
        robo: done.robo,
        obstacles: afterWarp,
        boardSize,
        deferred: deferredVirus,
      })
      setRobo(ran.robo)
      setPlacedObstacles(ran.obstacles)
      if (ran.crashes > 0) setCrashCount(crashCount + ran.crashes)
      const nextBuff = nextBoostBuff({ buff: boostBuff, gained: ran.boostGained, crashes: ran.crashes })
      setBoostBuff(nextBuff)
      if (crashEndsRound(ran.crashes)) setRoundForcedEnd(true)
      // เหตุการณ์การ์ดของ Virus ที่ทำงานหลังเลือกปลายทาง Hole (M4.4b)
      const cardEffects = applyCardEvents({ events: ran.cardEvents, cardState, virusState })
      setCardState(cardEffects.cardState)
      setVirusState(cardEffects.virusState)
      setPendingWarp(ran.pendingWarp ? { ...ran.pendingWarp, source: 'virus' } : null)
      setDeferredVirus(null)
      setLastMove({
        ...lastMove,
        pendingWarp: false,
        warp: done.warp,
        magnetEvents: done.magnetEvents,
        virusDeferred: null,
        boostTotal: nextBuff,
        boostCleared: ran.crashes > 0 && boostBuff + ran.boostGained > 0,
        cardReport: cardEffects.report,
        roundForcedEnd: lastMove.roundForcedEnd || crashEndsRound(ran.crashes),
        virusResult: summarizeVirus(ran.virus, players[deferredVirus.ownerIndex]?.name ?? '?'),
      })
      return
    }

    setRobo(done.robo)
    setPlacedObstacles(afterWarp)
    setPendingWarp(null)
    setLastMove({
      ...lastMove,
      pendingWarp: false,
      warp: done.warp,
      magnetEvents: done.magnetEvents,
    })
  }

  function resetObstacles() {
    setObstacleHands([])
    setPlacedObstacles([])
    setObstacleTurn(0)
    setSelectedObstacleUid(null)
    setPendingCell(null)
    setPlacementMessage('')
  }

  function handleStartObstacleTurn() {
    setSelectedObstacleUid(currentObstacleHand.length > 0 ? currentObstacleHand[0].uid : null)
    setPendingCell(null)
    setPlacementMessage('')
    setPhase('obstacle')
  }

  function handleObstacleCellClick(row, col) {
    if (currentObstacleHand.length === 0) return

    const check = canPlaceObstacle(row, col, boardSize, placedObstacles)
    if (!check.ok) {
      setPendingCell(null)
      setPlacementMessage(check.message)
      return
    }
    setPendingCell({ row, col })
    setPlacementMessage('')
  }

  function handleConfirmPlaceObstacle() {
    if (!selectedObstacle || !pendingCell) return

    const result = placeObstacle(
      placedObstacles,
      selectedObstacle,
      pendingCell.row,
      pendingCell.col,
      boardSize,
      obstaclePlayerIndex,
    )
    if (!result.ok) {
      setPendingCell(null)
      setPlacementMessage(result.message)
      return
    }

    const remaining = currentObstacleHand.filter((item) => item.uid !== selectedObstacle.uid)
    setPlacedObstacles(result.placed)
    setObstacleHands(
      obstacleHands.map((hand, index) => (index === obstaclePlayerIndex ? remaining : hand)),
    )
    setSelectedObstacleUid(remaining.length > 0 ? remaining[0].uid : null)
    setPendingCell(null)
    setPlacementMessage('')
  }

  function handleFinishObstacleTurn() {
    if (currentObstacleHand.length > 0) return

    setSelectedObstacleUid(null)
    setPendingCell(null)
    setPlacementMessage('')

    if (obstacleTurn + 1 < players.length) {
      setObstacleTurn(obstacleTurn + 1)
      setPhase('obstacle-handoff')
      return
    }

    // ทุกคนวางครบแล้ว → เริ่มเกมที่ผู้เล่นคนแรก
    setCurrentIndex(firstPlayerIndex)
    setTurnActive(false)
    hidePrivateInfo()
    setPhase('board')
  }

  function handleStartGame() {
    // การ์ดไม่พอแจก (หน้า Setup แจ้งเตือนอยู่แล้ว)
    if (!canDealMovement(movementCounts, setupPlayers.length).ok) return
    if (!canDealVirus(virusCounts, setupPlayers.length).ok) return

    const readyPlayers = setupPlayers.map((player, index) => ({
      id: player.id,
      name: player.name.trim() || `Player ${index + 1}`,
      ...dealPlaceholders(index),
    }))
    const randomFirst = Math.floor(Math.random() * readyPlayers.length)

    resetRobo()
    resetObstacles()
    setActiveScenario(null)
    setCardState(createCardState(buildMovementDeck(movementCounts), readyPlayers.length, MOVEMENT_HAND_SIZE))
    setCardPlayed(false)
    setCardLog('')
    setVirusState(createCardState(buildVirusDeck(virusCounts), readyPlayers.length, VIRUS_HAND_SIZE))
    setVirusSwapped(false)
    setVirusPlay(createVirusState())
    setAttachedVirusUid(null)
    setPlayers(readyPlayers)
    setFirstPlayerIndex(randomFirst)
    setCurrentIndex(randomFirst)
    setPendingTurnDirection(null)
    setTurnActive(false)
    hidePrivateInfo()
    setPhase('direction')
  }

  // เครื่องมือทดสอบ (ชั่วคราว): ข้ามไปหน้ากระดานทันที โดยวาง Robo และ Obstacle ตามสถานการณ์
  // ไม่เปลี่ยนกติกาเกม: เล่นต่อด้วยฟังก์ชันเดินและจบตาตัวเดิมทั้งหมด (ผู้เล่นคนแรกเริ่มตาแล้ว วนขวา)
  function handleStartScenario(scenario) {
    const scenarioPlayers = scenario.playerCount ? setupPlayers.slice(0, scenario.playerCount) : setupPlayers
    const readyPlayers = scenarioPlayers.map((player, index) => ({
      id: player.id,
      name: player.name.trim() || `Player ${index + 1}`,
      ...dealPlaceholders(index),
    }))

    setBoardSize(scenario.boardSize)
    setRobo({ ...scenario.robo })
    setCrashCount(0)
    setLastMove(null)
    setPendingWarp(null)
    setDeferredVirus(null)
    setBoostBuff(0)
    setRoundForcedEnd(false)
    resetObstacles()
    setPlacedObstacles(buildScenarioObstacles(scenario))
    setCardState(buildScenarioCardState(scenario, readyPlayers.length))
    setCardPlayed(false)
    setCardLog('')
    setVirusState(buildScenarioVirusState(scenario, readyPlayers.length))
    setVirusSwapped(false)
    setVirusPlay(createVirusState())
    setAttachedVirusUid(null)
    setPlayers(readyPlayers)
    setFirstPlayerIndex(0)
    setCurrentIndex(0)
    setTurnDirection('RIGHT')
    setPendingTurnDirection(null)
    setTurnActive(true)
    hidePrivateInfo()
    setActiveScenario(scenario)
    setPhase('board')
  }

  function handleExitScenario() {
    setTurnActive(false)
    hidePrivateInfo()
    setPendingTurnDirection(null)
    resetRobo()
    resetObstacles()
    resetCards()
    setActiveScenario(null)
    setPhase('setup')
  }

  function handleBackToSetup() {
    setPendingTurnDirection(null)
    setPhase('setup')
  }

  // หน้าแยกตั้งค่าจำนวนการ์ด (M4.2.1): ค่าผู้เล่น/กระดาน/ทิศของ Robo อยู่ใน State ของ App จึงไม่หายตอนกลับมา
  function handleOpenCardSettings() {
    setPhase('card-settings')
  }

  function handleConfirmTurnDirection() {
    if (!pendingTurnDirection) return
    setTurnDirection(pendingTurnDirection)
    setCurrentIndex(firstPlayerIndex)
    setTurnActive(false)
    hidePrivateInfo()

    // M3.2: แจก Obstacle ให้ทุกคน แล้วเริ่มรอบวาง Obstacle จากผู้เล่นคนแรก
    setObstacleHands(dealObstacles(players.length, boardSize))
    setPlacedObstacles([])
    setObstacleTurn(0)
    setSelectedObstacleUid(null)
    setPendingCell(null)
    setPlacementMessage('')
    setPhase('obstacle-handoff')
  }

  function handleStartTurn() {
    hidePrivateInfo()
    setCardPlayed(false)
    setVirusSwapped(false)
    setAttachedVirusUid(null)
    setTurnActive(true)
    setPhase('board')
  }

  function handleEndTurn() {
    if (pendingWarp) return // ต้องเลือกปลายทางของ Hole ก่อนจบตา

    // เติมมือเมื่อมือหมด (ตัวแทนชั่วคราวของขั้น Draw/Refill ใน GDD หัวข้อ 26 จะย้ายไปผูกระบบรอบจริงใน M5)
    // และจั่ว Virus ให้ครบ 2 ใบ (ตัวแทนชั่วคราวของ Virus Draw ใน GDD หัวข้อ 25 จะย้ายไป M5 เช่นกัน — V3)
    const events = []
    if (cardState) {
      const refill = refillHand(cardState, currentIndex, MOVEMENT_HAND_SIZE)
      setCardState(refill.state)
      if (refill.refilled) {
        events.push(
          `${players[currentIndex].name} มือหมด เติมมือ ${refill.drawn.length} ใบ${refill.reshuffled ? ' (สับกองทิ้งเป็นกองจั่วใหม่)' : ''}`,
        )
      }
    }
    if (virusState) {
      const topUp = topUpHand(virusState, currentIndex, VIRUS_HAND_SIZE)
      setVirusState(topUp.state)
      if (topUp.drawn.length > 0) {
        events.push(
          `${players[currentIndex].name} จั่ว Virus เติมให้ครบ ${VIRUS_HAND_SIZE} ใบ (จั่ว ${topUp.drawn.length} ใบ${topUp.reshuffled ? ' · สับกองทิ้งเป็นกองจั่วใหม่' : ''})`,
        )
      }
    }
    // M4.4c: Crash ทุกแบบบังคับจบรอบ — ข้ามผู้เล่นที่เหลือ แล้วทำขั้นปิดรอบเหมือนปกติ รอบใหม่เริ่มที่ผู้เล่นคนแรก
    const decision = decideNextTurn({
      currentIndex,
      playerCount: players.length,
      step: turnDirectionInfo.step,
      firstPlayerIndex,
      forced: roundForcedEnd,
    })
    if (decision.skipped.length > 0) {
      events.push(`Crash! รอบนี้จบทันที ข้ามผู้เล่น: ${decision.skipped.map((index) => players[index].name).join(', ')}`)
    }
    if (events.length > 0) setCardLog(events.join(' / '))
    setCardPlayed(false)
    setVirusSwapped(false)
    setAttachedVirusUid(null) // ถ้าแนบไว้แล้วไม่ได้เล่น Movement Virus ใบนั้นยังอยู่ในมือ ไม่ถูกใช้

    const nextIndex = decision.nextIndex

    // ตัวแทนชั่วคราวของ "จบรอบเกม" (M3): ผู้เล่นคนสุดท้ายของรอบกดจบตา (หรือมี Crash ในรอบนี้) → ลดตัวนับชำรุดลง 1,
    // บัพ Booster หมดอายุ, แอนตี้ไวรัส+ หมดอายุ (ถ้าจบเพราะ Crash คิว Virus ที่รอผลถูกล้างด้วย) จะย้ายไปผูกกับระบบรอบจริงใน M5
    if (decision.roundEnds) {
      const closed = finishRound({ obstacles: placedObstacles, virusPlay, forced: roundForcedEnd })
      setPlacedObstacles(closed.obstacles)
      setBoostBuff(closed.boostBuff)
      setVirusPlay(closed.virusPlay)
    }
    setRoundForcedEnd(false)

    setTurnActive(false)
    hidePrivateInfo()
    setCurrentIndex(nextIndex)
    setPhase('handoff')
  }

  function handleResetGame() {
    const confirmed = window.confirm('ต้องการรีเซ็ตเกมและกลับไปตั้งค่าผู้เล่นหรือไม่?')
    if (!confirmed) return
    setTurnActive(false)
    hidePrivateInfo()
    setPendingTurnDirection(null)
    resetRobo()
    resetObstacles()
    resetCards()
    setActiveScenario(null)
    setPhase('setup')
  }

  const isScreenMode =
    phase === 'direction' ||
    phase === 'handoff' ||
    phase === 'obstacle-handoff' ||
    phase === 'card-settings'
  // หน้า Setup แสดงตัวอย่าง Robo ตามขนาดและทิศที่เลือก, ตอนเล่นใช้ตำแหน่งจริงจาก State
  const displayRobo = phase === 'setup' ? createRobo(boardSize, direction) : robo
  const startPosition = getStartPosition(boardSize)
  const displayFacing = getDirectionInfo(displayRobo.facing)

  return (
    <main className={`game-shell ${isScreenMode ? 'screen-mode' : ''}`}>
      <header className="game-header">
        <div className="eyebrow">BOARD GAME PROTOTYPE</div>
        <h1>The Robo</h1>
        <p className="subtitle">วางแผนให้ดี แล้วพา Robo ออกผจญภัย</p>
      </header>

      {phase === 'setup' && (
        <>
          <Board robo={displayRobo} boardSize={boardSize} obstacles={placedObstacles} />
          <div className="side-stack">
            <PlayerSetupPanel
              players={setupPlayers}
              onAdd={handleAddPlayer}
              onRemove={handleRemovePlayer}
              onRename={handleRenamePlayer}
            />
            <BoardSizePanel boardSize={boardSize} onChange={setBoardSize} />
            <RoboDirectionPanel direction={direction} onChange={setDirection} />
            <CardCountsSummary
              movementCounts={movementCounts}
              virusCounts={virusCounts}
              playerCount={setupPlayers.length}
              onOpen={handleOpenCardSettings}
            />
            <button
              className="primary-button"
              type="button"
              disabled={
                !canDealMovement(movementCounts, setupPlayers.length).ok ||
                !canDealVirus(virusCounts, setupPlayers.length).ok
              }
              onClick={handleStartGame}
            >
              เริ่มเกม · สุ่มผู้เล่นคนแรก
            </button>
            {import.meta.env.DEV && (
              <DevScenarioPanel scenarios={DEV_SCENARIOS} onStart={handleStartScenario} />
            )}
          </div>
        </>
      )}

      {phase === 'card-settings' && (
        <CardSettingsScreen
          movementCounts={movementCounts}
          virusCounts={virusCounts}
          playerCount={setupPlayers.length}
          onChangeMovement={handleChangeCardCount}
          onResetMovement={handleResetCardCounts}
          onChangeVirus={handleChangeVirusCount}
          onResetVirus={handleResetVirusCounts}
          onBack={handleBackToSetup}
        />
      )}

      {phase === 'direction' && (
        <TurnDirectionScreen
          firstPlayerName={players[firstPlayerIndex].name}
          selected={pendingTurnDirection}
          onSelect={setPendingTurnDirection}
          onConfirm={handleConfirmTurnDirection}
          onBack={handleBackToSetup}
        />
      )}

      {phase === 'obstacle-handoff' && (
        <ObstacleHandoffScreen
          playerName={players[obstaclePlayerIndex].name}
          obstacleCount={currentObstacleHand.length}
          step={obstacleTurn + 1}
          total={players.length}
          onStart={handleStartObstacleTurn}
        />
      )}

      {phase === 'obstacle' && (
        <>
          <Board
            robo={displayRobo}
            boardSize={boardSize}
            obstacles={placedObstacles}
            pendingCell={pendingCell}
            pendingTypeId={selectedObstacle ? selectedObstacle.typeId : null}
            onCellClick={handleObstacleCellClick}
          />
          <div className="side-stack">
            <ObstaclePlacementPanel
              playerName={players[obstaclePlayerIndex].name}
              step={obstacleTurn + 1}
              total={players.length}
              hand={currentObstacleHand}
              selectedUid={selectedObstacleUid}
              pendingCell={pendingCell}
              message={placementMessage}
              onSelect={setSelectedObstacleUid}
              onConfirm={handleConfirmPlaceObstacle}
              onFinish={handleFinishObstacleTurn}
              onResetGame={handleResetGame}
            />
          </div>
        </>
      )}

      {phase === 'board' && (
        <>
          <Board
            robo={displayRobo}
            boardSize={boardSize}
            obstacles={placedObstacles}
            warpOptions={pendingWarp ? pendingWarp.destinations : []}
          />
          <div className="side-stack">
            {import.meta.env.DEV && activeScenario && (
              <DevScenarioBanner
                scenario={activeScenario}
                onRestart={() => handleStartScenario(activeScenario)}
                onExit={handleExitScenario}
              />
            )}
            <TurnPanel
              players={players}
              currentIndex={currentIndex}
              turnOrder={getTurnOrder(firstPlayerIndex, players.length, turnDirectionInfo.step)}
              turnDirectionLabel={turnDirectionInfo.label}
              turnActive={turnActive}
              handOpen={handOpen}
              missionOpen={missionOpen}
              crashCount={crashCount}
              lastMove={lastMove}
              pendingWarp={pendingWarp}
              hand={cardState ? cardState.hands[currentIndex] : []}
              drawCount={cardState ? cardState.drawPile.length : 0}
              discardCount={cardState ? cardState.discardPile.length : 0}
              cardPlayed={cardPlayed}
              virusHand={virusState ? virusState.hands[currentIndex] : []}
              virusDrawCount={virusState ? virusState.drawPile.length : 0}
              virusDiscardCount={virusState ? virusState.discardPile.length : 0}
              virusSwapped={virusSwapped}
              virusPlay={virusPlay}
              boostBuff={boostBuff}
              roundForcedEnd={roundForcedEnd}
              attachedVirusUid={attachedVirusUid}
              cardLog={cardLog}
              onStartTurn={handleStartTurn}
              onToggleHand={() => setHandOpen(!handOpen)}
              onToggleMission={() => setMissionOpen(!missionOpen)}
              onPlayCard={handlePlayCard}
              onSwapVirus={handleSwapVirus}
              onToggleAttachVirus={handleToggleAttachVirus}
              onChooseWarp={handleChooseWarp}
              onEndTurn={handleEndTurn}
              onResetGame={handleResetGame}
            />
          </div>
        </>
      )}

      {phase === 'handoff' && (
        <HandoffScreen
          nextPlayerName={players[currentIndex].name}
          onStartTurn={handleStartTurn}
        />
      )}

      {!isScreenMode && (
        <footer className="game-footer">
          <span>
            ROBO POSITION{' '}
            <strong>
              แถว {displayRobo.row + 1} · คอลัมน์ {displayRobo.col + 1}
              {displayRobo.row === startPosition.row && displayRobo.col === startPosition.col
                ? ' (START)'
                : ''}
            </strong>
          </span>
          <span>FACING <strong>{displayRobo.facing} {displayFacing.arrow}</strong></span>
          <span>CRASH <strong>{crashCount} / {CRASH_LIMIT}</strong></span>
        </footer>
      )}
    </main>
  )
}

export default App