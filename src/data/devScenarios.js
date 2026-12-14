// เครื่องมือทดสอบ (ชั่วคราว): สถานการณ์สำเร็จรูปสำหรับทดสอบบนหน้าจอ
// ใช้ได้เฉพาะตอนรัน npm run dev (App.jsx ตรวจ import.meta.env.DEV) ไม่ติดไปกับ build จริง
// ไม่เปลี่ยนกติกาเกม: แค่จัด State เริ่มต้น (ตำแหน่ง Robo + Obstacle + มือ/กองการ์ด) ไว้ให้
//
// เก็บเฉพาะสถานการณ์ของงานที่กำลังทดสอบ (M5.2 ชุด B: น็อตหลุด)
// สถานการณ์ของ M5.1 (ขั้น Program) อยู่ใน commit beaeaf1 / งานเล็ก (ป้าย Obstacle) ใน da085da / M4.4c ใน 832f59b / M4.4b ใน b2b5ac3 / M4.4a ใน 9af72ee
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

export const DEV_SCENARIOS = [
  {
    id: "bolt-booster",
    title: "1. น็อตหลุด + ซ่อม Booster ก่อนเดิน",
    summary:
      "Player 1 แนบน็อตหลุด / Player 2 แนบ ซ่อมได้ใช่ไหม? ตอนที่ Robo ยืนบน Booster ชำรุด: ซ่อมก่อนเดิน ได้บัพแล้วเดินเพิ่ม (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 4, facing: "RIGHT" },
    obstacles: [{ typeId: "booster", row: 4, col: 5, damagedTurns: 1 }],
    cards: {
      hands: [["walk", "walk", "walk", "walk"], ["walk", "walk", "walk", "walk"], ["walk", "walk", "walk", "walk"]],
      drawPile: ["walk", "walk", "walk", "walk", "walk", "walk", "walk", "walk"],
      discardPile: [],
    },
    virus: {
      hands: [["loose-bolt", "anti-virus"], ["repair-yes", "broken-leg"], ["broken-leg", "anti-virus"]],
      drawPile: ["broken-leg", "broken-leg", "broken-leg", "broken-leg"],
      discardPile: [],
    },
    steps: [
      "Player 1: เริ่มวางการ์ด → เปิด Hand → เลือก Walk และกด แนบกับ Movement ที่วาง ที่ น็อตหลุด → ยืนยัน",
      "Player 2: เลือก Walk และแนบ ซ่อมได้ใช่ไหม? → ยืนยัน / Player 3: เลือก Walk (ไม่แนบ) → ยืนยัน",
      "กด เปิดการ์ดของ Player 1 → ดูกล่อง VIRUS ที่รอผล → จบตา → เปิดของ Player 2",
    ],
    expect: [
      "ข้อ 1: เปิด Player 1 (Walk) Robo ไป แถว 5 · คอลัมน์ 6 และกล่อง VIRUS ที่รอผล มี \"น็อตหลุด · จาก Player 1 · Movement ใบถัดไปทำ Virus → Movement\"",
      "ข้อ 2: เปิด Player 2 ผลขึ้นต้นด้วย น็อตหลุด (จาก Player 1) ลำดับเปลี่ยนเป็น Virus → Movement ตามด้วย ซ่อมได้ใช่ไหม? ซ่อม The Booster ที่ แถว 5 · คอลัมน์ 6 (ตัวนับชำรุด 1 → 0) ได้บัพ +1 ก้าว แล้วจึงเป็น Walk เดิน 2 ช่อง",
      "ข้อ 3: Robo ไป แถว 5 · คอลัมน์ 8 และมีบัพ Booster +1 ติดอยู่ (ถ้าเปิดของ Player 3 ต่อ Walk จะเดิน 2 ช่องจนตกกระดาน เกิด Crash 1 / 3 และ Robo กลับ Starting Point ซึ่งเป็นผลของบัพ ไม่ใช่ความผิดพลาด)",
    ],
  },
  {
    id: "bolt-blocked",
    title: "2. น็อตหลุดถูกแอนตี้ไวรัสกัน ลำดับไม่เปลี่ยน",
    summary:
      "Player 1 แนบแอนตี้ไวรัส / Player 2 แนบน็อตหลุด (ถูกกัน) / Player 3 แนบ ซ่อมได้ใช่ไหม? : ลำดับเป็นปกติ ไม่ได้บัพ (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 4, facing: "RIGHT" },
    obstacles: [{ typeId: "booster", row: 4, col: 6, damagedTurns: 1 }],
    cards: {
      hands: [["walk", "walk", "walk", "walk"], ["walk", "walk", "walk", "walk"], ["walk", "walk", "walk", "walk"]],
      drawPile: ["walk", "walk", "walk", "walk", "walk", "walk", "walk", "walk"],
      discardPile: [],
    },
    virus: {
      hands: [["anti-virus", "broken-leg"], ["loose-bolt", "broken-leg"], ["repair-yes", "broken-leg"]],
      drawPile: ["broken-leg", "broken-leg", "broken-leg", "broken-leg"],
      discardPile: [],
    },
    steps: [
      "Player 1: Walk แนบ แอนตี้ไวรัส → ยืนยัน / Player 2: Walk แนบ น็อตหลุด → ยืนยัน / Player 3: Walk แนบ ซ่อมได้ใช่ไหม? → ยืนยัน",
      "กด เปิดการ์ดของ Player 1 → จบตา → เปิดของ Player 2 (ดูว่าน็อตหลุดถูกกัน) → จบตา → เปิดของ Player 3",
    ],
    expect: [
      "ข้อ 1: เปิด Player 2 ผลบอกว่า Virus ที่แนบ น็อตหลุด ถูกยกเลิกโดย แอนตี้ไวรัส (จาก Player 1) → ไม่ทำงาน กล่อง VIRUS ที่รอผลขึ้น ไม่มี และ Robo ไป แถว 5 · คอลัมน์ 7",
      "ข้อ 2: เปิด Player 3 ผลมีแค่ ซ่อมได้ใช่ไหม? ไม่มี Obstacle ที่เป็นเป้าหมาย ไม่เกิดอะไร (ไม่มีข้อความน็อตหลุด) Robo ไป แถว 5 · คอลัมน์ 8 ไม่ได้บัพ และปุ่มเป็น จบรอบ · เริ่มรอบใหม่",
    ],
  },
  {
    id: "bolt-hole",
    title: "3. ซ่อม Hole ก่อนเดิน ต้องเลือกปลายทางก่อน Movement จึงเดิน",
    summary:
      "Robo ยืนบน Hole ชำรุด (มี Hole อื่น 2 อัน): น็อตหลุด + ซ่อมได้ใช่ไหม? ทำให้ต้องเลือกปลายทางก่อน แล้ว Movement ค่อยเดินต่อ (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 4, facing: "RIGHT" },
    obstacles: [
      { typeId: "hole", row: 4, col: 5, damagedTurns: 1 },
      { typeId: "hole", row: 1, col: 1 },
      { typeId: "hole", row: 7, col: 7 },
    ],
    cards: {
      hands: [["walk", "walk", "walk", "walk"], ["walk", "walk", "walk", "walk"], ["walk", "walk", "walk", "walk"]],
      drawPile: ["walk", "walk", "walk", "walk", "walk", "walk", "walk", "walk"],
      discardPile: [],
    },
    virus: {
      hands: [["loose-bolt", "anti-virus"], ["repair-yes", "broken-leg"], ["broken-leg", "anti-virus"]],
      drawPile: ["broken-leg", "broken-leg", "broken-leg", "broken-leg"],
      discardPile: [],
    },
    steps: [
      "Player 1: Walk แนบ น็อตหลุด → ยืนยัน / Player 2: Walk แนบ ซ่อมได้ใช่ไหม? → ยืนยัน / Player 3: Walk → ยืนยัน",
      "กด เปิดการ์ดของ Player 1 → จบตา → เปิดของ Player 2 → เลือกปลายทาง Hole ที่ แถว 2 · คอลัมน์ 2",
    ],
    expect: [
      "ข้อ 1: เปิด Player 2 Robo ยังอยู่ที่ แถว 5 · คอลัมน์ 6 (ยังไม่เดิน) มีให้เลือกปลายทาง แถว 2 · คอลัมน์ 2 กับ แถว 8 · คอลัมน์ 8 มีบรรทัด น็อตหลุด: Virus ทำงานก่อน Movement ใบนี้ยังไม่ได้เดิน... และปุ่มจบตาเป็น เลือกปลายทาง Hole ก่อนจบตา (กดไม่ได้)",
      "ข้อ 2: เลือก แถว 2 · คอลัมน์ 2 แล้ว Robo ไป แถว 2 · คอลัมน์ 3 (วาร์ปแล้วเดิน Walk 1 ช่อง) ผลเล่าเรื่อง น็อตหลุด → ซ่อม Hole → วาร์ป ก่อนแล้วค่อย Walk และปุ่มจบตากดได้",
    ],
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