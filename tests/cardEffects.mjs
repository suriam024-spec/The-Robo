// tests/cardEffects.mjs — ทดสอบ Obstacle ที่ผูกกับการ์ด 4 ชนิด (M4.4b): The Shuffler, Blue Screen, Support, Reset (รันด้วย: node tests/cardEffects.mjs)
// กติกา (OWNER ตัดสิน M4.4): ดูหัวไฟล์ src/game/obstacles/types/cardObstacles.js และ src/game/turn/cardEffects.js
//   · ทำงานเมื่อ Robo หยุด/ลงพอดีบนช่อง (เดินผ่านไม่ทำงาน) ชำรุดทันที: Shuffler 3 / Reset 3 / Blue Screen 2 / Support 2 Turns
//   · ตัวเดินแค่รายงานเหตุการณ์ (cardEvents) Reset ยังพา Robo กลับ Starting Point (คงทิศ ไม่นับ Crash)
//   · ผลต่อมือ/กองการ์ดทำโดย applyCardEvents ใช้กับ "ทุกคน" (ตามกติกาแต่ละชนิดในไฟล์นั้น)
// ส่วนที่ 1: กรณีเฉพาะ / ส่วนที่ 2: สุ่มตรวจกฎที่ต้องจริงเสมอ (invariant) หลายพันกรณี

import assert from "node:assert/strict";
import {
  applyMovementCommand,
  MOVEMENT_COMMANDS,
} from "../src/game/movement/movement.js";
import {
  getDamageDuration,
  OBSTACLE_TYPES,
  damageObstacle,
  tickDamage,
} from "../src/game/obstacles/obstacles.js";
import { applyObstacleVirus } from "../src/game/viruses/obstacleVirus.js";
import { resolvePlay } from "../src/game/turn/playResolution.js";
import { applyCardEvents } from "../src/game/turn/cardEffects.js";
import { countAllCards } from "../src/game/cards/deck.js";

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

const cmd = (id) => MOVEMENT_COMMANDS.find((c) => c.id === id);
const ob = (uid, typeId, row, col, damagedTurns = 0) => ({
  uid,
  typeId,
  row,
  col,
  ownerIndex: 0,
  damagedTurns,
});
const run = (robo, commandId, obstacles) =>
  applyMovementCommand(robo, cmd(commandId), 9, obstacles);
const up = (row, col) => ({ row, col, facing: "UP" });
const TYPES = {
  shuffler: "shuffle",
  "blue-screen": "blue-screen",
  support: "support",
  reset: "reset",
};

// สร้างการ์ดทดสอบ: ชื่อ uid อ่านง่าย
const cards = (prefix, count, from = 0) =>
  Array.from({ length: count }, (_, i) => ({
    uid: `${prefix}${from + i}`,
    typeId: "walk",
  }));
const uids = (list) => list.map((c) => c.uid);
const state = (hands, drawPile = [], discardPile = []) => ({
  hands,
  drawPile,
  discardPile,
});

console.log("ส่วนที่ 1: กรณีเฉพาะ — ตัวเดิน (Obstacle ที่ผูกการ์ด)");

test("ระยะชำรุดตาม GDD: Shuffler 3 / Reset 3 / Blue Screen 2 / Support 2 และเป็นชนิดที่ชำรุดได้", () => {
  assert.equal(getDamageDuration("shuffler"), 3);
  assert.equal(getDamageDuration("reset"), 3);
  assert.equal(getDamageDuration("blue-screen"), 2);
  assert.equal(getDamageDuration("support"), 2);
  for (const id of Object.keys(TYPES))
    assert.ok(OBSTACLE_TYPES.some((t) => t.id === id));
});

test("หยุดบน Shuffler / Blue Screen / Support → รายงานเหตุการณ์ Robo ไม่ขยับ ชนิดนั้นชำรุดทันที", () => {
  for (const [typeId, event] of Object.entries(TYPES)) {
    if (typeId === "reset") continue;
    const r = run(up(8, 4), "walk-plus", [ob("A", typeId, 6, 4)]);
    assert.deepEqual(r.robo, up(6, 4), typeId);
    assert.deepEqual(r.cardEvents, [{ uid: "A", typeId, event }], typeId);
    assert.deepEqual(r.damageUids, ["A"], typeId);
    assert.deepEqual(
      r.triggers,
      [{ uid: "A", typeId, effect: "card-event" }],
      typeId,
    );
    assert.equal(r.resetToStart, false, typeId);
    assert.equal(r.crashed || r.destroyed || r.returnedToStart, false, typeId);
  }
});

test("Reset: หยุดบนช่อง → Robo กลับ Starting Point คงทิศ ไม่นับ Crash รายงานเหตุการณ์ reset", () => {
  const r = run(up(8, 4), "walk-plus", [ob("R", "reset", 6, 4)]);
  assert.deepEqual(r.robo, up(4, 4));
  assert.equal(r.resetToStart, true);
  assert.equal(r.crashed, false);
  assert.equal(r.destroyed, false);
  assert.equal(r.returnedToStart, false);
  assert.deepEqual(r.cardEvents, [
    { uid: "R", typeId: "reset", event: "reset" },
  ]);
  assert.deepEqual(r.damageUids, ["R"]);
  // คงทิศหลังหัน: Turn Left แล้วเดินต้องมีบัพ จึงใช้คำสั่งกำหนดเอง
  const turnWalk = { id: "tw", label: "tw", steps: 2, turn: "RIGHT" };
  const t = applyMovementCommand(up(8, 4), turnWalk, 9, [
    ob("R", "reset", 8, 6),
  ]);
  assert.deepEqual(t.robo, { row: 4, col: 4, facing: "RIGHT" });
  assert.equal(t.resetToStart, true);
});

test("เดินผ่านกลางทางไม่ทำงาน / ยืนอยู่แล้วหันหรือเดินออกไม่ทำงาน / ที่ชำรุดแล้วไม่ทำงาน", () => {
  for (const typeId of Object.keys(TYPES)) {
    const pass = run(up(8, 4), "walk-plus-plus", [ob("A", typeId, 7, 4)]);
    assert.deepEqual(pass.cardEvents, [], typeId);
    assert.deepEqual(pass.robo, up(5, 4), typeId);
    const standing = run(up(6, 4), "turn-left", [ob("A", typeId, 6, 4)]);
    assert.deepEqual(standing.cardEvents, [], typeId);
    const off = run(up(6, 4), "walk", [ob("A", typeId, 6, 4)]);
    assert.deepEqual(off.cardEvents, [], typeId);
    const dmg = run(up(8, 4), "walk-plus", [ob("A", typeId, 6, 4, 1)]);
    assert.deepEqual(dmg.cardEvents, [], typeId);
    assert.deepEqual(dmg.robo, up(6, 4), typeId);
  }
});

test("ครบระยะชำรุดแล้วกลับมาใช้ได้ (Shuffler 3 Turns / Support 2 Turns)", () => {
  let field = damageObstacle([ob("S", "shuffler", 6, 4)], "S", 3);
  field = tickDamage(tickDamage(field));
  assert.equal(run(up(8, 4), "walk-plus", field).cardEvents.length, 0);
  field = tickDamage(field);
  assert.equal(run(up(8, 4), "walk-plus", field).cardEvents.length, 1);
  let support = damageObstacle([ob("P", "support", 6, 4)], "P", 2);
  support = tickDamage(support);
  assert.equal(run(up(8, 4), "walk-plus", support).cardEvents.length, 0);
  support = tickDamage(support);
  assert.equal(run(up(8, 4), "walk-plus", support).cardEvents.length, 1);
});

test("หยุดบนช่องเพราะก้าวต่อไปติด Wall ก็ทำงาน / Spring ถอยไปจบบนช่องก็ทำงาน", () => {
  const wall = run(up(8, 4), "walk-plus-plus", [
    ob("A", "support", 6, 4),
    ob("W", "wall", 5, 4),
  ]);
  assert.equal(wall.blocked, true);
  assert.deepEqual(wall.cardEvents, [
    { uid: "A", typeId: "support", event: "support" },
  ]);
  const spring = run(up(7, 4), "walk-plus", [
    ob("S", "spring", 5, 4),
    ob("A", "blue-screen", 7, 4),
  ]);
  assert.deepEqual(spring.robo, up(7, 4));
  assert.deepEqual(spring.cardEvents, [
    { uid: "A", typeId: "blue-screen", event: "blue-screen" },
  ]);
  assert.deepEqual(spring.damageUids, ["S", "A"]);
});

test("Reset แล้ว Magnet ที่อยู่ติด Starting Point ดึง Robo ต่อ", () => {
  const r = run(up(8, 4), "walk-plus", [
    ob("R", "reset", 6, 4),
    ob("M", "magnet", 3, 4),
  ]);
  assert.deepEqual(r.robo, up(3, 4));
  assert.equal(r.resetToStart, true);
  assert.equal(r.magnetEvents.length, 1);
});

test("Virus ซ่อมได้ใช่ไหม? ซ่อม Reset ที่ชำรุดใต้ Robo → เหตุการณ์ reset และ Robo กลับ Starting Point", () => {
  const v = applyObstacleVirus({
    typeId: "repair-yes",
    robo: up(6, 4),
    obstacles: [ob("R", "reset", 6, 4, 1)],
    boardSize: 9,
    travel: "UP",
  });
  assert.deepEqual(v.robo, up(4, 4));
  assert.deepEqual(v.immediate.engine.cardEvents, [
    { uid: "R", typeId: "reset", event: "reset" },
  ]);
});

test("resolvePlay: รายงาน cardEvents รวมของ Movement แล้วตามด้วย Virus ที่ทำงานทันที ตามลำดับ", () => {
  const field = [ob("S", "shuffler", 6, 4), ob("B", "support", 5, 4, 1)];
  const only = resolvePlay({
    robo: up(8, 4),
    obstacles: field,
    boardSize: 9,
    withVirus: {
      movementCancelled: false,
      command: cmd("walk-plus"),
      immediate: null,
    },
  });
  assert.deepEqual(
    only.cardEvents.map((e) => e.event),
    ["shuffle"],
  );
  // Movement หยุดบน Shuffler (ทำงาน แล้วชำรุด) จากนั้น ซ่อมได้ใช่ไหม? ซ่อมตัวที่เพิ่งชำรุดใต้ Robo ให้ทำงานซ้ำอีกครั้ง (ตามกติกา Virus กลุ่ม 3)
  const both = resolvePlay({
    robo: up(8, 4),
    obstacles: [ob("S", "shuffler", 6, 4)],
    boardSize: 9,
    withVirus: {
      movementCancelled: false,
      command: cmd("walk-plus"),
      immediate: { uid: "v", typeId: "repair-yes", ownerIndex: 0 },
    },
  });
  assert.deepEqual(
    both.cardEvents.map((e) => e.event),
    ["shuffle", "shuffle"],
  );
  const viaVirus = resolvePlay({
    robo: up(6, 4),
    obstacles: [ob("R", "reset", 6, 4, 1)],
    boardSize: 9,
    withVirus: {
      movementCancelled: false,
      command: cmd("turn-left"),
      immediate: { uid: "v", typeId: "repair-yes", ownerIndex: 0 },
    },
  });
  assert.deepEqual(
    viaVirus.cardEvents.map((e) => e.event),
    ["reset"],
  );
  assert.deepEqual(viaVirus.robo, { row: 4, col: 4, facing: "LEFT" });
  const cancelled = resolvePlay({
    robo: up(8, 4),
    obstacles: field,
    boardSize: 9,
    withVirus: { movementCancelled: true, command: null, immediate: null },
  });
  assert.deepEqual(cancelled.cardEvents, []);
});

console.log("\nส่วนที่ 1.5: กรณีเฉพาะ — ผลต่อมือและกองการ์ด (applyCardEvents)");

test("Shuffler: ทุกคนคืนการ์ดเข้ากองจั่ว สับ แล้วจั่วกลับจำนวนเท่าเดิม (ตัวสุ่มตายตัว คำนวณด้วยมือ)", () => {
  // กองรวมก่อนสับ [กองจั่ว..., มือ P0..., มือ P1...] = [d0, d1, h0, g0] ตัวสุ่ม 0 สับทีละขั้น:
  // [d0,d1,h0,g0] → [g0,d1,h0,d0] → [h0,d1,g0,d0] → [d1,h0,g0,d0] แล้ว P0 (มือ 1 ใบ) ได้ใบบนสุด d1, P1 (มือ 1 ใบ) ได้ h0, ที่เหลือเป็นกองจั่ว
  const s = state(
    [[{ uid: "h0" }], [{ uid: "g0" }]],
    [{ uid: "d0" }, { uid: "d1" }],
    [{ uid: "x0" }],
  );
  const out = applyCardEvents({
    events: [{ event: "shuffle" }],
    cardState: s,
    randomFn: () => 0,
  });
  assert.deepEqual(out.cardState.hands.map(uids), [["d1"], ["h0"]]);
  assert.deepEqual(uids(out.cardState.drawPile), ["g0", "d0"]);
  assert.deepEqual(uids(out.cardState.discardPile), ["x0"]);
  assert.deepEqual(out.report, [{ event: "shuffle", handSizes: [1, 1] }]);
});

test("Shuffler: ไม่แตะกองทิ้ง ขนาดมือเท่าเดิม มือว่างยังว่าง การ์ดไม่หาย/ซ้ำ ไม่แก้สถานะเดิม", () => {
  const s = state(
    [cards("a", 3), [], cards("b", 2)],
    cards("d", 4),
    cards("x", 5),
  );
  const before = JSON.stringify(s);
  const out = applyCardEvents({
    events: [{ event: "shuffle" }],
    cardState: s,
    randomFn: Math.random,
  });
  assert.equal(JSON.stringify(s), before);
  assert.deepEqual(
    out.cardState.hands.map((h) => h.length),
    [3, 0, 2],
  );
  assert.deepEqual(uids(out.cardState.discardPile), uids(cards("x", 5)));
  assert.equal(countAllCards(out.cardState), countAllCards(s));
  const all = [...out.cardState.drawPile, ...out.cardState.hands.flat()]
    .map((c) => c.uid)
    .sort();
  assert.deepEqual(
    all,
    [
      ...uids(cards("a", 3)),
      ...uids(cards("b", 2)),
      ...uids(cards("d", 4)),
    ].sort(),
  );
});

test("Blue Screen: ทุกคนที่มีการ์ดทิ้ง 1 ใบ (สุ่ม) ลงกองทิ้ง คนมือว่างข้าม", () => {
  const s = state(
    [cards("a", 3), [], cards("b", 2)],
    cards("d", 4),
    cards("x", 1),
  );
  const first = applyCardEvents({
    events: [{ event: "blue-screen" }],
    cardState: s,
    randomFn: () => 0,
  });
  assert.deepEqual(first.cardState.hands.map(uids), [["a1", "a2"], [], ["b1"]]);
  assert.deepEqual(uids(first.cardState.discardPile), ["x0", "a0", "b0"]);
  assert.deepEqual(first.report, [{ event: "blue-screen", discarded: 2 }]);
  const last = applyCardEvents({
    events: [{ event: "blue-screen" }],
    cardState: s,
    randomFn: () => 0.999,
  });
  assert.deepEqual(last.cardState.hands.map(uids), [["a0", "a1"], [], ["b0"]]);
  assert.deepEqual(uids(last.cardState.drawPile), uids(cards("d", 4)));
});

test("Support: ทุกคนจั่ว +1 เกิน 4 ใบได้ / กองจั่วหมดสับกองทิ้ง / การ์ดหมดทั้งสองกองจั่วไม่ได้", () => {
  const s = state([cards("a", 4), cards("b", 1)], cards("d", 3), []);
  const out = applyCardEvents({
    events: [{ event: "support" }],
    cardState: s,
    randomFn: () => 0,
  });
  assert.deepEqual(
    out.cardState.hands.map((h) => h.length),
    [5, 2],
  );
  assert.deepEqual(uids(out.cardState.hands[0]), [
    "a0",
    "a1",
    "a2",
    "a3",
    "d0",
  ]);
  assert.deepEqual(uids(out.cardState.hands[1]), ["b0", "d1"]);
  assert.deepEqual(out.report, [{ event: "support", drawn: 2 }]);
  // กองจั่วเหลือ 1 ใบ คนที่สองต้องสับกองทิ้งมาเป็นกองจั่ว
  const low = state([[], []], [{ uid: "d0" }], cards("x", 2));
  const out2 = applyCardEvents({
    events: [{ event: "support" }],
    cardState: low,
    randomFn: () => 0,
  });
  assert.deepEqual(
    out2.cardState.hands.map((h) => h.length),
    [1, 1],
  );
  assert.equal(countAllCards(out2.cardState), 3);
  // ไม่มีการ์ดเหลือเลย
  const none = applyCardEvents({
    events: [{ event: "support" }],
    cardState: state([[], []], [], []),
    randomFn: () => 0,
  });
  assert.deepEqual(none.report, [{ event: "support", drawn: 0 }]);
});

test("Reset: ทุกคนเติม Movement ถึง 4 ใบ และ Virus ถึง 2 ใบ ครบหรือเกินแล้วไม่จั่ว / ไม่มี Virus state ก็ทำได้", () => {
  const move = state(
    [cards("a", 1), cards("b", 4), cards("c", 5)],
    cards("d", 6),
    [],
  );
  const virus = state(
    [cards("v", 0), cards("w", 2), cards("z", 3)],
    cards("vd", 3),
    [],
  );
  const out = applyCardEvents({
    events: [{ event: "reset" }],
    cardState: move,
    virusState: virus,
    randomFn: () => 0,
  });
  assert.deepEqual(
    out.cardState.hands.map((h) => h.length),
    [4, 4, 5],
  );
  assert.deepEqual(
    out.virusState.hands.map((h) => h.length),
    [2, 2, 3],
  );
  assert.deepEqual(out.report, [
    { event: "reset", movementDrawn: 3, virusDrawn: 2 },
  ]);
  assert.deepEqual(uids(out.cardState.hands[1]), uids(move.hands[1]));
  const noVirus = applyCardEvents({
    events: [{ event: "reset" }],
    cardState: move,
    randomFn: () => 0,
  });
  assert.equal(noVirus.virusState, null);
  assert.deepEqual(noVirus.report, [
    { event: "reset", movementDrawn: 3, virusDrawn: 0 },
  ]);
});

test("หลายเหตุการณ์ในใบเดียวทำตามลำดับ / เหตุการณ์ที่ไม่รู้จักโยนข้อผิดพลาด / ไม่มีเหตุการณ์ = สถานะเดิม", () => {
  const s = state([cards("a", 2), cards("b", 2)], cards("d", 5), []);
  const out = applyCardEvents({
    events: [{ event: "blue-screen" }, { event: "support" }],
    cardState: s,
    randomFn: () => 0,
  });
  assert.deepEqual(
    out.cardState.hands.map((h) => h.length),
    [2, 2],
  );
  assert.deepEqual(
    out.report.map((r) => r.event),
    ["blue-screen", "support"],
  );
  assert.throws(() =>
    applyCardEvents({ events: [{ event: "nope" }], cardState: s }),
  );
  const same = applyCardEvents({ events: [], cardState: s, virusState: s });
  assert.equal(same.cardState, s);
  assert.deepEqual(same.report, []);
});

console.log("\nส่วนที่ 2: สุ่มตรวจกฎที่ต้องจริงเสมอ");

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

function randomState(rng, prefix) {
  const players = 2 + Math.floor(rng() * 5);
  let counter = 0;
  const make = (n) =>
    Array.from({ length: n }, () => ({
      uid: `${prefix}${counter++}`,
      typeId: "walk",
    }));
  return state(
    Array.from({ length: players }, () => make(Math.floor(rng() * 7))),
    make(Math.floor(rng() * 12)),
    make(Math.floor(rng() * 10)),
  );
}
const sortedUids = (s) =>
  [...s.drawPile, ...s.discardPile, ...s.hands.flat()].map((c) => c.uid).sort();

test("สุ่ม 20,000 สถานการณ์ × เหตุการณ์ 1–3 อย่างต่อเนื่อง: การ์ดไม่หาย/ซ้ำ ขนาดมือตามกติกาแต่ละชนิด ไม่แก้สถานะเดิม", () => {
  const rng = makeRng(161803);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const seen = {
    shuffle: 0,
    blue: 0,
    support: 0,
    reset: 0,
    resetShort: 0,
    reshuffle: 0,
    empty: 0,
  };
  for (let i = 0; i < 20000; i += 1) {
    const cardState = randomState(rng, "m");
    const virusState = rng() < 0.7 ? randomState(rng, "v") : null;
    if (virusState)
      virusState.hands = virusState.hands.slice(0, cardState.hands.length);
    const vs =
      virusState && virusState.hands.length === cardState.hands.length
        ? virusState
        : null;
    const events = Array.from({ length: 1 + Math.floor(rng() * 3) }, () => ({
      event: pick(["shuffle", "blue-screen", "support", "reset"]),
    }));
    const before = JSON.stringify([cardState, vs]);
    let cur = cardState;
    let curVirus = vs;
    const out = applyCardEvents({
      events,
      cardState,
      virusState: vs,
      randomFn: rng,
    });
    assert.equal(JSON.stringify([cardState, vs]), before, "ห้ามแก้สถานะเดิม");
    // ทบทวนทีละเหตุการณ์ด้วยตัวสุ่มเดียวกันไม่ได้ จึงตรวจทีละเหตุการณ์แยกด้วยตัวสุ่มใหม่
    for (const item of events) {
      const rng2 = makeRng(i * 7 + 1);
      const step = applyCardEvents({
        events: [item],
        cardState: cur,
        virusState: curVirus,
        randomFn: rng2,
      });
      const prev = cur;
      const prevSupply = prev.drawPile.length + prev.discardPile.length;
      assert.deepEqual(
        sortedUids(step.cardState),
        sortedUids(prev),
        `การ์ดต้องไม่หาย/ซ้ำ ${item.event}`,
      );
      if (item.event === "shuffle") {
        seen.shuffle += 1;
        assert.deepEqual(
          step.cardState.hands.map((h) => h.length),
          prev.hands.map((h) => h.length),
        );
        assert.deepEqual(
          uids(step.cardState.discardPile),
          uids(prev.discardPile),
        );
        assert.equal(step.cardState.drawPile.length, prev.drawPile.length);
      } else if (item.event === "blue-screen") {
        seen.blue += 1;
        step.cardState.hands.forEach((hand, p) => {
          assert.equal(hand.length, Math.max(0, prev.hands[p].length - 1));
          for (const c of hand)
            assert.ok(prev.hands[p].some((x) => x.uid === c.uid));
        });
        assert.equal(
          step.cardState.discardPile.length,
          prev.discardPile.length +
            prev.hands.filter((h) => h.length > 0).length,
        );
        assert.deepEqual(uids(step.cardState.drawPile), uids(prev.drawPile));
        if (prev.hands.every((h) => h.length === 0)) seen.empty += 1;
      } else if (item.event === "support") {
        seen.support += 1;
        const gained = step.cardState.hands.reduce(
          (s, h, p) => s + (h.length - prev.hands[p].length),
          0,
        );
        assert.equal(gained, Math.min(prev.hands.length, prevSupply));
        step.cardState.hands.forEach((hand, p) => {
          assert.ok(
            hand.length === prev.hands[p].length ||
              hand.length === prev.hands[p].length + 1,
          );
          assert.deepEqual(
            uids(hand.slice(0, prev.hands[p].length)),
            uids(prev.hands[p]),
          );
        });
        if (
          prev.drawPile.length < prev.hands.length &&
          prev.discardPile.length > 0
        )
          seen.reshuffle += 1;
      } else {
        seen.reset += 1;
        step.cardState.hands.forEach((hand, p) => {
          assert.ok(hand.length >= prev.hands[p].length);
          assert.deepEqual(
            uids(hand.slice(0, prev.hands[p].length)),
            uids(prev.hands[p]),
          );
          if (hand.length < 4)
            assert.equal(
              step.cardState.drawPile.length +
                step.cardState.discardPile.length,
              0,
            );
          if (prev.hands[p].length >= 4)
            assert.equal(hand.length, prev.hands[p].length);
        });
        if (curVirus) {
          assert.deepEqual(sortedUids(step.virusState), sortedUids(curVirus));
          step.virusState.hands.forEach((hand, p) => {
            assert.ok(hand.length >= curVirus.hands[p].length);
            if (curVirus.hands[p].length >= 2)
              assert.equal(hand.length, curVirus.hands[p].length);
            if (hand.length < 2)
              assert.equal(
                step.virusState.drawPile.length +
                  step.virusState.discardPile.length,
                0,
              );
          });
        } else assert.equal(step.virusState, null);
        if (
          step.cardState.hands.some(
            (h, p) => h.length < 4 && prev.hands[p].length < 4,
          )
        )
          seen.resetShort += 1;
      }
      cur = step.cardState;
      curVirus = step.virusState;
    }
    assert.equal(out.report.length, events.length);
    assert.equal(countAllCards(out.cardState), countAllCards(cardState));
  }
  for (const key of [
    "shuffle",
    "blue",
    "support",
    "reset",
    "resetShort",
    "reshuffle",
    "empty",
  ]) {
    assert.ok(
      seen[key] >= 20,
      `เหตุการณ์ ${key} เกิดน้อยเกินไป (${seen[key]})`,
    );
  }
  console.log(
    `    ครอบคลุม: Shuffler ${seen.shuffle} | Blue Screen ${seen.blue} (ทุกคนมือว่าง ${seen.empty}) | Support ${seen.support} (ต้องสับกองทิ้ง ${seen.reshuffle}) | Reset ${seen.reset} (การ์ดไม่พอเติม ${seen.resetShort})`,
  );
});

console.log(
  `\nผ่านทั้งหมด ${passed} รายการ${process.exitCode ? " (มีรายการที่ไม่ผ่าน)" : ""}`,
);
