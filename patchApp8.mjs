// patchApp8.mjs — M5.3 ชุด B: ต่อขั้นแลกการ์ด (ExchangeScreen) เข้ากับ src/App.jsx
// วิธีใช้: ที่โฟลเดอร์โปรเจกต์ รัน  node patchApp8.mjs
// แก้แบบทั้งหมดหรือไม่เลย: ถ้าหาจุดแก้ไม่ครบจะไม่เขียนไฟล์ใด ๆ และบอกว่าจุดไหนหาไม่เจอ
// รองรับไฟล์ LF และ CRLF / สำรองเดิมเป็น src/App.jsx.bak / รันซ้ำจะไม่ทำซ้ำ
import fs from "node:fs";

const FILE = "src/App.jsx";
if (!fs.existsSync(FILE)) {
  console.log(`ไม่พบ ${FILE} (ต้องรันที่โฟลเดอร์โปรเจกต์)`);
  process.exit(1);
}
const original = fs.readFileSync(FILE, "utf8");
if (original.includes("ExchangeScreen")) {
  console.log("App.jsx ถูกแพตช์ไว้แล้ว ไม่ทำซ้ำ");
  process.exit(0);
}
const crlf = original.includes("\r\n");
const norm = original.replace(/\r\n/g, "\n"); // ทำงานบนข้อความ LF แล้วค่อยแปลงกลับ

// [ชื่อจุดแก้, ข้อความเดิม (ต้องเจอ 1 ที่พอดี), ข้อความใหม่]
const edits = [
  [
    "import: ExchangeScreen",
    "import DevScenarioPanel from './components/Dev/DevScenarioPanel.jsx'\n",
    "import DevScenarioPanel from './components/Dev/DevScenarioPanel.jsx'\nimport ExchangeScreen from './components/Exchange/ExchangeScreen.jsx'\n",
  ],
  [
    "import: exchange.js + finishExchangeAction",
    "import {\n  createProgram,\n  finishRevealAction,\n  getProgramPhase,\n  nextPlacer,\n  placeProgramAction,\n  revealNextAction,\n} from './game/turn/programPhase.js'\n",
    "import {\n  getExchangePhase,\n  getKeepQuota,\n  keepCardsAction,\n  nextKeeper,\n  performExchangeAction,\n} from './game/turn/exchange.js'\nimport {\n  createProgram,\n  finishExchangeAction,\n  finishRevealAction,\n  getProgramPhase,\n  nextPlacer,\n  placeProgramAction,\n  revealNextAction,\n} from './game/turn/programPhase.js'\n",
  ],
  [
    "state: exchange / protectCount / keepSelection / keeperReady",
    "  const [selectedCardUid, setSelectedCardUid] = useState(null)\n",
    "  const [selectedCardUid, setSelectedCardUid] = useState(null)\n\n  // ขั้นแลกการ์ด (M5.3 ชุด B): exchange = สถานะขั้นแลก (game/turn/exchange.js) / protectCount = จำนวนครั้งที่ The Protect ทำงานในรอบนี้\n  // keepSelection = ใบที่ผู้เล่นกำลังเลือกเก็บ (ยังไม่ยืนยัน) / keeperReady = ผู้เล่นที่ถึงคิวเลือกเก็บกดรับเครื่องแล้ว\n  const [exchange, setExchange] = useState(null)\n  const [protectCount, setProtectCount] = useState(0)\n  const [keepSelection, setKeepSelection] = useState([])\n  const [keeperReady, setKeeperReady] = useState(false)\n",
  ],
  [
    "ค่าที่คำนวณ: ขั้นแลก",
    "  // ผู้เล่นที่กำลังวาง Obstacle (เรียงตามลำดับตาเริ่มจากผู้เล่นคนแรก)\n",
    "  // ขั้นแลกการ์ด (M5.3 ชุด B): ผู้เล่นที่ต้องเลือกเก็บคนถัดไป (ถ้ามี) มือของเขา และจำนวนใบที่ต้องเก็บ\n  const exchangePhase = getExchangePhase(exchange)\n  const keeperIndex = nextKeeper(exchange)\n  const keeperHand = keeperIndex !== null && cardState ? cardState.hands[keeperIndex] : []\n  const keepQuota = exchange && keeperIndex !== null ? getKeepQuota(exchange, keeperHand.length) : 0\n  const exchangeStage =\n    exchangePhase === 'keeping' ? (keeperReady ? 'keep' : 'keep-handoff') : exchangePhase === 'ready' ? 'ready' : 'summary'\n\n  // ผู้เล่นที่กำลังวาง Obstacle (เรียงตามลำดับตาเริ่มจากผู้เล่นคนแรก)\n",
  ],
  [
    "resetCards: ล้างสถานะขั้นแลก",
    "    setProgram(null)\n    setSelectedCardUid(null)\n  }\n",
    "    setProgram(null)\n    setSelectedCardUid(null)\n    setExchange(null)\n    setProtectCount(0)\n    setKeepSelection([])\n    setKeeperReady(false)\n  }\n",
  ],
  [
    "currentGame: เพิ่ม protectCount / exchange / cardLog",
    "      lastMove,\n      program,\n    }\n  }\n",
    "      lastMove,\n      program,\n      protectCount,\n      exchange,\n      cardLog,\n    }\n  }\n",
  ],
  [
    "turnSetters: เพิ่ม exchange / protectCount",
    "    program: setProgram,\n  }\n",
    "    program: setProgram,\n    exchange: setExchange,\n    protectCount: setProtectCount,\n  }\n",
  ],
  [
    "startProgram (เริ่มเกมใหม่): ล้างขั้นแลก",
    "        step: turnDirectionInfo.step,\n      }),\n    )\n    setSelectedCardUid(null)\n  }\n",
    "        step: turnDirectionInfo.step,\n      }),\n    )\n    setSelectedCardUid(null)\n    setExchange(null)\n    setProtectCount(0)\n  }\n",
  ],
  [
    "สถานการณ์ทดสอบ: ล้างขั้นแลก",
    "    setProgram(createProgram({ firstPlayerIndex: 0, playerCount: readyPlayers.length, step: 1 }))\n    setSelectedCardUid(null)\n",
    "    setProgram(createProgram({ firstPlayerIndex: 0, playerCount: readyPlayers.length, step: 1 }))\n    setSelectedCardUid(null)\n    setExchange(null)\n    setProtectCount(0)\n    setKeepSelection([])\n    setKeeperReady(false)\n",
  ],
  [
    "handleEndTurn: จบรอบเข้าขั้นแลก",
    "  // จบตาของคนที่เปิดการ์ดแล้ว: ไปเปิดของคนถัดไป หรือถ้าจบรอบ (เปิดครบ / Crash) เริ่ม Program รอบใหม่ที่ผู้เล่นคนแรก\n  function handleEndTurn() {\n    const out = finishRevealAction(currentGame(), { step: turnDirectionInfo.step })\n    if (!out.ok) return // ต้องเลือกปลายทางของ Hole ก่อนจบตา\n    applyTurnPatch(out.patch)\n    if (out.decision.roundEnds) {\n      setTurnActive(false)\n      setSelectedCardUid(null)\n      hidePrivateInfo()\n      setPhase('handoff')\n    }\n  }\n",
    "  // จบตาของคนที่เปิดการ์ดแล้ว: ไปเปิดของคนถัดไป หรือถ้าจบรอบ (เปิดครบ / Crash) เข้าขั้นแลกการ์ด (M5.3) แล้วค่อยเริ่ม Program รอบใหม่\n  function handleEndTurn() {\n    const out = finishRevealAction(currentGame(), { step: turnDirectionInfo.step, withExchange: true })\n    if (!out.ok) return // ต้องเลือกปลายทางของ Hole ก่อนจบตา\n    applyTurnPatch(out.patch)\n    if (out.decision.roundEnds) {\n      setTurnActive(false)\n      setSelectedCardUid(null)\n      setKeepSelection([])\n      setKeeperReady(false)\n      hidePrivateInfo()\n      setPhase('exchange')\n    }\n  }\n\n  // ขั้นแลกการ์ด (M5.3 ชุด B): ผู้เล่นที่ถึงคิวกดรับเครื่อง → เลือกเก็บให้ครบสิทธิ์ → ยืนยัน → (ครบทุกคน) แลก → สรุป → รอบใหม่\n  function handleStartKeep() {\n    setKeepSelection([])\n    setKeeperReady(true)\n  }\n\n  function handleToggleKeep(cardUid) {\n    if (keepSelection.includes(cardUid)) {\n      setKeepSelection(keepSelection.filter((uid) => uid !== cardUid))\n    } else if (keepSelection.length < keepQuota) {\n      setKeepSelection([...keepSelection, cardUid])\n    }\n  }\n\n  function handleConfirmKeep() {\n    const out = keepCardsAction(currentGame(), { cardUids: keepSelection })\n    if (!out.ok) return // เลือกไม่ครบสิทธิ์ (ปุ่มถูกปิดไว้อยู่แล้ว)\n    applyTurnPatch(out.patch)\n    setKeepSelection([])\n    setKeeperReady(false)\n  }\n\n  function handlePerformExchange() {\n    const out = performExchangeAction(currentGame())\n    if (out.ok) applyTurnPatch(out.patch)\n  }\n\n  // ปิดขั้นแลก: จั่วเติมมือ + Program รอบใหม่ที่ผู้เล่นคนแรก (ส่งอุปกรณ์ให้ผู้เล่นคนแรกวางการ์ด)\n  function handleFinishExchange() {\n    const out = finishExchangeAction(currentGame(), { step: turnDirectionInfo.step })\n    if (!out.ok) return\n    applyTurnPatch(out.patch)\n    setCurrentIndex(firstPlayerIndex)\n    setTurnActive(false)\n    setSelectedCardUid(null)\n    hidePrivateInfo()\n    setPhase('handoff')\n  }\n",
  ],
  [
    "isScreenMode: เพิ่ม exchange",
    "    phase === 'handoff' ||\n    phase === 'obstacle-handoff' ||\n",
    "    phase === 'handoff' ||\n    phase === 'exchange' ||\n    phase === 'obstacle-handoff' ||\n",
  ],
  [
    "render: หน้าแลกการ์ด",
    "      {phase === 'handoff' && (\n",
    "      {phase === 'exchange' && exchange && (\n        <ExchangeScreen\n          stage={exchangeStage}\n          players={players}\n          exchange={exchange}\n          keeperName={keeperIndex !== null ? players[keeperIndex].name : ''}\n          keeperHand={keeperHand}\n          keepQuota={keepQuota}\n          keepSelection={keepSelection}\n          keepNumber={exchange.decidedCount + 1}\n          onStartKeep={handleStartKeep}\n          onToggleKeep={handleToggleKeep}\n          onConfirmKeep={handleConfirmKeep}\n          onPerform={handlePerformExchange}\n          onFinish={handleFinishExchange}\n        />\n      )}\n\n      {phase === 'handoff' && (\n",
  ],
];

const missing = [];
let next = norm;
for (const [name, from, to] of edits) {
  const count = next.split(from).length - 1;
  if (count !== 1) {
    missing.push(`${name} (พบ ${count} ที่ ต้องพบ 1 ที่)`);
    continue;
  }
  next = next.replace(from, () => to);
}
if (missing.length > 0) {
  console.log("แพตช์ไม่สำเร็จ: หาจุดแก้ไม่ครบ ไม่ได้เขียนไฟล์ใด ๆ");
  for (const item of missing) console.log("  - " + item);
  process.exit(1);
}
fs.copyFileSync(FILE, FILE + ".bak");
fs.writeFileSync(FILE, crlf ? next.replace(/\n/g, "\r\n") : next, "utf8");
console.log(`แพตช์ App.jsx สำเร็จ ${edits.length} จุด (${crlf ? "CRLF" : "LF"}) สำรองเดิมไว้ที่ ${FILE}.bak`);
