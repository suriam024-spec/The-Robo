// เครื่องมือทดสอบ (ชั่วคราว): สถานการณ์สำเร็จรูปสำหรับทดสอบบนหน้าจอ
// ใช้ได้เฉพาะตอนรัน npm run dev (App.jsx ตรวจ import.meta.env.DEV) ไม่ติดไปกับ build จริง
// ไม่เปลี่ยนกติกาเกม: แค่จัด State เริ่มต้น (ตำแหน่ง Robo + Obstacle + มือ/กองการ์ด) ไว้ให้
//
// เก็บเฉพาะสถานการณ์ของงานที่กำลังทดสอบ (งานเล็ก: ป้าย Obstacle ยาว)
// สถานการณ์ของ M4.4c อยู่ใน commit 832f59b / M4.4b ใน b2b5ac3 / M4.4a ใน 9af72ee / M4.3 กลุ่ม 3 ใน b1dc8ab / กลุ่ม 2 ใน d89ea14
// กลุ่ม 1 ใน 22abc4d (M4.2 ใน c9afa9e, M4.1 ใน 51dfb14, Obstacle ใน 6e5ab5f)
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
    id: "long-labels",
    title: "1. ป้าย Obstacle บนกระดาน 13x13",
    summary:
      "วาง Obstacle ครบ 14 ชนิดบนกระดาน 13x13 เพื่อดูว่าชื่อยาว (MAGNET, SPRING, BOOST+) อยู่ในกรอบครบ (ใช้ผู้เล่น 2 คนแรก)",
    playerCount: 2,
    boardSize: 13,
    robo: { row: 6, col: 6, facing: "UP" },
    obstacles: [
      { typeId: "wall", row: 1, col: 0 },
      { typeId: "oil", row: 1, col: 1 },
      { typeId: "scrap", row: 1, col: 2 },
      { typeId: "hole", row: 1, col: 3 },
      { typeId: "magnet", row: 1, col: 4 },
      { typeId: "destroyer", row: 1, col: 5 },
      { typeId: "spring", row: 1, col: 6 },
      { typeId: "booster", row: 2, col: 0 },
      { typeId: "booster-plus", row: 2, col: 1 },
      { typeId: "shuffler", row: 2, col: 2 },
      { typeId: "reset", row: 2, col: 3 },
      { typeId: "blue-screen", row: 2, col: 4 },
      { typeId: "protect", row: 2, col: 5 },
      { typeId: "support", row: 2, col: 6 },
    ],
    steps: [
      "ดูป้ายบนกระดาน แถว 2 และ แถว 3",
      "ย่อ/ขยายหน้าต่างเบราว์เซอร์ แล้วดูป้ายอีกครั้ง",
      "ดูช่องกลางกระดาน (ROBO และ START) กับช่องเขตล็อกรอบ ๆ",
    ],
    expect: [
      "ข้อ 1: แถว 2 มี WALL OIL SCRAP HOLE MAGNET DESTR SPRING / แถว 3 มี BOOST BOOST+ SHUF RESET BLUE PROT SUPP ทุกชื่ออ่านได้ครบ ไม่ชนหรือล้นกรอบสีส้ม",
      "ข้อ 2: ชื่อยังอยู่ในกรอบ (ถ้าหน้าต่างแคบมากจนช่องเล็กจิ๋ว ชื่อจะเปลี่ยนเป็นเครื่องหมายแทน เป็นของเดิม)",
      "ข้อ 3: ลูกศร ROBO และ START อยู่ในช่องกลางครบ ไม่ซ้อนกัน เขตล็อกมีเครื่องหมาย ✦ ทั้ง 8 ช่อง",
    ],
  },
  {
    id: "robo-on-obstacle",
    title: "2. Robo ยืนบน Obstacle (ป้ายย่อที่มุม)",
    summary:
      "Robo ยืนบนช่อง MAGNET ของกระดาน 13x13: ดูเครื่องหมายเล็กที่มุมช่อง (ใช้ผู้เล่น 2 คนแรก)",
    playerCount: 2,
    boardSize: 13,
    robo: { row: 1, col: 4, facing: "UP" },
    obstacles: [
      { typeId: "wall", row: 1, col: 0 },
      { typeId: "oil", row: 1, col: 1 },
      { typeId: "scrap", row: 1, col: 2 },
      { typeId: "hole", row: 1, col: 3 },
      { typeId: "magnet", row: 1, col: 4 },
      { typeId: "destroyer", row: 1, col: 5 },
      { typeId: "spring", row: 1, col: 6 },
      { typeId: "booster", row: 2, col: 0 },
      { typeId: "booster-plus", row: 2, col: 1 },
      { typeId: "shuffler", row: 2, col: 2 },
      { typeId: "reset", row: 2, col: 3 },
      { typeId: "blue-screen", row: 2, col: 4 },
      { typeId: "protect", row: 2, col: 5 },
      { typeId: "support", row: 2, col: 6 },
    ],
    steps: ["ดูช่อง แถว 2 · คอลัมน์ 5"],
    expect: [
      "ข้อ 1: มีตัว ROBO กับลูกศรชี้ขึ้นอยู่กลางช่อง และมีป้ายเล็กของ MAGNET ที่มุมขวาบน เครื่องหมายไม่ล้นออกนอกป้ายเล็ก",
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
