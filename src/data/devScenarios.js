// เครื่องมือทดสอบ (ชั่วคราว): สถานการณ์สำเร็จรูปสำหรับทดสอบบนหน้าจอ
// ใช้ได้เฉพาะตอนรัน npm run dev (App.jsx ตรวจ import.meta.env.DEV) ไม่ติดไปกับ build จริง
// ไม่เปลี่ยนกติกาเกม: แค่จัด State เริ่มต้น (ตำแหน่ง Robo + Obstacle + มือ/กองการ์ด) ไว้ให้
//
// M4.4c: เหลือเฉพาะสถานการณ์ของงานที่กำลังทดสอบ (Crash ตกแมพบังคับจบรอบ, Reset ไม่ใช่ Crash, Crash จาก Virus)
// สถานการณ์ของ M4.4b ผ่านแล้ว ตัดออก อยู่ใน commit b2b5ac3 / M4.4a ใน 9af72ee / M4.3 กลุ่ม 3 ใน b1dc8ab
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
    id: "crash-offmap",
    title: "1. Crash ตกแมพ: รอบจบทันที ผู้เล่นที่เหลือข้ามตา",
    summary:
      "Robo อยู่ใกล้ขอบ และมี Scrap ที่ชำรุดอยู่ 1 อัน: Player 1 แนบ ขาหัก แล้วเล่น Walk++ จนตกแมพ รอบนี้จบทันที ข้าม Player 2 และ 3 ไปรอบใหม่ (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 6, facing: "RIGHT" },
    obstacles: [{ typeId: "scrap", row: 1, col: 1, damagedTurns: 1 }],
    cards: {
      hands: [
        ["walk-plus-plus", "walk", "walk", "walk"],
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
      "กด เปิด Hand ของ Player 1 กดปุ่ม 'แนบกับ Movement ตานี้' ที่การ์ด ขาหัก แล้วกดการ์ด Walk++ (เดินจนตกแมพ) ดูข้อความ ปุ่มจบตา และกล่อง VIRUS ที่รอผล",
      "กดปุ่ม จบรอบ แล้วดูข้อความที่ขึ้นหลังส่งต่อ และกระดาน (Scrap ที่ แถว 2 · คอลัมน์ 2)",
      "กด เริ่มตา ของผู้เล่นที่ขึ้นมา (ต้องเป็น Player 1) เล่น Walk ดูจำนวนก้าว",
    ],
    expect: [
      "ข้อ 1: เปิด Hand ดูก่อนเล่น จะมีการ์ด ขาหัก ให้แนบ / หลังกด Walk++ Robo เดิน 2 ช่องแล้วตกแมพ Crash +1 กลับ Starting Point ที่ แถว 5 · คอลัมน์ 5 หันขวา CRASH เป็น 1 / ข้อความท้ายผลการเดิน: Crash! รอบนี้จบทันที ผู้เล่นที่เหลือข้ามตา / ปุ่มเปลี่ยนเป็น จบรอบ · ข้ามผู้เล่นที่เหลือ และมีบรรทัด Crash! รอบนี้จบทันที ... (Virus ที่รอผลอยู่จะถูกล้าง) / กล่อง VIRUS ที่รอผลยังเห็นขาหัก 1 ใบ (จะถูกล้างตอนจบรอบ)",
      "ข้อ 2: หลังกด จบรอบ ผู้เล่นถัดไปเป็น Player 1 (ไม่ใช่ Player 2) และบนแผงมีข้อความ ล่าสุด: Crash! รอบนี้จบทันที ข้ามผู้เล่น: Player 2, Player 3 / Scrap ที่ แถว 2 · คอลัมน์ 2 หายชำรุด (ครบ 1 Turn) / กล่อง VIRUS ที่รอผลว่าง",
      "ข้อ 3: Player 1 เล่น Walk ในรอบใหม่ Robo ไปที่ แถว 5 · คอลัมน์ 6 (เดิน 1 ช่อง ขาหักที่ค้างอยู่ถูกล้างไปแล้ว จึงไม่ลดก้าว) CRASH ยังเป็น 1",
    ],
  },
  {
    id: "crash-reset-no",
    title: "2. ไม่ใช่ Crash ไม่จบรอบ: Reset พา Robo กลับ Starting Point",
    summary:
      "Reset ที่ แถว 5 · คอลัมน์ 4: Player 1 เดินไปหยุดบน Reset Robo กลับ Starting Point แต่ไม่นับ Crash รอบยังเล่นต่อ Player 2 ได้เล่น (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 1, facing: "RIGHT" },
    obstacles: [{ typeId: "reset", row: 4, col: 3 }],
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
      "กด เปิด Hand ของ Player 1 แล้วกดการ์ด Walk+ (หยุดบน Reset) ดูตำแหน่ง Robo ปุ่มจบตา และจำนวน CRASH",
      "กด จบตา แล้วดูว่าผู้เล่นถัดไปคือ Player 2 (ไม่มีข้อความข้ามผู้เล่น)",
    ],
    expect: [
      "ข้อ 1: Player 1 เล่น Walk+ หยุดบน Reset Robo กลับ Starting Point ที่ แถว 5 · คอลัมน์ 5 หันขวา CRASH ยังเป็น 0 / ข้อความ The Reset ทำงาน ... (ไม่นับ Crash) / ปุ่มยังเป็น จบตา · ส่งต่อผู้เล่นถัดไป (ไม่ใช่ จบรอบ) และไม่มีบรรทัด Crash! รอบนี้จบทันที",
      "ข้อ 2: หลังกด จบตา ผู้เล่นถัดไปเป็น Player 2 และไม่มีข้อความข้ามผู้เล่น",
    ],
  },
  {
    id: "crash-virus",
    title: "3. Crash จาก Virus: ซ่อมได้ใช่ไหม? ซ่อม Destroyer ใต้ Robo",
    summary:
      "Destroyer ที่ชำรุดอยู่ข้างหน้า Robo: Player 1 แนบ ซ่อมได้ใช่ไหม? แล้วเดินไปหยุดบน Destroyer → Destroyer ถูกซ่อมและพัง Robo (Crash จากผลของ Virus) รอบจบทันที (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 1, facing: "RIGHT" },
    obstacles: [{ typeId: "destroyer", row: 4, col: 2, damagedTurns: 1 }],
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
      "กด เปิด Hand ของ Player 1 กดปุ่ม 'แนบกับ Movement ตานี้' ที่การ์ด ซ่อมได้ใช่ไหม? แล้วกดการ์ด Walk ดูข้อความ จำนวน CRASH และปุ่มจบตา",
      "กดปุ่ม จบรอบ แล้วดูว่าผู้เล่นถัดไปคือ Player 1 (รอบใหม่) และมีข้อความข้ามผู้เล่น",
    ],
    expect: [
      "ข้อ 1: ก่อนกดเล่น ใต้การ์ด Movement ขึ้นข้อความ แนบ ซ่อมได้ใช่ไหม? ไว้แล้ว / หลังกด Walk: ข้อความ ซ่อม The Destroyer ที่ แถว 5 · คอลัมน์ 3 (ตัวนับชำรุด 1 → 0) → ผลที่ทำงานทันที: Robo ก้าวเข้า The Destroyer แล้วพัง! Crash +1 · Robo กลับ Starting Point ที่ แถว 5 · คอลัมน์ 5 CRASH เป็น 1 / ท้ายข้อความ Crash! รอบนี้จบทันที ... และปุ่มเป็น จบรอบ · ข้ามผู้เล่นที่เหลือ",
      "ข้อ 2: หลังกด จบรอบ ผู้เล่นถัดไปเป็น Player 1 (รอบใหม่) และมีข้อความ ล่าสุด: Crash! รอบนี้จบทันที ข้ามผู้เล่น: Player 2, Player 3",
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
