// tests/looseBolt.mjs — ทดสอบ น็อตหลุด (M5.2 ชุด A) (รันด้วย: node tests/looseBolt.mjs)
// กติกา (OWNER): น็อตหลุดเป็น Virus แนบ 1 ใบเหมือนใบอื่น ผลไม่เกิดกับคนที่แนบ แต่เกิดกับ Movement ใบถัดไปที่ถูกเปิด (ของใครก็ได้) ใบเดียวแล้วหมด
//   Movement ใบนั้นเปลี่ยนเป็น Virus → Movement: Virus ที่แนบมาด้วยและมีผลทันที (ซ่อม/ทำให้ชำรุด Obstacle) ทำงาน "ก่อน" เดิน Virus กลุ่มอื่นไม่เห็นความต่าง
//   ถูกกันด้วยแอนตี้ไวรัส (ใบถัดไป) / แอนตี้ไวรัส+ (ทั้ง Turn) / โคตรไวรัส+ ได้เหมือน Virus ทั่วไป
// โค้ดอยู่ที่ src/game/viruses/virusPlay.js (ลำดับ/คิว) + src/game/turn/playResolution.js (Virus → Movement) + turnActions.js (รอ Hole)

import assert from "node:assert/strict";
import { OBSTACLE_TYPES } from "../src/game/obstacles/obstacles.js";
import {
  ATTACHABLE_VIRUS_IDS,
  REORDER_IDS,
  createVirusState,
  isAttachableVirus,
  playWithVirus,
} from "../src/game/viruses/virusPlay.js";
import {
  chooseWarpAction,
  endTurnAction,
  playCardAction,
} from "../src/game/turn/turnActions.js";
import {
  createProgram,
  finishRevealAction,
  nextPlacer,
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

// ---------- ตัวช่วย ----------
const walk = { id: "walk", label: "Walk", steps: 1, turn: "NONE" };
const cmd = (steps = 1) => ({ ...walk, steps });
const norm = (command) => ({ ...command, reverse: false, jump: false }); // playWithVirus คืนคำสั่งที่เติม reverse/jump ครบ
const att = (typeId, uid = `a-${typeId}`) => ({ uid, typeId });
const ob = (uid, typeId, row, col, damagedTurns = 0) => ({
  uid,
  typeId,
  row,
  col,
  ownerIndex: 0,
  damagedTurns,
});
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
const queue = (...items) => ({
  pending: items.map((typeId, i) => ({ uid: `q${i}`, typeId, ownerIndex: 0 })),
  blockNext: null,
  blockTurn: null,
});
const types = (list) => list.map((item) => item.typeId);

function makeGame(over = {}) {
  const p = over.playerCount ?? 3;
  const hands = (list, key) =>
    list.map((types2, pl) =>
      types2.map((typeId, i) => ({ uid: `${key}${pl}_${i}`, typeId })),
    );
  const cards =
    over.hands ??
    Array.from({ length: p }, () => ["walk", "walk", "walk", "walk"]);
  const viruses =
    over.viruses ??
    Array.from({ length: p }, () => ["loose-bolt", "repair-yes"]);
  const game = {
    robo: { row: 4, col: 4, facing: "RIGHT" },
    crashCount: 0,
    placedObstacles: [],
    boardSize: 9,
    players: Array.from({ length: p }, (_, i) => ({ name: `Player ${i + 1}` })),
    currentIndex: 0,
    firstPlayerIndex: 0,
    cardState: {
      hands: hands(cards, "m"),
      drawPile: Array.from({ length: 12 }, (_, i) => ({
        uid: `d${i}`,
        typeId: "walk",
      })),
      discardPile: [],
    },
    virusState: {
      hands: hands(viruses, "v"),
      drawPile: Array.from({ length: 8 }, (_, i) => ({
        uid: `vd${i}`,
        typeId: "broken-leg",
      })),
      discardPile: [],
    },
    virusPlay: createVirusState(),
    attachedVirusUid: null,
    pendingWarp: null,
    deferredVirus: null,
    boostBuff: 0,
    roundForcedEnd: false,
    cardPlayed: false,
    lastMove: null,
    program: null,
    ...over,
  };
  delete game.hands;
  delete game.viruses;
  delete game.playerCount;
  return game;
}
const apply = (g, patch) => ({ ...g, ...patch });
// เล่นตรงโดยผู้เล่น idx (ไม่ผ่านขั้น Program) ใบแรกของ Movement uid ที่ระบุ + Virus uid ที่แนบ
function playAs(g, idx, cardUid, virusUid = null) {
  const out = playCardAction(
    { ...g, currentIndex: idx, cardPlayed: false, attachedVirusUid: virusUid },
    { cardUid, randomFn: rng(0) },
  );
  assert.equal(out.ok, true, "เล่นไม่ได้");
  return apply(g, out.patch);
}
const total = (state) =>
  state.drawPile.length +
  state.discardPile.length +
  state.hands.reduce((n, h) => n + h.length, 0);

console.log("ส่วนที่ 1: ลำดับและคิว (virusPlay.js)");

test("น็อตหลุดแนบได้แล้ว: อยู่ในรายการที่แนบได้ (REORDER_IDS) / Hack ยังแนบไม่ได้", () => {
  assert.deepEqual(REORDER_IDS, ["loose-bolt"]);
  assert.equal(ATTACHABLE_VIRUS_IDS.includes("loose-bolt"), true);
  assert.equal(isAttachableVirus("loose-bolt"), true);
  for (const id of ["i-take", "swap-with-me", "super-spy", "trojan-horse"])
    assert.equal(isAttachableVirus(id), false, id);
});

test("แนบน็อตหลุด: ไม่มีผลกับ Movement ของคนที่แนบ (คำสั่งเดิมไม่เปลี่ยน ไม่ virusFirst) แต่เข้าคิวรอใบถัดไป", () => {
  const before = createVirusState();
  const out = playWithVirus(before, cmd(2), att("loose-bolt"), 0);
  assert.deepEqual(out.command, norm(cmd(2)));
  assert.equal(out.movementCancelled, false);
  assert.equal(out.virusFirst, false);
  assert.equal(out.immediate, null);
  assert.deepEqual(out.applied, []);
  assert.equal(out.virus.cancelled, false);
  assert.deepEqual(out.state.pending, [
    { uid: "a-loose-bolt", typeId: "loose-bolt", ownerIndex: 0 },
  ]);
  assert.deepEqual(before, createVirusState()); // ไม่แก้ของเดิม
});

test("Movement ใบถัดไป (ของใครก็ได้): virusFirst = true / น็อตหลุดหมดจากคิว / ไม่เปลี่ยนคำสั่ง / ใบที่ตามมาเป็นลำดับปกติ", () => {
  const first = playWithVirus(createVirusState(), cmd(), att("loose-bolt"), 0);
  const second = playWithVirus(first.state, cmd(3), null, 1);
  assert.equal(second.virusFirst, true);
  assert.deepEqual(second.command, norm(cmd(3)));
  assert.deepEqual(second.state.pending, []);
  assert.deepEqual(types(second.applied), ["loose-bolt"]);
  assert.equal(second.applied[0].effect, "reorder");
  assert.equal(second.applied[0].ownerIndex, 0);
  const third = playWithVirus(second.state, cmd(), null, 2);
  assert.equal(third.virusFirst, false);
  assert.deepEqual(third.applied, []);
});

test("changed = true เฉพาะเมื่อลำดับเปลี่ยนจริง: ต้องมี Virus ที่ทำงานทันที (กลุ่ม 3) แนบมาและไม่ถูกยกเลิก", () => {
  const q = queue("loose-bolt");
  const none = playWithVirus(q, cmd(), null, 1);
  const group1 = playWithVirus(q, cmd(), att("broken-leg"), 1);
  const shield = playWithVirus(q, cmd(), att("anti-virus"), 1);
  const group3 = playWithVirus(q, cmd(), att("repair-yes"), 1);
  assert.deepEqual(
    [none, group1, shield, group3].map((o) => o.applied[0].changed),
    [false, false, false, true],
  );
  assert.deepEqual(
    [none, group1, shield, group3].map((o) => o.virusFirst),
    [true, true, true, true],
  );
  assert.deepEqual(
    [none, group1, shield, group3].map((o) => o.immediate !== null),
    [false, false, false, true],
  );
  // Virus กลุ่ม 3 ถูกแอนตี้ไวรัสที่รออยู่ยกเลิก → ไม่มี immediate → ลำดับไม่เปลี่ยนจริง
  const blocked = playWithVirus(
    { ...q, blockNext: { uid: "av", ownerIndex: 2 } },
    cmd(),
    att("repair-yes"),
    1,
  );
  assert.equal(blocked.immediate, null);
  assert.equal(blocked.applied[0].changed, false);
});

test("กันน็อตหลุดได้เหมือน Virus ทั่วไป: แอนตี้ไวรัส (ใบถัดไป) / แอนตี้ไวรัส+ (ทั้ง Turn) / โคตรไวรัส+ ในคิว ไม่ให้เข้าคิว", () => {
  const withBlockNext = playWithVirus(
    { ...createVirusState(), blockNext: { uid: "av", ownerIndex: 1 } },
    cmd(),
    att("loose-bolt"),
    0,
  );
  assert.equal(withBlockNext.virus.cancelled, true);
  assert.deepEqual(withBlockNext.state.pending, []);
  assert.equal(withBlockNext.state.blockNext, null); // แอนตี้ไวรัสถูกใช้ไปกับน็อตหลุด
  const withBlockTurn = playWithVirus(
    { ...createVirusState(), blockTurn: { uid: "av+", ownerIndex: 1 } },
    cmd(),
    att("loose-bolt"),
    0,
  );
  assert.equal(withBlockTurn.virus.cancelled, true);
  assert.deepEqual(withBlockTurn.state.pending, []);
  assert.deepEqual(withBlockTurn.state.blockTurn, {
    uid: "av+",
    ownerIndex: 1,
  }); // ยังมีผลจนจบ Turn
  const withMegaPlus = playWithVirus(
    queue("mega-virus-plus"),
    cmd(),
    att("loose-bolt"),
    0,
  );
  assert.equal(withMegaPlus.virus.cancelled, true);
  assert.deepEqual(withMegaPlus.state.pending, []);
});

test("โคตรไวรัส (ธรรมดา) ในคิวไม่กันน็อตหลุดที่แนบ: Movement ถูกยกเลิกแต่น็อตหลุดยังเข้าคิวได้", () => {
  const out = playWithVirus(queue("mega-virus"), cmd(), att("loose-bolt"), 0);
  assert.equal(out.movementCancelled, true);
  assert.equal(out.command, null);
  assert.equal(out.virus.cancelled, false);
  assert.deepEqual(types(out.state.pending), ["loose-bolt"]);
});

test("คิวที่มีน็อตหลุดรวมกับใบอื่น (สถานะที่สร้างเอง): ขาหักยังลดระยะ / โคตรไวรัสยังยกเลิก / น็อตหลุดไม่เปลี่ยนคำสั่ง ลำดับ applied ตามคิว", () => {
  const a = playWithVirus(queue("loose-bolt", "broken-leg"), cmd(3), null, 1);
  assert.deepEqual(a.command, norm(cmd(2)));
  assert.deepEqual(
    a.applied.map((x) => [x.typeId, x.effect, x.changed]),
    [
      ["loose-bolt", "reorder", false],
      ["broken-leg", "modify", true],
    ],
  );
  assert.equal(a.virusFirst, true);
  const b = playWithVirus(queue("broken-leg", "loose-bolt"), cmd(3), null, 1);
  assert.deepEqual(b.command, norm(cmd(2)));
  assert.deepEqual(
    b.applied.map((x) => x.typeId),
    ["broken-leg", "loose-bolt"],
  );
  const c = playWithVirus(
    queue("loose-bolt", "mega-virus"),
    cmd(3),
    att("repair-yes"),
    1,
  );
  assert.equal(c.movementCancelled, true);
  assert.equal(c.virusFirst, true);
  assert.deepEqual(
    c.applied.map((x) => [x.typeId, x.effect]),
    [
      ["loose-bolt", "reorder"],
      ["mega-virus", "cancel-movement"],
    ],
  );
  assert.equal(c.immediate !== null, true);
});

console.log(
  "ส่วนที่ 2: เล่นจริงผ่านเอนจิน (playCardAction / chooseWarpAction)",
);

// Robo (4,4) หันขวา Player 1 เดิน Walk → (4,5) แล้วถึงตา Player 2 ที่ (4,5)
const BOOSTER_UNDER = [ob("B", "booster", 4, 5, 1)]; // Booster ชำรุด ใต้ตำแหน่งที่ Robo จะอยู่หลัง Player 1 เดิน

test("Player 1 แนบน็อตหลุด: Robo เดินเหมือนไม่แนบทุกอย่าง (ไม่มีผลกับคนแนบ) และน็อตหลุดเข้าคิว", () => {
  const a = playAs(
    makeGame({ placedObstacles: BOOSTER_UNDER }),
    0,
    "m0_0",
    "v0_0",
  );
  const b = playAs(
    makeGame({ placedObstacles: BOOSTER_UNDER }),
    0,
    "m0_0",
    null,
  );
  assert.deepEqual(a.robo, b.robo);
  assert.deepEqual(a.robo, { row: 4, col: 5, facing: "RIGHT" });
  assert.deepEqual(a.placedObstacles, b.placedObstacles);
  assert.deepEqual(types(a.virusPlay.pending), ["loose-bolt"]);
  assert.deepEqual(a.lastMove.viruses, []);
  assert.equal(
    a.virusState.discardPile.some((c) => c.typeId === "loose-bolt"),
    true,
  );
});

test("Player 2 วาง Walk + ซ่อมได้ใช่ไหม? ต่อจากน็อตหลุด: ซ่อม Booster ใต้ Robo ก่อน ได้บัพ แล้ว Walk เดิน 1+1 = 2 ช่อง (ไม่มีน็อตหลุด: เดินก่อน ซ่อมช่องปลายทางไม่เจออะไร)", () => {
  let withBolt = playAs(
    makeGame({ placedObstacles: BOOSTER_UNDER }),
    0,
    "m0_0",
    "v0_0",
  );
  withBolt = playAs(withBolt, 1, "m1_0", "v1_1");
  let control = playAs(
    makeGame({ placedObstacles: BOOSTER_UNDER }),
    0,
    "m0_0",
    null,
  );
  control = playAs(control, 1, "m1_0", "v1_1");
  // ปกติ: เดิน (4,5)→(4,6) แล้วซ่อมช่องใต้ Robo ที่ (4,6) ไม่มี Obstacle บัพไม่เกิด
  assert.deepEqual(control.robo, { row: 4, col: 6, facing: "RIGHT" });
  assert.equal(control.boostBuff, 0);
  assert.equal(control.lastMove.viruses.length, 0);
  // น็อตหลุด: ซ่อม Booster ใต้ (4,5) ได้บัพ +1 → Walk 1+1 → (4,7)
  assert.deepEqual(withBolt.robo, { row: 4, col: 7, facing: "RIGHT" });
  assert.equal(withBolt.boostBuff, 1);
  assert.equal(withBolt.lastMove.steps, 2);
  assert.equal(withBolt.lastMove.stepsTaken, 2);
  assert.equal(withBolt.lastMove.virusResult.typeId, "repair-yes");
  assert.deepEqual(
    withBolt.lastMove.viruses.map((v) => [
      v.typeId,
      v.effect,
      v.changed,
      v.ownerName,
    ]),
    [["loose-bolt", "reorder", true, "Player 1"]],
  );
  assert.equal(withBolt.placedObstacles[0].damagedTurns, 1); // Booster ชำรุดอีกครั้งหลังให้บัพ
  assert.deepEqual(types(withBolt.virusPlay.pending), []);
});

test("น็อตหลุดมีผลกับ Movement ใบเดียว: Player 3 ที่เล่นต่อ (แนบซ่อมเหมือนกัน) ได้ลำดับปกติ", () => {
  let g = playAs(
    makeGame({ placedObstacles: BOOSTER_UNDER }),
    0,
    "m0_0",
    "v0_0",
  );
  g = playAs(g, 1, "m1_0", "v1_1");
  const boosterBefore = g.placedObstacles[0].damagedTurns;
  g = playAs(g, 2, "m2_0", "v2_1"); // Player 3 แนบ ซ่อมได้ใช่ไหม? ใบหลัง (index 1 = repair-yes)
  assert.equal(g.lastMove.viruses.length, 0);
  assert.equal(g.placedObstacles[0].damagedTurns, boosterBefore);
});

test("น็อตหลุด + Virus ไม่มีผลทันที (ขาหัก) หรือไม่แนบอะไร: Movement เหมือนไม่มีน็อตหลุดทุกอย่าง แต่รายงาน reorder (changed: false)", () => {
  const setup = (bolt) => {
    let g = playAs(
      makeGame({
        placedObstacles: BOOSTER_UNDER,
        viruses: [
          ["loose-bolt", "broken-leg"],
          ["broken-leg", "backtrack"],
          ["broken-leg", "backtrack"],
        ],
      }),
      0,
      "m0_0",
      bolt ? "v0_0" : null,
    );
    return g;
  };
  for (const attach of [null, "v1_0"]) {
    const a = playAs(setup(true), 1, "m1_0", attach);
    const b = playAs(setup(false), 1, "m1_0", attach);
    assert.deepEqual(a.robo, b.robo);
    assert.deepEqual(a.placedObstacles, b.placedObstacles);
    assert.equal(a.boostBuff, b.boostBuff);
    assert.deepEqual(a.lastMove.steps, b.lastMove.steps);
    assert.deepEqual(
      a.lastMove.viruses.map((v) => [v.typeId, v.effect, v.changed]),
      [["loose-bolt", "reorder", false]],
    );
    assert.deepEqual(types(a.virusPlay.pending), types(b.virusPlay.pending));
  }
});

test("Virus กลุ่ม 3 ที่ถูกแอนตี้ไวรัสยกเลิก: น็อตหลุดไม่เปลี่ยนอะไร (Robo เดินแล้วค่อยไม่มีผล)", () => {
  let g = makeGame({ placedObstacles: BOOSTER_UNDER });
  g = playAs(g, 0, "m0_0", "v0_0");
  g = {
    ...g,
    virusPlay: { ...g.virusPlay, blockNext: { uid: "av", ownerIndex: 2 } },
  };
  g = playAs(g, 1, "m1_0", "v1_1");
  assert.deepEqual(g.robo, { row: 4, col: 6, facing: "RIGHT" });
  assert.equal(g.boostBuff, 0);
  assert.equal(g.lastMove.virusResult, null);
  assert.equal(g.lastMove.attached.cancelledBy[0].typeId, "anti-virus");
  assert.equal(g.lastMove.viruses[0].changed, false);
});

test("Virus ก่อนเดิน ใช้ทิศที่ Robo หันอยู่เป็นทิศก้าวเข้า: ซ่อม Spring ใต้ Robo ดีดถอย 2 ช่องสวนทิศหัน แล้ว Movement ค่อยเดินต่อ (หันขวาและหันลง)", () => {
  for (const [facing, start, spring, afterP1, expected] of [
    [
      "RIGHT",
      { row: 4, col: 4 },
      ob("S", "spring", 4, 5, 1),
      { row: 4, col: 5 },
      { row: 4, col: 4 },
    ], // ถอยซ้าย 2 → (4,3) แล้ว Walk ขวา 1 → (4,4)
    [
      "DOWN",
      { row: 3, col: 5 },
      ob("S", "spring", 4, 5, 1),
      { row: 4, col: 5 },
      { row: 3, col: 5 },
    ], // ถอยขึ้น 2 → (2,5) แล้ว Walk ลง 1 → (3,5)
  ]) {
    let g = makeGame({ robo: { ...start, facing }, placedObstacles: [spring] });
    g = playAs(g, 0, "m0_0", "v0_0");
    assert.deepEqual(g.robo, { ...afterP1, facing });
    g = playAs(g, 1, "m1_0", "v1_1");
    assert.deepEqual(g.robo, { ...expected, facing }, facing);
    assert.equal(g.lastMove.virusResult.effect.retreatSteps, 2);
    assert.equal(g.lastMove.stepsTaken, 1);
  }
});

test("Virus ทำให้ Crash ก่อนเดิน (Destroyer ที่ซ่อมใต้ Robo): Crash +1 บังคับจบรอบ ล้างบัพ แล้ว Movement ยังเดินต่อจาก Starting Point", () => {
  let g = makeGame({ placedObstacles: [ob("D", "destroyer", 4, 5, 1)] });
  g = playAs(g, 0, "m0_0", "v0_0");
  g = playAs(g, 1, "m1_0", "v1_1");
  assert.equal(g.crashCount, 1);
  assert.equal(g.roundForcedEnd, true);
  assert.equal(g.boostBuff, 0);
  assert.deepEqual(g.robo, { row: 4, col: 5, facing: "RIGHT" }); // กลับ Start (4,4) แล้ว Walk 1
  assert.equal(g.lastMove.stepsTaken, 1);
});

test("Virus ต้องเลือกปลายทาง Hole ก่อน: Movement รอ (ยังไม่เดิน) จบตาไม่ได้ / เลือกแล้ว Movement เดินจากตำแหน่งหลังวาร์ป", () => {
  const holes = [
    ob("H1", "hole", 4, 5, 1),
    ob("H2", "hole", 1, 1),
    ob("H3", "hole", 7, 7),
  ];
  let g = playAs(makeGame({ placedObstacles: holes }), 0, "m0_0", "v0_0");
  g = playAs(g, 1, "m1_0", "v1_1");
  assert.equal(g.pendingWarp.source, "virus");
  assert.deepEqual(g.pendingWarp.thenMovement.command, norm(cmd(1)));
  assert.deepEqual(
    g.pendingWarp.destinations.map((d) => d.uid),
    ["H2", "H3"],
  );
  assert.deepEqual(g.robo, { row: 4, col: 5, facing: "RIGHT" }); // ยังไม่เดิน
  assert.equal(g.lastMove.movementDeferred, true);
  assert.equal(g.lastMove.stepsTaken, 0);
  assert.equal(endTurnAction(g, { step: 1 }).ok, false);
  assert.equal(
    playCardAction(
      { ...g, cardPlayed: false, currentIndex: 2 },
      { cardUid: "m2_0" },
    ).ok,
    false,
  );
  const warp = chooseWarpAction(g, { destinationUid: "H2", randomFn: rng(0) });
  assert.equal(warp.ok, true);
  g = apply(g, warp.patch);
  assert.equal(g.pendingWarp, null);
  assert.deepEqual(g.robo, { row: 1, col: 2, facing: "RIGHT" }); // วาร์ปไป (1,1) แล้ว Walk 1
  assert.equal(g.lastMove.movementDeferred, false);
  assert.equal(g.lastMove.stepsTaken, 1);
  assert.equal(g.lastMove.virusResult.effect.pendingWarp, false);
  assert.equal(endTurnAction(g, { step: 1 }).ok, true);
});

test("หลังวาร์ปของ Virus Movement ไปลง Hole ที่ต้องเลือกอีกครั้ง: รอเลือกรอบสอง (เป็นของ Movement ไม่มี source) แล้วจบตาได้", () => {
  const holes = [
    ob("H1", "hole", 4, 5, 1),
    ob("H2", "hole", 1, 1),
    ob("H3", "hole", 7, 7),
    ob("H4", "hole", 1, 2),
  ];
  let g = playAs(makeGame({ placedObstacles: holes }), 0, "m0_0", "v0_0");
  g = playAs(g, 1, "m1_0", "v1_1");
  g = apply(
    g,
    chooseWarpAction(g, { destinationUid: "H2", randomFn: rng(0) }).patch,
  );
  assert.ok(g.pendingWarp);
  assert.equal(g.pendingWarp.source, undefined);
  assert.equal(g.lastMove.pendingWarp, true);
  assert.equal(endTurnAction(g, { step: 1 }).ok, false);
  g = apply(
    g,
    chooseWarpAction(g, { destinationUid: "H3", randomFn: rng(0) }).patch,
  );
  assert.equal(g.pendingWarp, null);
  assert.equal(endTurnAction(g, { step: 1 }).ok, true);
});

test("ไม่แก้ game เดิมเมื่อเล่น Virus → Movement และเมื่อเลือก Hole ที่รอ", () => {
  const holes = [
    ob("H1", "hole", 4, 5, 1),
    ob("H2", "hole", 1, 1),
    ob("H3", "hole", 7, 7),
  ];
  let g = playAs(makeGame({ placedObstacles: holes }), 0, "m0_0", "v0_0");
  const snapshot = JSON.stringify(g);
  const out = playCardAction(
    { ...g, currentIndex: 1, attachedVirusUid: "v1_1" },
    { cardUid: "m1_0", randomFn: rng(0) },
  );
  assert.equal(JSON.stringify(g), snapshot);
  g = apply({ ...g, currentIndex: 1, attachedVirusUid: "v1_1" }, out.patch);
  const s2 = JSON.stringify(g);
  chooseWarpAction(g, { destinationUid: "H3", randomFn: rng(0) });
  assert.equal(JSON.stringify(g), s2);
});

console.log("ส่วนที่ 3: ผ่านขั้น Program (วางคว่ำ → เปิดทีละคน) และข้ามรอบ");

function programGame(over = {}) {
  const g = makeGame(over);
  return {
    ...g,
    program: createProgram({
      firstPlayerIndex: g.firstPlayerIndex,
      playerCount: g.players.length,
      step: 1,
    }),
  };
}
const place = (g, cardUid, virusUid) => {
  const out = placeProgramAction(g, { cardUid, virusUid });
  assert.equal(out.ok, true, out.reason);
  return apply(g, out.patch);
};
const reveal = (g) => {
  const out = revealNextAction(g, { randomFn: rng(0) });
  assert.equal(out.ok, true, out.reason);
  return apply(g, out.patch);
};
const finish = (g) => {
  const out = finishRevealAction(g, { step: 1, randomFn: rng(0) });
  assert.equal(out.ok, true, out.reason);
  return apply(g, out.patch);
};

test("ผ่านขั้น Program: P1 วาง Walk+น็อตหลุด / P2 วาง Walk+ซ่อมได้ใช่ไหม? ผลเหมือนเล่นตรง (Robo บัพ น็อตหลุดหมด) และจบรอบปกติ", () => {
  let g = programGame({ placedObstacles: BOOSTER_UNDER });
  g = place(g, "m0_0", "v0_0");
  g = place(g, "m1_0", "v1_1");
  g = place(g, "m2_0", null);
  assert.equal(nextPlacer(g.program), null);
  g = reveal(g);
  g = finish(g);
  g = reveal(g);
  assert.deepEqual(g.robo, { row: 4, col: 7, facing: "RIGHT" });
  assert.equal(g.lastMove.viruses[0].effect, "reorder");
  assert.deepEqual(types(g.virusPlay.pending), []);
  g = finish(g);
  g = reveal(g);
  // P3 ยังมีบัพ 1: Walk เดิน 2 ช่อง (4,7)→ตกขอบกระดาน = Crash กลับ Starting Point ล้างบัพ (ผลจากบัพ ไม่เกี่ยวกับน็อตหลุดซึ่งหมดไปแล้ว)
  assert.equal(g.crashCount, 1);
  assert.deepEqual(g.robo, { row: 4, col: 4, facing: "RIGHT" });
  assert.equal(g.lastMove.viruses.length, 0);
  g = finish(g);
  assert.equal(g.program.placedCount, 0);
  assert.equal(g.boostBuff, 0);
});

test("น็อตหลุดของคนสุดท้ายของรอบค้างข้ามรอบ (เหมือน Virus กลุ่ม 1): Movement ใบแรกของรอบหน้าเป็นฝ่ายรับ / Crash กลางรอบล้างคิว", () => {
  let g = programGame();
  g = place(g, "m0_0", null);
  g = place(g, "m1_0", null);
  g = place(g, "m2_0", "v2_0"); // คนสุดท้ายแนบน็อตหลุด
  for (let k = 0; k < 3; k += 1) {
    g = reveal(g);
    g = finish(g);
  }
  assert.deepEqual(types(g.virusPlay.pending), ["loose-bolt"]); // ยังรออยู่ในรอบใหม่
  // รอบใหม่ Crash ก่อนจะถึงใบถัดไป → คิวถูกล้างตามกติกา M4.4c
  let h = programGame({ robo: { row: 4, col: 8, facing: "RIGHT" } });
  h = place(h, "m0_0", "v0_0");
  h = place(h, "m1_0", null);
  h = place(h, "m2_0", null);
  h = reveal(h); // P1 ตกแมพ น็อตหลุดของ P1 เข้าคิวแล้วถูกล้างตอนจบรอบ
  assert.equal(h.crashCount, 1);
  h = finish(h);
  assert.deepEqual(h.virusPlay.pending, []);
});

console.log("ส่วนที่ 4: สุ่มหลายเกม");

test("สุ่ม 400 เกม × 5 รอบ (2-6 คน Virus ทุกชนิดที่แนบได้ รวมน็อตหลุด + Obstacle สุ่ม): การ์ดไม่หาย / เมื่อ virusFirst + มี Virus ทำงานทันทีรายงาน reorder changed ตรงกับความจริง / ไม่ค้าง", () => {
  const cardTypes = [
    "walk",
    "walk",
    "walk-plus",
    "walk-plus-plus",
    "turn-left",
    "turn-right-plus",
    "turn-around",
    "turn-left-plus-plus",
  ];
  const virusPool = [
    ...ATTACHABLE_VIRUS_IDS,
    "repair-yes",
    "repair-sure",
    "repair-why",
    "genius",
    "virus-spreader",
    "virus-dealer",
    "loose-bolt",
    "loose-bolt",
    "i-take",
  ];
  const obstacleIds = Object.keys(OBSTACLE_TYPES).filter((id) => id !== "wall");
  const seen = {
    reorder: 0,
    reorderChanged: 0,
    holeFirst: 0,
    crashFirst: 0,
    warpThenMove: 0,
    plays: 0,
  };
  for (let seed = 1; seed <= 400; seed += 1) {
    const r = makeRng(seed);
    const pick = (list) => list[Math.floor(r() * list.length)];
    const playerCount = 2 + (seed % 5);
    const obstacles = Array.from({ length: 6 }, (_, i) =>
      ob(
        `O${i}`,
        pick(obstacleIds),
        1 + Math.floor(r() * 7),
        1 + Math.floor(r() * 7),
        r() < 0.5 ? 1 : 0,
      ),
    );
    let g = programGame({
      playerCount,
      placedObstacles: obstacles,
      robo: { row: 4, col: 4, facing: pick(["UP", "DOWN", "LEFT", "RIGHT"]) },
      hands: Array.from({ length: playerCount }, () =>
        Array.from({ length: 4 }, () => pick(cardTypes)),
      ),
      viruses: Array.from({ length: playerCount }, () => [
        pick(virusPool),
        pick(virusPool),
      ]),
    });
    g.cardState.drawPile = Array.from({ length: 30 }, (_, i) => ({
      uid: `d${i}`,
      typeId: pick(cardTypes),
    }));
    g.virusState.drawPile = Array.from({ length: 24 }, (_, i) => ({
      uid: `vd${i}`,
      typeId: pick(virusPool),
    }));
    const startCards = total(g.cardState);
    const startViruses = total(g.virusState);
    for (let round = 0; round < 5; round += 1) {
      while (nextPlacer(g.program) !== null) {
        const who = nextPlacer(g.program);
        const hand = g.cardState.hands[who];
        const attachable = g.virusState.hands[who].filter((c) =>
          isAttachableVirus(c.typeId),
        );
        const virus =
          r() < 0.7 && attachable.length > 0 ? pick(attachable) : null;
        g = place(
          g,
          hand.length ? pick(hand).uid : undefined,
          hand.length && virus ? virus.uid : undefined,
        );
      }
      for (let k = 0; k < playerCount; k += 1) {
        const pendingBefore = g.virusPlay.pending.map((x) => x.typeId);
        const attachedType = (() => {
          const slot = g.program.slots[g.program.revealedCount];
          return slot.virus ? slot.virus.typeId : null;
        })();
        const hadCancelOrBlock =
          Boolean(g.virusPlay.blockNext || g.virusPlay.blockTurn) ||
          pendingBefore.includes("mega-virus-plus");
        g = reveal(g);
        seen.plays += 1;
        if (pendingBefore.includes("loose-bolt")) {
          seen.reorder += 1;
          const entry = g.lastMove?.viruses?.find(
            (v) => v.typeId === "loose-bolt",
          );
          if (g.lastMove) {
            assert.ok(entry, "ต้องรายงานน็อตหลุดที่ทำงาน");
            assert.equal(entry.effect, "reorder");
            const immediateType = [
              "repair-yes",
              "repair-sure",
              "repair-why",
              "genius",
              "virus-spreader",
              "virus-dealer",
            ].includes(attachedType);
            const expectChanged = immediateType && !hadCancelOrBlock;
            assert.equal(
              entry.changed,
              expectChanged,
              `seed ${seed}: changed ผิด (attached=${attachedType})`,
            );
            if (entry.changed) seen.reorderChanged += 1;
            if (g.pendingWarp?.thenMovement) seen.holeFirst += 1;
          }
        }
        while (g.pendingWarp) {
          if (g.pendingWarp.thenMovement) seen.warpThenMove += 1;
          const dest = pick(g.pendingWarp.destinations);
          const out = chooseWarpAction(g, {
            destinationUid: dest.uid,
            randomFn: r,
          });
          assert.equal(out.ok, true);
          g = apply(g, out.patch);
        }
        assert.equal(g.lastMove?.movementDeferred ?? false, false);
        const f = finishRevealAction(g, { step: 1, randomFn: r });
        assert.equal(f.ok, true, f.reason);
        g = apply(g, f.patch);
        assert.equal(
          total(g.cardState) + programCards(g.program).movement.length,
          startCards,
        );
        assert.equal(
          total(g.virusState) + programCards(g.program).virus.length,
          startViruses,
        );
        assert.ok(
          g.robo.row >= 0 &&
            g.robo.row < 9 &&
            g.robo.col >= 0 &&
            g.robo.col < 9,
        );
        if (f.decision.roundEnds) break;
      }
      assert.equal(g.program.placedCount, 0);
    }
  }
  for (const key of ["reorder", "reorderChanged"])
    assert.ok(seen[key] >= 10, `เหตุการณ์ ${key} น้อยเกินไป (${seen[key]})`);
  console.log(
    `    ครอบคลุม: เล่น ${seen.plays} ใบ | มีน็อตหลุดในคิว ${seen.reorder} (ลำดับเปลี่ยนจริง ${seen.reorderChanged}) | รอ Hole ก่อนเดิน ${seen.warpThenMove}`,
  );
});

test("สุ่ม 600 สถานการณ์ Hole ก่อนเดิน: ซ่อม Hole ชำรุดใต้ Robo ด้วยซ่อมได้ใช่ไหม? ต่อจากน็อตหลุด → เลือกปลายทางทุกแบบ → Movement เดินเสมอ ไม่ค้าง การ์ดครบ Robo ในกระดาน", () => {
  const seen = { deferred: 0, secondWarp: 0, crashed: 0 };
  for (let seed = 1; seed <= 600; seed += 1) {
    const r = makeRng(seed * 7919);
    const pick = (list) => list[Math.floor(r() * list.length)];
    const rr = 1 + Math.floor(r() * 7);
    const cc = 1 + Math.floor(r() * 5); // เผื่อให้ P1 เดินไป 1 ช่อง (ขวา) ได้ก่อน
    const holes = [ob("H0", "hole", rr, cc + 1, 1)];
    const others = 1 + Math.floor(r() * 3);
    for (let i = 0; i < others; i += 1)
      holes.push(
        ob(`H${i + 1}`, "hole", Math.floor(r() * 9), Math.floor(r() * 9)),
      );
    const unique = holes.filter(
      (h, i) =>
        holes.findIndex((x) => x.row === h.row && x.col === h.col) === i,
    );
    let g = makeGame({
      robo: { row: rr, col: cc, facing: "RIGHT" },
      placedObstacles: unique,
      hands: [
        ["walk"],
        [pick(["walk", "walk-plus", "turn-left", "walk-plus-plus"])],
        ["walk"],
      ],
      viruses: [["loose-bolt"], ["repair-yes"], ["broken-leg"]],
    });
    const startCards = total(g.cardState);
    const startViruses = total(g.virusState);
    g = playAs(g, 0, "m0_0", "v0_0");
    if (g.crashCount > 0 || g.roboOutside) continue;
    g = playAs(g, 1, "m1_0", "v1_0");
    let guard = 0;
    while (g.pendingWarp) {
      guard += 1;
      assert.ok(guard < 6, "เลือก Hole วนไม่จบ");
      if (g.pendingWarp.thenMovement) seen.deferred += 1;
      else if (guard > 1) seen.secondWarp += 1;
      assert.equal(endTurnAction(g, { step: 1 }).ok, false);
      const dest = pick(g.pendingWarp.destinations);
      const out = chooseWarpAction(g, {
        destinationUid: dest.uid,
        randomFn: r,
      });
      assert.equal(out.ok, true);
      g = apply(g, out.patch);
    }
    assert.equal(g.lastMove.movementDeferred ?? false, false);
    assert.equal(endTurnAction(g, { step: 1 }).ok, true);
    assert.equal(total(g.cardState), startCards);
    assert.equal(total(g.virusState), startViruses);
    assert.ok(
      g.robo.row >= 0 && g.robo.row < 9 && g.robo.col >= 0 && g.robo.col < 9,
    );
    if (g.crashCount > 0) seen.crashed += 1;
  }
  assert.ok(
    seen.deferred >= 50,
    `Hole ก่อนเดินเกิดน้อยเกินไป (${seen.deferred})`,
  );
  console.log(
    `    ครอบคลุม: รอ Hole ก่อนเดิน ${seen.deferred} | Movement ไปลง Hole ที่ต้องเลือกอีกรอบ ${seen.secondWarp} | Crash ${seen.crashed}`,
  );
});

console.log(
  `\nผ่านทั้งหมด ${passed} รายการ${process.exitCode ? " (มีรายการที่ไม่ผ่าน)" : ""}`,
);
