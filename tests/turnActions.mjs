// tests/turnActions.mjs — ทดสอบตรรกะ "เล่นตา" ทั้งหมดใน Node (M4.5) (รันด้วย: node tests/turnActions.mjs)
// ตรรกะอยู่ใน src/game/turn/turnActions.js: playCardAction / chooseWarpAction / endTurnAction (ฟังก์ชันล้วน คืน { ok, patch })
// ก่อน M4.5 ตรรกะนี้อยู่ใน App.jsx ทดสอบได้แค่บนหน้าจอ ตอนนี้ทดสอบทั้งตา ทั้งรอบ และสุ่มหลายเกมได้โดยตรง
// หมายเหตุ: เทสต์นี้ใช้ค่าที่ตรวจแล้วจากการทดสอบบนหน้าจอจริงของ M4.3–M4.4 เป็นตัวอย่าง (ตำแหน่ง Robo, จำนวนมือ, บัพ ฯลฯ)

import assert from "node:assert/strict";
import { createVirusState } from "../src/game/viruses/virusPlay.js";
import { OBSTACLE_TYPES } from "../src/game/obstacles/obstacles.js";
import { chooseWarpAction, endTurnAction, playCardAction } from "../src/game/turn/turnActions.js";

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ผ่าน  ${name}`);
  } catch (error) {
    console.log(`  ไม่ผ่าน  ${name}`);
    console.log(error.message);
    process.exitCode = 1;
  }
}

// ---------- ตัวช่วยสร้างสถานะเกม ----------
const ob = (uid, typeId, row, col, damagedTurns = 0) => ({ uid, typeId, row, col, ownerIndex: 0, damagedTurns });
const mc = (uid, typeId = "walk") => ({ uid, typeId });
const rng = (value) => () => value; // ตัวสุ่มตายตัว
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// มือ Movement ของแต่ละคน (ชื่อ uid = m<คน>_<ลำดับ>) กองจั่ว/กองทิ้งเป็นการ์ด walk
function makeCards(typeLists, drawCount = 8) {
  return {
    hands: typeLists.map((types, p) => types.map((typeId, i) => mc(`m${p}_${i}`, typeId))),
    drawPile: Array.from({ length: drawCount }, (_, i) => mc(`d${i}`)),
    discardPile: [],
  };
}
function makeVirusHands(typeLists, drawCount = 4) {
  return {
    hands: typeLists.map((types, p) => types.map((typeId, i) => ({ uid: `v${p}_${i}`, typeId }))),
    drawPile: Array.from({ length: drawCount }, (_, i) => ({ uid: `vd${i}`, typeId: "broken-leg" })),
    discardPile: [],
  };
}
function makeGame(over = {}) {
  const playerCount = over.playerCount ?? 3;
  const walks = Array.from({ length: playerCount }, () => ["walk", "walk", "walk", "walk"]);
  const viruses = Array.from({ length: playerCount }, () => ["broken-leg", "backtrack"]);
  return {
    robo: { row: 4, col: 1, facing: "RIGHT" },
    crashCount: 0,
    placedObstacles: [],
    boardSize: 9,
    players: Array.from({ length: playerCount }, (_, i) => ({ name: `Player ${i + 1}` })),
    currentIndex: 0,
    firstPlayerIndex: 0,
    cardState: makeCards(walks),
    virusState: makeVirusHands(viruses),
    virusPlay: createVirusState(),
    attachedVirusUid: null,
    pendingWarp: null,
    deferredVirus: null,
    boostBuff: 0,
    roundForcedEnd: false,
    cardPlayed: false,
    lastMove: null,
    ...over,
  };
}
// ใช้ patch กับ game (เหมือนที่ App ทำ)
const apply = (game, patch) => ({ ...game, ...patch });
const play = (game, cardUid, randomFn = rng(0)) => {
  const out = playCardAction(game, { cardUid, randomFn });
  assert.equal(out.ok, true, `เล่น ${cardUid} ไม่ได้`);
  return apply(game, out.patch);
};
const cardOf = (game, typeId) => game.cardState.hands[game.currentIndex].find((c) => c.typeId === typeId);
const handSizes = (game) => game.cardState.hands.map((h) => h.length);
// Hole ที่ชำรุดอยู่ใต้ Robo (4,2) กับ Hole ปลายทางอีก 3 อัน (ใช้ทดสอบ Virus ซ่อมแล้ว Hole ทำงานทันที)
const HOLES_UNDER_ROBO = [ob("A", "hole", 4, 2, 1), ob("B", "hole", 1, 1), ob("C", "hole", 7, 7), ob("D", "hole", 1, 7)];

console.log("ส่วนที่ 1: เล่นการ์ด (playCardAction)");

test("ไม่เล่นเมื่อ: กำลังรอเลือก Hole / เล่นไปแล้วในตานี้ / ไม่มีการ์ดใบนั้น / ไม่มีสถานะการ์ด", () => {
  const g = makeGame();
  assert.deepEqual(playCardAction({ ...g, pendingWarp: { row: 1, col: 1, destinations: [] } }, { cardUid: "m0_0" }), { ok: false });
  assert.deepEqual(playCardAction({ ...g, cardPlayed: true }, { cardUid: "m0_0" }), { ok: false });
  assert.deepEqual(playCardAction(g, { cardUid: "nope" }), { ok: false });
  assert.deepEqual(playCardAction(g, { cardUid: "m1_0" }), { ok: false }); // การ์ดของผู้เล่นคนอื่น
  assert.deepEqual(playCardAction({ ...g, cardState: null }, { cardUid: "m0_0" }), { ok: false });
});

test("Walk ธรรมดา: Robo เดิน 1 ช่อง การ์ดไปกองทิ้ง ไม่มี Crash ไม่บังคับจบรอบ ไม่แก้ game เดิม", () => {
  const g = makeGame();
  const before = JSON.stringify(g);
  const out = playCardAction(g, { cardUid: "m0_0", randomFn: rng(0) });
  assert.equal(JSON.stringify(g), before);
  assert.equal(out.ok, true);
  const p = out.patch;
  assert.deepEqual(p.robo, { row: 4, col: 2, facing: "RIGHT" });
  assert.equal(p.cardPlayed, true);
  assert.equal(p.attachedVirusUid, null);
  assert.equal(p.boostBuff, 0);
  assert.equal(p.pendingWarp, null);
  assert.equal(p.deferredVirus, null);
  assert.equal("crashCount" in p, false);
  assert.equal("roundForcedEnd" in p, false);
  assert.equal(p.cardState.hands[0].length, 3);
  assert.deepEqual(p.cardState.discardPile.map((c) => c.uid), ["m0_0"]);
  assert.equal(p.lastMove.label, "Walk");
  assert.equal(p.lastMove.stepsTaken, 1);
  assert.equal(p.lastMove.roundForcedEnd, false);
  assert.equal(p.lastMove.virusResult, null);
  assert.deepEqual(p.virusState.hands, g.virusState.hands);
});

test("Crash (ตกแมพ): crashCount +1, Robo กลับ Starting Point, roundForcedEnd, ล้างบัพ", () => {
  const g = makeGame({ robo: { row: 4, col: 8, facing: "RIGHT" }, boostBuff: 2, crashCount: 3 });
  const n = play(g, "m0_0");
  assert.equal(n.crashCount, 4);
  assert.deepEqual(n.robo, { row: 4, col: 4, facing: "RIGHT" });
  assert.equal(n.roundForcedEnd, true);
  assert.equal(n.boostBuff, 0);
  assert.equal(n.lastMove.boostCleared, true);
  assert.equal(n.lastMove.roundForcedEnd, true);
});

test("Booster: หยุดบนช่อง ได้บัพ ใบถัดไป (ผู้เล่นคนถัดไป) เดินเพิ่มตามบัพ และ Booster ชำรุด", () => {
  let g = makeGame({
    placedObstacles: [ob("B", "booster", 4, 2)],
    cardState: makeCards([["walk", "x", "y", "z"], ["walk", "walk", "walk", "walk"], ["turn-left", "walk", "walk", "walk"]].map((l) => l.map((t) => (["x", "y", "z"].includes(t) ? "walk" : t)))),
  });
  g = play(g, "m0_0");
  assert.deepEqual(g.robo, { row: 4, col: 2, facing: "RIGHT" });
  assert.equal(g.boostBuff, 1);
  assert.equal(g.lastMove.boostTotal, 1);
  assert.equal(g.placedObstacles.find((o) => o.uid === "B").damagedTurns, 1);
  // ผู้เล่นคนถัดไป (ตัดขั้นจบตาออก เหลือเฉพาะเปลี่ยนคน)
  g = { ...g, currentIndex: 1, cardPlayed: false };
  g = play(g, "m1_0");
  assert.deepEqual(g.robo, { row: 4, col: 4, facing: "RIGHT" }); // Walk 1 + บัพ 1 = 2 ช่อง
  assert.equal(g.lastMove.boostApplied, 1);
  assert.equal(g.boostBuff, 1); // บัพอยู่ตลอดเทิร์น
  // การ์ดหัน (0 ก้าว) เดินตามบัพ
  g = { ...g, currentIndex: 2, cardPlayed: false };
  g = play(g, "m2_0");
  assert.deepEqual(g.robo, { row: 3, col: 4, facing: "UP" });
});

test("แนบ Virus: ขาหักเข้าคิว Virus ที่แนบไปกองทิ้ง ผลกับ Movement ใบถัดไป", () => {
  let g = makeGame({ attachedVirusUid: "v0_0" });
  g = play(g, "m0_0");
  assert.equal(g.virusPlay.pending.length, 1);
  assert.equal(g.attachedVirusUid, null);
  assert.deepEqual(g.virusState.discardPile.map((c) => c.uid), ["v0_0"]);
  assert.equal(g.virusState.hands[0].length, 1);
  assert.deepEqual(g.lastMove.viruses, []);
  g = { ...g, currentIndex: 1, cardPlayed: false };
  g = play(g, "m1_0"); // Walk 1 ก้าว ถูกขาหักลดเหลือ 0
  assert.deepEqual(g.robo, { row: 4, col: 2, facing: "RIGHT" });
  assert.equal(g.lastMove.viruses.length, 1);
  assert.equal(g.virusPlay.pending.length, 0);
  assert.equal(g.lastMove.viruses[0].ownerName, "Player 1");
});

test("Virus ที่แนบไม่อยู่ในมือ (uid ผิด) ถูกมองว่าไม่ได้แนบ ไม่พัง", () => {
  const out = playCardAction(makeGame({ attachedVirusUid: "ไม่มี" }), { cardUid: "m0_0", randomFn: rng(0) });
  assert.equal(out.ok, true);
  assert.equal(out.patch.virusPlay.pending.length, 0);
});

test("ซ่อมได้ใช่ไหม? ซ่อม Booster ชำรุดใต้ Robo: ได้บัพและ Virus ทำงานทันที (ผลใน lastMove.virusResult)", () => {
  const g = makeGame({
    placedObstacles: [ob("B", "booster", 4, 2, 1)],
    attachedVirusUid: "v0_0",
    virusState: makeVirusHands([["repair-yes", "broken-leg"], ["broken-leg", "backtrack"], ["broken-leg", "backtrack"]]),
  });
  const n = play(g, "m0_0");
  assert.deepEqual(n.robo, { row: 4, col: 2, facing: "RIGHT" });
  assert.equal(n.boostBuff, 1);
  assert.equal(n.lastMove.virusResult.label, "ซ่อมได้ใช่ไหม?");
  assert.equal(n.lastMove.virusResult.ownerName, "Player 1");
  assert.equal(n.lastMove.virusResult.changes.length, 1);
  assert.equal(n.lastMove.virusResult.effect.boostGained, 1);
});

test("Support/Blue Screen/Shuffler/Reset: เหตุการณ์การ์ดถูกใช้กับมือทุกคน (ตัวสุ่มตายตัว) และรายงานใน lastMove.cardReport", () => {
  const sup = play(makeGame({ placedObstacles: [ob("S", "support", 4, 2)] }), "m0_0");
  assert.deepEqual(handSizes(sup), [4, 5, 5]); // P1 เล่น 1 จั่ว 1, คนอื่นจั่ว +1
  assert.deepEqual(sup.lastMove.cardReport, [{ event: "support", drawn: 3 }]);
  const blue = play(makeGame({ placedObstacles: [ob("S", "blue-screen", 4, 2)] }), "m0_0");
  assert.deepEqual(handSizes(blue), [2, 3, 3]);
  assert.equal(blue.cardState.discardPile.length, 4);
  const shuffled = play(makeGame({ placedObstacles: [ob("S", "shuffler", 4, 2)] }), "m0_0");
  assert.deepEqual(handSizes(shuffled), [3, 4, 4]);
  const reset = play(
    makeGame({
      placedObstacles: [ob("S", "reset", 4, 2)],
      cardState: makeCards([["walk", "walk", "walk", "walk"], ["walk", "walk", "walk", "walk"], ["walk", "walk"]]),
      virusState: makeVirusHands([["broken-leg", "backtrack"], ["broken-leg", "backtrack"], ["broken-leg"]]),
    }),
    "m0_0",
  );
  assert.deepEqual(reset.robo, { row: 4, col: 4, facing: "RIGHT" }); // Starting Point
  assert.deepEqual(handSizes(reset), [4, 4, 4]);
  assert.deepEqual(reset.virusState.hands.map((h) => h.length), [2, 2, 2]);
  assert.equal(reset.crashCount, 0);
  assert.equal("roundForcedEnd" in { ...reset }, true); // ค่าเดิม false ไม่ถูกตั้งเป็น true
  assert.equal(reset.roundForcedEnd, false);
});

test("Virus ที่แนบโดยผู้เล่นคนที่ 2: ชื่อเจ้าของใน lastMove ถูกคน (ไม่ใช่ผู้เล่นคนแรก)", () => {
  let g = makeGame({ currentIndex: 1, attachedVirusUid: "v1_0" });
  g = play(g, "m1_0");
  assert.equal(g.virusPlay.pending[0].ownerIndex, 1);
  g = { ...g, currentIndex: 2, cardPlayed: false };
  g = play(g, "m2_0");
  assert.equal(g.lastMove.viruses[0].ownerName, "Player 2");
});

test("Virus ที่ทำงานทันทีทำให้ Robo เข้า Hole หลายปลายทาง (ซ่อมได้ใช่ไหม? ซ่อม Hole ใต้ Robo): รอเลือกและติดป้าย source=virus", () => {
  const g = makeGame({
    robo: { row: 4, col: 2, facing: "RIGHT" },
    placedObstacles: HOLES_UNDER_ROBO,
    attachedVirusUid: "v0_0",
    cardState: makeCards([["turn-left", "walk", "walk", "walk"], ["walk", "walk", "walk", "walk"], ["walk", "walk", "walk", "walk"]]),
    virusState: makeVirusHands([["repair-yes", "broken-leg"], ["broken-leg", "backtrack"], ["broken-leg", "backtrack"]]),
  });
  const n = play(g, "m0_0");
  assert.equal(n.pendingWarp.source, "virus");
  assert.equal(n.deferredVirus, null);
  assert.equal(n.lastMove.virusResult.effect.pendingWarp, true);
});

console.log("\nส่วนที่ 2: เลือกปลายทาง Hole (chooseWarpAction)");

const HOLES = [ob("A", "hole", 4, 2), ob("B", "hole", 1, 1), ob("C", "hole", 7, 7), ob("D", "hole", 1, 7)];

test("ไม่มี Hole รอเลือก → ไม่ทำอะไร", () => {
  assert.deepEqual(chooseWarpAction(makeGame(), { destinationUid: "B" }), { ok: false });
});

test("Movement เข้า Hole ที่มีหลายปลายทาง: รอเลือก (ไม่มี source) ไม่มี Virus รอ → เลือกแล้ววาร์ปปกติ", () => {
  let g = play(makeGame({ placedObstacles: HOLES }), "m0_0");
  assert.equal(g.pendingWarp.destinations.length, 3);
  assert.equal("source" in g.pendingWarp, false);
  assert.equal(g.deferredVirus, null);
  assert.equal(g.lastMove.pendingWarp, true);
  // ระหว่างรอเลือก เล่นไม่ได้อีก (ตานี้เล่นไปแล้ว) และจบตาไม่ได้
  assert.deepEqual(endTurnAction(g, { step: 1 }), { ok: false });
  const out = chooseWarpAction(g, { destinationUid: "B", randomFn: rng(0) });
  assert.equal(out.ok, true);
  g = apply(g, out.patch);
  assert.deepEqual(g.robo, { row: 1, col: 1, facing: "RIGHT" });
  assert.equal(g.pendingWarp, null);
  assert.equal(g.lastMove.pendingWarp, false);
  assert.equal(g.lastMove.warp.toUid, "B");
  assert.equal(g.placedObstacles.find((o) => o.uid === "B").damagedTurns > 0, true);
});

test("Hole รอเลือก + ซ่อมได้ใช่ไหม? ที่ปลายทาง: Virus รอ (deferred) แล้วทำงานหลังวาร์ป ซ่อม Hole ปลายทางและวาร์ปต่อ (รอเลือกอีกรอบ ติด source=virus)", () => {
  let g = makeGame({
    placedObstacles: HOLES,
    attachedVirusUid: "v0_0",
    virusState: makeVirusHands([["repair-yes", "broken-leg"], ["broken-leg", "backtrack"], ["broken-leg", "backtrack"]]),
  });
  g = play(g, "m0_0");
  assert.equal(g.deferredVirus.typeId, "repair-yes");
  assert.equal(g.lastMove.virusDeferred.ownerName, "Player 1");
  assert.equal(g.lastMove.virusResult, null);
  g = apply(g, chooseWarpAction(g, { destinationUid: "B", randomFn: rng(0) }).patch);
  assert.equal(g.deferredVirus, null);
  assert.equal(g.lastMove.virusDeferred, null);
  assert.equal(g.pendingWarp.source, "virus");
  assert.deepEqual(g.pendingWarp.destinations.map((d) => d.uid).sort(), ["A", "C", "D"]);
  assert.equal(g.lastMove.virusResult.effect.pendingWarp, true);
  g = apply(g, chooseWarpAction(g, { destinationUid: "C", randomFn: rng(0) }).patch);
  assert.deepEqual(g.robo, { row: 7, col: 7, facing: "RIGHT" });
  assert.equal(g.pendingWarp, null);
  assert.equal(g.lastMove.virusResult.effect.pendingWarp, false);
  assert.equal(g.lastMove.virusResult.effect.warp.toUid, "C");
  // หลังวาร์ป Robo ยืนบน Hole ปลายทางเสมอ จึงไม่มี Crash / เหตุการณ์การ์ดจาก Virus ในกรณีนี้ตามกติกาปัจจุบัน (โค้ดรองรับไว้เพื่อให้ตรงกับ App เดิม)
  assert.equal(g.crashCount, 0);
  assert.deepEqual(g.lastMove.cardReport, []);
});

console.log("\nส่วนที่ 3: จบตา / จบรอบ (endTurnAction)");

test("จบตาปกติ: ไปคนถัดไป ไม่ปิดรอบ รีเซ็ตสถานะต่อตา ไม่แก้ game เดิม", () => {
  let g = play(makeGame({ attachedVirusUid: "v0_0" }), "m0_0");
  g = { ...g, virusSwapped: true, attachedVirusUid: "ค้าง" };
  const before = JSON.stringify(g);
  const out = endTurnAction(g, { step: 1, randomFn: rng(0) });
  assert.equal(JSON.stringify(g), before);
  assert.equal(out.ok, true);
  assert.equal(out.patch.currentIndex, 1);
  assert.equal(out.decision.roundEnds, false);
  assert.equal(out.patch.cardPlayed, false);
  assert.equal(out.patch.virusSwapped, false);
  assert.equal(out.patch.attachedVirusUid, null);
  assert.equal(out.patch.roundForcedEnd, false);
  assert.equal("placedObstacles" in out.patch, false);
  assert.equal("virusPlay" in out.patch, false);
});

test("จบตา: Virus ถูกจั่วเติมให้ครบ 2 ใบ (มีข้อความ) / มือยังมีการ์ดไม่เติม", () => {
  let g = play(makeGame({ attachedVirusUid: "v0_0" }), "m0_0");
  const out = endTurnAction(g, { step: 1, randomFn: rng(0) });
  assert.equal(out.patch.virusState.hands[0].length, 2);
  assert.match(out.patch.cardLog, /Player 1 จั่ว Virus เติมให้ครบ 2 ใบ \(จั่ว 1 ใบ\)/);
  assert.equal(out.patch.cardState.hands[0].length, 3);
});

test("จบตา: มือหมดเติมมือ 4 ใบ (มีข้อความ) / กองจั่วหมดสับกองทิ้ง", () => {
  const cards = makeCards([[], ["walk", "walk", "walk", "walk"], ["walk", "walk", "walk", "walk"]], 2);
  cards.discardPile = [mc("x0"), mc("x1"), mc("x2")];
  const g = makeGame({ cardState: cards });
  const out = endTurnAction(g, { step: 1, randomFn: rng(0) });
  assert.equal(out.patch.cardState.hands[0].length, 4);
  assert.match(out.patch.cardLog, /Player 1 มือหมด เติมมือ 4 ใบ \(สับกองทิ้งเป็นกองจั่วใหม่\)/);
});

test("ผู้เล่นคนสุดท้ายจบตา: รอบจบ → ลดตัวนับชำรุด บัพหมด แอนตี้ไวรัส+ หมดอายุ คิวและโล่ใบถัดไปยังอยู่ กลับไปผู้เล่นคนแรก", () => {
  const g = makeGame({
    currentIndex: 2,
    boostBuff: 3,
    placedObstacles: [ob("A", "oil", 1, 1, 2), ob("B", "scrap", 2, 2, 1)],
    virusPlay: {
      pending: [{ uid: "q", typeId: "broken-leg", ownerIndex: 0 }],
      blockNext: { uid: "a", typeId: "anti-virus" },
      blockTurn: { uid: "b", typeId: "anti-virus-plus" },
    },
  });
  const out = endTurnAction(g, { step: 1, randomFn: rng(0) });
  assert.equal(out.patch.currentIndex, 0);
  assert.equal(out.decision.roundEnds, true);
  assert.deepEqual(out.patch.placedObstacles.map((o) => o.damagedTurns), [1, 0]);
  assert.equal(out.patch.boostBuff, 0);
  assert.equal(out.patch.virusPlay.blockTurn, null);
  assert.equal(out.patch.virusPlay.pending.length, 1);
  assert.equal(out.patch.virusPlay.blockNext.uid, "a");
});

test("Crash บังคับจบรอบ: ผู้เล่นคนแรก Crash → ข้ามคนที่เหลือ (มีข้อความ) ปิดรอบ ล้างคิว Virus ที่รอผล รอบใหม่เริ่มคนแรกและไม่ถูกขาหักที่ถูกล้าง", () => {
  let g = makeGame({
    robo: { row: 4, col: 6, facing: "RIGHT" },
    placedObstacles: [ob("S", "scrap", 1, 1, 1)],
    attachedVirusUid: "v0_0",
    cardState: makeCards([["walk-plus-plus", "walk", "walk", "walk"], ["walk", "walk", "walk", "walk"], ["walk", "walk", "walk", "walk"]]),
  });
  g = play(g, "m0_0");
  assert.equal(g.crashCount, 1);
  assert.equal(g.roundForcedEnd, true);
  assert.equal(g.virusPlay.pending.length, 1);
  const out = endTurnAction(g, { step: 1, randomFn: rng(0) });
  assert.equal(out.patch.currentIndex, 0);
  assert.equal(out.decision.roundEnds, true);
  assert.deepEqual(out.decision.skipped, [1, 2]);
  assert.match(out.patch.cardLog, /Crash! รอบนี้จบทันที ข้ามผู้เล่น: Player 2, Player 3/);
  assert.equal(out.patch.virusPlay.pending.length, 0);
  assert.equal(out.patch.placedObstacles[0].damagedTurns, 0);
  assert.equal(out.patch.roundForcedEnd, false);
  // รอบใหม่ Walk ไม่ถูกขาหักที่ถูกล้าง
  let next = apply(g, out.patch);
  next = { ...next, cardPlayed: false };
  next = play(next, "m0_1");
  assert.equal(next.lastMove.stepsTaken, 1);
});

test("ทิศย้อน (step -1) และผู้เล่นคนแรกที่ไม่ใช่ 0 ใช้ลำดับถูกต้อง", () => {
  const g = makeGame({ playerCount: 4, currentIndex: 3, firstPlayerIndex: 2 });
  const out = endTurnAction(g, { step: -1, randomFn: rng(0) });
  assert.equal(out.patch.currentIndex, 2);
  assert.equal(out.decision.roundEnds, true);
});

console.log("\nส่วนที่ 4: เล่นทั้งรอบตามสถานการณ์จริง (ค่าตรงกับที่ตรวจบนหน้าจอ)");

test("Booster / Booster+ 3 ผู้เล่น: บัพสะสม +1 +2 = 3 การ์ดหันเดิน 3 ช่อง จบรอบแล้วบัพหมด Walk รอบใหม่เดิน 1 ช่อง", () => {
  let g = makeGame({
    robo: { row: 4, col: 1, facing: "RIGHT" },
    placedObstacles: [ob("B", "booster", 4, 3), ob("P", "booster-plus", 4, 5)],
    cardState: makeCards([["walk-plus", "walk", "walk", "walk"], ["walk", "walk", "walk", "walk"], ["turn-left", "walk", "walk", "walk"]]),
  });
  g = play(g, "m0_0");
  assert.deepEqual(g.robo, { row: 4, col: 3, facing: "RIGHT" });
  assert.equal(g.boostBuff, 1);
  g = apply(g, endTurnAction(g, { step: 1, randomFn: rng(0) }).patch);
  g = play(g, "m1_0");
  assert.deepEqual(g.robo, { row: 4, col: 5, facing: "RIGHT" });
  assert.equal(g.boostBuff, 3);
  g = apply(g, endTurnAction(g, { step: 1, randomFn: rng(0) }).patch);
  g = play(g, "m2_0");
  assert.deepEqual(g.robo, { row: 1, col: 5, facing: "UP" });
  const end = endTurnAction(g, { step: 1, randomFn: rng(0) });
  assert.equal(end.decision.roundEnds, true);
  g = apply(g, end.patch);
  assert.equal(g.boostBuff, 0);
  assert.equal(g.currentIndex, 0);
  g = play(g, "m0_1");
  assert.deepEqual(g.robo, { row: 0, col: 5, facing: "UP" }); // Walk รอบใหม่เดินขึ้นแค่ 1 ช่อง ไม่มีบัพ
});

console.log("\nส่วนที่ 5: สุ่มหลายเกม (ตรวจกฎที่ต้องจริงเสมอ)");

test("สุ่ม 3,000 เกม × หลายรอบ: การ์ดไม่หาย/ซ้ำ, Robo อยู่ในกระดาน, ตำแหน่งตรงกับกติกาจบรอบ, Crash นับตรง, ลำดับผู้เล่นถูกต้อง", () => {
  const r = makeRng(20260101);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const obstacleIds = OBSTACLE_TYPES.map((t) => t.id).filter((id) => id !== "magnet");
  const seen = { plays: 0, crashes: 0, forcedRounds: 0, fullRounds: 0, buffUsed: 0, events: 0, pendings: 0, rounds: 0 };
  const total = (s) => s.hands.flat().length + s.drawPile.length + s.discardPile.length;
  const uidsOf = (s) => [...s.hands.flat(), ...s.drawPile, ...s.discardPile].map((c) => c.uid).sort();
  for (let gameIndex = 0; gameIndex < 3000; gameIndex += 1) {
    const playerCount = 2 + Math.floor(r() * 4);
    const size = pick([9, 11]);
    const types = ["walk", "walk", "walk-plus", "walk-plus-plus", "turn-left", "turn-right", "walk", "walk-plus"];
    const hands = Array.from({ length: playerCount }, () => Array.from({ length: 4 }, () => pick(types)));
    let obstacles = [];
    const count = 4 + Math.floor(r() * 10);
    for (let k = 0; k < count; k += 1) {
      obstacles.push(ob(`o${k}`, pick(obstacleIds), Math.floor(r() * size), Math.floor(r() * size), r() < 0.2 ? 1 + Math.floor(r() * 3) : 0));
    }
    // เอา Obstacle ที่ซ้อนช่องเดียวกันและช่อง Starting Point/Robo ออก
    const mid = (size - 1) / 2;
    const taken = new Set();
    obstacles = obstacles.filter((o) => {
      const key = `${o.row},${o.col}`;
      if (taken.has(key) || (o.row === mid && o.col === mid)) return false;
      taken.add(key);
      return true;
    });
    let g = makeGame({
      playerCount,
      boardSize: size,
      placedObstacles: obstacles,
      robo: { row: mid, col: mid, facing: pick(["UP", "RIGHT", "DOWN", "LEFT"]) },
      cardState: makeCards(hands, 20),
      virusState: makeVirusHands(Array.from({ length: playerCount }, () => ["broken-leg", "backtrack"]), 6),
    });
    const startMovement = total(g.cardState);
    const startVirus = total(g.virusState);
    const startUids = uidsOf(g.cardState);
    const step = r() < 0.5 ? 1 : -1;
    g.firstPlayerIndex = Math.floor(r() * playerCount);
    g.currentIndex = g.firstPlayerIndex;
    for (let roundIndex = 0; roundIndex < 4; roundIndex += 1) {
      seen.rounds += 1;
      const order = Array.from({ length: playerCount }, (_, k) => (((g.firstPlayerIndex + step * k) % playerCount) + playerCount) % playerCount);
      let played = 0;
      for (;;) {
        // เล่นการ์ดใบแรกในมือ (ถ้ามี) พร้อมแนบ Virus ใบแรกบางครั้ง
        const hand = g.cardState.hands[g.currentIndex];
        if (hand.length > 0) {
          const attach = r() < 0.4 ? g.virusState.hands[g.currentIndex][0]?.uid ?? null : null;
          const buffBefore = g.boostBuff;
          const out = playCardAction({ ...g, attachedVirusUid: attach }, { cardUid: hand[0].uid, randomFn: r });
          assert.equal(out.ok, true);
          g = apply(g, out.patch);
          seen.plays += 1;
          if (buffBefore > 0) seen.buffUsed += 1;
          if (g.lastMove.cardReport.length > 0) seen.events += 1;
          if (g.pendingWarp) {
            seen.pendings += 1;
            // เลือกปลายทางไปเรื่อย ๆ จนไม่มีรอ
            let guard = 0;
            while (g.pendingWarp && guard < 6) {
              const dest = g.pendingWarp.destinations[Math.floor(r() * g.pendingWarp.destinations.length)];
              const w = chooseWarpAction(g, { destinationUid: dest.uid, randomFn: r });
              assert.equal(w.ok, true);
              g = apply(g, w.patch);
              guard += 1;
            }
            assert.equal(g.pendingWarp, null, "ต้องเลือก Hole จนหมด");
          }
          // กติกาพื้นฐานหลังเล่น
          assert.ok(g.robo.row >= 0 && g.robo.row < size && g.robo.col >= 0 && g.robo.col < size, "Robo ออกนอกกระดาน");
          assert.ok(g.boostBuff >= 0);
        } else {
          g = { ...g, cardPlayed: true };
        }
        const wasForced = g.roundForcedEnd;
        const turnPlayer = g.currentIndex;
        const end = endTurnAction(g, { step, randomFn: r });
        assert.equal(end.ok, true);
        g = apply(g, end.patch);
        played += 1;
        // ลำดับผู้เล่น: คนที่ได้เล่นต้องเป็นลำดับเริ่มต้นของรอบ
        assert.equal(turnPlayer, order[played - 1]);
        if (end.decision.roundEnds) {
          if (wasForced) {
            seen.forcedRounds += 1;
            assert.equal(played + end.decision.skipped.length, playerCount, "จำนวนผู้เล่นที่เล่นรวมข้ามต้องครบ");
            assert.deepEqual(end.decision.skipped, order.slice(played));
          } else {
            seen.fullRounds += 1;
            assert.equal(played, playerCount);
          }
          assert.equal(g.currentIndex, g.firstPlayerIndex);
          assert.equal(g.boostBuff, 0);
          if (wasForced) assert.equal(g.virusPlay.pending.length, 0);
          assert.equal(g.virusPlay.blockTurn, null);
          break;
        }
        assert.ok(played < playerCount, "รอบต้องจบภายในจำนวนผู้เล่น");
      }
    }
    // การ์ดทุกใบยังอยู่ครบ ไม่ซ้ำ
    assert.equal(total(g.cardState), startMovement);
    assert.equal(total(g.virusState), startVirus);
    assert.deepEqual(uidsOf(g.cardState), startUids);
    seen.crashes += g.crashCount;
  }
  for (const key of ["plays", "forcedRounds", "fullRounds", "buffUsed", "events", "pendings"]) {
    assert.ok(seen[key] >= 20, `เหตุการณ์ ${key} เกิดน้อยเกินไป (${seen[key]})`);
  }
  console.log(
    `    ครอบคลุม: ${seen.rounds} รอบ | ใบที่เล่น ${seen.plays} | Crash รวม ${seen.crashes} | จบรอบเพราะ Crash ${seen.forcedRounds} / เล่นครบทุกคน ${seen.fullRounds} | เล่นขณะมีบัพ ${seen.buffUsed} | เหตุการณ์การ์ด ${seen.events} | รอเลือก Hole ${seen.pendings}`,
  );
});

console.log(`\nผ่านทั้งหมด ${passed} รายการ${process.exitCode ? " (มีรายการที่ไม่ผ่าน)" : ""}`);