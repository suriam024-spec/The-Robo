// tests/programPhase.mjs — ทดสอบขั้น Program (M5.1 ชุด A): วางคว่ำทุกคน → เปิดทีละคน → จบตา → จบรอบ (รันด้วย: node tests/programPhase.mjs)
// ตรรกะอยู่ที่ src/game/turn/programPhase.js ต่อยอดจาก turnActions.js (ไม่แก้ฟังก์ชันเดิม)
// ตัวอย่างค่าหลัก: Robo เริ่ม (4,1) หันขวา บนกระดาน 9x9 / ทุกคนถือ Walk 4 ใบ + Virus 2 ใบ ถ้าไม่ระบุเป็นอย่างอื่น

import assert from "node:assert/strict";
import { createVirusState, isAttachableVirus } from "../src/game/viruses/virusPlay.js";
import { OBSTACLE_TYPES } from "../src/game/obstacles/obstacles.js";
import { chooseWarpAction, playCardAction } from "../src/game/turn/turnActions.js";
import {
  createProgram,
  finishRevealAction,
  getProgramPhase,
  nextPlacer,
  nextRevealer,
  placeProgramAction,
  programCards,
  revealNextAction,
} from "../src/game/turn/programPhase.js";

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
const rng = (value) => () => value;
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
// มือ Movement: p<คน>_<ลำดับ> (uid = m<คน>_<ลำดับ>) กองจั่ว/กองทิ้งเป็น walk
function makeCards(typeLists, drawCount = 12) {
  return {
    hands: typeLists.map((types, p) => types.map((typeId, i) => ({ uid: `m${p}_${i}`, typeId }))),
    drawPile: Array.from({ length: drawCount }, (_, i) => ({ uid: `d${i}`, typeId: "walk" })),
    discardPile: [],
  };
}
function makeVirusHands(typeLists, drawCount = 6) {
  return {
    hands: typeLists.map((types, p) => types.map((typeId, i) => ({ uid: `v${p}_${i}`, typeId }))),
    drawPile: Array.from({ length: drawCount }, (_, i) => ({ uid: `vd${i}`, typeId: "broken-leg" })),
    discardPile: [],
  };
}
function makeGame(over = {}) {
  const playerCount = over.playerCount ?? 3;
  const step = over.step ?? 1;
  const firstPlayerIndex = over.firstPlayerIndex ?? 0;
  const walks = Array.from({ length: playerCount }, () => ["walk", "walk", "walk", "walk"]);
  const viruses = Array.from({ length: playerCount }, () => ["broken-leg", "backtrack"]);
  return {
    robo: { row: 4, col: 1, facing: "RIGHT" },
    crashCount: 0,
    placedObstacles: [],
    boardSize: 9,
    players: Array.from({ length: playerCount }, (_, i) => ({ name: `Player ${i + 1}` })),
    currentIndex: firstPlayerIndex,
    firstPlayerIndex,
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
    program: createProgram({ firstPlayerIndex, playerCount, step }),
    ...over,
  };
}
const apply = (game, patch) => ({ ...game, ...patch });
const place = (game, cardUid, virusUid) => {
  const out = placeProgramAction(game, { cardUid, virusUid });
  assert.equal(out.ok, true, `วาง ${cardUid} ไม่ได้ (${out.reason})`);
  return apply(game, out.patch);
};
// ให้ทุกคนวางใบแรกในมือ (ไม่แนบ Virus) จนครบ
function placeAll(game, pick = (hand) => hand[0].uid) {
  let g = game;
  while (nextPlacer(g.program) !== null) g = place(g, pick(g.cardState.hands[nextPlacer(g.program)]));
  return g;
}
const reveal = (game, randomFn = rng(0)) => {
  const out = revealNextAction(game, { randomFn });
  assert.equal(out.ok, true, `เปิดไม่ได้ (${out.reason})`);
  return { game: apply(game, out.patch), revealed: out.revealed };
};
const finish = (game, step = 1, randomFn = rng(0)) => {
  const out = finishRevealAction(game, { step, randomFn });
  assert.equal(out.ok, true, `จบตาไม่ได้ (${out.reason})`);
  return { game: apply(game, out.patch), decision: out.decision };
};
// นับการ์ดทั้งหมดรวมใบที่วางคว่ำอยู่ (ต้องคงที่ตลอดเกม)
const total = (state, extra = 0) =>
  state.drawPile.length + state.discardPile.length + state.hands.reduce((n, h) => n + h.length, 0) + extra;
const totals = (g) => ({
  movement: total(g.cardState, programCards(g.program).movement.length),
  virus: total(g.virusState, programCards(g.program).virus.length),
});
const uids = (g) => {
  const pc = programCards(g.program);
  const all = (state, extra) => [...state.drawPile, ...state.discardPile, ...state.hands.flat(), ...extra].map((c) => c.uid).sort();
  return { movement: all(g.cardState, pc.movement), virus: all(g.virusState, pc.virus) };
};

console.log("ส่วนที่ 1: สร้างรอบและวางการ์ดคว่ำ");

test("createProgram: ลำดับเริ่มที่ผู้เล่นคนแรกตามทิศวน (วนขวา +1 / วนซ้าย -1)", () => {
  assert.deepEqual(createProgram({ firstPlayerIndex: 0, playerCount: 4, step: 1 }).order, [0, 1, 2, 3]);
  assert.deepEqual(createProgram({ firstPlayerIndex: 2, playerCount: 4, step: 1 }).order, [2, 3, 0, 1]);
  assert.deepEqual(createProgram({ firstPlayerIndex: 1, playerCount: 4, step: -1 }).order, [1, 0, 3, 2]);
  const p = createProgram({ firstPlayerIndex: 0, playerCount: 3, step: 1 });
  assert.equal(getProgramPhase(p), "placing");
  assert.equal(nextPlacer(p), 0);
  assert.equal(nextRevealer(p), null);
  assert.deepEqual(programCards(p), { movement: [], virus: [] });
});

test("วางใบแรก: การ์ดออกจากมือแต่ไม่ไปกองทิ้ง อยู่ใน program / ไม่แก้ game เดิม / คิวขยับไปคนถัดไป", () => {
  const g = makeGame();
  const before = JSON.stringify(g);
  const out = placeProgramAction(g, { cardUid: "m0_2" });
  assert.equal(JSON.stringify(g), before);
  assert.equal(out.ok, true);
  const n = apply(g, out.patch);
  assert.deepEqual(n.cardState.hands[0].map((c) => c.uid), ["m0_0", "m0_1", "m0_3"]);
  assert.equal(n.cardState.discardPile.length, 0);
  assert.deepEqual(programCards(n.program).movement.map((c) => c.uid), ["m0_2"]);
  assert.equal(n.program.placedCount, 1);
  assert.equal(nextPlacer(n.program), 1);
  assert.equal(n.virusState.hands[0].length, 2); // ไม่แนบ Virus
});

test("วางพร้อมแนบ Virus: Virus ออกจากมือ Virus ไปอยู่ใน program ด้วย", () => {
  const n = place(makeGame(), "m0_0", "v0_1");
  assert.deepEqual(n.virusState.hands[0].map((c) => c.uid), ["v0_0"]);
  assert.equal(n.virusState.discardPile.length, 0);
  assert.deepEqual(programCards(n.program).virus.map((c) => c.uid), ["v0_1"]);
  assert.equal(n.program.slots[0].virus.typeId, "backtrack");
});

test("วางไม่ได้เมื่อ: ไม่มี program / ไม่ใช่การ์ดในมือของคนที่ถึงคิว / ไม่วาง Movement (บังคับ) / Virus ไม่อยู่ในมือ / Virus เป็น Hack / วางครบแล้ว", () => {
  const g = makeGame();
  assert.equal(placeProgramAction({ ...g, program: null }, { cardUid: "m0_0" }).reason, "no-program");
  assert.equal(placeProgramAction({ ...g, cardState: null }, { cardUid: "m0_0" }).reason, "no-program");
  assert.equal(placeProgramAction(g, { cardUid: "m1_0" }).reason, "no-card"); // ของคนอื่น
  assert.equal(placeProgramAction(g, { cardUid: "nope" }).reason, "no-card");
  assert.equal(placeProgramAction(g, {}).reason, "must-place");
  assert.equal(placeProgramAction(g, { virusUid: "v0_0" }).reason, "must-place");
  assert.equal(placeProgramAction(g, { cardUid: "m0_0", virusUid: "v1_0" }).reason, "virus-invalid"); // Virus ของคนอื่น
  assert.equal(placeProgramAction(g, { cardUid: "m0_0", virusUid: "ไม่มี" }).reason, "virus-invalid");
  const hack = makeGame({ virusState: makeVirusHands([["swap-with-me", "broken-leg"], ["broken-leg"], ["broken-leg"]]) });
  assert.equal(placeProgramAction(hack, { cardUid: "m0_0", virusUid: "v0_0" }).reason, "virus-invalid"); // Hack แนบไม่ได้
  assert.equal(placeProgramAction(hack, { cardUid: "m0_0", virusUid: "v0_1" }).ok, true);
  const full = placeAll(makeGame());
  assert.equal(placeProgramAction(full, { cardUid: "m0_1" }).reason, "not-placing");
});

test("ผู้เล่นที่ไม่มี Movement ในมือ: วางว่างได้เองอัตโนมัติ (ห้ามส่งการ์ด/Virus) คนอื่นยังวางต่อได้", () => {
  let g = makeGame({ cardState: makeCards([["walk"], [], ["walk", "walk"]]) });
  g = place(g, "m0_0");
  assert.equal(placeProgramAction(g, { cardUid: "m1_0" }).reason, "hand-empty");
  assert.equal(placeProgramAction(g, { virusUid: "v1_0" }).reason, "hand-empty");
  g = place(g, undefined); // ผู้เล่น 2 มือว่าง
  assert.equal(g.program.slots[1].movement, null);
  assert.equal(g.program.placedCount, 2);
  g = place(g, "m2_0");
  assert.equal(getProgramPhase(g.program), "reveal");
  assert.equal(nextRevealer(g.program), 0);
});

console.log("ส่วนที่ 2: เปิดการ์ดทีละคน");

test("เปิดไม่ได้จนกว่าจะวางครบทุกคน / ไม่มี program", () => {
  let g = makeGame();
  assert.equal(revealNextAction(g, {}).reason, "not-reveal");
  g = place(g, "m0_0");
  assert.equal(revealNextAction(g, {}).reason, "not-reveal");
  assert.equal(revealNextAction({ ...g, program: null }, {}).reason, "no-program");
});

test("เปิดของ A: ผลเหมือนเล่นตรงด้วย playCardAction ทุกอย่าง (Robo, lastMove, กองทิ้ง) และ A เป็นผู้เล่นปัจจุบัน", () => {
  const base = makeGame({ firstPlayerIndex: 1, currentIndex: 1 });
  const placed = placeAll(base, (hand) => hand[1].uid); // ทุกคนวางใบที่ 2 ของมือ
  assert.equal(nextRevealer(placed.program), 1);
  const { game: opened, revealed } = reveal(placed);
  assert.deepEqual(revealed, { playerIndex: 1, played: true });
  // เทียบกับเล่นตรง: สถานะเดียวกันแต่การ์ดยังอยู่ในมือ ไม่มี program
  const direct = playCardAction({ ...base, currentIndex: 1 }, { cardUid: "m1_1", randomFn: rng(0) });
  assert.equal(direct.ok, true);
  assert.deepEqual(opened.robo, direct.patch.robo);
  assert.deepEqual(opened.lastMove, direct.patch.lastMove);
  assert.equal(opened.currentIndex, 1);
  assert.equal(opened.cardPlayed, true);
  assert.deepEqual(opened.cardState.discardPile.map((c) => c.uid), ["m1_1"]);
  assert.equal(opened.cardState.hands[1].length, 3);
  assert.equal(opened.program.revealedCount, 1);
  assert.equal(opened.program.slots[0].revealed, true);
  assert.equal(nextRevealer(opened.program), 2);
});

test("เปิดซ้ำก่อนจบตาไม่ได้ / ระหว่างรอเลือก Hole ไม่ได้ / จบตาก่อนเปิดไม่ได้", () => {
  const placed = placeAll(makeGame());
  assert.equal(finishRevealAction(placed, { step: 1 }).reason, "not-revealed");
  const { game: opened } = reveal(placed);
  assert.equal(revealNextAction(opened, {}).reason, "turn-busy");
  assert.equal(revealNextAction({ ...placed, pendingWarp: { row: 1, col: 1, destinations: [] } }, {}).reason, "turn-busy");
  const { game: next } = finish(opened);
  assert.equal(next.cardPlayed, false);
  assert.equal(next.currentIndex, 1);
  assert.equal(revealNextAction(next, {}).ok, true);
});

test("Virus ที่แนบของ A มีผลกับ Movement ใบถัดไปที่เปิด (ของ B) ตามกติกา M4: ขาหัก ลดระยะของ B ลง 1", () => {
  let g = makeGame({ cardState: makeCards([["walk"], ["walk-plus"], ["walk"]]) });
  g = place(g, "m0_0", "v0_0"); // A: Walk + ขาหัก
  g = place(g, "m1_0");         // B: Walk+ (เดิน 2)
  g = place(g, "m2_0");
  let r = reveal(g); // A เดิน 1 → (4,2) ขาหักเข้าคิว
  assert.deepEqual(r.game.robo, { row: 4, col: 2, facing: "RIGHT" });
  r = reveal(finish(r.game).game); // B เดิน 2-1 = 1 → (4,3)
  assert.deepEqual(r.game.robo, { row: 4, col: 3, facing: "RIGHT" });
  assert.equal(r.game.lastMove.viruses.length, 1);
});

test("ใบที่วางคว่ำไม่นับว่าอยู่ในมือ: Blue Screen ที่ A ไปหยุดทิ้งจากมือที่เหลือของ B ไม่โดนใบที่ B วางไว้ แล้ว B เปิดใบนั้นได้", () => {
  // Blue Screen อยู่ (4,2): A เดิน 1 ลงพอดี → ทุกคนทิ้งสุ่ม 1 ใบจากมือ (B,C เหลือ 3 → 2) ใบที่วางไว้ยังอยู่ครบ
  let g = makeGame({ placedObstacles: [ob("B1", "blue-screen", 4, 2)] });
  g = placeAll(g);
  assert.deepEqual(g.cardState.hands.map((h) => h.length), [3, 3, 3]);
  const r = reveal(g);
  assert.deepEqual(r.game.cardState.hands.map((h) => h.length), [2, 2, 2]);
  assert.deepEqual(programCards(r.game.program).movement.map((c) => c.uid), ["m1_0", "m2_0"]);
  const r2 = reveal(finish(r.game).game);
  assert.equal(r2.revealed.playerIndex, 1);
  assert.deepEqual(r2.game.cardState.discardPile.some((c) => c.uid === "m1_0"), true);
});

test("Shuffler/Support/Reset ที่ A เปิด: ใช้กับมือที่เหลือเท่านั้น ใบที่วางคว่ำของ B, C ไม่ถูกแตะ", () => {
  for (const typeId of ["shuffler", "support", "reset"]) {
    let g = placeAll(makeGame({ placedObstacles: [ob("X", typeId, 4, 2)] }));
    const placedBefore = programCards(g.program).movement.map((c) => c.uid);
    g = reveal(g).game;
    const after = programCards(g.program).movement.map((c) => c.uid);
    assert.deepEqual(after, placedBefore.filter((u) => u !== "m0_0"), typeId);
  }
});

test("ผู้เล่นที่ไม่มีการ์ดให้วาง: เปิดแล้วไม่เกิดอะไร (played: false) ต้องกดจบตาเหมือนคนอื่น", () => {
  let g = makeGame({ cardState: makeCards([["walk"], [], ["walk"]]) });
  g = place(place(place(g, "m0_0"), undefined), "m2_0");
  let r = reveal(finish(reveal(g).game).game); // เปิดของ A จบตา แล้วถึงผู้เล่น 2
  assert.deepEqual(r.revealed, { playerIndex: 1, played: false });
  assert.equal(r.game.lastMove, null);
  assert.equal(r.game.cardPlayed, true);
  assert.deepEqual(r.game.robo, { row: 4, col: 2, facing: "RIGHT" }); // ไม่ขยับเพิ่ม
  r = reveal(finish(r.game).game);
  assert.equal(r.revealed.playerIndex, 2);
});

console.log("ส่วนที่ 3: จบตา จบรอบ และ Crash");

test("จบตา: ตัดสินคนถัดไปตามลำดับ (วนขวา) และเติมมือถ้ามือหมดทันที", () => {
  let g = makeGame({ cardState: makeCards([["walk"], ["walk", "walk"], ["walk", "walk"]]) });
  g = placeAll(g);
  assert.equal(g.cardState.hands[0].length, 0); // A วางใบสุดท้าย มือว่าง
  g = reveal(g).game;
  const out = finish(g);
  assert.equal(out.decision.nextIndex, 1);
  assert.equal(out.decision.roundEnds, false);
  assert.equal(out.game.cardState.hands[0].length, 4); // เติมมือ 4
  assert.equal(out.game.program.revealedCount, 1);
});

test("รอบปกติ 3 คน: เปิดครบ → จบรอบ → Program รอบใหม่ว่างเปล่าเริ่มที่ผู้เล่นคนแรก / ชำรุดลด / บัพหมด / การ์ดครบไม่หาย", () => {
  let g = makeGame({ placedObstacles: [ob("O", "oil", 8, 8, 2)], boostBuff: 1 });
  const start = totals(g);
  const ids = uids(g);
  g = placeAll(g, (hand) => hand[0].uid);
  for (let k = 0; k < 3; k += 1) {
    g = reveal(g).game;
    const out = finish(g);
    g = out.game;
    assert.equal(out.decision.roundEnds, k === 2);
  }
  assert.deepEqual(g.robo, { row: 4, col: 7, facing: "RIGHT" }); // Walk x3 ก้าวละ 2 เพราะบัพ Booster +1 ที่ค้างมาจนจบรอบ
  assert.equal(g.placedObstacles[0].damagedTurns, 1);
  assert.equal(g.boostBuff, 0);
  assert.equal(g.currentIndex, 0);
  assert.equal(getProgramPhase(g.program), "placing");
  assert.equal(g.program.placedCount, 0);
  assert.deepEqual(programCards(g.program), { movement: [], virus: [] });
  assert.deepEqual(totals(g), start);
  assert.deepEqual(uids(g), ids);
});

test("Crash กลางรอบ: A ตกแมพ → B, C ถูกข้าม ใบที่วางของ B, C รวม Virus ที่แนบ กลับกองทิ้ง รอบใหม่เริ่มที่ A", () => {
  let g = makeGame({ robo: { row: 4, col: 8, facing: "RIGHT" } });
  g = place(g, "m0_0");
  g = place(g, "m1_0", "v1_1");
  g = place(g, "m2_0", "v2_0");
  g = reveal(g).game; // A เดินออกนอกกระดาน
  assert.equal(g.crashCount, 1);
  assert.equal(g.roundForcedEnd, true);
  const out = finish(g);
  assert.deepEqual(out.decision.skipped, [1, 2]);
  assert.equal(out.decision.roundEnds, true);
  const n = out.game;
  assert.deepEqual(n.cardState.discardPile.map((c) => c.uid).sort(), ["m0_0", "m1_0", "m2_0"]);
  assert.deepEqual(n.virusState.discardPile.map((c) => c.uid).sort(), ["v1_1", "v2_0"]);
  assert.deepEqual(programCards(n.program), { movement: [], virus: [] });
  assert.equal(n.program.placedCount, 0);
  assert.equal(n.currentIndex, 0);
  assert.equal(n.roundForcedEnd, false);
  assert.match(n.cardLog, /ข้ามผู้เล่น/);
  assert.match(n.cardLog, /กลับกองทิ้ง/);
});

test("Crash: ผู้เล่นที่ถูกข้ามและวางใบสุดท้ายไปแล้ว จบรอบแล้วได้มือใหม่ 4 ใบ และ Virus ที่แนบไปกลับกองทิ้งแล้วจั่วเติมให้ครบ 2 ใบ", () => {
  const cards = () => makeCards([["walk", "walk"], ["walk"], ["walk", "walk"]]);
  let g = makeGame({ robo: { row: 4, col: 8, facing: "RIGHT" }, cardState: cards() });
  g = place(g, "m0_0");
  g = place(g, "m1_0", "v1_0"); // B วางใบสุดท้าย + แนบ Virus
  g = place(g, "m2_0");
  g = reveal(g).game; // A ตกแมพ → B, C ถูกข้าม
  const n = finish(g).game;
  assert.equal(n.cardState.hands[1].length, 4);
  assert.equal(n.virusState.hands[1].length, 2); // เหลือ 1 ใบในมือ + จั่วเติม 1
  assert.ok(n.virusState.discardPile.some((c) => c.uid === "v1_0"));
  assert.deepEqual(totals(n), totals(makeGame({ cardState: cards() })));
});

test("Crash จาก Destroyer ก็จบรอบเหมือนกัน (ข้ามคนที่เหลือ)", () => {
  let g = placeAll(makeGame({ placedObstacles: [ob("D", "destroyer", 4, 2)] }));
  g = reveal(g).game;
  assert.equal(g.crashCount, 1);
  const out = finish(g);
  assert.deepEqual(out.decision.skipped, [1, 2]);
  assert.deepEqual(out.game.robo, { row: 4, col: 4, facing: "RIGHT" }); // กลับ Starting Point
});

test("วนซ้าย (step -1) และผู้เล่นคนแรกไม่ใช่ 0: ลำดับวาง เปิด จบตา ตรงกันทั้งรอบ", () => {
  let g = makeGame({ playerCount: 4, firstPlayerIndex: 2, currentIndex: 2, step: -1 });
  assert.deepEqual(g.program.order, [2, 1, 0, 3]);
  const seen = [];
  g = placeAll(g);
  for (let k = 0; k < 4; k += 1) {
    const r = reveal(g);
    seen.push(r.revealed.playerIndex);
    const f = finish(r.game, -1);
    g = f.game;
    assert.equal(f.decision.roundEnds, k === 3);
  }
  assert.deepEqual(seen, [2, 1, 0, 3]);
  assert.equal(g.currentIndex, 2);
  assert.deepEqual(g.program.order, [2, 1, 0, 3]);
});

test("Hole ที่ต้องเลือกปลายทาง: จบตาไม่ได้จนกว่าจะเลือก แล้วเดินต่อรอบเดิมได้", () => {
  const holes = [ob("H1", "hole", 4, 2), ob("H2", "hole", 1, 1), ob("H3", "hole", 7, 7)];
  let g = placeAll(makeGame({ placedObstacles: holes }));
  g = reveal(g).game;
  assert.ok(g.pendingWarp, "ต้องมีการรอเลือกปลายทาง");
  assert.equal(finishRevealAction(g, { step: 1 }).reason, "turn-busy");
  const warp = chooseWarpAction(g, { destinationUid: "H2", randomFn: rng(0) });
  assert.equal(warp.ok, true);
  g = apply(g, warp.patch);
  const out = finish(g);
  assert.equal(out.decision.nextIndex, 1);
});

test("ไม่แก้ game เดิม (วาง / เปิด / จบตา)", () => {
  const g0 = makeGame();
  const s0 = JSON.stringify(g0);
  placeProgramAction(g0, { cardUid: "m0_0", virusUid: "v0_0" });
  assert.equal(JSON.stringify(g0), s0);
  const placed = placeAll(g0);
  const s1 = JSON.stringify(placed);
  const r = revealNextAction(placed, { randomFn: rng(0) });
  assert.equal(JSON.stringify(placed), s1);
  const opened = apply(placed, r.patch);
  const s2 = JSON.stringify(opened);
  finishRevealAction(opened, { step: 1, randomFn: rng(0) });
  assert.equal(JSON.stringify(opened), s2);
});

console.log("ส่วนที่ 4: สุ่มเล่นหลายเกมตรวจกติกาข้อต่อข้อ");

test("สุ่ม 120 เกม × 6 รอบ (2–6 คน สุ่มการ์ด/Virus/Obstacle): การ์ดไม่หาย ไม่ซ้ำ ใบที่วางไม่โผล่ในมือ ผู้เล่นเล่นตามลำดับ ใบที่วางทุกใบถูกเปิดหรือกลับกองทิ้ง", () => {
  const types = ["walk", "walk", "walk-plus", "walk-plus-plus", "turn-left", "turn-right-plus", "turn-around", "turn-left-plus-plus"];
  // รวม Virus ที่แนบไม่ได้ (น็อตหลุด / Hack) ไว้ด้วย เพื่อตรวจว่าไม่ถูกแนบ
  const withViruses = [
    "broken-leg", "broken-leg-plus", "backtrack", "jump", "mega-virus", "mega-virus-plus", "anti-virus", "anti-virus-plus",
    "repair-yes", "repair-sure", "repair-why", "genius", "virus-spreader", "virus-dealer", "loose-bolt", "swap-with-me", "i-take",
  ];
  const obstacleIds = Object.keys(OBSTACLE_TYPES).filter((id) => id !== "wall");
  const seen = { rounds: 0, placed: 0, attached: 0, forced: 0, full: 0, skippedCards: 0, emptySlots: 0 };
  for (let seed = 1; seed <= 120; seed += 1) {
    const r = makeRng(seed);
    const pick = (list) => list[Math.floor(r() * list.length)];
    const playerCount = 2 + (seed % 5);
    const step = seed % 2 === 0 ? 1 : -1;
    const first = seed % playerCount;
    const hands = Array.from({ length: playerCount }, () => Array.from({ length: 4 }, () => pick(types)));
    const vhands = Array.from({ length: playerCount }, () => [pick(withViruses), pick(withViruses)]);
    const obstacles = Array.from({ length: 5 }, (_, i) => ob(`O${i}`, pick(obstacleIds), 1 + Math.floor(r() * 7), 1 + Math.floor(r() * 7)));
    let g = makeGame({
      playerCount, step, firstPlayerIndex: first, currentIndex: first, placedObstacles: obstacles,
      robo: { row: 4, col: 4, facing: pick(["UP", "DOWN", "LEFT", "RIGHT"]) },
      cardState: { hands: hands.map((h, p) => h.map((t, i) => ({ uid: `m${p}_${i}`, typeId: t }))), drawPile: Array.from({ length: 30 }, (_, i) => ({ uid: `d${i}`, typeId: pick(types) })), discardPile: [] },
      virusState: { hands: vhands.map((h, p) => h.map((t, i) => ({ uid: `v${p}_${i}`, typeId: t }))), drawPile: Array.from({ length: 20 }, (_, i) => ({ uid: `vd${i}`, typeId: pick(withViruses) })), discardPile: [] },
    });
    g = { ...g, program: createProgram({ firstPlayerIndex: first, playerCount, step }) };
    const start = totals(g);
    const startIds = uids(g);
    for (let round = 0; round < 6; round += 1) {
      seen.rounds += 1;
      const order = g.program.order;
      assert.deepEqual(order, [...Array(playerCount).keys()].map((k) => (first + step * k + playerCount * 2) % playerCount));
      // วาง
      while (nextPlacer(g.program) !== null) {
        const who = nextPlacer(g.program);
        const hand = g.cardState.hands[who];
        const wantsVirus = r() < 0.6 && g.virusState.hands[who].length > 0;
        const attachable = g.virusState.hands[who].filter((c) => isAttachableVirus(c.typeId));
        const virus = wantsVirus && attachable.length > 0 ? pick(attachable) : null;
        if (virus === null && g.virusState.hands[who].length > 0 && hand.length) {
          const bad = g.virusState.hands[who].find((c) => !isAttachableVirus(c.typeId));
          if (bad) assert.equal(placeProgramAction(g, { cardUid: hand[0].uid, virusUid: bad.uid }).reason, "virus-invalid");
        }
        const out = placeProgramAction(g, { cardUid: hand.length ? pick(hand).uid : undefined, virusUid: hand.length && virus ? virus.uid : undefined });
        assert.equal(out.ok, true, out.reason);
        g = apply(g, out.patch);
        seen.placed += 1;
        if (!hand.length) seen.emptySlots += 1;
        if (hand.length && virus) seen.attached += 1;
        // ใบที่วางแล้วต้องไม่อยู่ในมือ
        const pc = programCards(g.program);
        for (const c of pc.movement) assert.ok(!g.cardState.hands.flat().some((h) => h.uid === c.uid));
        for (const c of pc.virus) assert.ok(!g.virusState.hands.flat().some((h) => h.uid === c.uid));
      }
      assert.equal(getProgramPhase(g.program), "reveal");
      assert.deepEqual(totals(g), start);
      // เปิด
      let revealedPlayers = [];
      for (let k = 0; k < playerCount; k += 1) {
        const rv = reveal(g, r);
        g = rv.game;
        revealedPlayers.push(rv.revealed.playerIndex);
        if (g.pendingWarp) {
          const dest = pick(g.pendingWarp.destinations);
          g = apply(g, chooseWarpAction(g, { destinationUid: dest.uid ?? dest, randomFn: r }).patch);
        }
        const f = finish(g, step, r);
        g = f.game;
        assert.deepEqual(totals(g), start, "การ์ดต้องคงที่ทุกตา");
        if (f.decision.roundEnds) {
          if (f.decision.skipped.length > 0) {
            seen.forced += 1;
            seen.skippedCards += f.decision.skipped.length;
            assert.equal(revealedPlayers.length + f.decision.skipped.length, playerCount);
          } else {
            seen.full += 1;
            assert.equal(revealedPlayers.length, playerCount);
          }
          assert.deepEqual(revealedPlayers, order.slice(0, revealedPlayers.length));
          break;
        }
        assert.ok(k < playerCount - 1);
      }
      // รอบใหม่: ว่างเปล่า เริ่มที่คนแรก ไม่เหลือใบวางค้าง มือ Movement ทุกคนมีของ
      assert.equal(g.program.placedCount, 0);
      assert.deepEqual(programCards(g.program), { movement: [], virus: [] });
      assert.equal(g.currentIndex, first);
      assert.equal(g.cardPlayed, false);
      assert.deepEqual(totals(g), start);
      assert.deepEqual(uids(g), startIds);
      for (let p = 0; p < playerCount; p += 1) {
        assert.ok(g.cardState.hands[p].length > 0, "มือ Movement ต้องไม่ว่างตอนเริ่มรอบใหม่ (จั่วปลายรอบ)");
        assert.ok(g.virusState.hands[p].length >= 2, "Virus ต้องครบอย่างน้อย 2 ใบตอนเริ่มรอบใหม่");
      }
    }
  }
  for (const key of ["placed", "attached", "forced", "full"]) assert.ok(seen[key] >= 20, `เหตุการณ์ ${key} เกิดน้อยเกินไป (${seen[key]})`);
  console.log(
    `    ครอบคลุม: ${seen.rounds} รอบ | วางการ์ด ${seen.placed} ใบ (แนบ Virus ${seen.attached}) | จบรอบเพราะ Crash ${seen.forced} (ข้ามรวม ${seen.skippedCards} คน) / เล่นครบทุกคน ${seen.full}`,
  );
});

console.log(`\nผ่านทั้งหมด ${passed} รายการ${process.exitCode ? " (มีรายการที่ไม่ผ่าน)" : ""}`);