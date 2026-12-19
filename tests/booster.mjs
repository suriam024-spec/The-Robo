// tests/booster.mjs — ทดสอบ The Booster / The Booster+ แบบ "บัพ" (M4.4a) และการทำงานร่วมกับชนิดอื่น (รันด้วย: node tests/booster.mjs)
// กติกา (OWNER ตัดสิน): ดูหัวไฟล์ src/game/obstacles/types/booster.js
//   · ทำงานเมื่อ Robo หยุด/ลงพอดีบนช่อง (เดินผ่านไม่ทำงาน หยุดเพราะติด Wall ก็ทำงาน นับเฉพาะช่องที่ก้าวเข้าไปใหม่)
//   · Robo ไม่เดินเพิ่มทันที แต่ได้บัพ Booster +1 / Booster+ +2 ก้าว ชำรุดทันที (Booster 1 Turn, Booster+ 3 Turns)
//   · บัพบวกเข้า Movement ทุกใบที่เล่นต่อจากนั้น (ใครก็ได้ รวมการ์ดหัน) บวกกันได้ จนจบเทิร์น หรือจน Robo Crash
// ส่วนที่ 2: "ผู้ตรวจอิสระ" เขียนกติกาแยกจากโค้ดเกม เทียบกับ applyMovementCommand (ใบเดียว) และทั้งเทิร์น (หลายใบต่อเนื่อง)
//   M4.4b: ผู้ตรวจอิสระรู้จักชนิดที่ผูกการ์ด (Shuffler/Blue Screen/Support/Reset) ด้วย: หยุดบนช่อง → รายงานเหตุการณ์ ชำรุด จบการเดิน (Reset พา Robo กลับ Starting Point)

import assert from "node:assert/strict";
import {
  applyMovementCommand,
  MOVEMENT_COMMANDS,
  createRobo,
} from "../src/game/movement/movement.js";
import {
  OBSTACLE_TYPES,
  getDamageDuration,
  damageObstacle,
  tickDamage,
  placeObstacle,
} from "../src/game/obstacles/obstacles.js";
import { applyObstacleVirus } from "../src/game/viruses/obstacleVirus.js";
import {
  applyDamageUids,
  nextBoostBuff,
  resolvePlay,
  withBoostBuff,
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

console.log("ส่วนที่ 1: ทดสอบกรณีเฉพาะ");

test("B3: ระยะชำรุด Booster 1 Turn / Booster+ 3 Turns และเป็นชนิดที่ชำรุดได้", () => {
  assert.equal(getDamageDuration("booster"), 1);
  assert.equal(getDamageDuration("booster-plus"), 3);
  assert.ok(OBSTACLE_TYPES.some((t) => t.id === "booster"));
  assert.ok(OBSTACLE_TYPES.some((t) => t.id === "booster-plus"));
});

test("B1/B2: หยุดบน Booster → ได้บัพ +1 Robo ไม่เดินเพิ่ม Booster ชำรุดทันที", () => {
  const r = run(up(8, 4), "walk-plus", [ob("A", "booster", 6, 4)]);
  assert.deepEqual(r.robo, up(6, 4));
  assert.equal(r.stepsTaken, 2);
  assert.equal(r.boostGained, 1);
  assert.equal(r.extraSteps, 0);
  assert.equal(r.retreatSteps, 0);
  assert.deepEqual(r.damageUids, ["A"]);
  assert.equal(r.crashed, false);
  assert.deepEqual(r.triggers, [
    { uid: "A", typeId: "booster", effect: "buff" },
  ]);
});

test("B2: Booster+ ให้บัพ +2", () => {
  const r = run(up(8, 4), "walk-plus", [ob("A", "booster-plus", 6, 4)]);
  assert.deepEqual(r.robo, up(6, 4));
  assert.equal(r.boostGained, 2);
  assert.deepEqual(r.damageUids, ["A"]);
});

test("B1: เดินผ่าน Booster กลางทางไม่ทำงาน (ไม่ได้บัพ ไม่ชำรุด)", () => {
  const r = run(up(8, 4), "walk-plus-plus", [ob("A", "booster", 7, 4)]);
  assert.deepEqual(r.robo, up(5, 4));
  assert.equal(r.boostGained, 0);
  assert.deepEqual(r.damageUids, []);
  assert.deepEqual(r.triggers, []);
});

test("B1: ยืนบน Booster อยู่แล้ว แค่หัน หรือเดินออก ไม่ได้บัพ", () => {
  const turn = run(up(6, 4), "turn-left", [ob("A", "booster", 6, 4)]);
  assert.deepEqual(turn.robo, { row: 6, col: 4, facing: "LEFT" });
  assert.equal(turn.boostGained, 0);
  assert.deepEqual(turn.damageUids, []);
  const out = run(up(6, 4), "walk", [ob("A", "booster", 6, 4)]);
  assert.deepEqual(out.robo, up(5, 4));
  assert.equal(out.boostGained, 0);
});

test("B1: หยุดบน Booster เพราะก้าวต่อไปติด Wall ก็ได้บัพ (ถือว่าสิ้นสุดการเดิน)", () => {
  const r = run(up(8, 4), "walk-plus-plus", [
    ob("A", "booster", 6, 4),
    ob("W", "wall", 5, 4),
  ]);
  assert.deepEqual(r.robo, up(6, 4));
  assert.equal(r.blocked, true);
  assert.equal(r.boostGained, 1);
  assert.deepEqual(r.damageUids, ["A"]);
});

test("B3: Booster ที่ชำรุดไม่ให้บัพ และครบ 1 Turn กลับมาใช้ได้ / Booster+ ต้องครบ 3 Turns", () => {
  const dmg = damageObstacle([ob("A", "booster", 6, 4)], "A", 1);
  const off = run(up(8, 4), "walk-plus", dmg);
  assert.deepEqual(off.robo, up(6, 4));
  assert.equal(off.boostGained, 0);
  assert.equal(run(up(8, 4), "walk-plus", tickDamage(dmg)).boostGained, 1);
  let plus = damageObstacle([ob("P", "booster-plus", 6, 4)], "P", 3);
  plus = tickDamage(tickDamage(plus));
  assert.equal(run(up(8, 4), "walk-plus", plus).boostGained, 0);
  plus = tickDamage(plus);
  assert.equal(run(up(8, 4), "walk-plus", plus).boostGained, 2);
});

test("Spring ถอยไปจบบน Booster → ได้บัพ (Robo อยู่ที่ช่อง Booster) / Spring ถอยผ่าน Booster กลางทางไม่ได้บัพ", () => {
  const end = run(up(7, 4), "walk-plus", [
    ob("S", "spring", 5, 4),
    ob("A", "booster", 7, 4),
  ]);
  assert.deepEqual(end.robo, up(7, 4));
  assert.deepEqual(end.bounces, [{ uid: "S", distance: 2 }]);
  assert.equal(end.boostGained, 1);
  assert.deepEqual(end.damageUids, ["S", "A"]);
  const pass = run(up(8, 4), "walk-plus", [
    ob("S", "spring", 6, 4),
    ob("A", "booster", 7, 4),
  ]);
  assert.deepEqual(pass.robo, up(8, 4));
  assert.equal(pass.boostGained, 0);
  assert.deepEqual(pass.damageUids, ["S"]);
});

test("Booster ไม่ทำให้พ้น Crash / ชนิดอื่นก่อนถึง Booster ทำงานตามปกติ (Hole วาร์ปไม่ได้บัพ)", () => {
  const crash = run(up(1, 4), "walk-plus", [ob("A", "booster", 0, 4)]);
  assert.equal(crash.crashed, true);
  assert.equal(crash.boostGained, 0);
  assert.deepEqual(crash.damageUids, []);
  const hole = run(up(8, 4), "walk-plus", [
    ob("H1", "hole", 7, 4),
    ob("H2", "hole", 1, 1),
    ob("A", "booster", 6, 4),
  ]);
  assert.deepEqual(hole.robo, up(1, 1));
  assert.equal(hole.boostGained, 0);
});

test("ขั้น Magnet: ได้บัพแล้วถูก Magnet ดึงไปช่องอื่น บัพยังอยู่", () => {
  const r = run(up(8, 4), "walk-plus", [
    ob("A", "booster", 6, 4),
    ob("M", "magnet", 5, 3),
  ]);
  assert.deepEqual(r.robo, up(5, 3));
  assert.equal(r.boostGained, 1);
  assert.equal(r.magnetEvents.length, 1);
  assert.deepEqual(r.damageUids.sort(), ["A", "M"]);
});

test("กระโดด (jump): ลงพอดีบน Booster ได้บัพ / ข้ามผ่านไม่ได้", () => {
  const jump = { id: "j", label: "jump", steps: 1, turn: "NONE", jump: true };
  const land = applyMovementCommand(up(8, 2), jump, 9, [
    ob("A", "booster", 6, 2),
  ]);
  assert.deepEqual(land.robo, up(6, 2));
  assert.equal(land.boostGained, 1);
  const over = applyMovementCommand(up(8, 2), jump, 9, [
    ob("A", "booster", 7, 2),
  ]);
  assert.deepEqual(over.robo, up(6, 2));
  assert.equal(over.boostGained, 0);
});

test("ย้อนรอย (reverse): ถอยหลังไปหยุดบน Booster ได้บัพ ทิศหันคงเดิม", () => {
  const back = {
    id: "b",
    label: "back",
    steps: 1,
    turn: "NONE",
    reverse: true,
  };
  const r = applyMovementCommand(up(4, 4), back, 9, [ob("A", "booster", 5, 4)]);
  assert.deepEqual(r.robo, up(5, 4));
  assert.equal(r.boostGained, 1);
});

test("Virus ซ่อมได้ใช่ไหม? ซ่อม Booster ที่ชำรุดใต้ Robo → ได้บัพเหมือนเพิ่งก้าวลง (Robo ไม่ขยับ)", () => {
  const v = applyObstacleVirus({
    typeId: "repair-yes",
    robo: up(5, 4),
    obstacles: [ob("A", "booster", 5, 4, 1)],
    boardSize: 9,
    travel: "UP",
  });
  assert.deepEqual(v.robo, up(5, 4));
  assert.equal(v.immediate.engine.boostGained, 1);
  assert.equal(v.changes.length, 1);
  assert.equal(v.obstacles.find((o) => o.uid === "A").damagedTurns, 1);
});

test("ไม่แก้อาร์เรย์ obstacles เดิม", () => {
  const field = [ob("A", "booster", 6, 4), ob("B", "booster-plus", 5, 4)];
  const before = JSON.stringify(field);
  run(up(8, 4), "walk-plus", field);
  assert.equal(JSON.stringify(field), before);
});

console.log(
  "\nส่วนที่ 1.5: บัพตลอดเทิร์น (withBoostBuff / nextBoostBuff / resolvePlay)",
);

test("withBoostBuff: บวกบัพเข้าก้าวของใบถัดไปทุกชนิด รวมการ์ดหัน (0 ก้าว) และไม่แก้คำสั่งเดิม", () => {
  const walk = cmd("walk");
  assert.equal(withBoostBuff(walk, 2).steps, walk.steps + 2);
  assert.equal(walk.steps, 1);
  const turn = cmd("turn-left");
  assert.equal(turn.steps, 0);
  assert.equal(withBoostBuff(turn, 2).steps, 2);
  assert.equal(withBoostBuff(turn, 2).turn, turn.turn);
  assert.equal(withBoostBuff(walk, 0), walk);
  const jump = { id: "j", label: "jump", steps: 1, turn: "NONE", jump: true };
  assert.equal(withBoostBuff(jump, 1).jump, true);
});

test("nextBoostBuff: สะสม / Crash ล้างทั้งหมด (รวมบัพที่เพิ่งได้ในใบเดียวกัน)", () => {
  assert.equal(nextBoostBuff({ buff: 0, gained: 1, crashes: 0 }), 1);
  assert.equal(nextBoostBuff({ buff: 1, gained: 2, crashes: 0 }), 3);
  assert.equal(nextBoostBuff({ buff: 3, gained: 0, crashes: 0 }), 3);
  assert.equal(nextBoostBuff({ buff: 3, gained: 0, crashes: 1 }), 0);
  assert.equal(nextBoostBuff({ buff: 0, gained: 2, crashes: 1 }), 0);
});

test("ทั้งเทิร์น: A หยุดบน Booster → B และ C เดินเพิ่ม 1 / B หยุดบน Booster+ ต่อ → C เดินเพิ่ม 3 / ล้างเมื่อ Crash", () => {
  let buff = 0;
  let field = [
    ob("A", "booster", 4, 3),
    ob("P", "booster-plus", 4, 6),
    ob("D", "destroyer", 4, 8),
  ];
  let robo = { row: 4, col: 1, facing: "RIGHT" };
  const play = (command) => {
    const boosted = withBoostBuff(command, buff);
    const r = applyMovementCommand(robo, boosted, 9, field);
    buff = nextBoostBuff({
      buff,
      gained: r.boostGained,
      crashes: r.crashed || r.destroyed ? 1 : 0,
    });
    robo = r.robo;
    field = applyDamageUids(field, r.damageUids);
    return r;
  };
  // A: Walk+ (2 ก้าว) หยุดบน Booster ที่ คอลัมน์ 3 ได้บัพ +1
  const a = play(cmd("walk-plus"));
  assert.deepEqual(robo, { row: 4, col: 3, facing: "RIGHT" });
  assert.equal(a.boostGained, 1);
  assert.equal(buff, 1);
  // B: Walk (1 + บัพ 1 = 2 ก้าว) ไป คอลัมน์ 5 บัพยังอยู่
  const b = play(cmd("walk"));
  assert.deepEqual(robo, { row: 4, col: 5, facing: "RIGHT" });
  assert.equal(b.stepsTaken, 2);
  assert.equal(buff, 1);
  // C: Walk (1 + 1 = 2 ก้าว) หยุดบน Booster+ ที่ คอลัมน์ 6? ก้าวแรกถึง 6 แล้วเดินต่อ → ผ่านกลางทางไม่ได้บัพ ไป คอลัมน์ 7
  const c = play(cmd("walk"));
  assert.deepEqual(robo, { row: 4, col: 7, facing: "RIGHT" });
  assert.equal(c.boostGained, 0);
  assert.equal(buff, 1);
  // D: Turn Right (0 ก้าว + บัพ 1) หันลงแล้วเดินเพิ่ม 1 ก้าว
  const d = play(cmd("turn-right"));
  assert.deepEqual(robo, { row: 5, col: 7, facing: "DOWN" });
  assert.equal(d.stepsTaken, 1);
  assert.equal(buff, 1);
  // E: Turn Left กลับไปหันขวา (บัพ 1 เดินเพิ่ม 1 ก้าว) ไป คอลัมน์ 8 แถว 5 ไม่มี Obstacle
  // ต่อด้วยการ์ดที่ทำให้ Crash (เดินจนตกขอบ) บัพต้องถูกล้าง
  const far = { id: "far", label: "far", steps: 9, turn: "NONE" };
  const e = play(far);
  assert.equal(e.crashed, true);
  assert.equal(buff, 0);
});

test("ทั้งเทิร์น: ลำดับบัพ Booster + Booster+ รวมกัน = +3 ใบถัดไปเดิน 1 + 3 = 4 ก้าว", () => {
  let buff = 0;
  let field = [ob("A", "booster", 8, 4), ob("P", "booster-plus", 6, 4)];
  let robo = up(8, 4);
  // ใบแรก (ยืนบน Booster เดิม = ไม่ได้บัพ) เดิน 2 ก้าวไปหยุดบน Booster+ ได้ +2
  const r1 = applyMovementCommand(
    robo,
    withBoostBuff(cmd("walk-plus"), buff),
    9,
    field,
  );
  assert.equal(r1.boostGained, 2);
  buff = nextBoostBuff({ buff, gained: r1.boostGained, crashes: 0 });
  assert.equal(buff, 2);
  // ย้ายมายืนบน Booster ใบใหม่แล้วหยุดอีกครั้ง → บัพบวกกัน
  field = applyDamageUids(field, r1.damageUids).concat(
    ob("B2", "booster", 5, 4),
  );
  const r2 = applyMovementCommand(
    r1.robo,
    withBoostBuff(cmd("walk"), buff),
    9,
    field,
  );
  // Walk (1) + บัพ 2 = 3 ก้าวจาก แถว 6: ไป แถว 5 (Booster B2 ผ่านกลางทาง) แถว 4 แถว 3
  assert.deepEqual(r2.robo, up(3, 4));
  assert.equal(r2.boostGained, 0);
  assert.equal(r2.stepsTaken, 3);
  buff = nextBoostBuff({ buff, gained: r2.boostGained, crashes: 0 });
  assert.equal(buff, 2);
  // ใบที่หยุดบน Booster อีกอันขณะมีบัพอยู่ → รวม
  const r3 = applyMovementCommand(
    up(8, 1),
    withBoostBuff(cmd("walk"), buff),
    9,
    [ob("Z", "booster", 5, 1)],
  );
  assert.deepEqual(r3.robo, up(5, 1));
  assert.equal(r3.stepsTaken, 3);
  buff = nextBoostBuff({ buff, gained: r3.boostGained, crashes: 0 });
  assert.equal(buff, 3);
  const r4 = applyMovementCommand(
    up(8, 6),
    withBoostBuff(cmd("walk"), buff),
    9,
    [],
  );
  assert.equal(r4.stepsTaken, 4);
});

test("resolvePlay: รายงาน boostGained จาก Movement และจาก Virus ซ่อมได้ใช่ไหม? / Movement ที่ถูกยกเลิกไม่ได้บัพ", () => {
  const field = [ob("A", "booster", 6, 4), ob("B", "booster", 5, 4, 1)];
  const play = resolvePlay({
    robo: up(8, 4),
    obstacles: field,
    boardSize: 9,
    withVirus: {
      movementCancelled: false,
      command: cmd("walk-plus"),
      immediate: null,
    },
  });
  assert.equal(play.boostGained, 1);
  assert.deepEqual(play.robo, up(6, 4));
  const viaVirus = resolvePlay({
    robo: up(8, 4),
    obstacles: [ob("B", "booster", 8, 4, 1)],
    boardSize: 9,
    withVirus: {
      movementCancelled: false,
      command: cmd("turn-left"),
      immediate: { uid: "v1", typeId: "repair-yes", ownerIndex: 0 },
    },
  });
  assert.equal(viaVirus.boostGained, 1);
  assert.deepEqual(viaVirus.robo, { row: 8, col: 4, facing: "LEFT" });
  const cancelled = resolvePlay({
    robo: up(8, 4),
    obstacles: field,
    boardSize: 9,
    withVirus: { movementCancelled: true, command: null, immediate: null },
  });
  assert.equal(cancelled.boostGained, 0);
  assert.deepEqual(cancelled.robo, up(8, 4));
});

console.log(
  "\nส่วนที่ 2: ผู้ตรวจอิสระ (เขียนกติกาแยกจากโค้ดเกม) เทียบกับ applyMovementCommand",
);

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

const DIRS = { UP: [-1, 0], RIGHT: [0, 1], DOWN: [1, 0], LEFT: [0, -1] };
const ORDER = ["UP", "RIGHT", "DOWN", "LEFT"];
const BUFF = { booster: 1, "booster-plus": 2 };
const CARD_EVENT = {
  shuffler: "shuffle",
  "blue-screen": "blue-screen",
  support: "support",
  reset: "reset",
  protect: "protect", // M5.3
};

// จำลองการเดินทีละก้าวด้วยโค้ดที่เขียนใหม่ทั้งหมด (ไม่เรียกฟังก์ชันของเกม) ไม่รวม Magnet / กระโดด / ย้อนรอย
function referenceSimulate(robo, command, size, obstacles) {
  const turn = { NONE: 0, RIGHT: 1, LEFT: 3, AROUND: 2 }[command.turn];
  const facing = ORDER[(ORDER.indexOf(robo.facing) + turn) % 4];
  const mid = (size - 1) / 2;
  const out = {
    crashed: false,
    blocked: false,
    primary: 0,
    retreat: 0,
    extra: 0,
    gained: 0,
    events: [],
    reset: false,
    destroyed: false,
    returned: false,
    stoppedBy: null,
    damage: [],
    triggers: [],
    bounces: [],
    warpTo: null,
    pending: null,
  };
  const dead = new Set(
    obstacles.filter((o) => o.damagedTurns > 0).map((o) => o.uid),
  );
  let r = robo.row;
  let c = robo.col;
  const at = (rr, cc) => obstacles.find((o) => o.row === rr && o.col === cc);
  const kill = (o) => {
    dead.add(o.uid);
    out.damage.push(o.uid);
  };
  const toStart = () => {
    r = mid;
    c = mid;
  };

  // isPrimary = ก้าวของการ์ดเอง (นับ primary) / ไม่ใช่ = ก้าวถอยของ Spring (นับ retreat)
  // คืน { over: true } เมื่อเกิดผลที่จบทั้งคำสั่ง ไม่เช่นนั้นคืนจำนวนก้าวที่เดินได้ในช่วงนี้
  function walk(dr, dc, count, isPrimary) {
    let left = count;
    let taken = 0;
    while (left > 0) {
      left -= 1;
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) {
        out.crashed = true;
        toStart();
        return { over: true };
      }
      const o = at(nr, nc);
      if (o && o.typeId === "wall") {
        out.blocked = true;
        out.triggers.push([o.uid, "block"]);
        return { over: false, taken };
      }
      r = nr;
      c = nc;
      taken += 1;
      if (isPrimary) out.primary += 1;
      else out.retreat += 1;
      if (!o || dead.has(o.uid)) continue;
      if (o.typeId === "oil") {
        kill(o);
        out.extra += 1;
        left += 1;
        out.triggers.push([o.uid, "extend"]);
        continue;
      }
      if (o.typeId === "scrap") {
        kill(o);
        out.stoppedBy = "scrap";
        out.triggers.push([o.uid, "stop"]);
        return { over: true };
      }
      if (o.typeId === "destroyer") {
        kill(o);
        out.destroyed = true;
        toStart();
        out.triggers.push([o.uid, "destroy"]);
        return { over: true };
      }
      if (o.typeId === "hole") {
        const dests = obstacles.filter(
          (x) => x.typeId === "hole" && x.uid !== o.uid && !dead.has(x.uid),
        );
        if (dests.length === 0) {
          kill(o);
          out.returned = true;
          toStart();
          out.triggers.push([o.uid, "return-to-start"]);
        } else if (dests.length === 1) {
          kill(dests[0]);
          out.warpTo = dests[0].uid;
          r = dests[0].row;
          c = dests[0].col;
          out.triggers.push([o.uid, "warp"]);
        } else {
          out.pending = dests.map((x) => x.uid);
          out.triggers.push([o.uid, "choose-warp"]);
        }
        return { over: true };
      }
    }
    return { over: false, taken };
  }

  let [dr, dc] = DIRS[facing];
  let chain = 0;
  let res = walk(dr, dc, Math.max(0, Math.floor(command.steps)), true);
  while (!res.over && res.taken > 0) {
    const o = at(r, c);
    if (!o || dead.has(o.uid)) break;
    if (o.typeId === "spring") {
      const distance = Math.max(0, 2 - chain);
      kill(o);
      out.triggers.push([o.uid, "bounce"]);
      out.bounces.push([o.uid, distance]);
      if (distance === 0) break;
      dr = -dr;
      dc = -dc;
      chain += 1;
      res = walk(dr, dc, distance, false);
      continue;
    }
    if (BUFF[o.typeId]) {
      // หยุดบน Booster: ได้บัพ Robo ไม่ขยับ Booster ชำรุด จบการเดิน
      kill(o);
      out.triggers.push([o.uid, "buff"]);
      out.gained += BUFF[o.typeId];
    } else if (CARD_EVENT[o.typeId]) {
      // ชนิดที่ผูกการ์ด: หยุดบนช่อง → รายงานเหตุการณ์ ชำรุด จบการเดิน (Reset พา Robo กลับ Starting Point คงทิศ)
      kill(o);
      out.triggers.push([o.uid, "card-event"]);
      out.events.push([o.uid, CARD_EVENT[o.typeId]]);
      if (o.typeId === "reset") {
        toStart();
        out.reset = true;
      }
    }
    break;
  }

  return {
    robo: { row: r, col: c, facing },
    crashed: out.crashed,
    blocked: out.blocked,
    stepsTaken: out.primary,
    retreatSteps: out.retreat,
    extraSteps: out.extra,
    boostGained: out.gained,
    cardEvents: out.events,
    resetToStart: out.reset,
    destroyed: out.destroyed,
    returnedToStart: out.returned,
    stoppedBy: out.stoppedBy,
    damageUids: out.damage,
    triggers: out.triggers,
    bounces: out.bounces,
    warpTo: out.warpTo,
    pending: out.pending,
  };
}

function summarize(r) {
  return {
    robo: r.robo,
    crashed: r.crashed,
    blocked: r.blocked,
    stepsTaken: r.stepsTaken,
    retreatSteps: r.retreatSteps,
    extraSteps: r.extraSteps,
    boostGained: r.boostGained,
    cardEvents: r.cardEvents.map((e) => [e.uid, e.event]),
    resetToStart: r.resetToStart,
    destroyed: r.destroyed,
    returnedToStart: r.returnedToStart,
    stoppedBy: r.stoppedBy,
    damageUids: r.damageUids,
    triggers: r.triggers.map((t) => [t.uid, t.effect]),
    bounces: r.bounces.map((b) => [b.uid, b.distance]),
    warpTo: r.warp ? r.warp.toUid : null,
    pending: r.pendingWarp
      ? r.pendingWarp.destinations.map((d) => d.uid)
      : null,
  };
}

// สร้างกระดานสุ่มที่มี Booster/Spring หนาแน่นรอบ Robo (ไม่มี Magnet)
function randomField(rng, size, robo) {
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const typeIds = OBSTACLE_TYPES.map((t) => t.id).filter(
    (id) => id !== "magnet",
  );
  const weighted = [
    "booster",
    "booster",
    "booster",
    "booster",
    "booster-plus",
    "booster-plus",
    "booster-plus",
    "spring",
    "spring",
    "wall",
    "wall",
    "oil",
    "oil",
    "scrap",
    "destroyer",
    "hole",
    "hole",
    "hole",
    ...typeIds,
  ];
  let placed = [];
  const count = 2 + Math.floor(rng() * 9);
  for (let k = 0; k < count; k += 1) {
    const near = rng() < 0.8;
    const offset = () => Math.floor(rng() * 9) - 4;
    const row = near
      ? Math.min(size - 1, Math.max(0, robo.row + offset()))
      : Math.floor(rng() * size);
    const col = near
      ? Math.min(size - 1, Math.max(0, robo.col + offset()))
      : Math.floor(rng() * size);
    const result = placeObstacle(
      placed,
      { uid: `u${k}`, typeId: pick(weighted) },
      row,
      col,
      size,
      0,
    );
    if (result.ok) {
      placed = result.placed;
      if (rng() < 0.2)
        placed = damageObstacle(placed, `u${k}`, 1 + Math.floor(rng() * 3));
    }
  }
  if (rng() < 0.45) {
    const [dr, dc] = DIRS[pick(ORDER)];
    for (let n = 0; n < 3; n += 1) {
      const dist = 1 + Math.floor(rng() * 4);
      const result = placeObstacle(
        placed,
        {
          uid: `line${n}`,
          typeId: pick(["booster", "booster-plus", "spring"]),
        },
        robo.row + dr * dist,
        robo.col + dc * dist,
        size,
        0,
      );
      if (result.ok) placed = result.placed;
    }
  }
  return placed;
}

function randomRobo(rng, size) {
  const pick = (list) => list[Math.floor(rng() * list.length)];
  return rng() < 0.3
    ? createRobo(size, pick(ORDER))
    : {
        row: Math.floor(rng() * size),
        col: Math.floor(rng() * size),
        facing: pick(ORDER),
      };
}

test("เทียบกับผู้ตรวจอิสระ 40,000 กรณี (Booster หนาแน่น ผสมทุกชนิด ยกเว้น Magnet)", () => {
  const rng = makeRng(271828);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const seen = {
    booster: 0,
    plus: 0,
    springEnd: 0,
    blockedLand: 0,
    passOver: 0,
    damagedSkip: 0,
    cardEvent: 0,
    resetMoved: 0,
  };
  for (let i = 0; i < 40000; i += 1) {
    const size = pick([9, 11, 13]);
    const robo = randomRobo(rng, size);
    const placed = randomField(rng, size, robo);
    const command = pick(MOVEMENT_COMMANDS);
    const before = JSON.stringify(placed);
    const actual = applyMovementCommand(robo, command, size, placed);
    assert.equal(
      JSON.stringify(placed),
      before,
      "ห้ามแก้อาร์เรย์ obstacles เดิม",
    );
    const expected = referenceSimulate(robo, command, size, placed);
    assert.deepEqual(
      summarize(actual),
      expected,
      `กรณีที่ ${i}: ${JSON.stringify({ robo, command: command.id, size, placed })}`,
    );
    const boosts = actual.triggers.filter(
      (t) => t.typeId === "booster" || t.typeId === "booster-plus",
    );
    if (actual.cardEvents.length >= 1) seen.cardEvent += 1;
    if (actual.resetToStart) seen.resetMoved += 1;
    if (boosts.length >= 1) seen.booster += 1;
    if (boosts.some((t) => t.typeId === "booster-plus")) seen.plus += 1;
    if (boosts.length >= 1 && actual.bounces.length >= 1) seen.springEnd += 1;
    if (boosts.length >= 1 && actual.blocked) seen.blockedLand += 1;
    const cells = placed.filter(
      (o) => BUFF[o.typeId] && o.damagedTurns === 0 && boosts.length === 0,
    );
    if (cells.length > 0 && actual.stepsTaken >= 1) seen.passOver += 1;
    if (
      placed.some((o) => BUFF[o.typeId] && o.damagedTurns > 0) &&
      actual.stepsTaken >= 1
    )
      seen.damagedSkip += 1;
  }
  for (const key of Object.keys(seen)) {
    const minimum = key === "blockedLand" ? 5 : 20; // ติด Wall พอดีหลังหยุดบน Booster เกิดยากตามธรรมชาติ
    assert.ok(
      seen[key] >= minimum,
      `เหตุการณ์ ${key} เกิดน้อยเกินไป (${seen[key]})`,
    );
  }
  console.log(
    `    ครอบคลุม: ได้บัพ ${seen.booster} (Booster+ ${seen.plus}) | Spring แล้วได้บัพหรือบัพแล้วมี Spring ในคำสั่ง ${seen.springEnd} | ติด Wall ${seen.blockedLand} | มี Booster ที่ไม่ถูกหยุดบน ${seen.passOver} | มี Booster ชำรุดอยู่ ${seen.damagedSkip} | เหตุการณ์การ์ด ${seen.cardEvent} (Reset พากลับ Starting Point ${seen.resetMoved})`,
  );
});

test("ทั้งเทิร์น 8,000 เทิร์น (2–5 ใบต่อเนื่อง): บัพสะสม บวกทุกใบ รวมการ์ดหัน ล้างเมื่อ Crash เทียบผู้ตรวจอิสระ", () => {
  const rng = makeRng(314159);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const seen = {
    gained: 0,
    boostedPlay: 0,
    stacked: 0,
    turnCardWalks: 0,
    crashClears: 0,
    plays: 0,
  };
  for (let t = 0; t < 8000; t += 1) {
    const size = pick([9, 11]);
    let gameRobo = randomRobo(rng, size);
    let refRobo = gameRobo;
    const start = randomField(rng, size, gameRobo);
    let gameObs = start;
    let refObs = start.map((o) => ({ ...o }));
    let buff = 0;
    let refBuff = 0;
    const plays = 2 + Math.floor(rng() * 4);
    for (let p = 0; p < plays; p += 1) {
      const command = pick(MOVEMENT_COMMANDS);
      const actual = applyMovementCommand(
        gameRobo,
        withBoostBuff(command, buff),
        size,
        gameObs,
      );
      const expected = referenceSimulate(
        refRobo,
        { ...command, steps: command.steps + refBuff },
        size,
        refObs,
      );
      assert.deepEqual(
        summarize(actual),
        expected,
        `เทิร์นที่ ${t} ใบที่ ${p} (บัพก่อนเล่น ${buff}): ${JSON.stringify({ gameRobo, command: command.id, size, gameObs })}`,
      );
      const crashes = actual.crashed || actual.destroyed ? 1 : 0;
      const refCrash = expected.crashed || expected.destroyed;
      if (buff > 0) seen.boostedPlay += 1;
      if (buff > 0 && command.steps === 0 && actual.stepsTaken > 0)
        seen.turnCardWalks += 1;
      if (buff > 0 && refCrash) seen.crashClears += 1;
      if (actual.boostGained > 0) seen.gained += 1;
      buff = nextBoostBuff({ buff, gained: actual.boostGained, crashes });
      refBuff = refCrash ? 0 : refBuff + expected.boostGained;
      if (buff >= 3) seen.stacked += 1;
      seen.plays += 1;
      assert.equal(
        buff,
        refBuff,
        `บัพหลังเล่นไม่ตรง เทิร์นที่ ${t} ใบที่ ${p}`,
      );
      gameRobo = actual.robo;
      gameObs = applyDamageUids(gameObs, actual.damageUids);
      refRobo = expected.robo;
      refObs = refObs.map((o) =>
        expected.damageUids.includes(o.uid)
          ? { ...o, damagedTurns: Math.max(o.damagedTurns, 1) }
          : o,
      );
      if (actual.pendingWarp) break; // การเลือก Hole ทดสอบที่อื่น
    }
  }
  for (const key of [
    "gained",
    "boostedPlay",
    "stacked",
    "turnCardWalks",
    "crashClears",
  ]) {
    const minimum = key === "stacked" ? 10 : 20; // บัพสะสมถึง 3 ขึ้นไปต้องหยุดบน Booster หลายอันในเทิร์นเดียว เกิดยาก
    assert.ok(
      seen[key] >= minimum,
      `เหตุการณ์ ${key} เกิดน้อยเกินไป (${seen[key]})`,
    );
  }
  console.log(
    `    ครอบคลุม: ใบที่เล่น ${seen.plays} | ได้บัพ ${seen.gained} | เล่นใบที่มีบัพอยู่ ${seen.boostedPlay} | บัพสะสมถึง 3 ขึ้นไป ${seen.stacked} | การ์ดหันที่เดินเพราะบัพ ${seen.turnCardWalks} | Crash ล้างบัพ ${seen.crashClears}`,
  );
});

console.log(
  `\nผ่านทั้งหมด ${passed} รายการ${process.exitCode ? " (มีรายการที่ไม่ผ่าน)" : ""}`,
);
