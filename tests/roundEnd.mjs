// tests/roundEnd.mjs — ทดสอบ Crash บังคับจบรอบ (M4.4c) (รันด้วย: node tests/roundEnd.mjs)
// กติกา (OWNER ตัดสิน): ดูหัวไฟล์ src/game/turn/roundEnd.js
//   · Crash ทุกแบบ (ตกแมพ / Destroyer / Crash จาก Virus) → จบรอบทันที ข้ามผู้เล่นที่เหลือ รอบใหม่เริ่มที่ผู้เล่นคนแรก
//   · การกลับ Starting Point ที่ไม่ใช่ Crash ไม่จบรอบ / ขั้นปิดรอบเหมือนปกติ + ล้างคิว Virus ที่รอผลเมื่อจบเพราะ Crash

import assert from "node:assert/strict";
import { applyMovementCommand, MOVEMENT_COMMANDS } from "../src/game/movement/movement.js";
import { OBSTACLE_TYPES, damageObstacle } from "../src/game/obstacles/obstacles.js";
import { createVirusState, playWithVirus } from "../src/game/viruses/virusPlay.js";
import { resolvePlay } from "../src/game/turn/playResolution.js";
import { crashEndsRound, decideNextTurn, finishRound } from "../src/game/turn/roundEnd.js";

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
const ob = (uid, typeId, row, col, damagedTurns = 0) => ({ uid, typeId, row, col, ownerIndex: 0, damagedTurns });
const up = (row, col) => ({ row, col, facing: "UP" });
const play = (robo, commandId, obstacles, immediate = null) =>
  resolvePlay({
    robo,
    obstacles,
    boardSize: 9,
    withVirus: { movementCancelled: false, command: cmd(commandId), immediate },
  });

console.log("ส่วนที่ 1: Crash แบบไหนทำให้จบรอบ");

test("crashEndsRound: Crash ตั้งแต่ 1 ครั้งขึ้นไปจบรอบ / ไม่มี Crash ไม่จบ", () => {
  assert.equal(crashEndsRound(0), false);
  assert.equal(crashEndsRound(1), true);
  assert.equal(crashEndsRound(2), true);
});

test("ตกแมพ → crashes 1 จบรอบ / พังจาก Destroyer → จบรอบ", () => {
  assert.equal(crashEndsRound(play(up(0, 4), "walk", []).crashes), true);
  assert.equal(
    crashEndsRound(play(up(8, 4), "walk-plus", [ob("D", "destroyer", 6, 4)]).crashes),
    true,
  );
});

test("Crash จาก Virus: ซ่อมได้ใช่ไหม? ซ่อม Destroyer ที่ชำรุดใต้ Robo → Robo พัง จบรอบ", () => {
  const r = play(up(6, 4), "turn-left", [ob("D", "destroyer", 6, 4, 1)], {
    uid: "v",
    typeId: "repair-yes",
    ownerIndex: 0,
  });
  assert.equal(r.crashes, 1);
  assert.equal(crashEndsRound(r.crashes), true);
});

test("Crash ทั้งจาก Movement และจาก Virus → ยังจบรอบ (นับ 2)", () => {
  const r = play(up(1, 4), "walk-plus", [ob("D", "destroyer", 4, 4, 1)], {
    uid: "v",
    typeId: "repair-yes",
    ownerIndex: 0,
  });
  assert.equal(r.crashes >= 1, true);
  assert.equal(crashEndsRound(r.crashes), true);
});

test("ไม่ใช่ Crash → ไม่จบรอบ: Hole ไม่มีปลายทาง / Reset / Booster / Scrap / Spring / วาร์ป / เดินปกติ", () => {
  const cases = [
    play(up(8, 4), "walk-plus", [ob("H", "hole", 6, 4)]),
    play(up(8, 4), "walk-plus", [ob("R", "reset", 6, 4)]),
    play(up(8, 4), "walk-plus", [ob("B", "booster", 6, 4)]),
    play(up(8, 4), "walk-plus", [ob("S", "scrap", 6, 4)]),
    play(up(8, 4), "walk-plus", [ob("S", "spring", 6, 4)]),
    play(up(8, 4), "walk-plus", [ob("H", "hole", 6, 4), ob("G", "hole", 1, 1)]),
    play(up(8, 4), "walk", []),
    play(up(8, 4), "walk-plus", [ob("W", "wall", 7, 4)]),
  ];
  for (const r of cases) assert.equal(crashEndsRound(r.crashes), false);
  // และการกลับ Starting Point ที่ไม่ใช่ Crash ต้องไม่นับเป็น Crash จริง
  assert.equal(cases[0].robo.row, 4);
  assert.equal(cases[1].robo.row, 4);
});

test("ทุกชนิด Obstacle: Crash เกิดเฉพาะตกแมพ/Destroyer เท่านั้น (ชนิดที่เหลือเดินไปหยุดไม่ทำให้ Crash)", () => {
  for (const { id } of OBSTACLE_TYPES) {
    const r = applyMovementCommand(up(8, 4), cmd("walk-plus"), 9, [ob("X", id, 6, 4)]);
    const crashed = r.crashed || r.destroyed;
    assert.equal(crashed, id === "destroyer", id);
  }
});

console.log("\nส่วนที่ 2: ใครเล่นต่อ (decideNextTurn)");

test("ไม่ Crash: ไปคนถัดไปตามทิศ / รอบจบเมื่อคนถัดไปคือผู้เล่นคนแรก", () => {
  assert.deepEqual(decideNextTurn({ currentIndex: 0, playerCount: 3, step: 1, firstPlayerIndex: 0, forced: false }), {
    nextIndex: 1,
    roundEnds: false,
    skipped: [],
  });
  assert.deepEqual(decideNextTurn({ currentIndex: 2, playerCount: 3, step: 1, firstPlayerIndex: 0, forced: false }), {
    nextIndex: 0,
    roundEnds: true,
    skipped: [],
  });
  // ทิศย้อน และผู้เล่นคนแรกไม่ใช่ 0
  assert.deepEqual(decideNextTurn({ currentIndex: 2, playerCount: 4, step: -1, firstPlayerIndex: 2, forced: false }), {
    nextIndex: 1,
    roundEnds: false,
    skipped: [],
  });
  assert.deepEqual(decideNextTurn({ currentIndex: 3, playerCount: 4, step: -1, firstPlayerIndex: 2, forced: false }), {
    nextIndex: 2,
    roundEnds: true,
    skipped: [],
  });
});

test("Crash: ข้ามผู้เล่นที่เหลือ กลับไปผู้เล่นคนแรก รอบจบ", () => {
  assert.deepEqual(decideNextTurn({ currentIndex: 0, playerCount: 3, step: 1, firstPlayerIndex: 0, forced: true }), {
    nextIndex: 0,
    roundEnds: true,
    skipped: [1, 2],
  });
  assert.deepEqual(decideNextTurn({ currentIndex: 1, playerCount: 4, step: 1, firstPlayerIndex: 0, forced: true }), {
    nextIndex: 0,
    roundEnds: true,
    skipped: [2, 3],
  });
  // ผู้เล่นคนสุดท้ายเป็นคน Crash เอง ไม่มีใครถูกข้าม
  assert.deepEqual(decideNextTurn({ currentIndex: 3, playerCount: 4, step: 1, firstPlayerIndex: 0, forced: true }), {
    nextIndex: 0,
    roundEnds: true,
    skipped: [],
  });
  // ทิศย้อน เริ่มที่ 2 ลำดับ 2,1,0,3: คน 1 Crash ข้าม 0 และ 3
  assert.deepEqual(decideNextTurn({ currentIndex: 1, playerCount: 4, step: -1, firstPlayerIndex: 2, forced: true }), {
    nextIndex: 2,
    roundEnds: true,
    skipped: [0, 3],
  });
});

test("ผู้เล่น 2 คน: Player 1 Crash ตั้งแต่ตาแรก → Player 2 ถูกข้าม", () => {
  assert.deepEqual(decideNextTurn({ currentIndex: 0, playerCount: 2, step: 1, firstPlayerIndex: 0, forced: true }), {
    nextIndex: 0,
    roundEnds: true,
    skipped: [1],
  });
});

console.log("\nส่วนที่ 3: ขั้นปิดรอบ (finishRound)");

test("ปิดรอบปกติ: ชำรุดลด 1, บัพหมด, แอนตี้ไวรัส+ หมดอายุ, คิวและโล่ใบถัดไปยังอยู่", () => {
  const vp = { pending: [{ uid: "q1", typeId: "broken-leg", ownerIndex: 1 }], blockNext: { uid: "a", typeId: "anti-virus" }, blockTurn: { uid: "b", typeId: "anti-virus-plus" } };
  const field = [ob("A", "oil", 1, 1, 2), ob("B", "scrap", 2, 2, 1), ob("C", "wall", 3, 3, 0)];
  const out = finishRound({ obstacles: field, virusPlay: vp, forced: false });
  assert.deepEqual(out.obstacles.map((o) => o.damagedTurns), [1, 0, 0]);
  assert.equal(out.boostBuff, 0);
  assert.equal(out.virusPlay.blockTurn, null);
  assert.deepEqual(out.virusPlay.pending, vp.pending);
  assert.deepEqual(out.virusPlay.blockNext, vp.blockNext);
});

test("ปิดรอบเพราะ Crash: ล้างคิวที่รอผลด้วย แต่โล่แอนตี้ไวรัสใบถัดไปยังอยู่ / แอนตี้ไวรัส+ หมดอายุ", () => {
  const vp = { pending: [{ uid: "q1", typeId: "broken-leg", ownerIndex: 1 }, { uid: "q2", typeId: "backtrack", ownerIndex: 2 }], blockNext: { uid: "a", typeId: "anti-virus" }, blockTurn: { uid: "b", typeId: "anti-virus-plus" } };
  const out = finishRound({ obstacles: [], virusPlay: vp, forced: true });
  assert.deepEqual(out.virusPlay.pending, []);
  assert.deepEqual(out.virusPlay.blockNext, vp.blockNext);
  assert.equal(out.virusPlay.blockTurn, null);
  assert.equal(out.boostBuff, 0);
});

test("ปิดรอบไม่แก้ข้อมูลเดิม และใช้กับ state เริ่มต้นได้", () => {
  const vp = { pending: [{ uid: "q1", typeId: "broken-leg", ownerIndex: 1 }], blockNext: null, blockTurn: { uid: "b" } };
  const field = damageObstacle([ob("A", "oil", 1, 1)], "A", 2);
  const before = JSON.stringify([vp, field]);
  finishRound({ obstacles: field, virusPlay: vp, forced: true });
  assert.equal(JSON.stringify([vp, field]), before);
  const empty = finishRound({ obstacles: [], virusPlay: createVirusState(), forced: true });
  assert.deepEqual(empty.virusPlay, { pending: [], blockNext: null, blockTurn: null });
});

test("Virus ที่ค้างในคิวถูกล้างตอน Crash แล้วไม่ไปติด Movement ใบแรกของรอบถัดไป", () => {
  const vp = { pending: [{ uid: "q1", typeId: "broken-leg", label: "x", ownerIndex: 1 }], blockNext: null, blockTurn: null };
  const next = finishRound({ obstacles: [], virusPlay: vp, forced: true }).virusPlay;
  const normal = playWithVirus(next, cmd("walk-plus"), null, 0);
  assert.equal(normal.command.steps, cmd("walk-plus").steps);
  assert.deepEqual(normal.applied, []);
  // ถ้าไม่ได้จบเพราะ Crash ขาหักที่ค้างยังทำงานกับใบถัดไป
  const kept = finishRound({ obstacles: [], virusPlay: vp, forced: false }).virusPlay;
  const affected = playWithVirus(kept, cmd("walk-plus"), null, 0);
  assert.equal(affected.command.steps, cmd("walk-plus").steps - 1);
});

console.log("\nส่วนที่ 4: ทั้งรอบ (สุ่มตรวจเทียบผู้ตรวจอิสระ)");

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

test("สุ่ม 20,000 รอบ: ลำดับผู้เล่นที่ได้เล่นจริงตรงกับผู้ตรวจอิสระ (ไม่เกินจำนวนผู้เล่น ไม่ข้ามคนก่อน Crash ไม่เล่นหลัง Crash)", () => {
  const rng = makeRng(8675309);
  let crashRounds = 0;
  let skippedTotal = 0;
  let fullRounds = 0;
  for (let i = 0; i < 20000; i += 1) {
    const playerCount = 2 + Math.floor(rng() * 5);
    const step = rng() < 0.5 ? 1 : -1;
    const firstPlayerIndex = Math.floor(rng() * playerCount);
    // ผู้ตรวจอิสระ: ลำดับผู้เล่นของรอบตามทิศ และตำแหน่งที่ Crash (หรือไม่มี)
    const order = Array.from({ length: playerCount }, (_, k) => (((firstPlayerIndex + step * k) % playerCount) + playerCount) % playerCount);
    const crashAt = rng() < 0.6 ? Math.floor(rng() * playerCount) : -1;
    const played = [];
    let current = firstPlayerIndex;
    let rounds = 0;
    let turns = 0;
    for (;;) {
      played.push(current);
      turns += 1;
      const k = order.indexOf(current);
      const forced = k === crashAt;
      const decision = decideNextTurn({ currentIndex: current, playerCount, step, firstPlayerIndex, forced });
      if (decision.roundEnds) {
        rounds += 1;
        const expectedLength = crashAt >= 0 ? crashAt + 1 : playerCount;
        assert.deepEqual(played, order.slice(0, expectedLength), `รอบที่ ${i}`);
        assert.deepEqual(decision.skipped, order.slice(expectedLength), `ข้ามไม่ตรง รอบที่ ${i}`);
        assert.equal(decision.nextIndex, firstPlayerIndex);
        if (crashAt >= 0) {
          crashRounds += 1;
          skippedTotal += decision.skipped.length;
        } else fullRounds += 1;
        break;
      }
      current = decision.nextIndex;
      assert.ok(turns <= playerCount, "รอบต้องจบภายในจำนวนผู้เล่น");
    }
    assert.equal(rounds, 1);
  }
  assert.ok(crashRounds > 1000 && fullRounds > 1000 && skippedTotal > 1000);
  console.log(`    ครอบคลุม: รอบที่มี Crash ${crashRounds} (ข้ามผู้เล่นรวม ${skippedTotal} คน) | รอบเล่นครบทุกคน ${fullRounds}`);
});

console.log(`\nผ่านทั้งหมด ${passed} รายการ${process.exitCode ? " (มีรายการที่ไม่ผ่าน)" : ""}`);