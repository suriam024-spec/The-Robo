// tests/virusObstacle.mjs — ทดสอบ M4.3 กลุ่ม 3: Virus WITH "ซ่อม / ทำให้ชำรุด Obstacle"
// (รันด้วย: node tests/virusObstacle.mjs)
// กติกา (OWNER ตัดสิน กลุ่ม 3 Q1–Q5): ดูหัวไฟล์ src/game/viruses/obstacleVirus.js
//   · ผลเกิดทันทีหลัง Movement ของผู้ใช้ ที่ตำแหน่งสุดท้ายของ Robo (ยังถูกแอนตี้ไวรัส/โคตรไวรัส+ ยกเลิกได้)
//   · "ที่ Robo ลง" = ช่อง Robo ยืน / "รอบ Robo" = 8 ช่องรอบตัว / ซ่อมเฉพาะตัวที่ชำรุด / ทำให้ชำรุดไม่กระทบชนิดที่ไม่มีระบบชำรุด (Wall)
//   · ตัวกระจายไวรัส!/ตัวการแจกไวรัส!: ตัวนับ = max(เดิม,1) / ซ่อมได้แน่นอน!/อัจฉริยะ!: ตัวนับ = min(เดิม,1) (เฉพาะตัวที่ชำรุด)
//   · ซ่อมได้ใช่ไหม? (ตัวใต้ Robo): คืนสภาพเต็มแล้วทำงานเหมือน Robo เพิ่งก้าวลง (ทิศ = ทิศเคลื่อนที่ของ Movement) / ซ่อมทำไมเนี่ย!! (รอบ Robo): คืนสภาพเต็ม ทำงานทันทีเฉพาะ Magnet
// ส่วนที่ 2-3: "ผู้ตรวจอิสระ" เขียนกติกาแยกจากโค้ดเกม (เทียบตัวนับด้วยการสแกนระยะ + กติกาของ Obstacle แต่ละชนิดที่เขียนซ้ำเอง)
// ไฟล์นี้ไม่แตะไฟล์ทดสอบที่ล็อก

import assert from "node:assert/strict";
import {
  FACINGS,
  MOVEMENT_COMMANDS,
  applyMovementCommand,
  finishHoleWarp,
} from "../src/game/movement/movement.js";
import { createVirusState, playWithVirus } from "../src/game/viruses/virusPlay.js";
import {
  OBSTACLE_VIRUS_IDS,
  applyObstacleVirus,
  getAroundCells,
  isObstacleVirus,
} from "../src/game/viruses/obstacleVirus.js";
import {
  applyDamageUids,
  resolveDeferredVirus,
  resolvePlay,
} from "../src/game/turn/playResolution.js";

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

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

const ob = (typeId, row, col, damagedTurns = 0) => ({
  uid: `${typeId}-${row}-${col}`,
  typeId,
  row,
  col,
  ownerIndex: 0,
  damagedTurns,
});
const R = (row, col, facing = "RIGHT") => ({ row, col, facing });
const apply = (typeId, robo, obstacles, travel = "RIGHT", boardSize = 9) =>
  applyObstacleVirus({ typeId, robo, obstacles, boardSize, travel });
const counters = (result) =>
  Object.fromEntries(result.obstacles.map((o) => [o.uid, o.damagedTurns]));
const at = (robo) => [robo.row, robo.col, robo.facing];
const OPPOSITE = { UP: "DOWN", DOWN: "UP", LEFT: "RIGHT", RIGHT: "LEFT" };
const DELTA = { UP: [-1, 0], RIGHT: [0, 1], DOWN: [1, 0], LEFT: [0, -1] };

console.log("ส่วนที่ 1: ทดสอบกรณีเฉพาะ");

test("ค่าคงที่: Virus 6 ใบของกลุ่ม 3 / isObstacleVirus / ใบอื่น (กลุ่ม 1-2, HACK, น็อตหลุด) ไม่ใช่", () => {
  assert.deepEqual(OBSTACLE_VIRUS_IDS, ["repair-yes", "repair-sure", "repair-why", "genius", "virus-spreader", "virus-dealer"]);
  for (const id of OBSTACLE_VIRUS_IDS) assert.equal(isObstacleVirus(id), true, id);
  for (const id of ["broken-leg", "jump", "mega-virus", "anti-virus", "loose-bolt", "i-take", "", undefined]) {
    assert.equal(isObstacleVirus(id), false, String(id));
  }
  assert.throws(() => apply("jump", R(4, 4), []));
});

test("getAroundCells: 8 ช่องรอบ เรียงบนซ้าย→ล่างขวา ไม่รวมช่องตัวเอง / ชิดขอบเหลือน้อยลง / มุมเหลือ 3", () => {
  assert.deepEqual(getAroundCells(4, 4, 9), [
    { row: 3, col: 3 }, { row: 3, col: 4 }, { row: 3, col: 5 },
    { row: 4, col: 3 }, { row: 4, col: 5 },
    { row: 5, col: 3 }, { row: 5, col: 4 }, { row: 5, col: 5 },
  ]);
  assert.equal(getAroundCells(0, 4, 9).length, 5);
  assert.deepEqual(getAroundCells(0, 0, 9), [{ row: 0, col: 1 }, { row: 1, col: 0 }, { row: 1, col: 1 }]);
  assert.equal(getAroundCells(8, 8, 9).length, 3);
});

test("ตัวกระจายไวรัส! (ตัวใต้ Robo): ตัวนับ max(เดิม,1) — 0→1 / Destroyer 3 คงเดิม / Wall และช่องว่างไม่มีเป้าหมาย / ตัวรอบ Robo ไม่โดน", () => {
  const board = [ob("scrap", 4, 4, 0), ob("oil", 4, 5, 0), ob("destroyer", 3, 3, 3)];
  const r = apply("virus-spreader", R(4, 4), board);
  assert.deepEqual(counters(r), { "scrap-4-4": 1, "oil-4-5": 0, "destroyer-3-3": 3 });
  assert.deepEqual(r.changes, [{ uid: "scrap-4-4", typeId: "scrap", row: 4, col: 4, before: 0, after: 1, kind: "damage" }]);
  assert.equal(r.immediate, null);
  assert.deepEqual(at(r.robo), [4, 4, "RIGHT"]);

  const keep = apply("virus-spreader", R(4, 4), [ob("destroyer", 4, 4, 3)]);
  assert.deepEqual(counters(keep), { "destroyer-4-4": 3 }); assert.deepEqual(keep.changes, []); assert.equal(keep.targets.length, 1);
  const spring = apply("virus-spreader", R(4, 4), [ob("spring", 4, 4, 2)]);
  assert.equal(spring.obstacles[0].damagedTurns, 2);
  assert.deepEqual(apply("virus-spreader", R(4, 4), [ob("wall", 4, 4)]).targets, []);
  assert.deepEqual(apply("virus-spreader", R(4, 4), []).changes, []);
  assert.equal(apply("virus-spreader", R(4, 4), [ob("magnet", 4, 4)]).obstacles[0].damagedTurns, 1);
  assert.equal(apply("virus-spreader", R(4, 4), [ob("hole", 4, 4)]).obstacles[0].damagedTurns, 1);
});

test("ตัวการแจกไวรัส! (8 ช่องรอบ Robo): ทุกชนิดที่ชำรุดได้ในช่องรอบ → ≥1 / Wall ข้าม / ช่องไกลและช่องใต้ Robo ไม่โดน", () => {
  const board = [
    ob("scrap", 3, 3), ob("oil", 3, 5), ob("hole", 5, 4), ob("wall", 4, 5), ob("destroyer", 5, 5, 3),
    ob("magnet", 4, 4), ob("scrap", 2, 4), ob("spring", 4, 3, 2),
  ];
  const r = apply("virus-dealer", R(4, 4), board);
  assert.deepEqual(counters(r), {
    "scrap-3-3": 1, "oil-3-5": 1, "hole-5-4": 1, "wall-4-5": 0, "destroyer-5-5": 3,
    "magnet-4-4": 0, "scrap-2-4": 0, "spring-4-3": 2,
  });
  assert.deepEqual(r.changes.map((c) => c.uid), ["scrap-3-3", "oil-3-5", "hole-5-4"]);
  assert.equal(r.targets.length, 5); // scrap, oil, hole, destroyer, spring (Wall ไม่มีระบบชำรุด / Magnet อยู่ใต้ Robo / scrap ที่ห่าง 2 ช่องไม่ใช่รอบ)
});

test("ตัวการแจกไวรัส!: Robo ชิดมุม/ขอบ ใช้ได้เฉพาะช่องที่อยู่ในกระดาน", () => {
  const board = [ob("scrap", 0, 1), ob("scrap", 1, 0), ob("scrap", 1, 1), ob("scrap", 2, 2)];
  const r = apply("virus-dealer", R(0, 0), board);
  assert.deepEqual(counters(r), { "scrap-0-1": 1, "scrap-1-0": 1, "scrap-1-1": 1, "scrap-2-2": 0 });
});

test("ซ่อมได้แน่นอน! (ตัวใต้ Robo): เฉพาะตัวที่ชำรุด ตัวนับ min(เดิม,1) — Destroyer 3→1 / Scrap 1 คงเดิม / ตัวที่ไม่ชำรุดไม่ใช่เป้าหมาย / ไม่ทำงานทันที", () => {
  const a = apply("repair-sure", R(4, 4), [ob("destroyer", 4, 4, 3)]);
  assert.equal(a.obstacles[0].damagedTurns, 1);
  assert.deepEqual(a.changes, [{ uid: "destroyer-4-4", typeId: "destroyer", row: 4, col: 4, before: 3, after: 1, kind: "repair" }]);
  assert.equal(a.immediate, null); assert.deepEqual(at(a.robo), [4, 4, "RIGHT"]); assert.equal(a.crashes, 0);
  const b = apply("repair-sure", R(4, 4), [ob("scrap", 4, 4, 1)]);
  assert.equal(b.obstacles[0].damagedTurns, 1); assert.deepEqual(b.changes, []); assert.equal(b.targets.length, 1);
  const c = apply("repair-sure", R(4, 4), [ob("scrap", 4, 4, 0)]);
  assert.deepEqual(c.targets, []); assert.deepEqual(c.changes, []);
  assert.equal(apply("repair-sure", R(4, 4), [ob("spring", 4, 4, 2)]).obstacles[0].damagedTurns, 1);
});

test("อัจฉริยะ! (8 ช่องรอบ Robo): ตัวที่ชำรุดเหลือ min(เดิม,1) ไม่ทำงานทันที / ตัวใต้ Robo ไม่โดน", () => {
  const board = [ob("destroyer", 3, 3, 3), ob("spring", 3, 4, 2), ob("scrap", 3, 5, 1), ob("oil", 4, 3, 0), ob("magnet", 4, 4, 1), ob("hole", 5, 5, 1)];
  const r = apply("genius", R(4, 4), board);
  assert.deepEqual(counters(r), { "destroyer-3-3": 1, "spring-3-4": 1, "scrap-3-5": 1, "oil-4-3": 0, "magnet-4-4": 1, "hole-5-5": 1 });
  assert.deepEqual(r.changes.map((c) => [c.uid, c.before, c.after]), [["destroyer-3-3", 3, 1], ["spring-3-4", 2, 1]]);
  assert.equal(r.immediate, null); assert.deepEqual(at(r.robo), [4, 4, "RIGHT"]);
});

test("ซ่อมทำไมเนี่ย!! (ไม่มี Magnet): คืนสภาพเต็มทุกตัวที่ชำรุดรอบ Robo แต่ไม่ทำงานทันที (Robo อยู่ที่เดิม)", () => {
  const board = [ob("oil", 3, 4, 1), ob("destroyer", 5, 5, 3), ob("hole", 4, 3, 1), ob("scrap", 3, 3, 0), ob("spring", 4, 4, 2)];
  const r = apply("repair-why", R(4, 4), board);
  assert.deepEqual(counters(r), { "oil-3-4": 0, "destroyer-5-5": 0, "hole-4-3": 0, "scrap-3-3": 0, "spring-4-4": 2 });
  assert.equal(r.immediate, null); assert.deepEqual(at(r.robo), [4, 4, "RIGHT"]); assert.equal(r.crashes, 0);
});

test("ซ่อมทำไมเนี่ย!! + Magnet รอบ Robo ที่ถูกซ่อม: Robo ถูกดึงไปลงบน Magnet ทิศคงเดิม Magnet ชำรุดอีก / 2 อันพร้อมกัน → เสมอ อยู่กับที่ ชำรุดทั้งคู่", () => {
  const one = apply("repair-why", R(4, 4, "UP"), [ob("magnet", 3, 5, 1)]);
  assert.deepEqual(at(one.robo), [3, 5, "UP"]);
  assert.deepEqual(counters(one), { "magnet-3-5": 1 });
  assert.equal(one.immediate.kind, "settle"); assert.equal(one.immediate.engine.magnetEvents[0].effect, "pull");
  assert.deepEqual(one.changes.map((c) => [c.before, c.after]), [[1, 0]]);
  const tie = apply("repair-why", R(4, 4), [ob("magnet", 3, 3, 1), ob("magnet", 5, 5, 2)]);
  assert.deepEqual(at(tie.robo), [4, 4, "RIGHT"]);
  assert.deepEqual(counters(tie), { "magnet-3-3": 1, "magnet-5-5": 1 });
  // Magnet ที่ไม่ชำรุดอยู่รอบ Robo ไม่ใช่เป้าหมาย: ไม่ทำงานจากการ์ดนี้ (ปกติ Robo ถูกดึงไปแล้วตั้งแต่ Movement)
  const active = apply("repair-why", R(4, 4), [ob("magnet", 3, 5, 0)]);
  assert.equal(active.immediate, null); assert.deepEqual(at(active.robo), [4, 4, "RIGHT"]);
  // ซ่อมสำเร็จแล้ว Magnet ที่ชำรุดแต่อยู่ไกลเกิน 1 ช่อง ไม่ใช่เป้าหมาย
  const far = apply("repair-why", R(4, 4), [ob("magnet", 2, 4, 1)]);
  assert.deepEqual(far.targets, []); assert.equal(far.immediate, null);
});

test("ซ่อมได้ใช่ไหม? + Scrap: คืนสภาพแล้วก้าวลงใหม่ → หยุด ชำรุดอีก 1 Robo อยู่ที่เดิม ไม่นับ Crash", () => {
  const r = apply("repair-yes", R(4, 4), [ob("scrap", 4, 4, 1)]);
  assert.deepEqual(at(r.robo), [4, 4, "RIGHT"]); assert.equal(r.obstacles[0].damagedTurns, 1); assert.equal(r.crashes, 0);
  assert.deepEqual(r.changes.map((c) => [c.before, c.after]), [[1, 0]]);
  assert.equal(r.immediate.kind, "enter"); assert.equal(r.immediate.engine.stoppedBy, "scrap");
});

test("ซ่อมได้ใช่ไหม? + Destroyer: Robo พัง กลับ Starting Point คงทิศ Crash +1 Destroyer ชำรุด 3", () => {
  const r = apply("repair-yes", R(6, 6, "DOWN"), [ob("destroyer", 6, 6, 2)], "DOWN");
  assert.deepEqual(at(r.robo), [4, 4, "DOWN"]); assert.equal(r.crashes, 1); assert.equal(r.obstacles[0].damagedTurns, 3);
});

test("ซ่อมได้ใช่ไหม? + Oil: เดินเพิ่ม 1 ก้าวตามทิศ travel (ทิศหันไม่เปลี่ยน) / ชนขอบ → ตกแมพ / ติด Wall → อยู่ที่เดิม", () => {
  const a = apply("repair-yes", R(4, 4, "UP"), [ob("oil", 4, 4, 1)], "LEFT");
  assert.deepEqual(at(a.robo), [4, 3, "UP"]); assert.equal(a.obstacles[0].damagedTurns, 1); assert.equal(a.crashes, 0);
  const b = apply("repair-yes", R(4, 8), [ob("oil", 4, 8, 1)], "RIGHT");
  assert.equal(b.crashes, 1); assert.deepEqual(at(b.robo), [4, 4, "RIGHT"]);
  const c = apply("repair-yes", R(4, 4), [ob("oil", 4, 4, 1), ob("wall", 4, 5)], "RIGHT");
  assert.deepEqual(at(c.robo), [4, 4, "RIGHT"]); assert.equal(c.obstacles[0].damagedTurns, 1);
  const d = apply("repair-yes", R(4, 4), [ob("oil", 4, 4, 1), ob("scrap", 4, 5)], "RIGHT"); // ก้าวเพิ่มเป็นก้าวปกติ: เจอ Scrap หยุดบน Scrap
  assert.deepEqual(at(d.robo), [4, 5, "RIGHT"]); assert.equal(d.obstacles.find((o) => o.typeId === "scrap").damagedTurns, 1);
});

test("ซ่อมได้ใช่ไหม? + Spring: ถอย 2 ช่องตรงข้ามทิศ travel ทิศหันคงเดิม Spring ชำรุด 2 / ต่อเป็นทอดตามกติกา (2,1,0) / ตกแมพ", () => {
  const a = apply("repair-yes", R(4, 4), [ob("spring", 4, 4, 2)], "RIGHT");
  assert.deepEqual(at(a.robo), [4, 2, "RIGHT"]); assert.equal(a.obstacles[0].damagedTurns, 2); assert.equal(a.immediate.engine.bounces.length, 1);
  const b = apply("repair-yes", R(4, 4, "RIGHT"), [ob("spring", 4, 4, 1)], "DOWN"); // เข้ามาจากบน → ถอยขึ้น 2 ช่อง ทิศหันยัง RIGHT
  assert.deepEqual(at(b.robo), [2, 4, "RIGHT"]);
  const chain = apply("repair-yes", R(4, 4), [ob("spring", 4, 4, 1), ob("spring", 4, 2)], "RIGHT"); // ถอย 2 ไปลงบน Spring อีกอัน → ดีดกลับ 1
  assert.deepEqual(at(chain.robo), [4, 3, "RIGHT"]); assert.equal(chain.immediate.engine.bounces.length, 2);
  const edge = apply("repair-yes", R(4, 1), [ob("spring", 4, 1, 1)], "RIGHT"); // ถอยไปทางซ้าย 2 ช่อง: col -1 นอกกระดาน
  assert.equal(edge.crashes, 1); assert.deepEqual(at(edge.robo), [4, 4, "RIGHT"]);
});

test("ซ่อมได้ใช่ไหม? + Hole: 0 ปลายทาง → กลับ Start + Hole ต้นทางชำรุด / 1 ปลายทาง → วาร์ปคงทิศ ปลายทางชำรุด ต้นทางไม่ชำรุด / 2 ปลายทางขึ้นไป → รอเลือก", () => {
  const zero = apply("repair-yes", R(6, 6, "LEFT"), [ob("hole", 6, 6, 1)], "LEFT");
  assert.deepEqual(at(zero.robo), [4, 4, "LEFT"]); assert.equal(zero.obstacles[0].damagedTurns, 1); assert.equal(zero.crashes, 0);
  const one = apply("repair-yes", R(6, 6, "LEFT"), [ob("hole", 6, 6, 1), ob("hole", 1, 2)], "LEFT");
  assert.deepEqual(at(one.robo), [1, 2, "LEFT"]);
  assert.deepEqual(counters(one), { "hole-6-6": 0, "hole-1-2": 1 });
  const two = apply("repair-yes", R(6, 6, "LEFT"), [ob("hole", 6, 6, 1), ob("hole", 1, 2), ob("hole", 0, 7)], "LEFT");
  assert.ok(two.pendingWarp); assert.deepEqual(two.pendingWarp.destinations.map((d) => d.uid), ["hole-1-2", "hole-0-7"]);
  assert.deepEqual(at(two.robo), [6, 6, "LEFT"]);
  // Hole ที่ชำรุดอยู่ไม่นับเป็นปลายทาง
  const skip = apply("repair-yes", R(6, 6), [ob("hole", 6, 6, 1), ob("hole", 1, 2, 2), ob("hole", 0, 7)], "RIGHT");
  assert.deepEqual(at(skip.robo), [0, 7, "RIGHT"]);
});

test("ซ่อมได้ใช่ไหม? + Magnet ใต้ Robo: ยกเลิก (ชำรุดอีก) Robo อยู่ที่เดิม / ถ้ามี Magnet อื่นครอบอยู่ → ยกเลิกก่อน แล้วอีกอันดึง", () => {
  const a = apply("repair-yes", R(4, 4), [ob("magnet", 4, 4, 1)]);
  assert.deepEqual(at(a.robo), [4, 4, "RIGHT"]); assert.equal(a.obstacles[0].damagedTurns, 1);
  assert.equal(a.immediate.engine.magnetEvents[0].effect, "cancel");
  const b = apply("repair-yes", R(4, 4), [ob("magnet", 4, 4, 1), ob("magnet", 3, 5, 0)]);
  assert.deepEqual(at(b.robo), [3, 5, "RIGHT"]);
  assert.deepEqual(counters(b), { "magnet-4-4": 1, "magnet-3-5": 1 });
});

test("ซ่อมได้ใช่ไหม?: ไม่มีผลเมื่อไม่มี Obstacle ใต้ Robo / ใต้ Robo ไม่ชำรุด / Wall (ไม่ถือว่าซ่อมได้) / ตัวรอบ Robo ไม่ถูกซ่อมโดยใบนี้", () => {
  for (const board of [[], [ob("scrap", 4, 4, 0)], [ob("wall", 4, 4)], [ob("scrap", 3, 3, 2)]]) {
    const r = apply("repair-yes", R(4, 4), board);
    assert.equal(r.immediate, null); assert.deepEqual(at(r.robo), [4, 4, "RIGHT"]); assert.deepEqual(r.changes, []);
    assert.deepEqual(counters(r), Object.fromEntries(board.map((o) => [o.uid, o.damagedTurns])));
  }
});

test("travel ไม่ถูกต้อง → throw เฉพาะตอนต้องใช้ (ซ่อมได้ใช่ไหม? ที่ซ่อมจริง) ใบอื่นไม่ใช้ travel / ไม่แก้ค่าที่ส่งเข้ามา (ล็อกทั้งก้อน)", () => {
  assert.throws(() => apply("repair-yes", R(4, 4), [ob("scrap", 4, 4, 1)], "NORTH"));
  assert.doesNotThrow(() => apply("repair-sure", R(4, 4), [ob("scrap", 4, 4, 1)], "NORTH"));
  const board = deepFreeze([ob("scrap", 4, 4, 1), ob("oil", 3, 3, 2), ob("magnet", 5, 5, 1)]);
  const robo = deepFreeze(R(4, 4));
  for (const id of OBSTACLE_VIRUS_IDS) {
    const r = apply(id, robo, board);
    assert.notEqual(r.obstacles, board);
    assert.equal(board[0].damagedTurns, 1);
  }
});

// ---------------------------------------------------------------------------
// ส่วนที่ 2: ผู้ตรวจอิสระ — ตัวนับชำรุดและเป้าหมาย (เขียนกติกาแยก ใช้การสแกนระยะแทน getAroundCells)
// ---------------------------------------------------------------------------
console.log("\nส่วนที่ 2: ผู้ตรวจอิสระ — ตัวนับชำรุดและเป้าหมายของ Virus ทั้ง 6 ใบ (กรณีสุ่ม 40,000)");

const TYPES_ALL = ["wall", "hole", "scrap", "oil", "destroyer", "spring", "magnet"];
const CAN_DAMAGE = { hole: true, scrap: true, oil: true, destroyer: true, spring: true, magnet: true, wall: false };

function randomBoard(rng, size, density = 0.3) {
  const center = (size - 1) / 2;
  const list = [];
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (Math.abs(row - center) <= 1 && Math.abs(col - center) <= 1) continue; // Locked Zone วางไม่ได้
      if (rng() < density / 3) {
        list.push(ob(TYPES_ALL[Math.floor(rng() * TYPES_ALL.length)], row, col, rng() < 0.5 ? Math.floor(rng() * 4) : 0));
      }
    }
  }
  return list;
}

test("ตัวนับ/เป้าหมาย ตรงกับผู้ตรวจ: ทุกใบ x กระดานสุ่ม x ตำแหน่ง Robo สุ่ม (ใบที่ไม่ทำงานทันทีเทียบตัวนับสุดท้ายทั้งกระดาน)", () => {
  const rng = makeRng(430501);
  const seen = { cases: 0, changed: 0, targetsUnder: 0, targetsAround: 0, damage: 0, repair: 0, immediateEnter: 0, immediateSettle: 0, onBoardEdge: 0 };
  for (let i = 0; i < 40000; i += 1) {
    const size = [9, 11, 13][Math.floor(rng() * 3)];
    const board = randomBoard(rng, size, 0.9);
    const robo = { row: Math.floor(rng() * size), col: Math.floor(rng() * size), facing: FACINGS[Math.floor(rng() * 4)] };
    // วาง Obstacle ใต้ Robo บ้าง (Robo ลงบนช่องที่มี Obstacle ได้)
    if (rng() < 0.6 && !board.some((o) => o.row === robo.row && o.col === robo.col)) {
      board.push(ob(TYPES_ALL[Math.floor(rng() * TYPES_ALL.length)], robo.row, robo.col, rng() < 0.6 ? 1 + Math.floor(rng() * 3) : 0));
    }
    const typeId = OBSTACLE_VIRUS_IDS[Math.floor(rng() * 6)];
    const travel = FACINGS[Math.floor(rng() * 4)];
    const r = apply(typeId, robo, board, travel, size);

    // ผู้ตรวจ: เป้าหมาย = ช่องใต้ Robo (ระยะ 0) หรือช่องที่ห่าง 1 ช่องแบบ Chebyshev (ระยะ 1)
    const scope = typeId === "repair-yes" || typeId === "repair-sure" || typeId === "virus-spreader" ? "under" : "around";
    const inScope = (o) => {
      const dist = Math.max(Math.abs(o.row - robo.row), Math.abs(o.col - robo.col));
      return scope === "under" ? dist === 0 : dist === 1;
    };
    const mode = typeId.startsWith("virus") ? "damage" : "repair";
    const now = typeId === "repair-yes" || typeId === "repair-why";
    const expectedTargets = board.filter((o) => inScope(o) && CAN_DAMAGE[o.typeId] && (mode === "damage" || (o.damagedTurns ?? 0) > 0));
    assert.deepEqual(
      r.targets.map((t) => t.uid).sort(),
      expectedTargets.map((o) => o.uid).sort(),
      `เป้าหมาย กรณี ${i}`,
    );
    const expectedAfter = new Map();
    for (const o of expectedTargets) {
      const cur = o.damagedTurns ?? 0;
      expectedAfter.set(o.uid, mode === "damage" ? Math.max(cur, 1) : now ? 0 : Math.min(cur, 1));
    }
    const expectedChanges = expectedTargets.filter((o) => expectedAfter.get(o.uid) !== (o.damagedTurns ?? 0));
    assert.deepEqual(
      r.changes.map((c) => [c.uid, c.before, c.after, c.kind]).sort(),
      expectedChanges.map((o) => [o.uid, o.damagedTurns ?? 0, expectedAfter.get(o.uid), mode]).sort(),
      `ตัวนับที่เปลี่ยน กรณี ${i}`,
    );
    // Obstacle ที่ไม่ใช่เป้าหมาย: ตัวนับต้องเท่าเดิม ยกเว้นที่เอนจินทำให้ชำรุดจากผลทันที (เฉพาะใบ "now")
    if (!r.immediate) {
      for (const o of board) {
        const want = expectedAfter.has(o.uid) ? expectedAfter.get(o.uid) : (o.damagedTurns ?? 0);
        assert.equal(r.obstacles.find((x) => x.uid === o.uid).damagedTurns, want, `ตัวนับสุดท้าย ${o.uid} กรณี ${i}`);
      }
      assert.deepEqual(at(r.robo), at(robo), `Robo ต้องอยู่ที่เดิมเมื่อไม่มีผลทันที กรณี ${i}`);
      assert.equal(r.crashes, 0); assert.equal(r.pendingWarp, null);
    }
    // ต้องมีตำแหน่ง Robo ในกระดานเสมอ และจำนวน/uid ของ Obstacle ไม่เปลี่ยน
    assert.ok(r.robo.row >= 0 && r.robo.row < size && r.robo.col >= 0 && r.robo.col < size, `Robo หลุดกระดาน กรณี ${i}`);
    assert.deepEqual(r.obstacles.map((o) => o.uid), board.map((o) => o.uid));
    for (const o of r.obstacles) assert.ok(o.damagedTurns >= 0 && Number.isInteger(o.damagedTurns));
    assert.equal(r.robo.facing, robo.facing, `ทิศหันไม่เปลี่ยน กรณี ${i}`);

    seen.cases += 1;
    if (r.changes.length > 0) seen.changed += 1;
    if (r.targets.length > 0 && scope === "under") seen.targetsUnder += 1;
    if (r.targets.length > 0 && scope === "around") seen.targetsAround += 1;
    if (mode === "damage" && r.changes.length > 0) seen.damage += 1;
    if (mode === "repair" && r.changes.length > 0) seen.repair += 1;
    if (r.immediate?.kind === "enter") seen.immediateEnter += 1;
    if (r.immediate?.kind === "settle") seen.immediateSettle += 1;
    if (robo.row === 0 || robo.col === 0 || robo.row === size - 1 || robo.col === size - 1) seen.onBoardEdge += 1;
  }
  console.log(`    ครอบคลุม: กรณี ${seen.cases} | มีตัวนับเปลี่ยน ${seen.changed} (ทำให้ชำรุด ${seen.damage}, ซ่อม ${seen.repair}) | มีเป้าหมายใต้ Robo ${seen.targetsUnder} / รอบ Robo ${seen.targetsAround} | ทำงานทันทีแบบก้าวลง ${seen.immediateEnter} / แบบ Magnet ${seen.immediateSettle} | Robo ชิดขอบ ${seen.onBoardEdge}`);
  for (const v of Object.values(seen)) assert.ok(v > 100, `fuzz ไม่ครอบคลุม ${JSON.stringify(seen)}`);
});

// ---------------------------------------------------------------------------
// ส่วนที่ 3: ผู้ตรวจอิสระ — ผลที่ทำงานทันทีของ "ซ่อมได้ใช่ไหม?" (เขียนกติกาของแต่ละชนิดแยก ไม่ใช้เอนจินเดิน)
// ---------------------------------------------------------------------------
console.log("\nส่วนที่ 3: ผู้ตรวจอิสระ — ซ่อมได้ใช่ไหม? ตัวใต้ Robo ทุกชนิด เทียบกับกติกาที่เขียนซ้ำ (กรณีสุ่ม 30,000)");

function refEnter(typeId, robo, travel, size, others) {
  // others = Obstacle อื่นทั้งหมดบนกระดาน (เฉพาะ Wall และ Hole ที่เกี่ยวข้อง) — ฉากถูกจำกัดให้ไม่มี Obstacle อื่นอยู่บนเส้นทาง
  const center = (size - 1) / 2;
  const d = DELTA[travel];
  const inside = (r, c) => r >= 0 && r < size && c >= 0 && c < size;
  const wallAt = (r, c) => others.some((o) => o.typeId === "wall" && o.row === r && o.col === c);
  const out = { robo: { ...robo }, crashes: 0, counters: {}, pendingDests: null };
  const here = `${typeId}-${robo.row}-${robo.col}`;
  if (typeId === "scrap") out.counters[here] = 1;
  if (typeId === "destroyer") { out.robo = { row: center, col: center, facing: robo.facing }; out.crashes = 1; out.counters[here] = 3; }
  if (typeId === "magnet") out.counters[here] = 1;
  if (typeId === "oil") {
    out.counters[here] = 1;
    const nr = robo.row + d[0]; const nc = robo.col + d[1];
    if (!inside(nr, nc)) { out.robo = { row: center, col: center, facing: robo.facing }; out.crashes = 1; }
    else if (!wallAt(nr, nc)) out.robo = { row: nr, col: nc, facing: robo.facing };
  }
  if (typeId === "spring") {
    out.counters[here] = 2;
    let r = robo.row; let c = robo.col;
    for (let k = 0; k < 2; k += 1) {
      const nr = r - d[0]; const nc = c - d[1];
      if (!inside(nr, nc)) { out.robo = { row: center, col: center, facing: robo.facing }; out.crashes = 1; r = null; break; }
      if (wallAt(nr, nc)) break;
      r = nr; c = nc;
    }
    if (r !== null) out.robo = { row: r, col: c, facing: robo.facing };
  }
  if (typeId === "hole") {
    const dests = others.filter((o) => o.typeId === "hole" && (o.damagedTurns ?? 0) === 0);
    if (dests.length === 0) { out.robo = { row: center, col: center, facing: robo.facing }; out.counters[here] = 1; }
    else if (dests.length === 1) { out.robo = { row: dests[0].row, col: dests[0].col, facing: robo.facing }; out.counters[dests[0].uid] = 1; }
    else out.pendingDests = dests.map((o) => o.uid);
  }
  return out;
}

test("ซ่อมได้ใช่ไหม?: ผลที่ทำงานทันทีตรงกับกติกาที่ผู้ตรวจเขียนซ้ำ (Hole/Scrap/Oil/Destroyer/Spring/Magnet + ทิศ travel ทั้ง 4 + ชิดขอบ + Wall ขวาง)", () => {
  const rng = makeRng(430502);
  const seen = { cases: 0, scrap: 0, destroyer: 0, oil: 0, oilCrash: 0, oilWall: 0, spring: 0, springCrash: 0, springWall: 0, hole0: 0, hole1: 0, holeMany: 0, magnet: 0 };
  const kinds = ["scrap", "destroyer", "oil", "spring", "hole", "magnet"];
  for (let i = 0; i < 30000; i += 1) {
    const size = 9;
    const typeId = kinds[Math.floor(rng() * kinds.length)];
    const robo = { row: Math.floor(rng() * size), col: Math.floor(rng() * size), facing: FACINGS[Math.floor(rng() * 4)] };
    const travel = FACINGS[Math.floor(rng() * 4)];
    const damaged = 1 + Math.floor(rng() * 3);
    const board = [ob(typeId, robo.row, robo.col, damaged)];
    // Wall สุ่มเฉพาะช่องที่ไม่ใช่ช่องของ Robo (ไม่มี Obstacle ชนิดอื่นบนเส้นทาง: ผู้ตรวจไม่จำลองการต่อเป็นทอด)
    const wallCount = Math.floor(rng() * 6);
    for (let w = 0; w < wallCount; w += 1) {
      const wr = Math.floor(rng() * size); const wc = Math.floor(rng() * size);
      if ((wr === robo.row && wc === robo.col) || board.some((o) => o.row === wr && o.col === wc)) continue;
      // เพิ่มโอกาสให้ Wall ขวางหน้า/หลัง Robo
      board.push(ob("wall", wr, wc));
    }
    if (rng() < 0.5) {
      const d = DELTA[travel];
      const cell = rng() < 0.5 ? [robo.row + d[0], robo.col + d[1]] : [robo.row - d[0], robo.col - d[1]];
      if (cell[0] >= 0 && cell[0] < size && cell[1] >= 0 && cell[1] < size && !board.some((o) => o.row === cell[0] && o.col === cell[1])) board.push(ob("wall", cell[0], cell[1]));
    }
    if (typeId === "hole") {
      const extra = Math.floor(rng() * 4);
      for (let h = 0; h < extra; h += 1) {
        const hr = Math.floor(rng() * size); const hc = Math.floor(rng() * size);
        if (board.some((o) => o.row === hr && o.col === hc)) continue;
        board.push(ob("hole", hr, hc, rng() < 0.3 ? 1 : 0));
      }
    }
    const real = apply("repair-yes", robo, board, travel, size);
    const others = board.filter((o) => !(o.row === robo.row && o.col === robo.col));
    const ref = refEnter(typeId, robo, travel, size, others);

    const where = `กรณี ${i} (${typeId}, travel ${travel})`;
    assert.deepEqual(at(real.robo), at(ref.robo), `ตำแหน่ง ${where}`);
    assert.equal(real.crashes, ref.crashes, `Crash ${where}`);
    for (const [uid, value] of Object.entries(ref.counters)) {
      assert.equal(real.obstacles.find((o) => o.uid === uid).damagedTurns, value, `ตัวนับ ${uid} ${where}`);
    }
    // ตัวใต้ Robo ที่ไม่ได้ถูกกำหนดค่าโดยผู้ตรวจ (Hole 1 ปลายทาง/วาร์ป หรือ Hole ที่รอเลือก) ต้องเป็น 0 (ซ่อมแล้วไม่ชำรุดซ้ำ)
    const underUid = `${typeId}-${robo.row}-${robo.col}`;
    if (!(underUid in ref.counters)) assert.equal(real.obstacles.find((o) => o.uid === underUid).damagedTurns, 0, `ตัวใต้ Robo ${where}`);
    if (ref.pendingDests) {
      assert.ok(real.pendingWarp, `ต้องรอเลือก ${where}`);
      assert.deepEqual(real.pendingWarp.destinations.map((x) => x.uid).sort(), ref.pendingDests.slice().sort(), `ปลายทาง ${where}`);
    } else assert.equal(real.pendingWarp, null, where);
    // Obstacle อื่นที่ไม่เกี่ยวข้อง ตัวนับไม่เปลี่ยน
    for (const o of board) {
      if (o.uid === underUid || o.uid in ref.counters) continue;
      assert.equal(real.obstacles.find((x) => x.uid === o.uid).damagedTurns, o.damagedTurns ?? 0, `ตัวอื่น ${o.uid} ${where}`);
    }

    seen.cases += 1;
    seen[typeId === "hole" ? (ref.pendingDests ? "holeMany" : ref.counters[underUid] === 1 ? "hole0" : "hole1") : typeId] += 1;
    if (typeId === "oil" && ref.crashes) seen.oilCrash += 1;
    if (typeId === "oil" && !ref.crashes && at(ref.robo).join() === at(robo).join()) seen.oilWall += 1;
    if (typeId === "spring" && ref.crashes) seen.springCrash += 1;
    if (typeId === "spring" && !ref.crashes && ref.robo.row === robo.row && ref.robo.col === robo.col) seen.springWall += 1;
  }
  console.log(`    ครอบคลุม: กรณี ${seen.cases} | Scrap ${seen.scrap} | Destroyer ${seen.destroyer} | Oil ${seen.oil} (ตกแมพ ${seen.oilCrash}, ติด Wall ${seen.oilWall}) | Spring ${seen.spring} (ตกแมพ ${seen.springCrash}, ติด Wall ทันที ${seen.springWall}) | Hole 0 ปลายทาง ${seen.hole0} / 1 ปลายทาง ${seen.hole1} / รอเลือก ${seen.holeMany} | Magnet ${seen.magnet}`);
  for (const v of Object.values(seen)) assert.ok(v > 30, `fuzz ไม่ครอบคลุม ${JSON.stringify(seen)}`);
});

// ---------------------------------------------------------------------------
// ส่วนที่ 4: virusPlay (immediate) + resolvePlay ครบสาย
// ---------------------------------------------------------------------------
console.log("\nส่วนที่ 4: Flow ครบสาย — playWithVirus (immediate) → resolvePlay (Movement → Virus)");

const cmdOf = (id) => MOVEMENT_COMMANDS.find((c) => c.id === id);
const card = (typeId, uid = `c-${typeId}`) => ({ uid, typeId });

test("playWithVirus: Virus กลุ่ม 3 ที่ไม่ถูกยกเลิกได้ immediate (ไม่เข้าคิว ไม่ตั้งโล่) / ถูกยกเลิกโดยโคตรไวรัส+ แอนตี้ไวรัส แอนตี้ไวรัส+ → immediate เป็น null", () => {
  for (const id of OBSTACLE_VIRUS_IDS) {
    const free = playWithVirus(createVirusState(), cmdOf("walk"), card(id), 2);
    assert.deepEqual(free.immediate, { uid: `c-${id}`, typeId: id, ownerIndex: 2 }, id);
    assert.deepEqual(free.state, { pending: [], blockNext: null, blockTurn: null }, id);
    assert.equal(free.virus.cancelled, false);
    const blocks = [
      { pending: [{ uid: "m", typeId: "mega-virus-plus", ownerIndex: 0 }], blockNext: null, blockTurn: null },
      { pending: [], blockNext: { uid: "n", ownerIndex: 0 }, blockTurn: null },
      { pending: [], blockNext: null, blockTurn: { uid: "t", ownerIndex: 0 } },
    ];
    for (const state of blocks) {
      const r = playWithVirus(state, cmdOf("walk"), card(id), 1);
      assert.equal(r.virus.cancelled, true, id); assert.equal(r.immediate, null, id);
    }
    // โคตรไวรัส ธรรมดาไม่ยกเลิก Virus ที่แนบ → ยังได้ immediate (Movement ถูกยกเลิกแต่ Virus ทำงาน)
    const mega = playWithVirus({ pending: [{ uid: "m", typeId: "mega-virus", ownerIndex: 0 }], blockNext: null, blockTurn: null }, cmdOf("walk"), card(id), 1);
    assert.equal(mega.movementCancelled, true); assert.equal(mega.immediate.typeId, id);
  }
  // ใบกลุ่ม 1-2 และไม่แนบ → immediate เป็น null
  for (const id of ["broken-leg", "jump", "mega-virus", "anti-virus", "anti-virus-plus"]) {
    assert.equal(playWithVirus(createVirusState(), cmdOf("walk"), card(id), 0).immediate, null, id);
  }
  assert.equal(playWithVirus(createVirusState(), cmdOf("walk"), null, 0).immediate, null);
});

const play = (state, id, owner, cmd = cmdOf("walk")) => playWithVirus(state, cmd, id ? card(id) : null, owner);

test("resolvePlay: Movement แล้ว Virus ที่ตำแหน่งสุดท้าย — เดินลง Scrap (ชำรุดจาก Movement) แล้วซ่อมได้ใช่ไหม? → ก้าวลงใหม่ หยุด ชำรุดอีก", () => {
  const board = [ob("scrap", 4, 5)];
  const withVirus = play(createVirusState(), "repair-yes", 0);
  const r = resolvePlay({ robo: R(4, 4), obstacles: board, boardSize: 9, withVirus });
  assert.deepEqual(at(r.robo), [4, 5, "RIGHT"]); // Walk 1 ช่อง ลง Scrap หยุด
  assert.equal(r.movement.cancelled, false); assert.equal(r.movement.engine.stoppedBy, "scrap");
  assert.equal(r.obstacles[0].damagedTurns, 1);
  assert.equal(r.virus.changes.length, 1); assert.equal(r.virus.changes[0].after, 0); // ถูกซ่อมจริง แล้วทำงานใหม่
  assert.equal(r.virus.immediate.engine.stoppedBy, "scrap");
  assert.equal(r.crashes, 0); assert.equal(r.deferred, null);
});

test("resolvePlay: Movement ถูกยกเลิก (โคตรไวรัส) แต่ Virus ที่แนบยังทำงาน ที่ตำแหน่งเดิมของ Robo ด้วยทิศที่หัน", () => {
  const board = [ob("oil", 4, 4, 1)];
  let state = play(createVirusState(), "mega-virus", 0).state;
  const withVirus = play(state, "repair-yes", 1);
  assert.equal(withVirus.movementCancelled, true);
  const r = resolvePlay({ robo: R(4, 4, "UP"), obstacles: board, boardSize: 9, withVirus });
  assert.equal(r.movement.cancelled, true); assert.equal(r.movement.engine, null);
  assert.deepEqual(at(r.robo), [3, 4, "UP"]); // Oil ใต้ Robo ถูกซ่อมแล้วเดินเพิ่ม 1 ก้าวตามทิศที่หัน (UP)
  assert.equal(r.obstacles[0].damagedTurns, 1);
});

test("resolvePlay: ทิศ travel = ทิศของ Movement (ถอยหลังจากย้อนรอย → ก้าวเข้าด้วยทิศตรงข้าม) / Movement ไม่เดิน → ทิศที่หัน", () => {
  // Robo หัน RIGHT ถอยหลัง 1 ช่อง (ย้อนรอย): ไปลงบน Oil ที่ชำรุด (4,3) แล้วซ่อม → Oil เดินเพิ่มต่อไปทางซ้าย (ทิศที่เคลื่อนที่)
  const first = play(createVirusState(), "backtrack", 0);
  const withVirus = play(first.state, "repair-yes", 1);
  const board = [ob("oil", 4, 3, 1)];
  const r = resolvePlay({ robo: R(4, 4, "RIGHT"), obstacles: board, boardSize: 9, withVirus });
  assert.equal(r.movement.command.reverse, true);
  assert.deepEqual(at(r.robo), [4, 2, "RIGHT"]); // ถอยลง (4,3) [Oil ชำรุดจึงไม่ทำงาน] → ซ่อม → Oil เดินเพิ่มทางซ้ายถึง (4,2)
  // Movement ไม่เดิน (Turn Left): ทิศ travel = ทิศหลังหัน (UP) → Oil ใต้ Robo ดันขึ้น
  const turnOnly = playWithVirus(createVirusState(), cmdOf("turn-left"), card("repair-yes"), 0);
  const t = resolvePlay({ robo: R(4, 4, "RIGHT"), obstacles: [ob("oil", 4, 4, 1)], boardSize: 9, withVirus: turnOnly });
  assert.deepEqual(at(t.robo), [3, 4, "UP"]);
});

test("resolvePlay: Crash นับรวม Movement + Virus / Hole รอเลือกปลายทางจาก Movement → ผลของ Virus รอ (deferred) แล้ว resolveDeferredVirus หลังวาร์ป", () => {
  // Walk ลง Destroyer → พัง กลับ Start (4,4) (Crash 1) → Destroyer ชำรุด 3 / Virus: ใต้ Robo (4,4) ไม่มี Obstacle → ไม่มีผล
  const board = [ob("destroyer", 4, 5, 0)];
  const withVirus = play(createVirusState(), "repair-yes", 0);
  const r = resolvePlay({ robo: R(4, 4), obstacles: board, boardSize: 9, withVirus });
  assert.equal(r.crashes, 1); assert.equal(r.virus.changes.length, 0);
  // Walk ลง Oil ที่ชำรุด (ไม่ทำงาน) แล้ว Virus ซ่อม Oil → เดินเพิ่มชนขอบ ตกแมพ (Crash จาก Virus)
  const board2 = [ob("oil", 4, 8, 1)];
  const w2 = play(createVirusState(), "repair-yes", 0, cmdOf("walk"));
  const r2 = resolvePlay({ robo: R(4, 7), obstacles: board2, boardSize: 9, withVirus: w2 });
  assert.deepEqual(at(r2.robo), [4, 4, "RIGHT"]); assert.equal(r2.crashes, 1);
  // Movement จบด้วย Hole ที่ต้องเลือกปลายทาง → Virus รอ
  const holes = [ob("hole", 4, 5), ob("hole", 1, 1), ob("hole", 7, 7), ob("scrap", 0, 0, 1)];
  const wv = play(createVirusState(), "repair-why", 1);
  const hr = resolvePlay({ robo: R(4, 4), obstacles: holes, boardSize: 9, withVirus: wv });
  assert.ok(hr.pendingWarp); assert.equal(hr.virus, null); assert.deepEqual(hr.deferred, { uid: "c-repair-why", typeId: "repair-why", ownerIndex: 1, travel: "RIGHT" });
  assert.deepEqual(at(hr.robo), [4, 5, "RIGHT"]);
  // ผู้เล่นเลือก Hole (1,1) แล้ว Virus ทำงานที่ตำแหน่งหลังวาร์ป: รอบ (1,1) มี Scrap (0,0) ชำรุด 1 → ซ่อมทำไมเนี่ย!! คืนสภาพ
  const warped = finishHoleWarp(hr.robo, hr.pendingWarp, "hole-1-1", hr.obstacles, 9);
  const afterWarp = applyDamageUids(hr.obstacles, warped.damageUids);
  const d = resolveDeferredVirus({ robo: warped.robo, obstacles: afterWarp, boardSize: 9, deferred: hr.deferred });
  assert.deepEqual(at(d.robo), [1, 1, "RIGHT"]);
  assert.equal(d.obstacles.find((o) => o.uid === "scrap-0-0").damagedTurns, 0);
  assert.equal(d.virus.typeId, "repair-why"); assert.equal(d.crashes, 0);
});

test("resolvePlay: ไม่แก้ค่าที่ส่งเข้ามา (ล็อกทั้งก้อน) / Virus ที่ไม่ใช่กลุ่ม 3 ไม่มีผลบน Obstacle (virus เป็น null)", () => {
  const board = deepFreeze([ob("scrap", 4, 5, 1), ob("oil", 3, 3, 2)]);
  const robo = deepFreeze(R(4, 4));
  const wv = deepFreeze(play(createVirusState(), "virus-dealer", 0));
  const r = resolvePlay({ robo, obstacles: board, boardSize: 9, withVirus: wv });
  assert.notEqual(r.obstacles, board); assert.equal(board[1].damagedTurns, 2);
  assert.ok(r.virus.changes.length >= 0);
  const plain = resolvePlay({ robo: R(4, 4), obstacles: [], boardSize: 9, withVirus: play(createVirusState(), "jump", 0) });
  assert.equal(plain.virus, null); assert.equal(plain.deferred, null);
});

// ---------------------------------------------------------------------------
// ส่วนที่ 5: ผู้ตรวจอิสระ — เกมสุ่ม: resolvePlay เทียบกับการประกอบเองทีละขั้นด้วยเอนจินเดิม + applyObstacleVirus
// ---------------------------------------------------------------------------
console.log("\nส่วนที่ 5: ผู้ตรวจอิสระ — เกมสุ่มหลายผู้เล่น/หลายรอบ (ทุก Virus ที่แนบได้ 14 ใบ) เทียบกับการประกอบทีละขั้น (เกมสุ่ม 3,000 เกม)");

const ALL_ATTACHABLE = ["broken-leg", "broken-leg-plus", "backtrack", "jump", "mega-virus", "mega-virus-plus", "anti-virus", "anti-virus-plus", ...OBSTACLE_VIRUS_IDS];

test("เกมสุ่ม: ผลรวม (Robo / Obstacle / Crash / รอเลือก Hole / Virus ถูกยกเลิก) ตรงกับการประกอบเอง และไม่มี Robo หลุดกระดาน", () => {
  const rng = makeRng(430503);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const seen = { games: 0, plays: 0, immediate: 0, repairNow: 0, deferred: 0, crashes: 0, moveCancelled: 0, virusCancelled: 0, withChange: 0 };
  for (let g = 0; g < 3000; g += 1) {
    const size = 9;
    const board = randomBoard(rng, size, 0.9);
    let robo = { row: 4, col: 4, facing: pick(FACINGS) };
    let obstacles = board;
    let state = createVirusState();
    let refRobo = { ...robo };
    let refObstacles = board;
    const players = 2 + Math.floor(rng() * 4);
    const rounds = 1 + Math.floor(rng() * 3);
    for (let round = 0; round < rounds; round += 1) {
      for (let p = 0; p < players; p += 1) {
        const command = pick(MOVEMENT_COMMANDS);
        const type = rng() < 0.7 ? pick(ALL_ATTACHABLE) : null;
        const withVirus = playWithVirus(state, command, type ? card(type, `g${g}-${round}-${p}`) : null, p);
        state = withVirus.state;
        const res = resolvePlay({ robo, obstacles, boardSize: size, withVirus });

        // ผู้ตรวจประกอบเอง
        let expRobo = refRobo; let expObs = refObstacles; let expCrashes = 0; let expPending = null; let travel = refRobo.facing;
        if (!withVirus.movementCancelled) {
          const eng = applyMovementCommand(refRobo, withVirus.command, size, refObstacles);
          expRobo = eng.robo;
          expObs = eng.damageUids.reduce((list, uid) => {
            const t = list.find((x) => x.uid === uid);
            if (!t) return list;
            return list.map((x) => (x.uid === uid ? { ...x, damagedTurns: ({ hole: 1, scrap: 1, oil: 1, destroyer: 3, spring: 2, magnet: 1 }[t.typeId] ?? 0) } : x));
          }, refObstacles);
          expCrashes += eng.crashed || eng.destroyed ? 1 : 0;
          expPending = eng.pendingWarp;
          if (withVirus.command.steps > 0) travel = withVirus.command.reverse === true ? OPPOSITE[eng.facingAfterTurn] : eng.facingAfterTurn; else travel = eng.robo.facing;
        }
        let expDeferred = false;
        if (withVirus.immediate) {
          if (expPending) expDeferred = true;
          else {
            const v = applyObstacleVirus({ typeId: withVirus.immediate.typeId, robo: expRobo, obstacles: expObs, boardSize: size, travel });
            expRobo = v.robo; expObs = v.obstacles; expCrashes += v.crashes; expPending = v.pendingWarp;
          }
        }
        const where = `เกม ${g} รอบ ${round} ผู้เล่น ${p} (${type})`;
        assert.deepEqual(res.robo, expRobo, `Robo ${where}`);
        assert.deepEqual(res.obstacles, expObs, `Obstacle ${where}`);
        assert.equal(res.crashes, expCrashes, `Crash ${where}`);
        assert.equal(Boolean(res.pendingWarp), Boolean(expPending), `รอเลือก ${where}`);
        assert.equal(Boolean(res.deferred), expDeferred, `deferred ${where}`);
        assert.ok(res.robo.row >= 0 && res.robo.row < size && res.robo.col >= 0 && res.robo.col < size);
        if (!withVirus.immediate) assert.equal(res.virus, null, where);

        // ไปต่อ: ถ้ารอเลือก Hole ให้เลือกปลายทางแรก แล้วรัน Virus ที่รอ (ถ้ามี)
        robo = res.robo; obstacles = res.obstacles; refRobo = expRobo; refObstacles = expObs;
        if (res.pendingWarp) {
          const pickDest = res.pendingWarp.destinations[0].uid;
          const done = finishHoleWarp(robo, res.pendingWarp, pickDest, obstacles, size);
          robo = done.robo; obstacles = applyDamageUids(obstacles, done.damageUids);
          const done2 = finishHoleWarp(refRobo, expPending, pickDest, refObstacles, size);
          refRobo = done2.robo; refObstacles = applyDamageUids(refObstacles, done2.damageUids);
          assert.deepEqual(robo, refRobo); assert.deepEqual(obstacles, refObstacles);
          if (res.deferred) {
            const after = resolveDeferredVirus({ robo, obstacles, boardSize: size, deferred: res.deferred });
            const v = applyObstacleVirus({ typeId: res.deferred.typeId, robo: refRobo, obstacles: refObstacles, boardSize: size, travel: res.deferred.travel });
            assert.deepEqual(after.robo, v.robo, `Robo หลัง deferred ${where}`); assert.deepEqual(after.obstacles, v.obstacles, `Obstacle หลัง deferred ${where}`);
            robo = after.robo; obstacles = after.obstacles; refRobo = v.robo; refObstacles = v.obstacles;
            seen.deferred += 1;
          }
        }
        seen.plays += 1;
        if (withVirus.immediate) seen.immediate += 1;
        if (withVirus.immediate && ["repair-yes", "repair-why"].includes(withVirus.immediate.typeId)) seen.repairNow += 1;
        if (res.crashes > 0) seen.crashes += 1;
        if (withVirus.movementCancelled) seen.moveCancelled += 1;
        if (withVirus.virus?.cancelled) seen.virusCancelled += 1;
        if (res.virus && res.virus.changes.length > 0) seen.withChange += 1;
      }
      // จบรอบ: ลดตัวนับชำรุด (เหมือน tickDamage) ทั้งสองฝั่ง
      const tick = (list) => list.map((o) => ({ ...o, damagedTurns: Math.max(0, (o.damagedTurns ?? 0) - 1) }));
      obstacles = tick(obstacles); refObstacles = tick(refObstacles);
    }
    seen.games += 1;
  }
  console.log(`    ครอบคลุม: เกม ${seen.games} | ตาที่เล่น ${seen.plays} | Virus กลุ่ม 3 ทำงาน ${seen.immediate} (ซ่อมแล้วทำงานทันที ${seen.repairNow}, มีตัวนับเปลี่ยน ${seen.withChange}) | รอเลือก Hole แล้วค่อยทำงาน ${seen.deferred} | Crash ${seen.crashes} | Movement ถูกยกเลิก ${seen.moveCancelled} | Virus ถูกยกเลิก ${seen.virusCancelled}`);
  for (const key of ["immediate", "repairNow", "deferred", "crashes", "moveCancelled", "virusCancelled", "withChange"]) {
    assert.ok(seen[key] > 30, `fuzz ไม่ครอบคลุมกรณี ${key} (${seen[key]})`);
  }
});

console.log(`\nผ่านทั้งหมด ${passed} รายการ${process.exitCode ? " (มีรายการที่ไม่ผ่าน)" : ""}`);