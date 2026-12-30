// เครื่องมือทดสอบ (ชั่วคราว): สถานการณ์สำเร็จรูปสำหรับทดสอบบนหน้าจอ
// ใช้ได้เฉพาะตอนรัน npm run dev (App.jsx ตรวจ import.meta.env.DEV) ไม่ติดไปกับ build จริง
// ไม่เปลี่ยนกติกาเกม: แค่จัด State เริ่มต้น (ตำแหน่ง Robo + Obstacle + มือ/กองการ์ด) ไว้ให้
//
// เก็บเฉพาะสถานการณ์ของงานที่กำลังทดสอบ (M6.1 ชุด B: ภารกิจ คะแนน จบเกม) ของ M5.5 ชุด B อยู่ใน commit fcbd04e
// สถานการณ์ของ M5.4 ชุด B (Hack) อยู่ใน commit e1bd6cd / M5.3 ชุด B (แลกการ์ด/Protect) ใน 4b03eef / M5.2 (น็อตหลุด) ใน 4a97c92 / M5.1 (ขั้น Program) ใน beaeaf1
// งานเล็ก (ป้าย Obstacle) ใน da085da / M4.4c ใน 832f59b / M4.4b ใน b2b5ac3 / M4.4a ใน 9af72ee
// M4.3 กลุ่ม 3 ใน b1dc8ab / กลุ่ม 2 ใน d89ea14 / กลุ่ม 1 ใน 22abc4d (M4.2 ใน c9afa9e, M4.1 ใน 51dfb14, Obstacle ใน 6e5ab5f)
//
// พิกัดที่เขียนในข้อความนับจาก 1 (แถว 1 = บนสุด) ตรงกับที่แสดงบนหน้าจอ
// พิกัดในข้อมูล (row, col) นับจาก 0 เหมือนในโค้ดเกม ขนาดกระดานตามฟิลด์ boardSize
//
// ฟิลด์ของสถานการณ์:
//   playerCount (ไม่ระบุ = ใช้ผู้เล่นทั้งหมดที่ตั้งไว้ในหน้า Setup) / boardSize / robo / obstacles
//   cards: (ไม่บังคับ) การ์ด Movement { hands: [[typeId...] ต่อผู้เล่น], drawPile: [typeId...] (หัวอาร์เรย์ = ใบบนสุด), discardPile: [typeId...] }
//          ไม่ระบุ = ผู้เล่นทุกคนได้ Walk 4 ใบ กองจั่ว Walk 8 ใบ กองทิ้งว่าง / ผู้เล่นที่ไม่ได้ระบุมือจะได้ Walk 4 ใบ
//   virus: การ์ด Virus รูปแบบเดียวกับ cards (typeId ใช้ id จาก src/game/cards/virusCards.js)
//          ผู้เล่นที่ไม่ได้ระบุมือจะได้ ขาหัก (broken-leg) กับ แอนตี้ไวรัส (anti-virus)

const DEFAULT_MOVEMENT_HAND = ["walk", "walk", "walk", "walk"];
const DEFAULT_MOVEMENT_CARDS = {
  hands: [],
  drawPile: ["walk", "walk", "walk", "walk", "walk", "walk", "walk", "walk"],
  discardPile: [],
};
const DEFAULT_VIRUS_HAND = ["broken-leg", "anti-virus"];
const DEFAULT_VIRUS_CARDS = { hands: [], drawPile: [], discardPile: [] };

// ทุกสถานการณ์ใช้ผู้เล่น 2 คนแรก ทุกคนวาง Walk (ใบแรก)
// match = ค่าเริ่มของภารกิจ/คะแนน (เขียนทับของที่สุ่ม) crashCount = Crash เริ่มต้น
const base = {
  playerCount: 2,
  boardSize: 9,
  obstacles: [],
  virus: { hands: [["broken-leg", "anti-virus"], ["broken-leg", "anti-virus"]], drawPile: [], discardPile: [] },
};
const START = { fall: 0, crash: 0, "no-move": 0, "return-home": 0, "oil-master": 0, "straight-line": 0, chaos: 0 };
const RULES = {}; // ค่าเริ่มต้นเสมอ ไม่ขึ้นกับตัวเลขที่ปรับไว้
const PLACE = "Player 1 และ 2 กดเริ่มวางการ์ด เลือก Walk ใบแรก แล้วยืนยัน";

export const DEV_SCENARIOS = [
  {
    ...base,
    id: "win-mission",
    title: "1. ชนะด้วยภารกิจ",
    summary: "Player 1 ถือภารกิจตกแมพ (ทำไปแล้ว 1/2) Robo อยู่ขอบบนหันขึ้น",
    robo: { row: 0, col: 4, facing: "UP" },
    match: { rules: RULES, missionIds: ["fall", "chaos"], progress: { ...START, fall: 1 } },
    steps: [PLACE, "การ์ดเปิดและเดินเอง เสร็จแล้วกด ไปต่อ"],
    expect: ["หน้าจบเกม ผู้ชนะ Player 1 (ทำภารกิจครบ) ได้ 3 คะแนน", "ไม่มีตาของ Player 2 และไม่มีแลกการ์ด"],
  },
  {
    ...base,
    id: "win-score",
    title: "2. ชนะด้วยคะแนน",
    summary: "Player 1 มี 12 คะแนน เป้า 15",
    robo: { row: 4, col: 2, facing: "RIGHT" },
    match: { rules: RULES, missionIds: ["fall", "return-home"], scores: [12, 5] },
    steps: [PLACE, "การ์ดเปิดและเดินเอง เสร็จแล้วกด ไปต่อ"],
    expect: ["ก่อนเริ่ม คะแนน 12 / 15 และ 5 / 15", "Player 2 ได้เล่นก่อนจบรอบ (ได้ 8 คะแนน)", "ผู้ชนะ Player 1 (คะแนนถึงเป้า) 15 คะแนน"],
  },
  {
    ...base,
    id: "end-crash",
    title: "3. Crash ครบ 3 นับคะแนน",
    summary: "Crash แล้ว 2 ครั้ง Player 1 มี 4 คะแนน Player 2 มี 9 คะแนน",
    robo: { row: 0, col: 4, facing: "UP" },
    crashCount: 2,
    match: { rules: RULES, missionIds: ["return-home", "chaos"], scores: [4, 9] },
    steps: [PLACE, "การ์ดเปิดและเดินเอง เสร็จแล้วกด ไปต่อ"],
    expect: ["ผู้ชนะ Player 2 (พังครบ 3 ครั้ง จึงนับคะแนน)", "คะแนน 7 ต่อ 9"],
  },
  {
    ...base,
    id: "spy",
    title: "4. ตัวนับภารกิจ + ยอดสายลับ",
    summary: "Player 1 มียอดสายลับ ภารกิจ No Movement / Player 2 ภารกิจ Straight Line",
    robo: { row: 4, col: 2, facing: "RIGHT" },
    virus: { hands: [["super-spy", "broken-leg"], ["broken-leg", "anti-virus"]], drawPile: ["jump", "jump"], discardPile: [] },
    match: { rules: RULES, missionIds: ["no-move", "straight-line"] },
    steps: [
      "Player 1 กดเริ่มวางการ์ด แล้วกด เปิด Secret Mission",
      "ทั้งสองคนวาง Walk → เปิดทีละคน → จบรอบ → แลกการ์ด → ไปขั้น Hack",
      "Player 1 ใช้ ยอดสายลับ กับ Player 2",
      "Player 2 ข้าม → ขั้นจั่ว Virus → รอบใหม่",
    ],
    expect: ["Secret Mission ของ Player 1 มีความคืบหน้า 0 / 2", "ยอดสายลับเห็นภารกิจ Straight Line 6 ช่อง (ไม่มีตัวนับ)", "รอบใหม่ คะแนน 3 / 15 ทั้งสองคน"],
  },
];

// แปลงรายการ Obstacle ของสถานการณ์เป็นรูปแบบเดียวกับที่ใช้บนกระดานจริง
// ({ uid, typeId, row, col, ownerIndex, damagedTurns })
export function buildScenarioObstacles(scenario) {
  return scenario.obstacles.map((item, index) => ({
    uid: `dev-${scenario.id}-${index}`,
    typeId: item.typeId,
    row: item.row,
    col: item.col,
    ownerIndex: 0,
    damagedTurns: item.damagedTurns ?? 0,
  }));
}

// สร้างสถานะการ์ด { drawPile, discardPile, hands } จากข้อมูล { hands, drawPile, discardPile } ของสถานการณ์
// (ไม่สับ — เรียงตามที่เขียนไว้) การ์ดแต่ละใบมี uid ไม่ซ้ำ เช่น "dev-virus-swap-card-0" หรือ "dev-virus-swap-virus-0"
function buildScenarioPiles(
  scenarioId,
  source,
  defaultHand,
  playerCount,
  label,
) {
  let counter = 0;
  const make = (typeId) => {
    const card = { uid: `dev-${scenarioId}-${label}-${counter}`, typeId };
    counter += 1;
    return card;
  };

  return {
    drawPile: source.drawPile.map(make),
    discardPile: source.discardPile.map(make),
    hands: Array.from({ length: playerCount }, (_, playerIndex) =>
      (source.hands[playerIndex] ?? defaultHand).map(make),
    ),
  };
}

// สถานะการ์ด Movement ของสถานการณ์ (ไม่ระบุ cards = ค่าเริ่มต้นด้านบน)
export function buildScenarioCardState(scenario, playerCount) {
  return buildScenarioPiles(
    scenario.id,
    scenario.cards ?? DEFAULT_MOVEMENT_CARDS,
    DEFAULT_MOVEMENT_HAND,
    playerCount,
    "card",
  );
}

// สถานะการ์ด Virus ของสถานการณ์ (ไม่ระบุ virus = มือค่าเริ่มต้น กองจั่ว/กองทิ้งว่าง)
export function buildScenarioVirusState(scenario, playerCount) {
  return buildScenarioPiles(
    scenario.id,
    scenario.virus ?? DEFAULT_VIRUS_CARDS,
    DEFAULT_VIRUS_HAND,
    playerCount,
    "virus",
  );
}