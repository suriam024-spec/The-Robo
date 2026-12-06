// เครื่องมือทดสอบ (ชั่วคราว): สถานการณ์สำเร็จรูปสำหรับทดสอบบนหน้าจอ
// ใช้ได้เฉพาะตอนรัน npm run dev (App.jsx ตรวจ import.meta.env.DEV) ไม่ติดไปกับ build จริง
// ไม่เปลี่ยนกติกาเกม: แค่จัด State เริ่มต้น (ตำแหน่ง Robo + Obstacle + มือ/กองการ์ด) ไว้ให้
//
// M4.4a: เหลือเฉพาะสถานการณ์ของงานที่กำลังทดสอบ (Booster / Booster+ แบบบัพ, Crash ล้างบัพ, ซ่อมได้ใช่ไหม? ซ่อม Booster ใต้ Robo)
// สถานการณ์ของ M4.3 กลุ่ม 3 (Virus ซ่อม/ทำให้ชำรุด Obstacle) ผ่านแล้ว ตัดออก อยู่ใน commit b1dc8ab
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
    id: "booster-buff",
    title: "1. Booster / Booster+ (ได้บัพ แล้วบวกให้ Movement ใบถัดไป)",
    summary:
      "Booster ที่ แถว 5 · คอลัมน์ 4 และ Booster+ ที่ แถว 5 · คอลัมน์ 6: ผู้เล่นคนแรกเดินไปหยุดบน Booster ได้บัพ +1 ก้าว ผู้เล่นคนถัดไปจึงเดินเพิ่ม และบัพอยู่จนจบเทิร์น (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 1, facing: "RIGHT" },
    obstacles: [
      { typeId: "booster", row: 4, col: 3 },
      { typeId: "booster-plus", row: 4, col: 5 },
    ],
    cards: {
      hands: [
        ["walk-plus", "walk", "walk", "walk"],
        ["walk", "walk", "walk", "walk"],
        ["turn-left", "walk", "walk", "walk"],
      ],
      drawPile: WALK_PILE,
      discardPile: [],
    },
    virus: {
      hands: [
        ["broken-leg", "backtrack"],
        ["broken-leg", "backtrack"],
        ["broken-leg", "backtrack"],
      ],
      drawPile: VIRUS_PILE,
      discardPile: [],
    },
    steps: [
      "กด เปิด Hand ของ Player 1 แล้วกดการ์ด Walk+ (หยุดบน Booster ได้บัพ ยังไม่เดินเพิ่ม)",
      "กด จบตา แล้วกด เริ่มตา ของ Player 2 กด เปิด Hand แล้วกดการ์ด Walk (บัพถูกบวก เดิน 2 ช่อง ไปหยุดบน Booster+ ได้บัพเพิ่ม)",
      "กด จบตา แล้วกด เริ่มตา ของ Player 3 กด เปิด Hand แล้วกดการ์ด Turn Left (การ์ดหันก็เดินตามบัพ)",
      "กด จบตา (Player 3 เป็นคนสุดท้าย รอบนี้จบ บัพหมดอายุ) แล้วกด เริ่มตา ของ Player 1 เล่น Walk ในรอบใหม่ (เดินแค่ 1 ช่อง)",
    ],
    expect: [
      'ข้อ 1: Robo ไปที่ แถว 5 · คอลัมน์ 4 (เดิน 2 ช่องไปหยุดบน Booster ยังไม่เดินเพิ่ม) ผลท้ายข้อความ: หยุดบน Booster ได้บัพ +1 ก้าว (Booster ชำรุด 1 อัน) · บัพ Booster ที่ติดอยู่ตอนนี้ +1 ก้าว (หมดเมื่อจบเทิร์น) / ใต้กล่อง VIRUS ที่รอผลมีบรรทัด "บัพ Booster ที่ติดอยู่ +1 ก้าว" / Booster แสดงเป็นชำรุด',
      "ข้อ 2: Robo ไปที่ แถว 5 · คอลัมน์ 6 (Walk 1 ช่อง + บัพ 1 = เดิน 2 ช่อง ไปหยุดบน Booster+) ผลท้ายข้อความ: บัพ Booster +1 ก้าวถูกบวกเข้าการ์ดใบนี้ · หยุดบน Booster+ ได้บัพ +2 ก้าว (Booster ชำรุด 1 อัน) · บัพ Booster ที่ติดอยู่ตอนนี้ +3 ก้าว / บรรทัดบัพในกล่องแสดง +3",
      "ข้อ 3: Robo หันขึ้นและไปที่ แถว 2 · คอลัมน์ 6 (Turn Left เดิน 0 ช่อง + บัพ 3 = เดิน 3 ช่อง) ผลท้ายข้อความ: บัพ Booster +3 ก้าวถูกบวกเข้าการ์ดใบนี้ · บัพ Booster ที่ติดอยู่ตอนนี้ +3 ก้าว",
      "ข้อ 4: หลัง Player 3 จบตา รอบจบ (Booster ที่ชำรุด 1 Turn กลับมาใช้ได้ ส่วน Booster+ ยังชำรุด) Player 1 เล่น Walk แล้ว Robo ไปที่ แถว 1 · คอลัมน์ 6 (เดินแค่ 1 ช่อง ไม่มีข้อความบัพ) และบรรทัดบัพในกล่องหายไป",
    ],
  },
  {
    id: "booster-crash",
    title: "2. Crash ล้างบัพ",
    summary:
      "Booster ที่ แถว 5 · คอลัมน์ 4 และ Destroyer ที่ แถว 5 · คอลัมน์ 8: ผู้เล่นคนแรกได้บัพ ผู้เล่นคนที่สองเดินชน Destroyer (Crash) บัพจึงหายหมด (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 1, facing: "RIGHT" },
    obstacles: [
      { typeId: "booster", row: 4, col: 3 },
      { typeId: "destroyer", row: 4, col: 7 },
    ],
    cards: {
      hands: [
        ["walk-plus", "walk", "walk", "walk"],
        ["walk-plus-plus", "walk", "walk", "walk"],
        ["walk", "walk", "walk", "walk"],
      ],
      drawPile: WALK_PILE,
      discardPile: [],
    },
    virus: {
      hands: [
        ["broken-leg", "backtrack"],
        ["broken-leg", "backtrack"],
        ["broken-leg", "backtrack"],
      ],
      drawPile: VIRUS_PILE,
      discardPile: [],
    },
    steps: [
      "กด เปิด Hand ของ Player 1 แล้วกดการ์ด Walk+ (ได้บัพ +1)",
      "กด จบตา แล้วกด เริ่มตา ของ Player 2 กด เปิด Hand แล้วกดการ์ด Walk++ (3 + บัพ 1 = 4 ช่อง ไปถึง Destroyer ที่ แถว 5 · คอลัมน์ 8 พัง Crash)",
      "กด จบตา แล้วกด เริ่มตา ของ Player 3 กด เปิด Hand แล้วกดการ์ด Walk (เดินแค่ 1 ช่อง เพราะบัพหายไปแล้ว)",
    ],
    expect: [
      "ข้อ 1: Robo ไปที่ แถว 5 · คอลัมน์ 4 ได้บัพ +1 ก้าว (ติดอยู่ +1)",
      "ข้อ 2: Robo เดิน 4 ช่อง (Walk++ 3 + บัพ 1) พัง Crash +1 กลับ Starting Point ที่ แถว 5 · คอลัมน์ 5 หันขวา / CRASH เป็น 1 / ผลท้ายข้อความ: บัพ Booster +1 ก้าวถูกบวกเข้าการ์ดใบนี้ · Crash ทำให้บัพ Booster หายทั้งหมด / บรรทัดบัพในกล่องหายไป",
      "ข้อ 3: Player 3 เล่น Walk แล้ว Robo ไปที่ แถว 5 · คอลัมน์ 6 (เดินแค่ 1 ช่อง เพราะบัพหายไปแล้ว) CRASH ยังเป็น 1",
    ],
  },
  {
    id: "booster-repair",
    title: "3. ซ่อมได้ใช่ไหม? ซ่อม Booster ใต้ Robo (ได้บัพ)",
    summary:
      "Booster ที่ชำรุดอยู่ข้างหน้า Robo: Player 1 แนบ ซ่อมได้ใช่ไหม? แล้วเดินไปหยุดบน Booster → Booster ถูกซ่อมและทำงานเหมือน Robo เพิ่งก้าวลง ได้บัพ +1 (ใช้ผู้เล่น 2 คนแรก)",
    playerCount: 2,
    boardSize: 9,
    robo: { row: 4, col: 1, facing: "RIGHT" },
    obstacles: [{ typeId: "booster", row: 4, col: 2, damagedTurns: 1 }],
    cards: {
      hands: [
        ["walk", "walk", "walk", "walk"],
        ["walk", "walk", "walk", "walk"],
        ["walk", "walk", "walk", "walk"],
      ],
      drawPile: WALK_PILE,
      discardPile: [],
    },
    virus: {
      hands: [
        ["repair-yes", "broken-leg"],
        ["broken-leg", "backtrack"],
        ["broken-leg", "backtrack"],
      ],
      drawPile: VIRUS_PILE,
      discardPile: [],
    },
    steps: [
      "กด เปิด Hand ของ Player 1 กดปุ่ม 'แนบกับ Movement ตานี้' ที่การ์ด ซ่อมได้ใช่ไหม? แล้วกดการ์ด Walk",
      "กด จบตา แล้วกด เริ่มตา ของ Player 2 กด เปิด Hand แล้วกดการ์ด Walk (เดินตามบัพ 2 ช่อง)",
    ],
    expect: [
      "ข้อ 1: ก่อนกดเล่น ใต้การ์ด Movement ขึ้นข้อความ แนบ ซ่อมได้ใช่ไหม? ไว้แล้ว: ผลเกิดทันทีหลัง Movement ตานี้: ... / หลังกด Walk: Robo ไปที่ แถว 5 · คอลัมน์ 3 (หยุดบน Booster ที่ชำรุด Booster ถูกซ่อม Robo ไม่ขยับเพิ่ม) ผลท้ายข้อความ: Virus ซ่อมได้ใช่ไหม? (จาก Player 1): ซ่อม The Booster ที่ แถว 5 · คอลัมน์ 3 (ตัวนับชำรุด 1 → 0) → ผลที่ทำงานทันที: หยุดบน Booster ได้บัพ +1 ก้าว (Booster ชำรุด 1 อัน) · บัพ Booster ที่ติดอยู่ตอนนี้ +1 ก้าว",
      "ข้อ 2: Player 2 เล่น Walk แล้ว Robo ไปที่ แถว 5 · คอลัมน์ 5 (Walk 1 ช่อง + บัพ 1 = เดิน 2 ช่อง) ผลท้ายข้อความ: บัพ Booster +1 ก้าวถูกบวกเข้าการ์ดใบนี้",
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
