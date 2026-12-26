// เครื่องมือทดสอบ (ชั่วคราว): สถานการณ์สำเร็จรูปสำหรับทดสอบบนหน้าจอ
// ใช้ได้เฉพาะตอนรัน npm run dev (App.jsx ตรวจ import.meta.env.DEV) ไม่ติดไปกับ build จริง
// ไม่เปลี่ยนกติกาเกม: แค่จัด State เริ่มต้น (ตำแหน่ง Robo + Obstacle + มือ/กองการ์ด) ไว้ให้
//
// เก็บเฉพาะสถานการณ์ของงานที่กำลังทดสอบ (M5.4 ชุด B: ขั้น Hack)
// สถานการณ์ของ M5.3 ชุด B (แลกการ์ด/Protect) อยู่ใน commit 4b03eef (ก่อนลบสคริปต์ที่ติดมา 5b1444c) / M5.2 (น็อตหลุด) ใน 4a97c92 / M5.1 (ขั้น Program) ใน beaeaf1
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

// มือ Movement ของ 3 คน: ใบแรกเป็น Walk ทุกคน (ไว้วางคว่ำ) ส่วนอีก 3 ใบแต่ละคนไม่เหมือนกัน
// หลังเล่นรอบแรกและแลกการ์ด (ไม่มี Protect) มือจะเป็น: Player 1 = Turn Right, Turn Right+, Walk++ / Player 2 = Turn Left+, Turn Right++, Walk+ / Player 3 = Walk+, Turn Left, Turn Around
const HK_CARDS = {
  hands: [
    ["walk", "walk-plus", "turn-left", "turn-around"],
    ["walk", "turn-right", "turn-right-plus", "walk-plus-plus"],
    ["walk", "turn-left-plus", "turn-right-plus-plus", "walk-plus"],
  ],
  drawPile: ["walk", "walk", "walk", "walk", "walk", "walk", "walk", "walk"],
  discardPile: [],
};
const HK_PLAY_STEPS =
  "เล่นรอบแรกให้จบ: Player 1, 2, 3 วาง Walk (ใบแรก) คว่ำ → เปิดทีละคน → จบรอบ → หน้าแลกการ์ด กด แลกการ์ด แล้วกด ไปขั้น Hack";

export const DEV_SCENARIOS = [
  {
    id: "hack-i-take-spy",
    title: "1. ฉันขอละนะ + ยอดสายลับ (+ ข้าม)",
    summary:
      "Player 1 มี ฉันขอละนะ / Player 2 ไม่มี Hack / Player 3 มี ยอดสายลับ (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 2, facing: "RIGHT" },
    obstacles: [],
    cards: HK_CARDS,
    virus: {
      hands: [
        ["i-take", "broken-leg"],
        ["broken-leg", "anti-virus"],
        ["super-spy", "broken-leg"],
      ],
      drawPile: ["broken-leg", "broken-leg", "broken-leg", "broken-leg", "broken-leg", "broken-leg"],
      discardPile: [],
    },
    steps: [
      HK_PLAY_STEPS,
      "Player 1: ฉันคือ Player 1 · ดูการ์ด Hack → เลือก ฉันขอละนะ → Player 2 → เลือก Turn Right → ต่อไป → เลือก Walk+ → ยืนยันสลับการ์ด",
      "Player 2 (ไม่มี Hack): ฉันคือ Player 2 → ดูหน้าเลือก → กด ไม่ใช้ Hack · ส่งต่อ",
      "Player 3: เลือก ยอดสายลับ → Player 1 → ยืนยันใช้ Hack → ดู Mission → รับทราบ · ส่งต่อ",
      "หน้าสรุป → กด จั่วเติมมือ · เริ่มรอบใหม่ → ส่งเครื่องให้ Player 1 → เริ่มวางการ์ด → เปิด Hand ดูมือใหม่",
    ],
    expect: [
      "ข้อ 2: หน้าเลือกของ Player 1 มี ฉันขอละนะ (กดได้) กับ ขาหัก (เทา กดไม่ได้) / หลังเลือกเป้าหมาย เห็นมือของ Player 1 (Turn Right, Turn Right+, Walk++) แล้วต่อด้วยมือของ Player 2 (Turn Left+, Turn Right++, Walk+) ปุ่มยืนยันกดไม่ได้จนกว่าจะเลือก 1 ใบ",
      "ข้อ 3: หน้าของ Player 2 หน้าตาเหมือนของ Player 1 ทุกอย่าง (หัวข้อ ใช้ Hack หรือไม่ / มือ Virus 2 ใบ ขาหัก กับ แอนตี้ไวรัส เป็นสีเทา ใช้ไม่ได้ / ปุ่ม ไม่ใช้ Hack · ส่งต่อ)",
      "ข้อ 4: Mission ของ Player 1 ที่เห็นคือ หุ่นยนต์ตกแมพ 2 ครั้ง (ข้อมูลทดสอบชั่วคราว) ข้อความบอกว่าเห็นได้เฉพาะ Player 3",
      "ข้อ 5: สรุปสาธารณะ 2 บรรทัด Player 1 ใช้ ฉันขอละนะ กับ Player 2 / Player 3 ใช้ ยอดสายลับ กับ Player 1 (ไม่บอกว่าแลกใบอะไร) / มือ Player 1 = Turn Right+, Walk++, Walk+ (ได้ Walk+ มาแทน Turn Right) / ทุกคนมี Virus 2 ใบ (Player 1 และ 3 จั่วเติมที่ใช้ไป) และหน้าส่งเครื่องมีข้อความ รอบที่แล้ว ... Hack: Player 1 ใช้ ฉันขอละนะ ...",
    ],
  },
  {
    id: "hack-trojan",
    title: "2. ม้าโทรจัน: Virus เกิน 2 ใบ ไม่จั่วเพิ่ม",
    summary:
      "Player 1 ส่ง Virus ให้ Player 2 ด้วย ม้าโทรจัน แล้ว Player 2 ถือ 3 ใบ ส่วน Player 1 เหลือ 0 ใบ จั่ว 2 ใบ (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 2, facing: "RIGHT" },
    obstacles: [],
    cards: HK_CARDS,
    virus: {
      hands: [
        ["trojan-horse", "broken-leg"],
        ["anti-virus", "broken-leg"],
        ["broken-leg", "broken-leg"],
      ],
      drawPile: ["broken-leg", "broken-leg", "broken-leg", "broken-leg", "broken-leg", "broken-leg"],
      discardPile: [],
    },
    steps: [
      HK_PLAY_STEPS,
      "Player 1: ฉันคือ Player 1 · ดูการ์ด Hack → เลือก ม้าโทรจัน → Player 2 → เลือก ขาหัก → ยืนยันส่ง Virus",
      "Player 2 และ Player 3: ฉันคือ ... → กด ไม่ใช้ Hack · ส่งต่อ",
      "หน้าสรุป → จั่วเติมมือ · เริ่มรอบใหม่ → Player 1 เริ่มวางการ์ด → เปิด Hand ดู Virus แล้ววางการ์ดใบใดก็ได้ → Player 2 เริ่มวางการ์ด → เปิด Hand ดู Virus",
    ],
    expect: [
      "ข้อ 2: หน้าเลือก Virus ของม้าโทรจัน มีเฉพาะ ขาหัก (ไม่มีม้าโทรจันตัวเองให้เลือก) ปุ่มยืนยันกดไม่ได้จนกว่าจะเลือก / มี ← กลับ",
      "ข้อ 3: สรุปสาธารณะ 1 บรรทัด Player 1 ใช้ ม้าโทรจัน กับ Player 2",
      "ข้อ 4: Player 1 มี Virus 2 ใบ (ขาหัก 2 ใบ ที่จั่วใหม่ เพราะใช้ม้าโทรจันและส่งอีก 1 ใบไปจนเหลือ 0) / Player 2 มี Virus 3 ใบ (แอนตี้ไวรัส, ขาหัก, ขาหัก) ไม่จั่วเพิ่ม และไม่ถูกตัดทิ้ง",
    ],
  },
  {
    id: "hack-swap-send",
    title: "3. เปลี่ยนกับฉันซะ + ส่งไวรัสมา",
    summary:
      "Player 1 เปลี่ยนกับฉันซะ กับ Player 2 แล้ว Player 3 ใช้ ส่งไวรัสมา กับ Player 2 ให้ Player 2 เลือก Virus ส่งให้ (Player 2 ไม่มี Hack) (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 2, facing: "RIGHT" },
    obstacles: [],
    cards: HK_CARDS,
    virus: {
      hands: [
        ["swap-with-me-now", "anti-virus"],
        ["broken-leg", "broken-leg"],
        ["send-virus", "broken-leg"],
      ],
      drawPile: ["broken-leg", "broken-leg", "broken-leg", "broken-leg", "broken-leg", "broken-leg"],
      discardPile: [],
    },
    steps: [
      HK_PLAY_STEPS,
      "Player 1: ฉันคือ Player 1 · ดูการ์ด Hack → เลือก เปลี่ยนกับฉันซะ → Player 2 → ยืนยันใช้ Hack",
      "Player 2: ฉันคือ Player 2 → ดูหน้าเลือก (มือ Virus เปลี่ยนไปแล้ว) → กด ไม่ใช้ Hack · ส่งต่อ",
      "Player 3: เลือก ส่งไวรัสมา → Player 2 → (ขึ้นหน้าส่งอุปกรณ์ให้ Player 2) ฉันคือ Player 2 · เลือก Virus → เลือก Virus → ยืนยันส่ง Virus",
      "หน้าสรุป → จั่วเติมมือ · เริ่มรอบใหม่ → ส่งเครื่องให้ Player 1 → เริ่มวางการ์ด → เปิด Hand ดูมือใหม่",
    ],
    expect: [
      "ข้อ 2: หน้ายืนยันบอก สลับ Movement ทั้งมือ และ Virus ทั้งมือ (หลังหักใบที่ใช้) กับ Player 2 และมี ← กลับ",
      "ข้อ 3: Player 2 มี Virus 1 ใบ คือ แอนตี้ไวรัส (ได้จาก Player 1 ตอนสลับ) ใช้ไม่ได้ / Player 2 ไม่มี Hack แต่หน้าตาเหมือนคนอื่น",
      "ข้อ 4: หลังเลือกเป้าหมาย ขึ้นหน้าส่งอุปกรณ์ให้ Player 2 (Player 3 ไม่เห็นมือของ Player 2) / Player 2 เห็นหัวข้อ เลือก Virus 1 ใบที่จะส่ง และข้อความ ส่งไปให้ Player 3 / รายการมีเฉพาะ แอนตี้ไวรัส ปุ่มยืนยันกดไม่ได้จนกว่าจะเลือก (ไม่มี ← กลับ เพราะนี่คือหน้าของ Player 2)",
      "ข้อ 5: สรุปสาธารณะ 2 บรรทัด Player 1 ใช้ เปลี่ยนกับฉันซะ กับ Player 2 / Player 3 ใช้ ส่งไวรัสมา กับ Player 2 / มือ Player 1 = Turn Left+, Turn Right++, Walk+ (ได้จาก Player 2 ตอนสลับ) / Virus: Player 1 = ขาหัก 2 ใบ (ได้จาก Player 2) / Player 2 เหลือ 0 ใบ จั่วใหม่ 2 ใบ / Player 3 = ขาหัก + แอนตี้ไวรัส (ได้จาก Player 2)",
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