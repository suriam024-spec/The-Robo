// tests/booster.mjs — ทดสอบ The Booster / The Booster+ (M4.4a) และการทำงานร่วมกับชนิดอื่น (รันด้วย: node tests/booster.mjs)
// กติกา (OWNER ตัดสิน M4.4 ข้อ 1, 2, 7): ดูหัวไฟล์ src/game/obstacles/types/booster.js
//   · ทำงานเมื่อ Robo หยุด/ลงพอดีบนช่อง (เดินผ่านไม่ทำงาน หยุดเพราะติด Wall ก็ทำงาน นับเฉพาะช่องที่ก้าวเข้าไปใหม่)
//   · เดินเพิ่มทันที Booster 1 ก้าว / Booster+ 2 ก้าว ทิศเดิม เป็นก้าวปกติ (ตกแมพ/ชน Wall/ชนิดอื่นทำงาน)
//   · ไปหยุดบน Booster อีกอัน → ทำงานต่อ / ชำรุดทันที Booster 1 Turn, Booster+ 3 Turns
// ส่วนที่ 2: "ผู้ตรวจอิสระ" เขียนกติกาทุกชนิดแยกจากโค้ดเกม แล้วเทียบกับ applyMovementCommand บนสถานการณ์สุ่ม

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

test("B1/B2: ลงพอดีบน Booster แล้วเดินเพิ่ม 1 ก้าวทิศเดิม Booster ชำรุดทันที", () => {
  const r = run(up(8, 4), "walk-plus", [ob("A", "booster", 6, 4)]);
  assert.deepEqual(r.robo, up(4 + 1, 4));
  assert.equal(r.stepsTaken, 2);
  assert.equal(r.boostSteps, 1);
  assert.equal(r.retreatSteps, 0);
  assert.deepEqual(r.damageUids, ["A"]);
  assert.equal(r.crashed, false);
  assert.deepEqual(r.triggers, [
    { uid: "A", typeId: "booster", effect: "extend" },
  ]);
});

test("B2: Booster+ เดินเพิ่ม 2 ก้าว", () => {
  const r = run(up(8, 4), "walk-plus", [ob("A", "booster-plus", 6, 4)]);
  assert.deepEqual(r.robo, up(4, 4));
  assert.equal(r.boostSteps, 2);
  assert.deepEqual(r.damageUids, ["A"]);
});

test("B1: เดินผ่าน Booster กลางทางไม่ทำงาน", () => {
  const r = run(up(8, 4), "walk-plus-plus", [ob("A", "booster", 7, 4)]);
  assert.deepEqual(r.robo, up(5, 4));
  assert.equal(r.boostSteps, 0);
  assert.deepEqual(r.damageUids, []);
  assert.deepEqual(r.triggers, []);
});

test("B1: ยืนบน Booster อยู่แล้ว แค่หัน หรือเดินออก ไม่ทำงาน", () => {
  const turn = run(up(6, 4), "turn-left", [ob("A", "booster", 6, 4)]);
  assert.deepEqual(turn.robo, { row: 6, col: 4, facing: "LEFT" });
  assert.equal(turn.boostSteps, 0);
  assert.deepEqual(turn.damageUids, []);
  const out = run(up(6, 4), "walk", [ob("A", "booster", 6, 4)]);
  assert.deepEqual(out.robo, up(5, 4));
  assert.deepEqual(out.damageUids, []);
});

test("B1: หยุดบน Booster เพราะก้าวต่อไปติด Wall ก็ทำงาน (ก้าวเพิ่มติด Wall ไม่ขยับ แต่ Booster ชำรุด)", () => {
  const r = run(up(8, 4), "walk-plus-plus", [
    ob("A", "booster", 6, 4),
    ob("W", "wall", 5, 4),
  ]);
  assert.deepEqual(r.robo, up(6, 4));
  assert.equal(r.blocked, true);
  assert.equal(r.boostSteps, 1);
  assert.deepEqual(r.damageUids, ["A"]);
});

test("B3: Booster ที่ชำรุดไม่ทำงาน และครบ 1 Turn กลับมาใช้ได้ / Booster+ ต้องครบ 3 Turns", () => {
  const dmg = damageObstacle([ob("A", "booster", 6, 4)], "A", 1);
  const off = run(up(8, 4), "walk-plus", dmg);
  assert.deepEqual(off.robo, up(6, 4));
  assert.equal(off.boostSteps, 0);
  const after1 = tickDamage(dmg);
  assert.equal(run(up(8, 4), "walk-plus", after1).boostSteps, 1);
  let plus = damageObstacle([ob("P", "booster-plus", 6, 4)], "P", 3);
  plus = tickDamage(tickDamage(plus));
  assert.equal(run(up(8, 4), "walk-plus", plus).boostSteps, 0);
  plus = tickDamage(plus);
  assert.equal(run(up(8, 4), "walk-plus", plus).boostSteps, 2);
});

test("B2: ก้าวเพิ่มพาตกแมพ = ตกแมพ (Crash) กลับ Starting Point คงทิศ Booster ยังชำรุด", () => {
  const r = run(up(1, 4), "walk", [ob("A", "booster", 0, 4)]);
  assert.equal(r.crashed, true);
  assert.deepEqual(r.robo, up(4, 4));
  assert.deepEqual(r.damageUids, ["A"]);
});

test("B2: ก้าวเพิ่มเจอ Oil → Oil เพิ่มก้าวต่อ / เจอ Scrap หยุด / เจอ Destroyer พัง", () => {
  const oil = run(up(8, 4), "walk-plus", [
    ob("A", "booster", 6, 4),
    ob("O", "oil", 5, 4),
  ]);
  assert.deepEqual(oil.robo, up(3 + 1, 4));
  assert.equal(oil.boostSteps, 1);
  assert.equal(oil.extraSteps, 1);
  assert.deepEqual(oil.damageUids, ["A", "O"]);
  const scrap = run(up(8, 4), "walk-plus", [
    ob("A", "booster", 6, 4),
    ob("S", "scrap", 5, 4),
  ]);
  assert.deepEqual(scrap.robo, up(5, 4));
  assert.equal(scrap.stoppedBy, "scrap");
  const boom = run(up(8, 4), "walk-plus", [
    ob("A", "booster", 6, 4),
    ob("D", "destroyer", 5, 4),
  ]);
  assert.equal(boom.destroyed, true);
  assert.deepEqual(boom.robo, up(4, 4));
  assert.deepEqual(boom.damageUids, ["A", "D"]);
});

test("B2: ก้าวเพิ่มเข้า Hole → วาร์ปตามปกติ (ปลายทางเดียว)", () => {
  const r = run(up(8, 4), "walk-plus", [
    ob("A", "booster", 6, 4),
    ob("H1", "hole", 5, 4),
    ob("H2", "hole", 1, 1),
  ]);
  assert.deepEqual(r.robo, up(1, 1));
  assert.deepEqual(r.damageUids, ["A", "H2"]);
  assert.equal(r.boostSteps, 1);
});

test("B2: Booster ต่อกัน — ไปหยุดบน Booster อีกอันก็ทำงานต่อ (ทีละอัน) / Booster+ ตามด้วย Booster", () => {
  const two = run(up(8, 4), "walk-plus", [
    ob("A", "booster", 6, 4),
    ob("B", "booster", 5, 4),
  ]);
  assert.deepEqual(two.robo, up(4, 4));
  assert.equal(two.boostSteps, 2);
  assert.deepEqual(two.damageUids, ["A", "B"]);
  const mix = run(up(8, 4), "walk-plus", [
    ob("A", "booster-plus", 6, 4),
    ob("B", "booster", 4, 4),
  ]);
  assert.deepEqual(mix.robo, up(3, 4));
  assert.equal(mix.boostSteps, 3);
  assert.deepEqual(mix.damageUids, ["A", "B"]);
});

test("B2: ก้าวเพิ่มไปหยุดบน Spring → Spring ถอย 2 ช่อง (Booster ที่ทำงานแล้วชำรุด ไม่ทำงานซ้ำตอนถอยผ่าน)", () => {
  const r = run(up(8, 4), "walk-plus", [
    ob("A", "booster", 6, 4),
    ob("S", "spring", 5, 4),
  ]);
  assert.deepEqual(r.robo, up(7, 4));
  assert.deepEqual(r.bounces, [{ uid: "S", distance: 2 }]);
  assert.equal(r.boostSteps, 1);
  assert.deepEqual(r.damageUids, ["A", "S"]);
});

test("B2: Spring ถอยไปจบบน Booster → Booster เดินเพิ่มไปทิศถอย", () => {
  const r = run(up(7, 4), "walk-plus", [
    ob("S", "spring", 5, 4),
    ob("A", "booster", 7, 4),
  ]);
  assert.deepEqual(r.robo, up(8, 4));
  assert.deepEqual(r.bounces, [{ uid: "S", distance: 2 }]);
  assert.equal(r.boostSteps, 1);
  assert.deepEqual(r.damageUids, ["S", "A"]);
});

test("ขั้น Magnet: ก้าวเพิ่มไปจบในระยะ Magnet → Magnet ดึงหลังเดินจบ", () => {
  const r = run(up(8, 4), "walk-plus", [
    ob("A", "booster", 6, 4),
    ob("M", "magnet", 4, 3),
  ]);
  assert.deepEqual(r.robo, up(4, 3));
  assert.equal(r.magnetEvents.length, 1);
  assert.deepEqual(r.damageUids.sort(), ["A", "M"]);
});

test("กระโดด (jump): ก้าวเพิ่มของ Booster ในช่วงหลักก็กระโดด 2 ช่องเหมือนก้าวเพิ่มจาก Oil", () => {
  const jump = { id: "j", label: "jump", steps: 1, turn: "NONE", jump: true };
  const r = applyMovementCommand(up(8, 2), jump, 9, [ob("A", "booster", 6, 2)]);
  assert.deepEqual(r.robo, up(4, 2));
  assert.equal(r.boostSteps, 1);
  assert.deepEqual(r.damageUids, ["A"]);
});

test("กระโดด (jump): หลัง Spring ถอยแล้วไปจบบน Booster ก้าวเพิ่มเดินทีละช่อง (ไม่กระโดด) เพราะการถอยไม่ใช่การกระโดด", () => {
  const jump = { id: "j", label: "jump", steps: 1, turn: "NONE", jump: true };
  const r = applyMovementCommand(up(7, 2), jump, 9, [
    ob("S", "spring", 5, 2),
    ob("A", "booster", 7, 2),
  ]);
  // ถ้าก้าวเพิ่มกระโดด (2 ช่อง) Robo จะตกแมพที่ แถว 9 ต้องเดินทีละช่องไปหยุดที่ แถว 8
  assert.deepEqual(r.bounces, [{ uid: "S", distance: 2 }]);
  assert.deepEqual(r.robo, up(8, 2));
  assert.equal(r.boostSteps, 1);
  assert.equal(r.crashed, false);
});

test("ย้อนรอย (reverse): ก้าวเพิ่มไปทิศที่เคลื่อนที่จริง (ถอยหลัง) ทิศหันคงเดิม", () => {
  const back = {
    id: "b",
    label: "back",
    steps: 1,
    turn: "NONE",
    reverse: true,
  };
  const r = applyMovementCommand(up(4, 4), back, 9, [ob("A", "booster", 5, 4)]);
  assert.deepEqual(r.robo, up(6, 4));
  assert.equal(r.boostSteps, 1);
});

test("Virus ซ่อมได้ใช่ไหม? ซ่อม Booster ที่ชำรุดใต้ Robo → ทำงานเหมือนเพิ่งก้าวลง (เดินเพิ่ม 1 ก้าวทิศเคลื่อนที่)", () => {
  const field = [ob("A", "booster", 5, 4, 1)];
  const v = applyObstacleVirus({
    typeId: "repair-yes",
    robo: up(5, 4),
    obstacles: field,
    boardSize: 9,
    travel: "UP",
  });
  assert.deepEqual(v.robo, up(4, 4));
  assert.equal(v.immediate.engine.boostSteps, 1);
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
const BOOST_STEPS = { booster: 1, "booster-plus": 2 };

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
    boost: 0,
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

  // kind: "primary" | "retreat" | "boost" (ก้าวของ Booster ไม่นับรวมใน primary / retreat)
  // คืน { over: true } เมื่อเกิดผลที่จบทั้งคำสั่ง ไม่เช่นนั้นคืนจำนวนก้าวที่เดินได้ในช่วงนี้
  function walk(dr, dc, count, kind) {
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
      if (kind === "primary") out.primary += 1;
      else if (kind === "retreat") out.retreat += 1;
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
  let res = walk(dr, dc, Math.max(0, Math.floor(command.steps)), "primary");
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
      res = walk(dr, dc, distance, "retreat");
      continue;
    }
    if (BOOST_STEPS[o.typeId]) {
      kill(o);
      out.triggers.push([o.uid, "extend"]);
      out.boost += BOOST_STEPS[o.typeId];
      res = walk(dr, dc, BOOST_STEPS[o.typeId], "boost");
      continue;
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
    boostSteps: out.boost,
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
    boostSteps: r.boostSteps,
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

test("เทียบกับผู้ตรวจอิสระ 40,000 กรณี (Booster หนาแน่น ผสมทุกชนิด ยกเว้น Magnet)", () => {
  const rng = makeRng(271828);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const typeIds = OBSTACLE_TYPES.map((t) => t.id);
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
    ...typeIds.filter((id) => id !== "magnet"),
  ];
  const seen = {
    booster: 0,
    plus: 0,
    chain2: 0,
    boostOil: 0,
    boostCrash: 0,
    boostEnd: 0,
    boostSpring: 0,
    springBoost: 0,
    blockedLand: 0,
  };

  for (let i = 0; i < 40000; i += 1) {
    const size = pick([9, 11, 13]);
    const robo =
      rng() < 0.3
        ? createRobo(size, pick(ORDER))
        : {
            row: Math.floor(rng() * size),
            col: Math.floor(rng() * size),
            facing: pick(ORDER),
          };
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
    // บางกรณีวาง Booster เรียงเป็นแถวจาก Robo (ห่าง 1–4 ช่อง) เพื่อให้เกิดทอด Booster/Spring บ่อย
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
    if (boosts.length >= 1) seen.booster += 1;
    if (boosts.some((t) => t.typeId === "booster-plus")) seen.plus += 1;
    if (boosts.length >= 2) seen.chain2 += 1;
    if (boosts.length >= 1 && actual.extraSteps >= 1) seen.boostOil += 1;
    if (boosts.length >= 1 && actual.crashed) seen.boostCrash += 1;
    if (boosts.length >= 1 && actual.blocked) seen.blockedLand += 1;
    if (
      boosts.length >= 1 &&
      (actual.destroyed ||
        actual.stoppedBy ||
        actual.warp ||
        actual.pendingWarp ||
        actual.returnedToStart)
    )
      seen.boostEnd += 1;
    const order = actual.triggers.map((t) => t.typeId);
    const firstBoost = order.findIndex(
      (t) => t === "booster" || t === "booster-plus",
    );
    if (firstBoost >= 0 && order.slice(firstBoost + 1).includes("spring"))
      seen.boostSpring += 1;
    const firstSpring = order.indexOf("spring");
    if (
      firstSpring >= 0 &&
      order
        .slice(firstSpring + 1)
        .some((t) => t === "booster" || t === "booster-plus")
    )
      seen.springBoost += 1;
  }

  for (const key of Object.keys(seen)) {
    assert.ok(seen[key] > 20, `เหตุการณ์ ${key} เกิดน้อยเกินไป (${seen[key]})`);
  }
  console.log(
    `    ครอบคลุม: Booster ทำงาน ${seen.booster} (Booster+ ${seen.plus}) | ต่อกัน 2 อัน ${seen.chain2} | ก้าวเพิ่มเจอ Oil ${seen.boostOil} | ก้าวเพิ่มตกแมพ ${seen.boostCrash} | ก้าวเพิ่มจบด้วยชนิดอื่น ${seen.boostEnd} | Booster แล้ว Spring ${seen.boostSpring} | Spring แล้ว Booster ${seen.springBoost} | ติด Wall ${seen.blockedLand}`,
  );
});

console.log(
  `\nผ่านทั้งหมด ${passed} รายการ${process.exitCode ? " (มีรายการที่ไม่ผ่าน)" : ""}`,
);
