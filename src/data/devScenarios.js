// เครื่องมือทดสอบ (ชั่วคราว): สถานการณ์สำเร็จรูปสำหรับทดสอบบนหน้าจอ
// ใช้ได้เฉพาะตอนรัน npm run dev (App.jsx ตรวจ import.meta.env.DEV) ไม่ติดไปกับ build จริง
// ไม่เปลี่ยนกติกาเกม: แค่จัด State เริ่มต้น (ตำแหน่ง Robo + Obstacle + มือ/กองการ์ด) ไว้ให้
//
// เก็บเฉพาะสถานการณ์ของงานที่กำลังทดสอบ (M5.1 ชุด B: ขั้น Program วางคว่ำ → เปิดทีละคน)
// สถานการณ์ของงานเล็ก (ป้าย Obstacle) อยู่ใน commit da085da / M4.4c ใน 832f59b / M4.4b ใน b2b5ac3 / M4.4a ใน 9af72ee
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
    id: "program-basic",
    title: "1. วางคว่ำครบ 3 คน แล้วเปิดทีละคน",
    summary:
      "3 คน กระดาน 9x9 Robo อยู่ Starting Point หันขวา: ทุกคนวางคว่ำก่อน แล้วค่อยเปิดตามลำดับ (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 4, facing: "RIGHT" },
    obstacles: [],
    cards: {
      hands: [
        ["walk-plus", "walk", "turn-left", "turn-around"],
        ["walk", "walk-plus-plus", "turn-right", "turn-left"],
        ["turn-right-plus", "walk", "turn-left", "walk"],
      ],
      drawPile: [
        "walk",
        "walk",
        "walk",
        "walk",
        "walk",
        "walk",
        "walk",
        "walk",
      ],
      discardPile: [],
    },
    steps: [
      "Player 1: กด เริ่มวางการ์ด → เปิด Hand → เลือก Walk+ → กด ยืนยันวางการ์ดคว่ำ",
      "Player 2: กด ฉันคือ Player 2 → เปิด Hand → เลือก Walk → ยืนยัน",
      "Player 3: เปิด Hand → เลือก Turn Right+ → ยืนยัน",
      "กด เปิดการ์ดของ Player 1 → กด จบตา → เปิดของ Player 2 → จบตา → เปิดของ Player 3 → จบรอบ",
    ],
    expect: [
      'ข้อ 1: หลังกดยืนยันแต่ละครั้งจะขึ้นหน้าส่งอุปกรณ์ "PROGRAM · วางการ์ดคว่ำ 2/3" แล้ว "3/3" ไม่เห็นการ์ดของคนก่อน และ Robo ไม่ขยับระหว่างวาง',
      "ข้อ 2: ก่อนเลือกการ์ด ปุ่มยืนยันกดไม่ได้ / เลือกใบอื่นต่อ ใบที่เลือกเปลี่ยนตาม (มี ✓ หน้าชื่อ) / กดใบเดิมซ้ำจะยกเลิกการเลือก",
      'ข้อ 3: วางครบแล้วขึ้น "REVEAL · เปิดการ์ด" มีปุ่ม เปิดการ์ดของ Player 1 และชื่อผู้เล่นที่เปิดแล้วมี ✓ ต่อท้าย',
      "ข้อ 4: เปิด Player 1 (Walk+) Robo ไป แถว 5 · คอลัมน์ 7 / เปิด Player 2 (Walk) ไป แถว 5 · คอลัมน์ 8 / เปิด Player 3 (Turn Right+) หันลงแล้วเดิน 1 ช่อง ไป แถว 6 · คอลัมน์ 8",
      'ข้อ 5: หลังเปิดใบสุดท้าย ปุ่มเป็น จบรอบ · เริ่มรอบใหม่ กดแล้วกลับไปหน้าส่งอุปกรณ์ "PROGRAM · วางการ์ดคว่ำ 1/3" ให้ Player 1',
      "ข้อ 6: รอบใหม่ Player 1 มี Movement 3 ใบ (Walk, Turn Left, Turn Around) เพราะใช้ไป 1 ใบและมือยังไม่หมด จึงยังไม่เติม",
    ],
  },
  {
    id: "program-virus",
    title: "2. Virus ที่แนบของคนแรกมีผลกับคนถัดไป",
    summary:
      "Player 1 วาง Walk แนบขาหัก / Player 2 วาง Walk++ : ตอนเปิด ขาหักไปลดระยะเดินของ Player 2 (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 2, facing: "RIGHT" },
    obstacles: [],
    cards: {
      hands: [
        ["walk", "walk", "walk", "walk"],
        ["walk-plus-plus", "walk", "walk", "walk"],
        ["walk", "walk", "walk", "walk"],
      ],
      drawPile: [
        "walk",
        "walk",
        "walk",
        "walk",
        "walk",
        "walk",
        "walk",
        "walk",
      ],
      discardPile: [],
    },
    virus: {
      hands: [
        ["broken-leg", "anti-virus"],
        ["broken-leg", "anti-virus"],
        ["broken-leg", "anti-virus"],
      ],
      drawPile: ["broken-leg", "broken-leg", "broken-leg", "broken-leg"],
      discardPile: [],
    },
    steps: [
      "Player 1: เริ่มวางการ์ด → เปิด Hand → เลือก Walk และกด แนบกับ Movement ตานี้ ที่ ขาหัก → ยืนยัน",
      "Player 2: เลือก Walk++ (ไม่แนบ) → ยืนยัน",
      "Player 3: เลือก Walk (ไม่แนบ) → ยืนยัน",
      "กด เปิดการ์ดของ Player 1 → ดูกล่อง VIRUS ที่รอผล → จบตา → เปิดของ Player 2",
    ],
    expect: [
      "ข้อ 1: เปิด Player 1 (Walk) Robo ไป แถว 5 · คอลัมน์ 4 กล่อง VIRUS ที่รอผล มี ขาหัก จาก Player 1 และ Virus กองทิ้ง 1 ใบ",
      'ข้อ 2: เปิด Player 2 (Walk++ ปกติเดิน 3) ผลบอก "Virus ที่ทำงานกับ Movement นี้: ขาหัก (จาก Player 1) ลดระยะเดิน 1 ช่อง → ปรับเป็น เดิน 2 ช่อง" Robo ไป แถว 5 · คอลัมน์ 6',
    ],
  },
  {
    id: "program-crash",
    title: "3. Crash กลางรอบ: ใบที่วางไว้ของคนที่ถูกข้ามกลับกองทิ้ง",
    summary:
      "Robo อยู่ติดขอบขวา: Player 1 วาง Walk++ จะเดินตกกระดาน Player 2 กับ 3 ถูกข้าม (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 7, facing: "RIGHT" },
    obstacles: [],
    cards: {
      hands: [
        ["walk-plus-plus", "walk", "walk", "walk"],
        ["walk", "walk", "walk", "walk"],
        ["walk", "walk", "walk", "walk"],
      ],
      drawPile: [
        "walk",
        "walk",
        "walk",
        "walk",
        "walk",
        "walk",
        "walk",
        "walk",
      ],
      discardPile: [],
    },
    virus: {
      hands: [
        ["broken-leg", "anti-virus"],
        ["broken-leg", "anti-virus"],
        ["broken-leg", "anti-virus"],
      ],
      drawPile: ["broken-leg", "broken-leg", "broken-leg", "broken-leg"],
      discardPile: [],
    },
    steps: [
      "Player 1: เลือก Walk++ → ยืนยัน (ไม่แนบ)",
      "Player 2: เลือก Walk และแนบ ขาหัก → ยืนยัน",
      "Player 3: เลือก Walk → ยืนยัน",
      "กด เปิดการ์ดของ Player 1 → ดูผล → กด จบรอบ · ข้ามผู้เล่นที่เหลือ",
    ],
    expect: [
      "ข้อ 1: เปิด Player 1 (Walk++) เดินได้ 1 ช่องแล้วตกแมพ Crash 1 / 3 Robo กลับ Starting Point (แถว 5 · คอลัมน์ 5) ปุ่มเป็น จบรอบ · ข้ามผู้เล่นที่เหลือ",
      'ข้อ 2: กดจบรอบ ขึ้นหน้าส่งอุปกรณ์ "PROGRAM · วางการ์ดคว่ำ 1/3" มีบรรทัด รอบที่แล้ว: Crash! ... ข้ามผู้เล่น: Player 2, Player 3 / ใบที่ผู้เล่นที่ถูกข้ามวางไว้ กลับกองทิ้ง',
      "ข้อ 3: กดเริ่มวางการ์ดของรอบใหม่ Movement กองทิ้ง 3 ใบ (ใบที่วางของทั้ง 3 คน) Virus กองทิ้ง 1 ใบ (ขาหักที่ Player 2 แนบไว้) และ Player 1 มี Movement 3 ใบ",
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
