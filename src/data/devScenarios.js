// เครื่องมือทดสอบ (ชั่วคราว): สถานการณ์สำเร็จรูปสำหรับทดสอบบนหน้าจอ
// ใช้ได้เฉพาะตอนรัน npm run dev (App.jsx ตรวจ import.meta.env.DEV) ไม่ติดไปกับ build จริง
// ไม่เปลี่ยนกติกาเกม: แค่จัด State เริ่มต้น (ตำแหน่ง Robo + Obstacle + มือ/กองการ์ด) ไว้ให้
//
// เก็บเฉพาะสถานการณ์ของงานที่กำลังทดสอบ (M5.5 ชุด B: ขั้นจั่ว Virus)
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

// มือ Movement ของ 3 คน: ใบแรกเป็น Walk ทุกคน (ไว้วางคว่ำ) ส่วนที่เหลือไม่สำคัญกับงานนี้ (ขั้นจั่ว Virus)
const DR_CARDS = {
  hands: [
    ["walk", "walk-plus", "turn-left", "turn-around"],
    ["walk", "turn-right", "turn-right-plus", "walk-plus-plus"],
    ["walk", "turn-left-plus", "turn-right-plus-plus", "walk-plus"],
  ],
  drawPile: ["walk", "walk", "walk", "walk", "walk", "walk", "walk", "walk"],
  discardPile: [],
};
// กอง Virus จั่ว (บนสุดก่อน): โคตรไวรัส → อัจฉริยะ! → น็อตหลุด → ซ่อมได้ใช่ไหม? → ตัวกระจายไวรัส! → ตัวการแจกไวรัส! (ชื่อต่างกันเพื่อดูว่าใบไหนมาจากไหน)
const DR_DRAW = ["mega-virus", "genius", "loose-bolt", "repair-yes", "virus-spreader", "virus-dealer"];
const DR_PLAY_STEPS =
  "เล่นรอบแรกให้จบ: Player 1, 2, 3 วาง Walk (ใบแรก) คว่ำ → เปิดทีละคน → จบรอบ → หน้าแลกการ์ด กด แลกการ์ด → ไปขั้น Hack → ทุกคนกด ไม่ใช้ Hack · ส่งต่อ → ไปขั้นจั่ว Virus";

export const DEV_SCENARIOS = [
  {
    id: "draw-swap-basic",
    title: "1. สลับ Virus ได้เฉพาะคนที่มี 2 ใบ",
    summary:
      "Player 1 และ 2 มี Virus 2 ใบ (สลับได้) / Player 3 มี 1 ใบ (สลับไม่ได้ ได้จั่วเติมตอนจบขั้น) (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 2, facing: "RIGHT" },
    obstacles: [],
    cards: DR_CARDS,
    virus: {
      hands: [
        ["jump", "backtrack"],
        ["broken-leg", "anti-virus"],
        ["broken-leg"],
      ],
      drawPile: DR_DRAW,
      discardPile: [],
    },
    steps: [
      DR_PLAY_STEPS,
      "Player 1 (มี Virus 2 ใบ): ฉันคือ Player 1 · ดูมือ Virus → ลองกดปุ่ม เลือก Virus ที่จะสลับก่อน (กดไม่ได้) → เลือก กระโดด → สลับใต้กอง + จั่วใหม่ 1 ใบ → ดูผลลัพธ์ → รับทราบ · ส่งต่อ",
      "Player 2 (มี 2 ใบ): กด ไม่สลับ · ส่งต่อ",
      "Player 3 (มี 1 ใบ): การ์ดเป็นสีเทาและไม่มีปุ่มสลับ → กด ส่งต่อ",
      "หน้าสรุป → จั่วเติมมือ · เริ่มรอบใหม่ → Player 1, 2, 3 เริ่มวางการ์ดตามลำดับ → เปิด Hand ดู Virus ของแต่ละคน",
    ],
    expect: [
      "ข้อ 2: ผลลัพธ์บอก ใส่ใต้กอง: กระโดด · จั่วได้: โคตรไวรัส / มือใหม่ = ย้อนรอย, โคตรไวรัส (เห็นเฉพาะ Player 1)",
      "ข้อ 4: หน้าของ Player 3 บอก สลับไม่ได้ในรอบนี้ มือ Virus 1 ใบ (ขาหัก) ปุ่มกดไม่ได้ และมีปุ่ม ส่งต่อ ปุ่มเดียว",
      "ข้อ 5: สรุปสาธารณะ มีผู้เล่น 1 คนสลับ Virus ใต้กอง (ไม่บอกว่าใคร) / Virus: Player 1 = ย้อนรอย, โคตรไวรัส / Player 2 = ขาหัก, แอนตี้ไวรัส (ไม่เปลี่ยน) / Player 3 = ขาหัก, อัจฉริยะ! (จั่วเติมให้ครบ 2 ใบตอนจบขั้น) / ในตาวางการ์ดของ Program ไม่มีปุ่ม ใต้กอง + จั่วใหม่ อีกต่อไป และมีข้อความบอกว่าสลับทำในขั้นจั่ว Virus",
    ],
  },
  {
    id: "draw-three",
    title: "2. มี Virus 3 ใบ สลับได้ + คนมือว่างจั่ว 2 ใบ",
    summary:
      "Player 2 มี Virus 3 ใบ สลับแล้วยังมี 3 ใบ / Player 3 มี 0 ใบ จั่วให้ครบ 2 ใบตอนจบขั้น (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 2, facing: "RIGHT" },
    obstacles: [],
    cards: DR_CARDS,
    virus: {
      hands: [
        ["backtrack", "loose-bolt"],
        ["broken-leg", "anti-virus", "jump"],
        [],
      ],
      drawPile: DR_DRAW,
      discardPile: [],
    },
    steps: [
      DR_PLAY_STEPS,
      "Player 1 (2 ใบ): กด ไม่สลับ · ส่งต่อ",
      "Player 2 (3 ใบ): เลือก ขาหัก → สลับใต้กอง + จั่วใหม่ 1 ใบ → รับทราบ · ส่งต่อ",
      "Player 3 (0 ใบ): กด ส่งต่อ",
      "หน้าสรุป → จั่วเติมมือ · เริ่มรอบใหม่ → เปิด Hand ดู Virus ของแต่ละคน",
    ],
    expect: [
      "ข้อ 3: Player 2 เห็น Virus 3 ใบ (ขาหัก, แอนตี้ไวรัส, กระโดด) เลือกสลับได้ / หลังสลับบอก ใส่ใต้กอง: ขาหัก · จั่วได้: โคตรไวรัส และมือใหม่ยังมี 3 ใบ (แอนตี้ไวรัส, กระโดด, โคตรไวรัส) ไม่ถูกบังคับให้เหลือ 2",
      "ข้อ 4: หน้าของ Player 3 แสดง VIRUS CARDS (0) · สลับไม่ได้ · มือ Virus ว่าง",
      "ข้อ 5: Virus Player 1 = ย้อนรอย, น็อตหลุด (ไม่เปลี่ยน) / Player 2 = แอนตี้ไวรัส, กระโดด, โคตรไวรัส (3 ใบ ไม่จั่วเพิ่ม) / Player 3 จั่วเติม 2 ใบ = อัจฉริยะ!, น็อตหลุด",
    ],
  },
  {
    id: "draw-after-hack",
    title: "3. ม้าโทรจันก่อน แล้วสิทธิ์สลับตัดสินจากมือหลัง Hack",
    summary:
      "Player 1 ใช้ ม้าโทรจัน ส่ง Virus ให้ Player 2 → Player 1 เหลือ 0 ใบ (สลับไม่ได้) / Player 2 มี 3 ใบ (สลับได้) / Player 3 มี 1 ใบ (ใช้ผู้เล่น 3 คนแรก)",
    playerCount: 3,
    boardSize: 9,
    robo: { row: 4, col: 2, facing: "RIGHT" },
    obstacles: [],
    cards: DR_CARDS,
    virus: {
      hands: [
        ["trojan-horse", "jump"],
        ["broken-leg", "anti-virus"],
        ["backtrack"],
      ],
      drawPile: DR_DRAW,
      discardPile: [],
    },
    steps: [
      "เล่นรอบแรกให้จบจนถึงขั้น Hack: Player 1, 2, 3 วาง Walk คว่ำ → เปิดทีละคน → จบรอบ → แลกการ์ด → ไปขั้น Hack",
      "Player 1: ใช้ ม้าโทรจัน → Player 2 → เลือก กระโดด → ยืนยันส่ง Virus",
      "Player 2 และ Player 3: กด ไม่ใช้ Hack · ส่งต่อ → ไปขั้นจั่ว Virus",
      "Player 1 (เหลือ 0 ใบ): กด ส่งต่อ / Player 2 (ตอนนี้มี 3 ใบ): เลือก ขาหัก → สลับใต้กอง + จั่วใหม่ 1 ใบ → รับทราบ · ส่งต่อ / Player 3 (1 ใบ): กด ส่งต่อ",
      "หน้าสรุป → จั่วเติมมือ · เริ่มรอบใหม่ → เปิด Hand ดู Virus ของแต่ละคน",
    ],
    expect: [
      "ข้อ 4: Player 1 เห็น VIRUS CARDS (0) สลับไม่ได้ / Player 2 เห็น 3 ใบ (ขาหัก, แอนตี้ไวรัส, กระโดด ที่ได้จากม้าโทรจัน) สลับได้ — สิทธิ์สลับดูจากมือ ณ ตอนถึงตาหลัง Hack ไม่ใช่มือตอนต้นรอบ",
      "ข้อ 5: Virus Player 1 จั่วเติม 2 ใบ = อัจฉริยะ!, น็อตหลุด / Player 2 = แอนตี้ไวรัส, กระโดด, โคตรไวรัส / Player 3 = ย้อนรอย, ซ่อมได้ใช่ไหม? (จั่วเติม 1 ใบ) / หน้าส่งเครื่องรอบใหม่มีข้อความ Hack: Player 1 ใช้ ม้าโทรจัน กับ Player 2 และ สลับ Virus ใต้กอง 1 คน",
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