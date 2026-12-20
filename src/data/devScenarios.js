// เครื่องมือทดสอบ (ชั่วคราว): สถานการณ์สำเร็จรูปสำหรับทดสอบบนหน้าจอ
// ใช้ได้เฉพาะตอนรัน npm run dev (App.jsx ตรวจ import.meta.env.DEV) ไม่ติดไปกับ build จริง
// ไม่เปลี่ยนกติกาเกม: แค่จัด State เริ่มต้น (ตำแหน่ง Robo + Obstacle + มือ/กองการ์ด) ไว้ให้
//
// เก็บเฉพาะสถานการณ์ของงานที่กำลังทดสอบ (M5.3 ชุด B: ขั้นแลกการ์ด + The Protect)
// สถานการณ์ของ M5.2 (น็อตหลุด) อยู่ใน commit 4a97c92 / M5.1 (ขั้น Program) ใน beaeaf1 / งานเล็ก (ป้าย Obstacle) ใน da085da / M4.4c ใน 832f59b / M4.4b ใน b2b5ac3 / M4.4a ใน 9af72ee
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

const EX_VIRUS = {
  hands: [["broken-leg", "anti-virus"], ["broken-leg", "anti-virus"], ["broken-leg", "anti-virus"]],
  drawPile: ["broken-leg", "broken-leg", "broken-leg", "broken-leg"],
  discardPile: [],
};
// มือของ 3 คน: ใบแรกเป็น Walk ทุกคน (ไว้วางคว่ำ) ส่วนอีก 3 ใบแต่ละคนไม่เหมือนกัน เพื่อดูว่าหลังแลกใบไหนมาจากใคร
const EX_CARDS = {
  hands: [
    ["walk", "walk-plus", "turn-left", "turn-around"],
    ["walk", "turn-right", "turn-right-plus", "walk-plus-plus"],
    ["walk", "turn-left-plus", "turn-right-plus-plus", "walk-plus"],
  ],
  drawPile: ["walk", "walk", "walk", "walk", "walk", "walk", "walk", "walk"],
  discardPile: [],
};

export const DEV_SCENARIOS = [
  {
    id: "exchange-plain",
    title: "1. แลกการ์ดธรรมดา (ไม่มี Protect)",
    summary:
      "ทุกคนวาง Walk แล้วเปิดครบ → ขึ้นหน้าแลกการ์ด: A ส่งให้ C, B ส่งให้ A, C ส่งให้ B (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 2, facing: "RIGHT" },
    obstacles: [],
    cards: EX_CARDS,
    virus: EX_VIRUS,
    steps: [
      "Player 1, 2, 3 ตามลำดับ: เริ่มวางการ์ด → เปิด Hand → เลือก Walk (ใบแรก) → ยืนยันวางการ์ดคว่ำ (ไม่แนบ Virus)",
      "กด เปิดการ์ดของ Player 1 → จบตา → เปิดของ Player 2 → จบตา → เปิดของ Player 3 → กด จบรอบ · เริ่มรอบใหม่",
      "ขึ้นหน้า แลกการ์ด: อ่านรายการ ใครส่งให้ใคร → กด แลกการ์ด → ดูหน้าสรุป → กด จั่วเติมมือ · เริ่มรอบใหม่",
      "ส่งเครื่องให้ Player 1 → เริ่มวางการ์ด → เปิด Hand ดูมือใหม่",
    ],
    expect: [
      "ข้อ 2: Robo ไป แถว 5 · คอลัมน์ 4, 5, 6 ตามลำดับ (เดิน 1 ช่องต่อใบ ไม่ชนอะไร) จากนั้นขึ้นหน้า EXCHANGE · แลกการ์ด ทันที (ไม่มีหน้าเลือกเก็บ เพราะไม่มี The Protect)",
      "ข้อ 3: รายการ Player 1 → Player 3 / Player 2 → Player 1 / Player 3 → Player 2 / หน้าสรุปทุกคน ส่ง 3 ใบ · เก็บไว้ 0 ใบ · ได้รับ 3 ใบ (ไม่บอกชื่อการ์ด)",
      "ข้อ 4: หน้าส่งเครื่องมีข้อความ รอบที่แล้ว: แลกการ์ด ... ส่งต่อรวม 9 ใบ / มือ Player 1 มี 3 ใบ คือ Turn Right, Turn Right+, Walk++ (ของ Player 2 เดิม) / ถ้าดู Player 2 จะได้ Turn Left+, Turn Right++, Walk+ (ของ Player 3) / Player 3 จะได้ Walk+, Turn Left, Turn Around (ของ Player 1) ทุกคนมือเท่ากัน 3 ใบ",
    ],
  },
  {
    id: "exchange-protect",
    title: "2. The Protect: ทุกคนต้องเก็บการ์ด 1 ใบ",
    summary:
      "Player 1 เดิน Walk ไปหยุดบน The Protect (แถว 5 · คอลัมน์ 6) → ปลายรอบทุกคนต้องเก็บ Movement 1 ใบ ใบที่เหลือถูกส่งต่อ (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 4, facing: "RIGHT" },
    obstacles: [{ typeId: "protect", row: 4, col: 5 }],
    cards: EX_CARDS,
    virus: EX_VIRUS,
    steps: [
      "Player 1, 2, 3 ตามลำดับ: เริ่มวางการ์ด → เปิด Hand → เลือก Walk (ใบแรก) → ยืนยันวางการ์ดคว่ำ",
      "กด เปิดการ์ดของ Player 1 (ดูข้อความ The Protect ทำงาน) → จบตา → เปิดของ Player 2 → จบตา → เปิดของ Player 3 → กด จบรอบ · เริ่มรอบใหม่",
      "ขึ้นหน้าส่งอุปกรณ์ให้ Player 1 → กดรับ → ลองกด ยืนยัน ตอนยังไม่ได้เลือกการ์ด (กดไม่ได้) → เลือก Turn Left → ยืนยัน",
      "Player 2: เลือก Walk++ → ยืนยัน / Player 3: เลือก Walk+ → ยืนยัน (ทุกคนต้องเลือก 1 ใบพอดี ไม่เก็บเลยไม่ได้ เลือกเกิน 1 ใบไม่ได้)",
      "ขึ้นหน้า แลกการ์ด → กด แลกการ์ด → ดูหน้าสรุป → กด จั่วเติมมือ · เริ่มรอบใหม่ → ส่งเครื่องให้ Player 1 เปิด Hand ดู",
    ],
    expect: [
      "ข้อ 2: เปิด Player 1 Robo ไป แถว 5 · คอลัมน์ 6 มีข้อความ The Protect ทำงาน (ทุกคนต้องเก็บการ์ดเดินจากมือไว้ 1 ใบ) / Player 2 และ 3 ไป คอลัมน์ 7 และ 8 ตามลำดับ",
      "ข้อ 3: หัวข้อ EXCHANGE · The Protect · เลือกเก็บการ์ด 1/3 และ \"เลือกการ์ดที่จะเก็บไว้ 1 ใบ\" มือมี 3 ใบ (Walk+, Turn Left, Turn Around) ปุ่มยืนยันเขียนว่า เลือกให้ครบ 1 ใบก่อน จนกว่าจะเลือก 1 ใบ",
      "ข้อ 4: หลัง Player 1 ยืนยัน จะขึ้นหน้าส่งอุปกรณ์ให้ Player 2 ก่อน (ซ่อนมือคนก่อน) แต่ละคนเห็นมือตัวเองเท่านั้น (Player 2: Turn Right, Turn Right+, Walk++ / Player 3: Turn Left+, Turn Right++, Walk+)",
      "ข้อ 5: สรุปทุกคน ส่ง 2 ใบ · เก็บไว้ 1 ใบ · ได้รับ 2 ใบ / มือใหม่ของ Player 1 = Turn Left (ที่เก็บ) + Turn Right, Turn Right+ (ของ Player 2) ทุกคนมือเท่ากัน 3 ใบ",
    ],
  },
  {
    id: "exchange-crash",
    title: "3. Crash กลางรอบ แล้วแลกการ์ดต่อ",
    summary:
      "Player 1 เดิน Walk ตกขอบกระดาน (Crash) → รอบจบทันที Player 2 และ 3 ถูกข้าม แต่ปลายรอบยังต้องแลกการ์ด (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 8, facing: "RIGHT" },
    obstacles: [],
    cards: EX_CARDS,
    virus: EX_VIRUS,
    steps: [
      "Player 1, 2, 3 ตามลำดับ: เริ่มวางการ์ด → เปิด Hand → เลือก Walk (ใบแรก) → ยืนยันวางการ์ดคว่ำ",
      "กด เปิดการ์ดของ Player 1 (Robo ตกกระดาน) → กด จบรอบ · ข้ามผู้เล่นที่เหลือ",
      "ขึ้นหน้า แลกการ์ด → กด แลกการ์ด → ดูหน้าสรุป → กด จั่วเติมมือ · เริ่มรอบใหม่",
    ],
    expect: [
      "ข้อ 2: Crash 1 / 3 Robo กลับ Starting Point / Player 2 และ 3 ไม่ได้เปิดการ์ด (ใบ Walk ที่วางไว้กลับกองทิ้ง) แล้วขึ้นหน้า EXCHANGE · แลกการ์ด เหมือนรอบปกติ (ไม่มี Protect จึงไม่มีหน้าเลือกเก็บ)",
      "ข้อ 3: หน้าสรุปทุกคน ส่ง 3 ใบ · เก็บไว้ 0 ใบ · ได้รับ 3 ใบ / หน้าส่งเครื่องรอบใหม่มีข้อความ รอบที่แล้ว: แลกการ์ด ... ส่งต่อรวม 9 ใบ / มือ Player 1 = Turn Right, Turn Right+, Walk++ ทุกคนมือเท่ากัน 3 ใบ (Player 2 และ 3 วางการ์ดไปแล้วเหมือนกัน แค่ไม่ได้เปิด)",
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