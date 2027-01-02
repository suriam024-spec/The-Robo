import { useState, useEffect, useRef } from 'react'
import './styles/main.css'
import BotStage from './components/Game/BotStage.jsx'
import { nextBotStep } from './game/bots/driver.js'
import { chooseProgram, choosePlacement, chooseWarpUid } from './game/bots/bot.js'
import { botView } from './game/bots/simulate.js'
import PersistentScreen from './components/Match/PersistentScreen.jsx'
import { toPlacedObstacles } from './game/obstacles/persistent.js'
import LogScreen from './components/Menu/LogScreen.jsx'
import { buildRecord, saveRecord } from './data/gameHistory.js'
import TurnLog from './components/Game/TurnLog.jsx'
import { describeLastMove } from './utils/describe.js'
import GameSheet from './components/Game/GameSheet.jsx'
import BoardPeek from './components/Game/BoardPeek.jsx'
import { useRoboAnimation } from './utils/useRoboAnimation.js'
import Board from './components/Board/Board.jsx'
import BoardSizePanel from './components/Board/BoardSizePanel.jsx'
import HomeScreen from './components/Menu/HomeScreen.jsx'
import SettingsScreen from './components/Menu/SettingsScreen.jsx'
import DevScenarioBanner from './components/Dev/DevScenarioBanner.jsx'
import DevScenarioPanel from './components/Dev/DevScenarioPanel.jsx'
import ExchangeScreen from './components/Exchange/ExchangeScreen.jsx'
import HackScreen from './components/Hack/HackScreen.jsx'
import DrawScreen from './components/Draw/DrawScreen.jsx'
import HandoffScreen from './components/HandoffScreen/HandoffScreen.jsx'
import ObstacleHandoffScreen from './components/HandoffScreen/ObstacleHandoffScreen.jsx'
import ObstaclePlacementPanel from './components/Obstacles/ObstaclePlacementPanel.jsx'
import PlayerSetupPanel from './components/Player/PlayerSetupPanel.jsx'
import TurnDirectionScreen from './components/Player/TurnDirectionScreen.jsx'
import TurnPanel from './components/Player/TurnPanel.jsx'
import RoboDirectionPanel from './components/Robo/RoboDirectionPanel.jsx'
import {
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
import { loadRules, saveRules } from './data/ruleSettings.js'
import { createRules } from './data/gameConfig.js'
import { createMatch } from './game/rules/victory.js'
import { describeMission, describeProgress } from './utils/missionText.js'
import ScorePanel from './components/Match/ScorePanel.jsx'
import GameOverScreen from './components/Match/GameOverScreen.jsx'
import {
  createRobo,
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
import { createCardState } from './game/cards/deck.js'
import { createVirusState, isAttachableVirus } from './game/viruses/virusPlay.js'
import { createDefaultSetupPlayers, getTurnOrder } from './game/players.js'
import { chooseWarpAction } from './game/turn/turnActions.js'
import {
  getExchangePhase,
  getKeepQuota,
  keepCardsAction,
  nextKeeper,
  performExchangeAction,
} from './game/turn/exchange.js'
import {
  canSwapVirus,
  getDrawPhase,
  nextDrawer,
  skipDrawAction,
  swapVirusAction,
} from './game/turn/draw.js'
import {
  getHackOptions,
  getHackPhase,
  nextHacker,
  skipHackAction,
  useHackAction as applyHackAction, // ตั้งชื่อใหม่: ชื่อขึ้นต้นด้วย use ทำให้ eslint เข้าใจว่าเป็น React Hook
} from './game/turn/hack.js'
import {
  createProgram,
  finishDrawAction,
  finishExchangeAction,
  finishHackAction,
  finishRevealAction,
  getProgramPhase,
  nextPlacer,
  placeProgramAction,
  revealNextAction,
} from './game/turn/programPhase.js'
import { getDirectionInfo } from './utils/describe.js'

// ขั้นตอนบนหน้าจอของผู้เล่นที่ถึงคิว Hack (M5.4 ชุด B)
// step: handoff → choose → target → (give → take) | confirm | (target-handoff → pick-virus) | pick-virus(ม้าโทรจัน) → spy (เฉพาะยอดสายลับ)
function emptyHackUi() {
  return { step: 'handoff', cardUid: null, targetIndex: null, giveUid: null, takeUid: null, pickUid: null, spy: null }
}

// ขั้นตอนบนหน้าจอของผู้เล่นที่ถึงคิวขั้นจั่ว Virus (M5.5 ชุด B): handoff → choose → (สลับแล้ว) result
function emptyDrawUi() {
  return { step: 'handoff', cardUid: null, result: null }
}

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

function App() {
  // phase: 'setup' | 'card-settings' | 'direction' | 'obstacle-handoff' | 'obstacle' | 'board' | 'handoff'
  const [phase, setPhase] = useState('home')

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
  // ปุ่มสลับ Virus ใต้กองใน Program ถูกเอาออกแล้ว (ย้ายไปขั้นจั่ว Virus M5.5) แต่ turnActions.js ยังส่ง patch.virusSwapped (ล็อกด้วยเทสต์) จึงเหลือไว้แค่ setter ให้ turnSetters
  const [, setVirusSwapped] = useState(false)

  // Virus WITH กลุ่ม 1-2 (M4.3): สถานะผลของ Virus ที่รอ { pending: คิวที่รอติดกับ Movement ใบถัดไป, blockNext: โล่แอนตี้ไวรัส, blockTurn: โล่แอนตี้ไวรัส+ }
  // และ Virus ที่ผู้เล่นเลือกแนบกับ Movement ของตานี้ (uid ของการ์ดในมือ) — ใช้ตอนกดเล่น Movement เท่านั้น
  const [virusPlay, setVirusPlay] = useState(createVirusState)
  const [attachedVirusUid, setAttachedVirusUid] = useState(null)

  // ขั้น Program (M5.1): program = สถานะรอบ (ลำดับ/การ์ดที่วางคว่ำ/จำนวนที่วางและเปิดแล้ว) ดู game/turn/programPhase.js
  // selectedCardUid = Movement ที่ผู้เล่นกำลังเลือกจะวาง (ยังไม่ยืนยัน)
  const [program, setProgram] = useState(null)
  const [selectedCardUid, setSelectedCardUid] = useState(null)

  // ขั้นแลกการ์ด (M5.3 ชุด B): exchange = สถานะขั้นแลก (game/turn/exchange.js) / protectCount = จำนวนครั้งที่ The Protect ทำงานในรอบนี้
  // keepSelection = ใบที่ผู้เล่นกำลังเลือกเก็บ (ยังไม่ยืนยัน) / keeperReady = ผู้เล่นที่ถึงคิวเลือกเก็บกดรับเครื่องแล้ว
  const [exchange, setExchange] = useState(null)
  const [protectCount, setProtectCount] = useState(0)
  const [keepSelection, setKeepSelection] = useState([])
  const [keeperReady, setKeeperReady] = useState(false)

  // ขั้น Hack (M5.4 ชุด B): hack = สถานะขั้น Hack (game/turn/hack.js) / hackUi = ขั้นตอนบนหน้าจอของผู้เล่นที่ถึงคิว
  const [hack, setHack] = useState(null)
  const [hackUi, setHackUi] = useState(emptyHackUi)

  // ขั้นจั่ว Virus (M5.5 ชุด B): draw = สถานะขั้นจั่ว (game/turn/draw.js) / drawUi = ขั้นตอนบนหน้าจอของผู้เล่นที่ถึงคิว
  const [draw, setDraw] = useState(null)
  const [drawUi, setDrawUi] = useState(emptyDrawUi)

  // ภารกิจ คะแนน และจบเกม (M6.1)
  const [match, setMatch] = useState(null)
  // Persistent Obstacle: ค้างข้ามเกมจนกว่าจะเริ่มชุดใหม่จากหน้าแรก
  const [persistent, setPersistent] = useState([])
  const [chooser, setChooser] = useState('')
  const [botPaused, setBotPaused] = useState(false)
  const [turnLog, setTurnLog] = useState([])
  const [stepDelay, setStepDelay] = useState(350) // ความเร็วหุ่น (มิลลิวินาทีต่อช่อง) 0 = ปิด
  const [rules, setRules] = useState(loadRules)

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

  // ขั้น Program (M5.1): 'placing' = กำลังวางคว่ำ / 'reveal' = กำลังเปิดทีละคน / 'done' = เปิดครบแล้ว รอกดจบรอบ
  const programStage = getProgramPhase(program)
  const doneCount = !program ? 0 : programStage === 'placing' ? program.placedCount : program.revealedCount
  const doneFlags = program
    ? players.map((_, index) => program.order.indexOf(index) < doneCount)
    : []
  const nextRevealerName =
    program && program.revealedCount < program.order.length
      ? (players[program.order[program.revealedCount]]?.name ?? '')
      : ''

  // ขั้นแลกการ์ด (M5.3 ชุด B): ผู้เล่นที่ต้องเลือกเก็บคนถัดไป (ถ้ามี) มือของเขา และจำนวนใบที่ต้องเก็บ
  const exchangePhase = getExchangePhase(exchange)
  const keeperIndex = nextKeeper(exchange)
  const keeperHand = keeperIndex !== null && cardState ? cardState.hands[keeperIndex] : []
  const keepQuota = exchange && keeperIndex !== null ? getKeepQuota(exchange, keeperHand.length) : 0
  const exchangeStage =
    exchangePhase === 'keeping' ? (keeperReady ? 'keep' : 'keep-handoff') : exchangePhase === 'ready' ? 'ready' : 'summary'

  // ขั้น Hack (M5.4 ชุด B): ผู้เล่นที่ถึงคิว / ตัวเลือกการ์ด Hack ในมือเขา / การ์ดที่เลือก / เป้าหมาย / รายการ Virus ที่ต้องเลือกส่ง
  const hackPhase = getHackPhase(hack)
  const hackerIndex = nextHacker(hack)
  const hackReady = hackerIndex !== null && cardState && virusState
  const hackOptions = hackReady ? getHackOptions(currentGame(), hackerIndex) : []
  const hackCard = hackReady ? (virusState.hands[hackerIndex].find((item) => item.uid === hackUi.cardUid) ?? null) : null
  const hackType = hackCard ? getVirusType(hackCard.typeId) : null
  const hackSelected = hackCard
    ? { cardUid: hackCard.uid, typeId: hackCard.typeId, label: hackType?.label ?? hackCard.typeId, summary: hackType?.summary ?? '' }
    : null
  const hackOption = hackOptions.find((item) => item.cardUid === hackUi.cardUid) ?? null
  const hackTargets = hackOption ? hackOption.targets.map((index) => ({ index, name: players[index].name })) : []
  const hackTargetName = hackUi.targetIndex !== null ? players[hackUi.targetIndex].name : ''
  const hackSendVirus = hackCard?.typeId === 'send-virus'
  const hackPickList =
    hackReady && hackUi.targetIndex !== null
      ? hackSendVirus
        ? virusState.hands[hackUi.targetIndex]
        : virusState.hands[hackerIndex].filter((item) => item.uid !== hackUi.cardUid)
      : []
  const hackStage = hackUi.step === 'spy' ? 'spy' : hackPhase === 'done' ? 'summary' : hackUi.step
  const hackCanBack =
    ['target', 'give', 'take', 'confirm'].includes(hackUi.step) ||
    (hackUi.step === 'pick-virus' && hackCard?.typeId === 'trojan-horse')

  // ขั้นจั่ว Virus (M5.5 ชุด B): ผู้เล่นที่ถึงคิว / มือ Virus ของเขา / สลับได้ไหม (มี Virus ตั้งแต่ 2 ใบ ณ ตอนถึงตา)
  const drawPhase = getDrawPhase(draw)
  const drawerIndex = nextDrawer(draw)
  const drawReady = drawerIndex !== null && virusState
  const drawHand = drawReady ? virusState.hands[drawerIndex] : []
  const drawCanSwap = drawReady ? canSwapVirus(currentGame(), drawerIndex) : false
  const drawStage = drawUi.step === 'result' ? 'result' : drawPhase === 'done' ? 'summary' : drawUi.step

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

  function handleSaveSettings({ movement, virus, rules: nextRules }) {
    setMovementCounts(movement)
    saveCounts(COUNTS_STORAGE_KEY, movement)
    setVirusCounts(virus)
    saveCounts(VIRUS_COUNTS_STORAGE_KEY, virus)
    handleChangeRules(nextRules)
  }

  function handleChangeRules(next) {
    setRules(next)
    saveRules(next)
  }

  // สร้างเกม: แจกภารกิจตามชนิด Obstacle ของเกมนี้ แล้วเขียนข้อความภารกิจลงผู้เล่น
  function startMatch(list, obstacleTypeIds, preset = {}) {
    setTurnLog([])
    setBotPaused(false)
    const matchRules = createRules(preset.rules ?? rules)
    const created = { ...createMatch({ playerCount: list.length, obstacleTypeIds, rules: matchRules }), ...preset, rules: matchRules }
    setMatch(created)
    setPlayers(list.map((player, index) => ({ ...player, mission: describeMission(created.missionIds[index], matchRules) })))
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
    setMatch(null)
    setCardState(null)
    setCardPlayed(false)
    setCardLog('')
    setVirusState(null)
    setVirusSwapped(false)
    setVirusPlay(createVirusState())
    setAttachedVirusUid(null)
    setProgram(null)
    setSelectedCardUid(null)
    setExchange(null)
    setProtectCount(0)
    setKeepSelection([])
    setKeeperReady(false)
    setHack(null)
    setHackUi(emptyHackUi())
    setDraw(null)
    setDrawUi(emptyDrawUi())
  }

  // เล่นการ์ด Movement จากมือผู้เล่นปัจจุบัน: การ์ดไปกองทิ้ง แล้วเดินตามคำสั่งของการ์ด (ตาละ 1 ใบ)
  // สถานะเกมที่ตรรกะการเล่นตา (game/turn/turnActions.js) ต้องใช้ — ตรรกะอยู่นอก App เพื่อให้ทดสอบใน Node ได้ (M4.5)
  function currentGame() {
    return {
      robo,
      crashCount,
      placedObstacles,
      boardSize,
      players,
      currentIndex,
      firstPlayerIndex,
      cardState,
      virusState,
      virusPlay,
      attachedVirusUid,
      pendingWarp,
      deferredVirus,
      boostBuff,
      roundForcedEnd,
      cardPlayed,
      lastMove,
      program,
      protectCount,
      exchange,
      hack,
      draw,
      cardLog,
      match,
    }
  }

  // นำ patch ที่ได้จากตรรกะการเล่นตาไปตั้งค่าสถานะทีละตัว (patch มีเฉพาะฟิลด์ที่ต้องเปลี่ยน)
  const turnSetters = {
    robo: setRobo,
    crashCount: setCrashCount,
    placedObstacles: setPlacedObstacles,
    cardState: setCardState,
    virusState: setVirusState,
    virusPlay: setVirusPlay,
    attachedVirusUid: setAttachedVirusUid,
    pendingWarp: setPendingWarp,
    deferredVirus: setDeferredVirus,
    boostBuff: setBoostBuff,
    roundForcedEnd: setRoundForcedEnd,
    cardPlayed: setCardPlayed,
    virusSwapped: setVirusSwapped,
    cardLog: setCardLog,
    currentIndex: setCurrentIndex,
    lastMove: setLastMove,
    program: setProgram,
    exchange: setExchange,
    protectCount: setProtectCount,
    hack: setHack,
    draw: setDraw,
    match: setMatch,
  }
  function applyTurnPatch(patch) {
    for (const [key, value] of Object.entries(patch)) turnSetters[key](value)
  }

  // เริ่ม Program รอบใหม่: ทุกคนต้องวางการ์ดคว่ำตามลำดับตา เริ่มที่ผู้เล่นคนแรก (M5.1)
  function startProgram(firstIndex) {
    setProgram(
      createProgram({
        firstPlayerIndex: firstIndex,
        playerCount: players.length,
        step: turnDirectionInfo.step,
      }),
    )
    setSelectedCardUid(null)
    setExchange(null)
    setProtectCount(0)
    setHack(null)
    setDraw(null)
  }

  // เลือก/ยกเลิกเลือก Movement ที่จะวางคว่ำ (ยังไม่วางจริงจนกว่าจะกดยืนยัน)
  function handleSelectCard(cardUid) {
    setSelectedCardUid(selectedCardUid === cardUid ? null : cardUid)
  }

  // ยืนยันวางการ์ดคว่ำ (Movement 1 ใบ + Virus ที่แนบ) แล้วส่งต่อคนถัดไป หรือเริ่มเปิดการ์ดเมื่อวางครบ
  function handleConfirmPlace(botChoice) {
    const chosenCard = botChoice?.bot ? botChoice.cardUid : selectedCardUid
    const chosenVirus = botChoice?.bot ? botChoice.virusUid : attachedVirusUid
    const hand = cardState ? cardState.hands[currentIndex] : []
    const hasCard = hand.length > 0
    const out = placeProgramAction(currentGame(), {
      cardUid: hasCard ? chosenCard : undefined,
      virusUid: hasCard ? chosenVirus : undefined,
    })
    if (!out.ok) return
    applyTurnPatch(out.patch)
    setSelectedCardUid(null)
    setAttachedVirusUid(null)
    hidePrivateInfo()
    const next = nextPlacer(out.patch.program)
    if (next === null) {
      // วางครบทุกคนแล้ว → เปิดการ์ดทีละคน (ไม่มีข้อมูลลับ ทุกคนดูหน้าจอร่วมกันได้)
      setCurrentIndex(out.patch.program.order[0])
      setTurnActive(true)
      setPhase('board')
    } else {
      setCurrentIndex(next)
      setTurnActive(false)
      setPhase('handoff')
    }
  }

  // เปิดการ์ดที่วางคว่ำของผู้เล่นคนถัดไป: Robo เดินและ Virus/Obstacle ทำงานเหมือนเล่นตอนถึงตา
  function handleReveal() {
    const out = revealNextAction(currentGame(), {})
    if (!out.ok) return
    applyTurnPatch(out.patch)
    const who = players[program.order[program.revealedCount]]?.name ?? ''
    const move = out.patch.lastMove
    setTurnLog((log) => [{ who, text: move ? describeLastMove(move) : 'ไม่มีการ์ดให้เปิด' }, ...log])
  }

  // เลือก/ยกเลิก Virus ที่จะแนบกับ Movement ของตานี้ (แนบได้ตาละ 1 ใบ เฉพาะ Virus ที่ทำงานแล้ว (กลุ่ม 1-2) และก่อนเล่น Movement)
  function handleToggleAttachVirus(cardUid) {
    if (!virusState || cardPlayed || pendingWarp) return
    const card = virusState.hands[currentIndex].find((item) => item.uid === cardUid)
    if (!card || !isAttachableVirus(card.typeId)) return
    setAttachedVirusUid(attachedVirusUid === cardUid ? null : cardUid)
  }

  function handleChooseWarp(destinationUid) {
    const out = chooseWarpAction(currentGame(), { destinationUid })
    if (!out.ok) return
    applyTurnPatch(out.patch)
    if (out.patch.lastMove) {
      const moved = describeLastMove(out.patch.lastMove)
      setTurnLog((log) => log.map((entry, index) => (index === 0 ? { ...entry, text: moved } : entry)))
    }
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

    // ทุกคนวางครบแล้ว → เริ่มเกม: ขั้น Program รอบแรกที่ผู้เล่นคนแรก
    startProgram(firstPlayerIndex)
    setCurrentIndex(firstPlayerIndex)
    setTurnActive(false)
    hidePrivateInfo()
    setPhase('board')
  }

  // ผู้ชนะ (ชนะร่วมสุ่ม 1 คน) เลือกอุปสรรคค้างสนาม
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
    // การ์ดไม่พอแจก (หน้า Setup แจ้งเตือนอยู่แล้ว)
    if (!canDealMovement(movementCounts, setupPlayers.length).ok) return
    if (!canDealVirus(virusCounts, setupPlayers.length).ok) return

    const readyPlayers = setupPlayers.map((player, index) => ({
      id: player.id,
      name: (player.name.trim() || `Player ${index + 1}`) + (player.bot ? ' 🤖' : ''),
      bot: player.bot || null,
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
    setMatch(null)
    setPlayers(readyPlayers)
    setFirstPlayerIndex(randomFirst)
    setCurrentIndex(randomFirst)
    setPendingTurnDirection(null)
    setTurnActive(false)
    hidePrivateInfo()
    setPhase('direction')
  }

  // เครื่องมือทดสอบ (ชั่วคราว): ข้ามไปหน้ากระดานทันที โดยวาง Robo และ Obstacle ตามสถานการณ์
  // ไม่เปลี่ยนกติกาเกม: เล่นต่อด้วยขั้น Program ตัวเดิม (ผู้เล่นคนแรกต้องกดเริ่มวางการ์ดเอง วนขวา)
  function handleStartScenario(scenario) {
    const scenarioPlayers = scenario.playerCount ? setupPlayers.slice(0, scenario.playerCount) : setupPlayers
    const readyPlayers = scenarioPlayers.map((player, index) => ({
      id: player.id,
      name: player.name.trim() || `Player ${index + 1}`,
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
    startMatch(readyPlayers, scenario.obstacles.map((item) => item.typeId), scenario.match)
    setCrashCount(scenario.crashCount ?? 0)
    setFirstPlayerIndex(0)
    setCurrentIndex(0)
    setTurnDirection('RIGHT')
    setPendingTurnDirection(null)
    setProgram(createProgram({ firstPlayerIndex: 0, playerCount: readyPlayers.length, step: 1 }))
    setSelectedCardUid(null)
    setExchange(null)
    setProtectCount(0)
    setKeepSelection([])
    setKeeperReady(false)
    setHack(null)
    setHackUi(emptyHackUi())
    setDraw(null)
    setDrawUi(emptyDrawUi())
    setTurnActive(false)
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
    setPhase('home')
  }

  function handleBackToSetup() {
    setPendingTurnDirection(null)
    setPhase('setup')
  }

  function handleConfirmTurnDirection() {
    if (!pendingTurnDirection) return
    setTurnDirection(pendingTurnDirection)
    setCurrentIndex(firstPlayerIndex)
    setTurnActive(false)
    hidePrivateInfo()

    // M3.2: แจก Obstacle ให้ทุกคน แล้วเริ่มรอบวาง Obstacle จากผู้เล่นคนแรก
    const hands = dealObstacles(players.length, boardSize)
    setObstacleHands(hands)
    startMatch(players, [...hands.flat(), ...persistent].map((item) => item.typeId))
    setPlacedObstacles(toPlacedObstacles(persistent))
    setObstacleTurn(0)
    setSelectedObstacleUid(null)
    setPendingCell(null)
    setPlacementMessage('')
    setPhase('obstacle-handoff')
  }

  // เริ่มตาวางการ์ดของผู้เล่นที่ถึงคิว (กดหลังรับเครื่อง)
  function handleStartTurn() {
    hidePrivateInfo()
    setCardPlayed(false)
    setVirusSwapped(false)
    setAttachedVirusUid(null)
    setSelectedCardUid(null)
    setTurnActive(true)
    setPhase('board')
  }

  // จบตาของคนที่เปิดการ์ดแล้ว: ไปเปิดของคนถัดไป หรือถ้าจบรอบ (เปิดครบ / Crash) เข้าขั้นแลกการ์ด (M5.3) แล้วค่อยเริ่ม Program รอบใหม่
  function handleEndTurn() {
    const out = finishRevealAction(currentGame(), { step: turnDirectionInfo.step, withExchange: true })
    if (!out.ok) return // ต้องเลือกปลายทางของ Hole ก่อนจบตา
    applyTurnPatch(out.patch)
    if (out.patch.match && match) {
      const gained = out.patch.match.scores[currentIndex] - match.scores[currentIndex]
      const result = [`+${gained} คะแนน`, crashCount > 0 ? `Crash สะสม ${crashCount}` : '', out.gameOver ? 'จบเกม' : '']
        .filter(Boolean)
        .join(' · ')
      setTurnLog((log) => log.map((entry, index) => (index === 0 ? { ...entry, result } : entry)))
    }
    if (out.decision.roundEnds || out.gameOver) {
      if (out.gameOver) {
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
        hidePrivateInfo()
        setPhase('gameover')
        return
      }
      setTurnActive(false)
      setSelectedCardUid(null)
      setKeepSelection([])
      setKeeperReady(false)
      hidePrivateInfo()
      setPhase('exchange')
    }
  }

  // ขั้นแลกการ์ด (M5.3 ชุด B): ผู้เล่นที่ถึงคิวกดรับเครื่อง → เลือกเก็บให้ครบสิทธิ์ → ยืนยัน → (ครบทุกคน) แลก → สรุป → รอบใหม่
  function handleStartKeep() {
    setKeepSelection([])
    setKeeperReady(true)
  }

  function handleToggleKeep(cardUid) {
    if (keepSelection.includes(cardUid)) {
      setKeepSelection(keepSelection.filter((uid) => uid !== cardUid))
    } else if (keepSelection.length < keepQuota) {
      setKeepSelection([...keepSelection, cardUid])
    }
  }

  function handleConfirmKeep() {
    const out = keepCardsAction(currentGame(), { cardUids: keepSelection })
    if (!out.ok) return // เลือกไม่ครบสิทธิ์ (ปุ่มถูกปิดไว้อยู่แล้ว)
    applyTurnPatch(out.patch)
    setKeepSelection([])
    setKeeperReady(false)
  }

  function handlePerformExchange() {
    const out = performExchangeAction(currentGame())
    if (out.ok) applyTurnPatch(out.patch)
  }

  // ปิดขั้นแลก: เข้าขั้น Hack (M5.4: ยังไม่จั่ว ทุกคนผ่านขั้น Hack ก่อน แล้ว handleFinishHack จะจั่วและเริ่มรอบใหม่)
  function handleFinishExchange() {
    const out = finishExchangeAction(currentGame(), { step: turnDirectionInfo.step, withHack: true })
    if (!out.ok) return
    applyTurnPatch(out.patch)
    setHackUi(emptyHackUi())
    setTurnActive(false)
    setSelectedCardUid(null)
    hidePrivateInfo()
    setPhase('hack')
  }

  // ขั้น Hack (M5.4 ชุด B): ทุกคนผ่านตามลำดับตา (ส่งอุปกรณ์ → ดูการ์ด Hack → ใช้หรือข้าม) ใช้ครบ/ข้ามครบทุกคนแล้วขึ้นหน้าสรุป
  function handleHackStart() {
    setHackUi({ ...emptyHackUi(), step: 'choose' })
  }

  function handleHackChooseCard(cardUid) {
    setHackUi({ ...emptyHackUi(), step: 'target', cardUid })
  }

  function handleHackSkip() {
    const out = skipHackAction(currentGame())
    if (!out.ok) return
    applyTurnPatch(out.patch)
    setHackUi(emptyHackUi())
  }

  function handleHackBack() {
    setHackUi((ui) => {
      if (ui.step === 'target') return { ...emptyHackUi(), step: 'choose' }
      if (ui.step === 'take') return { ...ui, step: 'give', takeUid: null }
      return { ...ui, step: 'target', targetIndex: null, giveUid: null, takeUid: null, pickUid: null } // give / confirm / pick-virus(ม้าโทรจัน)
    })
  }

  function handleHackChooseTarget(targetIndex) {
    const next = { ...hackUi, targetIndex, giveUid: null, takeUid: null, pickUid: null }
    if (hackCard?.typeId === 'i-take') setHackUi({ ...next, step: 'give' })
    else if (hackCard?.typeId === 'send-virus') setHackUi({ ...next, step: 'target-handoff' })
    else if (hackCard?.typeId === 'trojan-horse') setHackUi({ ...next, step: 'pick-virus' })
    else setHackUi({ ...next, step: 'confirm' }) // swap-with-me / swap-with-me-now / super-spy
  }

  function applyHackUse(params) {
    const actorName = players[hackerIndex].name
    const out = applyHackAction(currentGame(), params)
    if (!out.ok) return
    applyTurnPatch(out.patch)
    if (out.reveal) {
      setHackUi({ ...emptyHackUi(), step: 'spy', spy: { actorName, targetIndex: out.reveal.targetIndex } })
    } else {
      setHackUi(emptyHackUi())
    }
  }

  // ปุ่มยืนยันของแต่ละขั้น: give → take (ยังไม่ใช้) / take, confirm, pick-virus → ใช้ Hack จริง / spy → รับทราบแล้วส่งต่อ
  function handleHackConfirm() {
    if (hackUi.step === 'give') {
      setHackUi({ ...hackUi, step: 'take', takeUid: null })
    } else if (hackUi.step === 'take') {
      applyHackUse({ cardUid: hackUi.cardUid, targetIndex: hackUi.targetIndex, giveUid: hackUi.giveUid, takeUid: hackUi.takeUid })
    } else if (hackUi.step === 'confirm') {
      applyHackUse({ cardUid: hackUi.cardUid, targetIndex: hackUi.targetIndex })
    } else if (hackUi.step === 'pick-virus') {
      applyHackUse({ cardUid: hackUi.cardUid, targetIndex: hackUi.targetIndex, virusUid: hackUi.pickUid })
    } else if (hackUi.step === 'spy') {
      setHackUi(emptyHackUi())
    }
  }

  // ปิดขั้น Hack: เข้าขั้นจั่ว Virus (M5.5: ยังไม่จั่วเติม ทุกคนผ่านขั้นจั่วก่อน แล้ว handleFinishDraw จะจั่วเติมและเริ่มรอบใหม่)
  function handleFinishHack() {
    const out = finishHackAction(currentGame(), { step: turnDirectionInfo.step, withDraw: true })
    if (!out.ok) return
    applyTurnPatch(out.patch)
    setHackUi(emptyHackUi())
    setDrawUi(emptyDrawUi())
    setTurnActive(false)
    setSelectedCardUid(null)
    hidePrivateInfo()
    setPhase('draw')
  }

  // ขั้นจั่ว Virus (M5.5 ชุด B): ทุกคนผ่านตามลำดับตา (ส่งอุปกรณ์ → ดูมือ → สลับหรือส่งต่อ) ครบแล้วขึ้นหน้าสรุป
  function handleDrawStart() {
    setDrawUi({ ...emptyDrawUi(), step: 'choose' })
  }

  function handleDrawPick(cardUid) {
    setDrawUi({ ...drawUi, cardUid })
  }

  function handleDrawSkip() {
    const out = skipDrawAction(currentGame())
    if (!out.ok) return
    applyTurnPatch(out.patch)
    setDrawUi(emptyDrawUi())
  }

  function handleDrawSwap() {
    const actorIndex = drawerIndex
    const out = swapVirusAction(currentGame(), { cardUid: drawUi.cardUid })
    if (!out.ok) return
    applyTurnPatch(out.patch)
    setDrawUi({ step: 'result', cardUid: null, result: { actorIndex, put: out.put, drawn: out.drawn } })
  }

  function handleDrawResultDone() {
    setDrawUi(emptyDrawUi())
  }

  // ปิดขั้นจั่ว Virus: จั่วเติมมือ + Program รอบใหม่ที่ผู้เล่นคนแรก (ส่งอุปกรณ์ให้ผู้เล่นคนแรกวางการ์ด)
  function handleFinishDraw() {
    const out = finishDrawAction(currentGame(), { step: turnDirectionInfo.step })
    if (!out.ok) return
    applyTurnPatch(out.patch)
    setDrawUi(emptyDrawUi())
    setCurrentIndex(firstPlayerIndex)
    setTurnActive(false)
    setSelectedCardUid(null)
    hidePrivateInfo()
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
    phase === 'exchange' ||
    phase === 'hack' ||
    phase === 'draw' ||
    phase === 'obstacle-handoff' ||
    phase === 'home' ||
    phase === 'log' ||
    phase === 'setup' ||
    phase === 'settings' ||
    phase === 'test'
  // หน้า Setup แสดงตัวอย่าง Robo ตามขนาดและทิศที่เลือก, ตอนเล่นใช้ตำแหน่งจริงจาก State
  const animation = useRoboAnimation(robo, lastMove, pendingWarp, boardSize, stepDelay, placedObstacles)
  // จอแคบ: เลื่อนให้เห็นกระดานตอนหุ่นเริ่มเดิน
  useEffect(() => {
    if (animation.moving) document.querySelector('.board-section')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [animation.moving])
  const displayRobo = phase === 'setup' ? createRobo(boardSize, direction) : animation.robo
  // ช่วงเปิดการ์ด: เดินและจบตาเองทุกใบ (รวมใบสุดท้ายและตอน Crash จบรอบ) หยุดเฉพาะตอนต้องเลือก Hole
  const revealing = phase === 'board' && (programStage === 'reveal' || programStage === 'done')
  // ใบสุดท้ายของรอบ / Crash จบรอบ: หยุดรอให้กดปุ่มเอง
  const lastOfRound = programStage === 'done' || roundForcedEnd
  const autoStep = revealing && !pendingWarp ? (cardPlayed ? (lastOfRound ? 'wait' : 'end') : 'reveal') : null
  const autoKey = `${autoStep}-${program?.revealedCount}`
  const autoAction = useRef(null)
  useEffect(() => {
    autoAction.current = autoStep === 'end' ? handleEndTurn : handleReveal
  })
  useEffect(() => {
    if (!autoStep || autoStep === 'wait' || animation.moving || botPaused) return undefined
    const timer = window.setTimeout(() => autoAction.current(), autoStep === 'reveal' ? 900 : 1600)
    return () => window.clearTimeout(timer)
  }, [autoStep, autoKey, animation.moving, botPaused])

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
        direction: () => (pendingTurnDirection ? handleConfirmTurnDirection() : setPendingTurnDirection(TURN_DIRECTIONS[0].id)),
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
  // ตาบอท (นอกหน้ากระดาน) แสดงกระดานแทนหน้าจอของคน / หน้าส่วนรวมวางกระดานไว้คู่กัน
  const actingBot = botStep && botStep.index !== null && players[botStep.index]?.bot ? players[botStep.index] : null
  const botActing = Boolean(actingBot) && phase !== 'board'
  const withBoard = !botActing && ['exchange', 'hack', 'draw'].includes(phase) && players.some((p) => p.bot)
  const BOT_DOING = {
    direction: 'เลือกทิศวน', obstacleStart: 'เตรียมวางอุปสรรค', obstaclePick: 'เลือกช่องวางอุปสรรค',
    obstacleConfirm: 'วางอุปสรรค', obstacleFinish: 'วางอุปสรรคเสร็จ', place: 'วางการ์ด',
    keep: 'เลือกการ์ดที่จะเก็บ', hackSkip: 'ขั้น Hack', drawSkip: 'ขั้นจั่ว Virus',
  }
  const startPosition = getStartPosition(boardSize)
  const displayFacing = getDirectionInfo(displayRobo.facing)

  return (
    <main className={`game-shell ${botActing ? 'bot-acting' : ''} ${withBoard ? 'with-board' : ''} ${isScreenMode ? 'screen-mode' : ''} ${phase === 'board' ? 'board-page' : ''} ${animation.moving ? 'robo-moving' : ''}`}>
      <header className="game-header">
        <div className="eyebrow">BOARD GAME PROTOTYPE</div>
        <h1>The Robo</h1>
        <p className="subtitle">วางแผนให้ดี แล้วพา Robo ออกผจญภัย</p>
      </header>

      {phase === 'home' && (
        <HomeScreen
          onStart={() => setPhase('setup')}
          onSettings={() => setPhase('settings')}
          onLog={() => setPhase('log')}
          onTest={import.meta.env.DEV ? () => setPhase('test') : null}
        />
      )}

      {phase === 'setup' && (
        <div className="menu-page">
          <PlayerSetupPanel
            players={setupPlayers}
            onAdd={handleAddPlayer}
            onRemove={handleRemovePlayer}
            onRename={handleRenamePlayer}
            onBot={(id, bot) => {
              setBotPaused(false)
              setSetupPlayers((list) => list.map((p) => (p.id === id ? { ...p, bot } : p)))
            }}
          />
          <BoardSizePanel boardSize={boardSize} onChange={setBoardSize} />
          <RoboDirectionPanel direction={direction} onChange={setDirection} />
          {(!canDealMovement(movementCounts, setupPlayers.length).ok ||
            !canDealVirus(virusCounts, setupPlayers.length).ok) && (
            <p className="screen-text">จำนวนการ์ดไม่พอสำหรับผู้เล่นเท่านี้ ปรับได้ที่ ตั้งค่าเกม</p>
          )}
          <div className="menu-bar">
            <button className="secondary-button" type="button" onClick={() => setPhase('home')}>← ย้อนกลับ</button>
            <button
              className="primary-button"
              type="button"
              disabled={
                !canDealMovement(movementCounts, setupPlayers.length).ok ||
                !canDealVirus(virusCounts, setupPlayers.length).ok
              }
              onClick={() => {
                setPersistent([])
                handleStartGame()
              }}
            >
              เริ่มเกม
            </button>
          </div>
        </div>
      )}

      {phase === 'log' && <LogScreen onBack={() => setPhase('home')} />}

      {phase === 'settings' && (
        <SettingsScreen
          movementCounts={movementCounts}
          virusCounts={virusCounts}
          rules={rules}
          playerCount={setupPlayers.length}
          onSave={handleSaveSettings}
          onBack={() => setPhase('home')}
        />
      )}

      {phase === 'test' && (
        <div className="menu-page">
          <DevScenarioPanel scenarios={DEV_SCENARIOS} onStart={handleStartScenario} />
          <div className="menu-bar">
            <button className="secondary-button" type="button" onClick={() => setPhase('home')}>← ย้อนกลับ</button>
          </div>
        </div>
      )}

      {players.length > 0 && players.every((p) => p.bot) && !['home', 'setup', 'settings', 'log', 'test', 'gameover'].includes(phase) && (
        <button className="secondary-button bot-pause" type="button" onClick={() => setBotPaused(!botPaused)}>
          {botPaused ? '▶ เล่นต่อ' : '⏸ หยุดบอท'}
        </button>
      )}

      {(botActing || withBoard) && (
        <BotStage
          status={botActing ? `${actingBot.name} กำลังคิด… · ${BOT_DOING[botStep.type] ?? ''}` : ''}
          robo={animation.robo}
          boardSize={boardSize}
          obstacles={animation.obstacles}
          pendingCell={botActing ? pendingCell : undefined}
          pendingTypeId={botActing ? selectedObstacle ? selectedObstacle.typeId : null : undefined}
          log={botActing ? turnLog : null}
        />
      )}

      {phase === 'persistent' && (
        <PersistentScreen chooser={chooser} list={persistent} boardSize={boardSize} onDone={handlePersistentDone} />
      )}

      {phase === 'gameover' && match?.result && (
        <>
          <Board robo={displayRobo} boardSize={boardSize} obstacles={placedObstacles} />
          <div className="side-stack">
            <GameOverScreen players={players} match={match} crashCount={crashCount} onBack={handleExitScenario} onAgain={activeScenario ? null : handlePlayAgain} />
            <TurnLog entries={turnLog} />
          </div>
        </>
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
          {match && <ScorePanel players={players} match={match} crashCount={crashCount} />}
          <TurnLog entries={turnLog} />
          <Board
            robo={displayRobo}
            boardSize={boardSize}
            obstacles={animation.obstacles}
            warpOptions={pendingWarp ? pendingWarp.destinations : []}
          />
          {autoStep === 'wait' && !animation.moving && (
            <button className="primary-button sheet-fab" type="button" onClick={handleEndTurn}>
              จบรอบ · ไปต่อ ▶
            </button>
          )}
          <GameSheet
            key={`${currentIndex}-${turnActive}-${programStage}`}
            title={`ตาของ ${players[currentIndex].name}`}
            moving={animation.moving || autoStep !== null || botPlacing}
          >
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
              missionProgress={match ? describeProgress(match, currentIndex) : ''}
              crashLimit={match?.rules.crashLimit}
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
              virusPlay={virusPlay}
              boostBuff={boostBuff}
              roundForcedEnd={roundForcedEnd}
              attachedVirusUid={attachedVirusUid}
              cardLog={cardLog}
              stage={programStage === 'placing' ? 'placing' : 'reveal'}
              selectedCardUid={selectedCardUid}
              doneFlags={doneFlags}
              nextRevealerName={nextRevealerName}
              lastReveal={programStage === 'done'}
              onSelectCard={handleSelectCard}
              onConfirmPlace={handleConfirmPlace}
              onReveal={handleReveal}
              onStartTurn={handleStartTurn}
              onToggleHand={() => setHandOpen(!handOpen)}
              onToggleMission={() => setMissionOpen(!missionOpen)}
              onToggleAttachVirus={handleToggleAttachVirus}
              onChooseWarp={handleChooseWarp}
              onEndTurn={handleEndTurn}
              onResetGame={handleResetGame}
            />
          </GameSheet>
        </>
      )}

      {phase === 'exchange' && exchange && (
        <ExchangeScreen
          stage={exchangeStage}
          players={players}
          exchange={exchange}
          keeperName={keeperIndex !== null ? players[keeperIndex].name : ''}
          keeperHand={keeperHand}
          keepQuota={keepQuota}
          keepSelection={keepSelection}
          keepNumber={exchange.decidedCount + 1}
          onStartKeep={handleStartKeep}
          onToggleKeep={handleToggleKeep}
          onConfirmKeep={handleConfirmKeep}
          onPerform={handlePerformExchange}
          onFinish={handleFinishExchange}
        />
      )}

      {phase === 'hack' && hack && (
        <HackScreen
          stage={hackStage}
          players={players}
          hackNumber={Math.min(hack.decidedCount + 1, players.length)}
          hackerName={hackUi.step === 'spy' ? hackUi.spy.actorName : hackerIndex !== null ? players[hackerIndex].name : ''}
          options={hackOptions}
          virusHand={hackReady ? virusState.hands[hackerIndex] : []}
          selected={hackSelected}
          targets={hackTargets}
          targetName={hackUi.step === 'spy' ? players[hackUi.spy.targetIndex].name : hackTargetName}
          myHand={hackReady ? cardState.hands[hackerIndex] : []}
          theirHand={hackReady && hackUi.targetIndex !== null ? cardState.hands[hackUi.targetIndex] : []}
          giveUid={hackUi.giveUid}
          takeUid={hackUi.takeUid}
          pickerName={hackSendVirus ? hackTargetName : hackerIndex !== null ? players[hackerIndex].name : ''}
          pickList={hackPickList}
          pickUid={hackUi.pickUid}
          spyMission={hackUi.spy ? players[hackUi.spy.targetIndex].mission : ''}
          uses={hack.uses}
          onStart={handleHackStart}
          onChooseCard={handleHackChooseCard}
          onSkip={handleHackSkip}
          onBack={hackCanBack ? handleHackBack : undefined}
          onChooseTarget={handleHackChooseTarget}
          onChooseGive={(uid) => setHackUi({ ...hackUi, giveUid: uid })}
          onChooseTake={(uid) => setHackUi({ ...hackUi, takeUid: uid })}
          onChoosePick={(uid) => setHackUi({ ...hackUi, pickUid: uid })}
          onConfirm={handleHackConfirm}
          onTargetStart={() => setHackUi({ ...hackUi, step: 'pick-virus' })}
          onFinish={handleFinishHack}
        />
      )}

      {phase === 'draw' && draw && (
        <DrawScreen
          stage={drawStage}
          players={players}
          drawNumber={Math.min(draw.decidedCount + 1, players.length)}
          drawerName={drawUi.step === 'result' ? players[drawUi.result.actorIndex].name : drawerIndex !== null ? players[drawerIndex].name : ''}
          hand={drawHand}
          canSwap={drawCanSwap}
          selectedUid={drawUi.cardUid}
          result={
            drawUi.step === 'result'
              ? {
                  put: drawUi.result.put,
                  drawn: drawUi.result.drawn,
                  sameCard: drawUi.result.put.uid === drawUi.result.drawn.uid,
                  hand: virusState.hands[drawUi.result.actorIndex],
                }
              : null
          }
          swapCount={draw.swapCount}
          onStart={handleDrawStart}
          onPick={handleDrawPick}
          onSwap={handleDrawSwap}
          onSkip={handleDrawSkip}
          onResultDone={handleDrawResultDone}
          onFinish={handleFinishDraw}
        />
      )}

      {['handoff', 'exchange', 'hack', 'draw'].includes(phase) && (
        <BoardPeek robo={robo} boardSize={boardSize} obstacles={placedObstacles} />
      )}

      {phase === 'exchange' && <TurnLog entries={turnLog} />}

      {phase === 'handoff' && (
        <HandoffScreen
          nextPlayerName={players[currentIndex].name}
          onStartTurn={handleStartTurn}
          label={`PROGRAM · วางการ์ดคว่ำ ${program ? program.placedCount + 1 : 1}/${players.length}`}
          actionText="เริ่มวางการ์ด"
          note={program && program.placedCount === 0 && cardLog ? `รอบที่แล้ว: ${cardLog}` : ''}
        />
      )}

      {!isScreenMode && (
        <footer className="game-footer">
          <label>
            ความเร็วหุ่น{' '}
            <select className="speed-select" value={stepDelay} onChange={(event) => setStepDelay(Number(event.target.value))}>
              <option value={600}>ช้า</option>
              <option value={350}>ปกติ</option>
              <option value={200}>เร็ว</option>
              <option value={0}>ปิด</option>
            </select>
          </label>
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
          <span>CRASH <strong>{crashCount} / {match?.rules.crashLimit ?? rules.crashLimit}</strong></span>
        </footer>
      )}
    </main>
  )
}

export default App