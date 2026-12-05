// เครื่องมือทดสอบ (ชั่วคราว): สถานการณ์สำเร็จรูปสำหรับทดสอบบนหน้าจอ
// ใช้ได้เฉพาะตอนรัน npm run dev (App.jsx ตรวจ import.meta.env.DEV) ไม่ติดไปกับ build จริง
// ไม่เปลี่ยนกติกาเกม: แค่จัด State เริ่มต้น (ตำแหน่ง Robo + Obstacle + มือ/กองการ์ด) ไว้ให้
//
// M4.3 กลุ่ม 3: เหลือเฉพาะสถานการณ์ของงานที่กำลังทดสอบ (Virus ซ่อม/ทำให้ชำรุด Obstacle: ซ่อมได้ใช่ไหม? / ตัวการแจกไวรัส! / อัจฉริยะ! และผลที่รอเลือก Hole)
// สถานการณ์ของกลุ่ม 2 (โคตรไวรัส / แอนตี้ไวรัส) ถูกตัดออกแล้ว: ตรรกะล็อกไว้ใน tests/virusBlock.mjs และอยู่ใน git commit d89ea14
// สถานการณ์ของกลุ่ม 1 อยู่ใน commit 22abc4d (ส่วนของ M4.2 ใน c9afa9e, M4.1 ใน 51dfb14, Obstacle ใน 6e5ab5f)
//
// พิกัดที่เขียนในข้อความนับจาก 1 (แถว 1 = บนสุด) ตรงกับที่แสดงบนหน้าจอ
// พิกัดในข้อมูล (row, col) นับจาก 0 เหมือนในโค้ดเกม ทั้งหมดอยู่บนกระดาน 9x9 (Starting Point = แถว 5 · คอลัมน์ 5)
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

const WALK_PILE = [
  "walk",
  "walk",
  "walk",
  "walk",
  "walk",
  "walk",
  "walk",
  "walk",
];
const VIRUS_PILE = ["broken-leg", "backtrack", "i-take", "loose-bolt"];

export const DEV_SCENARIOS = [
  {
    id: "virus-repair-yes",
    title: "1. ซ่อมได้ใช่ไหม? (ซ่อมตัวใต้ Robo แล้วทำงานทันที)",
    summary:
      "Oil ที่ชำรุดอยู่ข้างหน้า Robo: Player 1 แนบ ซ่อมได้ใช่ไหม? แล้วเดินไปหยุดบน Oil → Oil ถูกซ่อมและทำงานเหมือน Robo เพิ่งก้าวลง (ใช้ผู้เล่น 2 คนแรก)",
    playerCount: 2,
    boardSize: 9,
    robo: { row: 4, col: 1, facing: "RIGHT" },
    obstacles: [{ typeId: "oil", row: 4, col: 2, damagedTurns: 2 }],
    cards: {
      hands: [
        ["walk", "walk", "walk", "walk"],
        ["walk", "walk", "walk", "walk"],
      ],
      drawPile: WALK_PILE,
      discardPile: [],
    },
    virus: {
      hands: [
        ["repair-yes", "broken-leg"],
        ["repair-yes", "virus-spreader"],
      ],
      drawPile: VIRUS_PILE,
      discardPile: [],
    },
    steps: [
      "กด เปิด Hand ของ Player 1 กดปุ่ม 'แนบกับ Movement ตานี้' ที่การ์ด ซ่อมได้ใช่ไหม? (ดูข้อความเตือนใต้การ์ด Movement) แล้วกดการ์ด Walk",
      "กด จบตา แล้วกด เริ่มตา ของ Player 2 กด เปิด Hand แนบ ซ่อมได้ใช่ไหม? แล้วเล่น Walk (ตอนนี้ไม่มี Obstacle ที่ชำรุดใต้ Robo)",
    ],
    expect: [
      "ข้อ 1: ก่อนกดเล่น ใต้การ์ด Movement ขึ้นข้อความ แนบ ซ่อมได้ใช่ไหม? ไว้แล้ว: ผลเกิดทันทีหลัง Movement ตานี้: ... / หลังกด Walk: Robo ไปที่ แถว 5 · คอลัมน์ 4 (เดินไปหยุดบน Oil ที่ชำรุด แล้ว Oil ถูกซ่อมและทำงาน ทำให้เดินเพิ่ม 1 ช่อง) / ผลท้ายข้อความ: Virus ซ่อมได้ใช่ไหม? (จาก Player 1): ซ่อม The Oil ที่ แถว 5 · คอลัมน์ 3 (ตัวนับชำรุด 2 → 0) → ผลที่ทำงานทันที: ก้าวเข้า Oil ทำให้เดินเพิ่ม 1 ช่อง (Oil ชำรุด 1 อัน) / กล่อง VIRUS ที่รอผลยังว่าง (ผลเกิดทันที ไม่เข้าคิว) / CRASH 0",
      "ข้อ 2: Robo ไปที่ แถว 5 · คอลัมน์ 5 / ผลท้ายข้อความ: Virus ซ่อมได้ใช่ไหม? (จาก Player 2): ไม่มี Obstacle ที่เป็นเป้าหมาย ไม่เกิดอะไร (Oil ไม่ได้อยู่ใต้ Robo) / การ์ด Virus ถูกใช้ไปแล้วตามปกติ",
    ],
  },
  {
    id: "virus-around",
    title: "2. ตัวการแจกไวรัส! + อัจฉริยะ! (Obstacle ใน 8 ช่องรอบ Robo)",
    summary:
      "รอบ Robo มี Wall, Scrap, Spring และ Oil ที่ชำรุดอยู่: Player 1 แนบ ตัวการแจกไวรัส! ทำให้ชำรุด แล้ว Player 2 แนบ อัจฉริยะ! ซ่อมกลับแบบไม่ทำงานใน Turn นี้ (ใช้ผู้เล่น 2 คนแรก)",
    playerCount: 2,
    boardSize: 9,
    robo: { row: 4, col: 4, facing: "RIGHT" },
    obstacles: [
      { typeId: "wall", row: 3, col: 5 },
      { typeId: "scrap", row: 3, col: 6 },
      { typeId: "spring", row: 4, col: 6 },
      { typeId: "oil", row: 5, col: 5, damagedTurns: 2 },
    ],
    cards: {
      hands: [
        ["walk", "walk", "walk", "walk"],
        ["turn-left", "walk", "walk", "walk"],
      ],
      drawPile: WALK_PILE,
      discardPile: [],
    },
    virus: {
      hands: [
        ["virus-dealer", "broken-leg"],
        ["genius", "anti-virus"],
      ],
      drawPile: VIRUS_PILE,
      discardPile: [],
    },
    steps: [
      "กด เปิด Hand ของ Player 1 กดปุ่ม 'แนบกับ Movement ตานี้' ที่การ์ด ตัวการแจกไวรัส! แล้วกดการ์ด Walk",
      "กด จบตา แล้วกด เริ่มตา ของ Player 2 กด เปิด Hand แนบ อัจฉริยะ! แล้วเล่น Turn Left (Robo อยู่ที่เดิม)",
    ],
    expect: [
      "ข้อ 1: Robo ไปที่ แถว 5 · คอลัมน์ 6 / ผลท้ายข้อความ: Virus ตัวการแจกไวรัส! (จาก Player 1): ทำให้ชำรุด The Scrap ที่ แถว 4 · คอลัมน์ 7 (ตัวนับชำรุด 0 → 1) · ทำให้ชำรุด The Spring ที่ แถว 5 · คอลัมน์ 7 (ตัวนับชำรุด 0 → 1) / Wall (แถว 4 · คอลัมน์ 6) ไม่ถูกพูดถึงเพราะไม่มีระบบชำรุด และ Oil (แถว 6 · คอลัมน์ 6) ที่ชำรุด 2 อยู่แล้วไม่ถูกลดและไม่ขึ้นในข้อความ / บนกระดาน Scrap กับ Spring แสดงเป็นชำรุด",
      "ข้อ 2: Robo ยังอยู่ที่ แถว 5 · คอลัมน์ 6 และหันไปทางขึ้น / ผลท้ายข้อความ: Virus อัจฉริยะ! (จาก Player 2): ซ่อม The Oil ที่ แถว 6 · คอลัมน์ 6 (ตัวนับชำรุด 2 → 1) / Scrap กับ Spring ที่ชำรุด 1 อยู่แล้วไม่ถูกเปลี่ยนและไม่ขึ้นในข้อความ (อัจฉริยะ! ซ่อมให้เหลือ 1 ไม่ซ่อมจนหมด) / ไม่มีผลทำงานทันที",
    ],
  },
  {
    id: "virus-repair-hole",
    title: "3. ซ่อมได้ใช่ไหม? หลังเลือก Hole (ผลของ Virus รอการเลือกปลายทาง)",
    summary:
      "Robo เดินเข้า The Hole ที่มีปลายทาง 3 จุด ต้องเลือกก่อน แล้ว ซ่อมได้ใช่ไหม? ถึงทำงานที่ Hole ปลายทาง ซึ่งวาร์ปต่ออีกรอบ (ใช้ผู้เล่น 2 คนแรก)",
    playerCount: 2,
    boardSize: 9,
    robo: { row: 4, col: 2, facing: "RIGHT" },
    obstacles: [
      { typeId: "hole", row: 4, col: 3 },
      { typeId: "hole", row: 1, col: 1 },
      { typeId: "hole", row: 7, col: 7 },
      { typeId: "hole", row: 1, col: 7 },
    ],
    cards: {
      hands: [
        ["walk", "walk", "walk", "walk"],
        ["walk", "walk", "walk", "walk"],
      ],
      drawPile: WALK_PILE,
      discardPile: [],
    },
    virus: {
      hands: [
        ["repair-yes", "broken-leg"],
        ["repair-yes", "virus-spreader"],
      ],
      drawPile: VIRUS_PILE,
      discardPile: [],
    },
    steps: [
      "กด เปิด Hand ของ Player 1 กดปุ่ม 'แนบกับ Movement ตานี้' ที่การ์ด ซ่อมได้ใช่ไหม? แล้วกดการ์ด Walk",
      "Robo ก้าวเข้า Hole ที่ แถว 5 · คอลัมน์ 4 ให้กดเลือก Hole ที่ แถว 2 · คอลัมน์ 2 ดูข้อความและกล่องเลือก แล้วจะมีกล่องเลือกโผล่มาอีกรอบ ให้กดเลือก Hole ที่ แถว 8 · คอลัมน์ 8",
    ],
    expect: [
      "ข้อ 1: Robo อยู่ที่ แถว 5 · คอลัมน์ 4 ผลขึ้น Walk: ก้าวเข้า Hole · หยุดเดิน · เลือกปลายทางการวาร์ปด้านบน · Virus ซ่อมได้ใช่ไหม? (จาก Player 1) รอทำงานหลังเลือกปลายทาง Hole / กล่องเลือกมีปุ่ม Hole ที่ แถว 2 · คอลัมน์ 2, แถว 8 · คอลัมน์ 8, แถว 2 · คอลัมน์ 8 และมีบรรทัด ซ่อมได้ใช่ไหม? (จาก Player 1) จะทำงานต่อหลังเลือกปลายทางเสร็จ / ปุ่มจบตาถูกล็อก",
      "ข้อ 2: หลังเลือก แถว 2 · คอลัมน์ 2: Robo ไปที่ แถว 2 · คอลัมน์ 2 ผลท้ายข้อความ: Virus ซ่อมได้ใช่ไหม? (จาก Player 1): ซ่อม The Hole ที่ แถว 2 · คอลัมน์ 2 (ตัวนับชำรุด 1 → 0) → ผลที่ทำงานทันที: Robo ก้าวเข้า Hole · หยุดเดิน · เลือกปลายทางการวาร์ปด้านบน / กล่องเลือกขึ้นบรรทัด Hole นี้เกิดจากผลของ Virus ที่แนบกับ Movement ตานี้ และมีปุ่ม แถว 5 · คอลัมน์ 4, แถว 8 · คอลัมน์ 8, แถว 2 · คอลัมน์ 8 / เลือก แถว 8 · คอลัมน์ 8: Robo ไปที่ แถว 8 · คอลัมน์ 8 ผลท้ายข้อความ ... Robo ก้าวเข้า Hole แล้ววาร์ปจาก แถว 2 · คอลัมน์ 2 ไป แถว 8 · คอลัมน์ 8 · Hole ปลายทางชำรุด / ปุ่มจบตากลับมากดได้ / CRASH 0",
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
