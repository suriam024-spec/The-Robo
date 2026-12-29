// tests/missions.mjs — M6.1 ชุด A: ภารกิจ (รันด้วย: node tests/missions.mjs)
import assert from "node:assert/strict";
import { createRules, DEFAULT_RULES } from "../src/data/gameConfig.js";
import { createMatch } from "../src/game/rules/victory.js";
import { countTurn, createProgress, dealMissions, getAvailableMissions } from "../src/game/missions/missions.js";
import { createProgram, finishRevealAction, placeProgramAction, revealNextAction } from "../src/game/turn/programPhase.js";
import { chooseWarpAction } from "../src/game/turn/turnActions.js";
import { createVirusState } from "../src/game/viruses/virusPlay.js";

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

// ---------- เกมทดสอบ: Robo ที่กลางกระดาน 9x9 (4,4) ----------
const SPARE = Array.from({ length: 40 }, (_, i) => ({ uid: `d${i}`, typeId: "walk" }));
function makeGame({ cards, viruses = [], obstacles = [], robo = { row: 4, col: 4, facing: "UP" }, missions, rules, crashCount = 0 }) {
  const n = cards.length;
  const players = cards.map((_, i) => ({ name: `P${i + 1}` }));
  const match = createMatch({ playerCount: n, obstacleTypeIds: ["oil"], rules: createRules(rules), randomFn: makeRng(1) });
  if (missions) match.missionIds = missions;
  return {
    robo, crashCount, boardSize: 9, players, currentIndex: 0, firstPlayerIndex: 0,
    placedObstacles: obstacles.map(([typeId, row, col], i) => ({ uid: `o${i}`, typeId, row, col, damagedTurns: 0, ownerIndex: 0 })),
    cardState: { hands: cards.map((typeId, p) => [{ uid: `m${p}`, typeId }, { uid: `k${p}`, typeId: "walk" }]), drawPile: [...SPARE], discardPile: [] },
    virusState: { hands: cards.map((_, p) => (viruses[p] ? [{ uid: `v${p}`, typeId: viruses[p] }] : [])), drawPile: [], discardPile: [] },
    virusPlay: createVirusState(), attachedVirusUid: null, pendingWarp: null, deferredVirus: null, boostBuff: 0,
    roundForcedEnd: false, cardPlayed: false, lastMove: null, protectCount: 0, cardLog: "",
    program: createProgram({ firstPlayerIndex: 0, playerCount: n, step: 1 }),
    match,
  };
}
function must(out, label) {
  assert.ok(out.ok, `${label}: ${out.reason}`);
  return out;
}
const apply = (g, out) => ({ ...g, ...out.patch });
function placeAll(g) {
  for (let p = 0; p < g.players.length; p += 1)
    g = apply(g, must(placeProgramAction(g, { cardUid: `m${p}`, virusUid: g.virusState.hands[p][0]?.uid }), "place"));
  return g;
}
// เปิด 1 ใบ (เลือก Hole ให้ถ้าต้องเลือก) แล้วจบตา
function playTurn(g) {
  g = apply(g, must(revealNextAction(g, { randomFn: makeRng(2) }), "reveal"));
  while (g.pendingWarp) g = apply(g, must(chooseWarpAction(g, { destinationUid: g.pendingWarp.destinations[0].uid, randomFn: makeRng(3) }), "warp"));
  return apply(g, must(finishRevealAction(g, { step: 1, randomFn: makeRng(4), withExchange: true }), "finish"));
}
const run = (options) => playTurn(placeAll(makeGame(options)));
const progress = (options) => run(options).match.progress;

test("แจกภารกิจ: ไม่ซ้ำ 2-6 คน / ไม่มี Oil ไม่แจก Oil Master", () => {
  for (let seed = 0; seed < 500; seed += 1) {
    for (let n = 2; n <= 6; n += 1) {
      for (const types of [["wall"], ["wall", "oil"]]) {
        const dealt = dealMissions(n, types, makeRng(seed * 10 + n));
        assert.equal(new Set(dealt).size, n);
        if (!types.includes("oil")) assert.ok(!dealt.includes("oil-master"));
      }
    }
  }
  assert.equal(getAvailableMissions(["wall"]).length, 6);
  assert.equal(getAvailableMissions(["oil"]).length, 7);
});
test("createRules: ปรับค่าได้บางตัว ค่าเริ่มต้นไม่ถูกแก้", () => {
  const rules = createRules({ scoreTarget: 9, cardPoints: { walk: 7 }, missionNeeds: { chaos: 3 } });
  assert.equal(rules.scoreTarget, 9);
  assert.equal(rules.cardPoints.walk, 7);
  assert.equal(rules.cardPoints["walk-plus"], 2);
  assert.equal(rules.missionNeeds.chaos, 3);
  assert.equal(rules.missionNeeds.fall, 2);
  assert.equal(DEFAULT_RULES.cardPoints.walk, 3);
});
test("ตกแมพ: นับตกแมพและพังอย่างละ 1", () => {
  const p = progress({ cards: ["walk", "walk"], robo: { row: 0, col: 4, facing: "UP" } });
  assert.equal(p.fall, 1);
  assert.equal(p.crash, 1);
});
test("Destroyer: นับพัง ไม่นับตกแมพ นับ Chaos 1", () => {
  const p = progress({ cards: ["walk", "walk"], obstacles: [["destroyer", 3, 4]] });
  assert.deepEqual([p.fall, p.crash, p.chaos], [0, 1, 1]);
});
test("Virus ซ่อม Destroyer ใต้ Robo: พังจาก Virus ก็นับ", () => {
  let g = makeGame({ cards: ["turn-left", "walk"], viruses: ["repair-yes"], obstacles: [["destroyer", 4, 4]] });
  g.placedObstacles[0].damagedTurns = 2;
  g = playTurn(placeAll(g));
  assert.equal(g.crashCount, 1);
  assert.equal(g.match.progress.crash, 1);
});
test("Oil 2 อันในตาเดียว: Oil Master +1 แต่ Chaos +2", () => {
  const p = progress({ cards: ["walk", "walk"], obstacles: [["oil", 3, 4], ["oil", 2, 4]] });
  assert.deepEqual([p["oil-master"], p.chaos], [1, 2]);
});
test("Oil ชำรุด / Obstacle ชำรุด ไม่นับ", () => {
  const g = makeGame({ cards: ["walk", "walk"], obstacles: [["oil", 3, 4]] });
  g.placedObstacles[0].damagedTurns = 1;
  const p = playTurn(placeAll(g)).match.progress;
  assert.deepEqual([p["oil-master"], p.chaos], [0, 0]);
});
test("No Movement: ทั้งรอบลงการ์ดหันและไม่ออกจากช่อง นับ 1", () => {
  let g = placeAll(makeGame({ cards: ["turn-left", "turn-right", "turn-around"] }));
  g = playTurn(playTurn(g));
  assert.equal(g.match.progress["no-move"], 0); // ยังไม่จบรอบ
  g = playTurn(g);
  assert.equal(g.match.progress["no-move"], 1);
});
test("No Movement: มีการ์ดเดินในรอบ (แม้ติด Wall) ไม่นับ ไม่ว่าจะลงก่อนหรือหลัง", () => {
  for (const cards of [["turn-left", "walk"], ["walk", "turn-left"]]) {
    for (const obstacles of [[], [["wall", 3, 4]]]) {
      let g = placeAll(makeGame({ cards, obstacles }));
      g = playTurn(playTurn(g));
      assert.equal(g.match.progress["no-move"], 0, `${cards} ${obstacles}`);
    }
  }
});
test("No Movement: เดินออกแล้วถูก Spring ดีดกลับที่เดิม ไม่นับ", () => {
  let g = placeAll(makeGame({ cards: ["walk-plus", "turn-left"], obstacles: [["spring", 2, 4]] }));
  g = playTurn(playTurn(g));
  assert.equal(g.match.progress["no-move"], 0);
});
test("No Movement: สะสมข้ามรอบ / เปิดโหมดติดกันแล้วรอบที่เสียจะล้าง", () => {
  const turn = (typeId) => ({ typeId, start: { row: 4, col: 4 }, end: { row: 4, col: 4 }, segments: [] });
  for (const [noMoveConsecutive, expected] of [[false, 1], [true, 0]]) {
    const rules = createRules({ noMoveConsecutive });
    let state = { progress: createProgress(), line: { dir: null, cells: 0 }, roundStill: true };
    for (const typeId of ["turn-left", "walk"])
      state = countTurn({ ...state, turn: turn(typeId), boardSize: 9, rules, roundEnds: true });
    assert.equal(state.progress["no-move"], expected);
    assert.equal(state.roundStill, true);
  }
});
test("Return Home: เดินจบที่จุดเริ่ม นับ / เดินผ่าน / ยืนอยู่แล้วหัน ไม่นับ", () => {
  const below = { row: 5, col: 4, facing: "UP" };
  assert.equal(progress({ cards: ["walk", "walk"], robo: below })["return-home"], 1);
  assert.equal(progress({ cards: ["walk-plus", "walk"], robo: below })["return-home"], 0);
  assert.equal(progress({ cards: ["turn-left", "walk"] })["return-home"], 0);
});
test("Return Home: Oil ช่วยเดินเข้าจุดเริ่ม นับ", () => {
  const p = progress({ cards: ["walk", "walk"], robo: { row: 7, col: 4, facing: "UP" }, obstacles: [["oil", 6, 4], ["oil", 5, 4]] });
  assert.equal(p["return-home"], 1);
});
test("Return Home: ตกแมพ / Hole ไม่มีปลายทาง / Reset / Magnet / Spring ไม่นับ", () => {
  const cases = [
    { robo: { row: 0, col: 4, facing: "UP" } },
    { robo: { row: 2, col: 4, facing: "UP" }, obstacles: [["hole", 1, 4]] },
    { robo: { row: 2, col: 4, facing: "UP" }, obstacles: [["reset", 1, 4]] },
    { robo: { row: 2, col: 2, facing: "UP" }, obstacles: [["destroyer", 1, 2]] },
    { robo: { row: 3, col: 4, facing: "UP" }, obstacles: [["spring", 2, 4]] },
  ];
  for (const options of cases) {
    const g = run({ cards: ["walk", "walk"], ...options });
    assert.equal(g.match.progress["return-home"], 0, JSON.stringify(options));
  }
});
test("Straight Line: ต่อข้ามตาได้ / หันแล้วเริ่มใหม่ / ค่าสูงสุดไม่หาย", () => {
  let g = placeAll(makeGame({ cards: ["walk-plus", "walk-plus", "turn-left-plus"], robo: { row: 8, col: 4, facing: "UP" } }));
  g = playTurn(playTurn(g));
  assert.equal(g.match.progress["straight-line"], 4);
  g = playTurn(g);
  assert.deepEqual(g.match.line, { dir: "LEFT", cells: 1 });
  assert.equal(g.match.progress["straight-line"], 4);
});
test("Straight Line: ถูกดีด/วาร์ป เริ่มใหม่", () => {
  const g = run({ cards: ["walk-plus", "walk"], obstacles: [["spring", 2, 4]] });
  assert.equal(g.match.line.cells, 0);
});
test("Hole เลือกปลายทาง: Hole นับ Chaos ครั้งเดียว และถือว่าขยับ", () => {
  const p = progress({ cards: ["walk", "walk"], obstacles: [["hole", 3, 4], ["hole", 0, 0], ["hole", 8, 8]] });
  assert.deepEqual([p.chaos, p["no-move"]], [1, 0]);
});
test("Magnet cancel นับ Chaos", () => {
  const p = progress({ cards: ["turn-left", "walk"], obstacles: [["magnet", 2, 3], ["magnet", 2, 5]], robo: { row: 2, col: 4, facing: "UP" } });
  assert.equal(p.chaos, 2);
});

test("Straight Line: หันออกแล้วหันกลับทิศเดิม ต้องนับใหม่", () => {
  let g = placeAll(makeGame({ cards: ["walk", "turn-left", "turn-right", "walk"], robo: { row: 8, col: 4, facing: "UP" } }));
  g = playTurn(playTurn(playTurn(playTurn(g))));
  assert.deepEqual(g.match.line, { dir: "UP", cells: 1 });
});
test("Return Home: เริ่มตาที่จุดเริ่มอยู่แล้ว ออกไปแล้วเดินกลับในตาเดียว ไม่นับ", () => {
  const seg = (from, to) => ({ kind: "movement", from, to, turned: false, interrupted: false, walked: true, crashed: false, destroyed: false, triggers: [] });
  const home = { row: 4, col: 4 };
  const away = { row: 3, col: 4 };
  const turn = { typeId: "walk", start: home, end: home, segments: [seg(home, away), seg(away, home)] };
  const out = countTurn({ progress: createProgress(), line: { dir: null, cells: 0 }, turn, boardSize: 9, rules: createRules() });
  assert.equal(out.progress["return-home"], 0);
});
test("Virus ซ่อม Scrap ใต้ Robo (Robo ไม่ออกจากช่อง) ยังนับ No Movement", () => {
  const g = makeGame({ cards: ["turn-left", "turn-right"], viruses: ["repair-yes"], obstacles: [["scrap", 4, 4]] });
  g.placedObstacles[0].damagedTurns = 1;
  const p = playTurn(playTurn(placeAll(g))).match.progress;
  assert.deepEqual([p["no-move"], p.chaos], [1, 1]);
});
test("น็อตหลุด + ซ่อม Hole ใต้ Robo แล้ววาร์ป จากนั้นหันเฉย ๆ = ขยับ", () => {
  let g = makeGame({ cards: ["walk", "turn-left"], viruses: ["loose-bolt", "repair-yes"], obstacles: [["hole", 4, 4], ["hole", 0, 0], ["hole", 8, 8]] });
  g.placedObstacles[0].damagedTurns = 3;
  g.placedObstacles[0].row = 3; // ตาแรกเดินขึ้นไปยืนบน Hole ที่ชำรุด
  g = playTurn(placeAll(g));
  g = playTurn(g);
  assert.equal(g.lastMove.virusResult.typeId, "repair-yes");
  assert.equal(g.match.progress["no-move"], 0);
});

test("น็อตหลุด + วาร์ปไปเข้าระยะ Magnet: Magnet ที่ดูดตอนวาร์ปนับ Chaos ด้วย", () => {
  let g = makeGame({ cards: ["walk", "turn-left"], viruses: ["loose-bolt", "repair-yes"], obstacles: [["hole", 3, 4], ["hole", 0, 0], ["hole", 8, 8], ["magnet", 1, 1]] });
  g.placedObstacles[0].damagedTurns = 3;
  g = playTurn(placeAll(g));
  const before = g.match.progress.chaos;
  g = playTurn(g);
  assert.deepEqual([g.robo.row, g.robo.col], [1, 1]);
  assert.equal(g.match.progress.chaos - before, 2); // Hole 1 + Magnet 1
});

console.log(`\nผ่านทั้งหมด ${passed} รายการ${process.exitCode ? " (มีรายการที่ไม่ผ่าน)" : ""}`);
