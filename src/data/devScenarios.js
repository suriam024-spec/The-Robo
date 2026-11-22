// เครื่องมือทดสอบ (ชั่วคราว): สถานการณ์สำเร็จรูปสำหรับทดสอบบนหน้าจอ
// ใช้ได้เฉพาะตอนรัน npm run dev (App.jsx ตรวจ import.meta.env.DEV) ไม่ติดไปกับ build จริง
// ไม่เปลี่ยนกติกาเกม: แค่จัด State เริ่มต้น (ตำแหน่ง Robo + Obstacle + มือ/กองการ์ด) ไว้ให้
//
// M4.3 กลุ่ม 2: เหลือเฉพาะสถานการณ์ของงานที่กำลังทดสอบ (Virus ปิดการทำงาน: โคตรไวรัส / โคตรไวรัส+ / แอนตี้ไวรัส / แอนตี้ไวรัส+)
// สถานการณ์ของกลุ่ม 1 (ขาหัก / ย้อนรอย / กระโดด) ถูกตัดออกแล้ว: ตรรกะล็อกไว้ใน tests/virusEffects.mjs และอยู่ใน git commit 22abc4d
// (ส่วนของ M4.2 อยู่ใน commit c9afa9e, M4.1 ใน 51dfb14, Obstacle ใน 6e5ab5f)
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

const WALK_PILE = ["walk", "walk", "walk", "walk", "walk", "walk", "walk", "walk"];
const VIRUS_PILE = ["broken-leg", "backtrack", "i-take", "loose-bolt"];

export const DEV_SCENARIOS = [
  {
    id: "virus-mega",
    title: "1. โคตรไวรัส / โคตรไวรัส+ (ยกเลิก Movement ใบถัดไป)",
    summary:
      "Player 1 แนบ โคตรไวรัส → Movement ของ Player 2 ใช้ไม่ได้ แต่ Virus ที่ Player 2 แนบ (โคตรไวรัส+) ยังทำงาน → Movement และ Virus ของ Player 1 ถูกยกเลิกทั้งคู่ (ใช้ผู้เล่น 2 คนแรก)",
    playerCount: 2,
    boardSize: 9,
    robo: { row: 4, col: 0, facing: "RIGHT" },
    obstacles: [],
    cards: {
      hands: [
        ["walk-plus-plus", "walk-plus-plus", "walk", "walk"],
        ["walk-plus-plus", "walk-plus-plus", "walk", "walk"],
      ],
      drawPile: WALK_PILE,
      discardPile: [],
    },
    virus: {
      hands: [
        ["mega-virus", "broken-leg"],
        ["mega-virus-plus", "genius"],
      ],
      drawPile: VIRUS_PILE,
      discardPile: [],
    },
    steps: [
      "กด เปิด Hand ของ Player 1 กดปุ่ม 'แนบกับ Movement ตานี้' ที่การ์ด โคตรไวรัส แล้วกดการ์ด Walk++",
      "กด จบตา แล้วกด เริ่มตา ของ Player 2 กด เปิด Hand แนบ โคตรไวรัส+ แล้วเล่น Walk++",
      "กด จบตา แล้วกด เริ่มตา ของ Player 1 กด เปิด Hand แนบ ขาหัก แล้วเล่น Walk++",
      "กด จบตา แล้วกด เริ่มตา ของ Player 2 กด เปิด Hand และเล่น Walk++ (ไม่ต้องแนบ Virus)",
    ],
    expect: [
      "ข้อ 1: Robo เดินได้ 3 ช่องไปที่ แถว 5 · คอลัมน์ 4 (Movement ของคนแนบไม่โดนของตัวเอง) / กล่อง VIRUS ที่รอผลขึ้น โคตรไวรัส · จาก Player 1",
      "ข้อ 2: ผลขึ้นว่า Virus ที่ทำงานกับ Movement นี้: โคตรไวรัส (จาก Player 1) ยกเลิก Movement นี้ → Movement ถูกยกเลิก (ไม่หันและไม่เดิน) · Walk++: ใช้ไม่ได้ (ถูกยกเลิก) · Robo อยู่ที่เดิม ยังหันไปทางขวา / Robo ยังอยู่ที่ แถว 5 · คอลัมน์ 4 / ไม่มีข้อความว่า Virus ที่แนบถูกยกเลิก (โคตรไวรัส ธรรมดาไม่ยกเลิก Virus) / กล่องรอผลเปลี่ยนเป็น โคตรไวรัส+ · จาก Player 2",
      "ข้อ 3: ผลขึ้นว่า โคตรไวรัส+ (จาก Player 2) ยกเลิก Movement นี้และ Virus ที่แนบ → Movement ถูกยกเลิก ... และท้ายข้อความมี Virus ที่แนบ ขาหัก ถูกยกเลิกโดย โคตรไวรัส+ (จาก Player 2) → ไม่ทำงาน / Robo ยังอยู่ที่ แถว 5 · คอลัมน์ 4 / กล่อง VIRUS ที่รอผลว่าง (ขาหักไม่ถูกเข้าคิว)",
      "ข้อ 4: Walk++ ปกติ ไม่มีข้อความ Virus: Robo เดินได้ 3 ช่องไปที่ แถว 5 · คอลัมน์ 7 (ไม่โดนขาหัก เพราะขาหักถูกยกเลิกไปแล้ว)",
    ],
  },
  {
    id: "virus-anti",
    title: "2. แอนตี้ไวรัส (Virus ใบถัดไปไม่ทำงาน)",
    summary:
      "Player 1 แนบ แอนตี้ไวรัส → Virus (ขาหัก+) ที่ Player 2 แนบถูกยกเลิก แต่ Movement ของ Player 2 เดินปกติ แล้วโล่หมดไป Virus ใบต่อไป (ขาหัก) ของ Player 1 กลับมาทำงาน (ใช้ผู้เล่น 2 คนแรก)",
    playerCount: 2,
    boardSize: 9,
    robo: { row: 4, col: 0, facing: "RIGHT" },
    obstacles: [],
    cards: {
      hands: [
        ["walk", "walk", "walk", "walk"],
        ["walk-plus-plus", "walk-plus-plus", "walk", "walk"],
      ],
      drawPile: WALK_PILE,
      discardPile: [],
    },
    virus: {
      hands: [
        ["anti-virus", "jump"],
        ["broken-leg-plus", "genius"],
      ],
      drawPile: VIRUS_PILE,
      discardPile: [],
    },
    steps: [
      "กด เปิด Hand ของ Player 1 กดปุ่ม 'แนบกับ Movement ตานี้' ที่การ์ด แอนตี้ไวรัส แล้วกดการ์ด Walk",
      "กด จบตา แล้วกด เริ่มตา ของ Player 2 กด เปิด Hand แนบ ขาหัก+ แล้วเล่น Walk++",
      "กด จบตา แล้วกด เริ่มตา ของ Player 1 กด เปิด Hand (จะมีการ์ด ขาหัก ที่จั่วเติมมา) แนบ ขาหัก แล้วเล่น Walk",
      "กด จบตา แล้วกด เริ่มตา ของ Player 2 กด เปิด Hand และเล่น Walk++ (ไม่ต้องแนบ Virus)",
    ],
    expect: [
      "ข้อ 1: Robo ไปที่ แถว 5 · คอลัมน์ 2 / กล่อง VIRUS ที่รอผลขึ้น แอนตี้ไวรัส · จาก Player 1 · Virus ใบถัดไปไม่ทำงาน",
      "ข้อ 2: Robo เดินได้ 3 ช่องเต็ม ไปที่ แถว 5 · คอลัมน์ 5 (Movement ไม่โดนกระทบ) / ผลท้ายข้อความ: Virus ที่แนบ ขาหัก+ ถูกยกเลิกโดย แอนตี้ไวรัส (จาก Player 1) → ไม่ทำงาน / กล่อง VIRUS ที่รอผลว่าง (โล่หมดไปแล้ว ขาหัก+ ไม่เข้าคิว)",
      "ข้อ 3: Robo ไปที่ แถว 5 · คอลัมน์ 6 / ไม่มีข้อความว่าถูกยกเลิก / กล่อง VIRUS ที่รอผลขึ้น ขาหัก · จาก Player 1 (Virus กลับมาทำงานปกติ)",
      "ข้อ 4: ผลขึ้นว่า ขาหัก (จาก Player 1) ลดระยะเดิน 1 ช่อง → ปรับเป็น เดิน 2 ช่อง / Robo ไปที่ แถว 5 · คอลัมน์ 8",
    ],
  },
  {
    id: "virus-anti-plus",
    title: "3. แอนตี้ไวรัส+ (Virus ไม่ทำงานจนจบ Turn)",
    summary:
      "Player 1 แนบ แอนตี้ไวรัส+ → Virus ของ Player 2 ไม่ทำงาน (โล่ยังอยู่จนจบ Turn) ผู้เล่นคนสุดท้ายจบตาแล้วโล่หมดอายุ รอบถัดไป Virus กลับมาทำงานปกติ (ใช้ผู้เล่น 2 คนแรก)",
    playerCount: 2,
    boardSize: 9,
    robo: { row: 4, col: 0, facing: "RIGHT" },
    obstacles: [],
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
        ["anti-virus-plus", "broken-leg"],
        ["broken-leg-plus", "jump"],
      ],
      drawPile: VIRUS_PILE,
      discardPile: [],
    },
    steps: [
      "กด เปิด Hand ของ Player 1 กดปุ่ม 'แนบกับ Movement ตานี้' ที่การ์ด แอนตี้ไวรัส+ แล้วกดการ์ด Walk",
      "กด จบตา แล้วกด เริ่มตา ของ Player 2 กด เปิด Hand แนบ ขาหัก+ แล้วเล่น Walk จากนั้นกด จบตา (Player 2 เป็นคนสุดท้ายของรอบ = จบ Turn)",
      "กด เริ่มตา ของ Player 1 (รอบที่ 2) ดูกล่อง VIRUS ที่รอผล แล้ว กด เปิด Hand แนบ ขาหัก และเล่น Walk",
      "กด จบตา แล้วกด เริ่มตา ของ Player 2 กด เปิด Hand และเล่น Walk (ไม่ต้องแนบ Virus)",
    ],
    expect: [
      "ข้อ 1: Robo ไปที่ แถว 5 · คอลัมน์ 2 / กล่อง VIRUS ที่รอผลขึ้น แอนตี้ไวรัส+ · จาก Player 1 · Virus ทุกใบไม่ทำงานจนจบ Turn",
      "ข้อ 2: ตาของ Player 2 กล่องรอผลยังมี แอนตี้ไวรัส+ / หลังเล่น Walk: Robo ไปที่ แถว 5 · คอลัมน์ 3 และผลท้ายข้อความ: Virus ที่แนบ ขาหัก+ ถูกยกเลิกโดย แอนตี้ไวรัส+ (จาก Player 1) → ไม่ทำงาน / กล่องรอผลยังมี แอนตี้ไวรัส+ (โล่ทั้ง Turn ไม่หมดเพราะถูกใช้)",
      "ข้อ 3: ตอนเริ่มตา Player 1 รอบที่ 2 กล่อง VIRUS ที่รอผลว่าง (แอนตี้ไวรัส+ หมดอายุตอนจบ Turn) / หลังเล่น Walk: Robo ไปที่ แถว 5 · คอลัมน์ 4 ไม่มีข้อความว่าถูกยกเลิก และกล่องรอผลขึ้น ขาหัก · จาก Player 1",
      "ข้อ 4: ผลขึ้นว่า ขาหัก (จาก Player 1) ลดระยะเดิน 1 ช่อง → ปรับเป็น ไม่หันและไม่เดิน · Walk: ไม่ได้เคลื่อนที่ (ระยะเดินเหลือ 0) · ยังหันไปทางขวา / Robo ยังอยู่ที่ แถว 5 · คอลัมน์ 4",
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
function buildScenarioPiles(scenarioId, source, defaultHand, playerCount, label) {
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