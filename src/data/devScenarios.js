// เครื่องมือทดสอบ (ชั่วคราว): สถานการณ์สำเร็จรูปสำหรับทดสอบบนหน้าจอ
// ใช้ได้เฉพาะตอนรัน npm run dev (App.jsx ตรวจ import.meta.env.DEV) ไม่ติดไปกับ build จริง
// ไม่เปลี่ยนกติกาเกม: แค่จัด State เริ่มต้น (ตำแหน่ง Robo + Obstacle + มือ/กองการ์ด) ไว้ให้
//
// M4.4b: เหลือเฉพาะสถานการณ์ของงานที่กำลังทดสอบ (Blue Screen/Support, Shuffler/Reset, ซ่อมได้ใช่ไหม? ซ่อม Support ใต้ Robo)
// สถานการณ์ของ M4.4a (Booster แบบบัพ) ผ่านแล้ว ตัดออก อยู่ใน commit 9af72ee / ของ M4.3 กลุ่ม 3 อยู่ใน commit b1dc8ab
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
    id: "card-blue-support",
    title: "1. Blue Screen และ Support (ทุกคนทิ้ง 1 ใบ / ทุกคนจั่วเพิ่ม 1 ใบ)",
    summary:
      "Blue Screen ที่ แถว 5 · คอลัมน์ 4 และ Support ที่ แถว 5 · คอลัมน์ 5: ผู้เล่นคนแรกเดินไปหยุดบน Blue Screen ทุกคนทิ้งการ์ดเดินคนละ 1 ใบ แล้วคนถัดไปเดินไปหยุดบน Support ทุกคนจั่วเพิ่ม 1 ใบ (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 1, facing: "RIGHT" },
    obstacles: [
      { typeId: "blue-screen", row: 4, col: 3 },
      { typeId: "support", row: 4, col: 4 },
    ],
    cards: {
      hands: [
        ["walk-plus", "walk", "walk", "walk"],
        ["walk", "walk", "walk", "walk"],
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
      "กด เปิด Hand ของ Player 1 แล้วกดการ์ด Walk+ (หยุดบน Blue Screen) ดูข้อความผลการเดิน แล้วเปิด Hand ของแต่ละคนดูจำนวนการ์ด",
      "กด จบตา แล้วกด เริ่มตา ของ Player 2 กด เปิด Hand แล้วกดการ์ด Walk (หยุดบน Support) ดูข้อความผลการเดิน แล้วเปิด Hand ของแต่ละคนดูจำนวนการ์ด",
    ],
    expect: [
      "ข้อ 1: Robo ไปที่ แถว 5 · คอลัมน์ 4 (เดิน 2 ช่องไปหยุดบน Blue Screen) ผลท้ายข้อความ: The Blue Screen ทำงาน: ทุกคนทิ้งการ์ดเดินคนละ 1 ใบ (ทิ้งรวม 3 ใบ) / ไม่บอกว่าทิ้งใบไหน / เปิด Hand ดู: Player 1 เหลือ 2 ใบ, Player 2 มี 3 ใบ, Player 3 มี 3 ใบ / Blue Screen แสดงเป็นชำรุด",
      "ข้อ 2: Robo ไปที่ แถว 5 · คอลัมน์ 5 ผลท้ายข้อความ: The Support ทำงาน: ทุกคนจั่วการ์ดเดินเพิ่ม 1 ใบ (จั่วรวม 3 ใบ) / เปิด Hand ดู: Player 1 มี 3 ใบ, Player 2 มี 3 ใบ (เล่นไป 1 ใบแล้วจั่ว 1 ใบ), Player 3 มี 4 ใบ / Support แสดงเป็นชำรุด",
    ],
  },
  {
    id: "card-shuffler-reset",
    title:
      "2. Shuffler และ Reset (สับการ์ดทุกคน / Robo กลับ Starting Point และเติมมือ)",
    summary:
      "Shuffler ที่ แถว 5 · คอลัมน์ 4 และ Reset ที่ แถว 5 · คอลัมน์ 5: ผู้เล่นคนแรกเดินไปหยุดบน Shuffler ทุกคนคืนการ์ดแล้วจั่วใหม่เท่าเดิม แล้วคนถัดไปเดินไปหยุดบน Reset Robo กลับ Starting Point ทุกคนเติมมือถึง 4 ใบ (Player 3 เริ่มมีมือ 2 ใบ Virus 1 ใบ) (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 1, facing: "RIGHT" },
    obstacles: [
      { typeId: "shuffler", row: 4, col: 3 },
      { typeId: "reset", row: 4, col: 4 },
    ],
    cards: {
      hands: [
        ["walk-plus", "walk", "walk", "walk"],
        ["walk", "walk", "walk", "walk"],
        ["walk", "walk"],
      ],
      drawPile: [
        "turn-left",
        "turn-right",
        "walk-plus",
        "walk-plus-plus",
        "walk",
        "walk",
        "walk",
        "walk",
      ],
      discardPile: [],
    },
    virus: {
      hands: [
        ["broken-leg", "backtrack"],
        ["broken-leg", "backtrack"],
        ["broken-leg"],
      ],
      drawPile: VIRUS_PILE,
      discardPile: [],
    },
    steps: [
      "กด เปิด Hand ของ Player 1 แล้วกดการ์ด Walk+ (หยุดบน Shuffler) ดูข้อความ จำนวนการ์ดในมือทุกคนต้องเท่าเดิม (Player 1 เหลือ 3 ใบ, Player 2 มี 4 ใบ, Player 3 มี 2 ใบ)",
      "กด จบตา แล้วกด เริ่มตา ของ Player 2 กด เปิด Hand แล้วกดการ์ด Walk (หยุดบน Reset) ดูตำแหน่ง Robo ข้อความ และเปิด Hand ของ Player 3 ดูจำนวนการ์ดและ Virus",
    ],
    expect: [
      "ข้อ 1: Robo ไปที่ แถว 5 · คอลัมน์ 4 (เดิน 2 ช่องไปหยุดบน Shuffler) ผลท้ายข้อความ: The Shuffler ทำงาน: ทุกคนคืนการ์ดเดินเข้ากองแล้วสับ จั่วกลับเท่าเดิม / จำนวนการ์ดในมือเท่าเดิม: Player 1 มี 3 ใบ, Player 2 มี 4 ใบ, Player 3 มี 2 ใบ (ใบที่ได้เป็นการสุ่มใหม่ จึงอาจไม่ใช่ใบเดิม)",
      "ข้อ 2: Robo กลับ Starting Point ที่ แถว 5 · คอลัมน์ 5 หันขวาเท่าเดิม CRASH ยังเป็น 0 (ไม่นับ Crash) ผลท้ายข้อความ: The Reset ทำงาน: Robo กลับ Starting Point (ไม่นับ Crash) ทุกคนเติมการ์ดเดินถึง 4 ใบ (จั่วรวม 4 ใบ) และ Virus ถึง 2 ใบ (จั่วรวม 1 ใบ) / ทุกคนมีการ์ดเดิน 4 ใบ และ Virus 2 ใบ (Player 3 เดิมมีการ์ดเดิน 2 ใบ Virus 1 ใบ)",
    ],
  },
  {
    id: "card-repair-support",
    title: "3. ซ่อมได้ใช่ไหม? ซ่อม Support ใต้ Robo (ทุกคนจั่วเพิ่ม)",
    summary:
      "Support ที่ชำรุดอยู่ข้างหน้า Robo: Player 1 แนบ ซ่อมได้ใช่ไหม? แล้วเดินไปหยุดบน Support → Support ถูกซ่อมและทำงานเหมือน Robo เพิ่งก้าวลง ทุกคนจั่วเพิ่ม 1 ใบ (ใช้ผู้เล่น 2 คนแรก)",
    playerCount: 2,
    boardSize: 9,
    robo: { row: 4, col: 1, facing: "RIGHT" },
    obstacles: [{ typeId: "support", row: 4, col: 2, damagedTurns: 1 }],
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
        ["broken-leg", "backtrack"],
      ],
      drawPile: VIRUS_PILE,
      discardPile: [],
    },
    steps: [
      "กด เปิด Hand ของ Player 1 กดปุ่ม 'แนบกับ Movement ตานี้' ที่การ์ด ซ่อมได้ใช่ไหม? แล้วกดการ์ด Walk",
      "ดูข้อความผลการเดิน แล้วเปิด Hand ของ Player 1 (ควรมี 4 ใบ) และของ Player 2 (ควรมี 5 ใบ)",
    ],
    expect: [
      "ข้อ 1: ก่อนกดเล่น ใต้การ์ด Movement ขึ้นข้อความ แนบ ซ่อมได้ใช่ไหม? ไว้แล้ว: ผลเกิดทันทีหลัง Movement ตานี้: ... / หลังกด Walk: Robo ไปที่ แถว 5 · คอลัมน์ 3 (หยุดบน Support ที่ชำรุด) ผลท้ายข้อความ: Virus ซ่อมได้ใช่ไหม? (จาก Player 1): ซ่อม The Support ที่ แถว 5 · คอลัมน์ 3 (ตัวนับชำรุด 1 → 0) → ผลที่ทำงานทันที: The Support ทำงาน ... · The Support ทำงาน: ทุกคนจั่วการ์ดเดินเพิ่ม 1 ใบ (จั่วรวม 2 ใบ)",
      "ข้อ 2: เปิด Hand ดู: Player 1 มี 4 ใบ (เล่นไป 1 ใบแล้วจั่ว 1 ใบ) และ Player 2 มี 5 ใบ (เกิน 4 ใบได้)",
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
