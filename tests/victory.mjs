// tests/victory.mjs — M6.1 ชุด A: คะแนน + ตัดสินชนะ + จบเกม + สุ่มหลายเกม (รันด้วย: node tests/victory.mjs)
import assert from "node:assert/strict";
import { createRules } from "../src/data/gameConfig.js";
import { checkVictory, createMatch } from "../src/game/rules/victory.js";
import { createProgress } from "../src/game/missions/missions.js";
import { createProgram, finishRevealAction, getProgramPhase, placeProgramAction, revealNextAction } from "../src/game/turn/programPhase.js";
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
const judge = (extra) =>
  checkVictory({ missionIds: ["fall", "crash", "chaos"], scores: [0, 0, 0], progress: createProgress(), crashCount: 0, rules: createRules(), ...extra });

test("คะแนน: ตามชนิดการ์ด ได้เฉพาะคนที่เปิด", () => {
  const points = { walk: 3, "walk-plus": 2, "walk-plus-plus": 1, "turn-left": 3, "turn-left-plus": 2, "turn-left-plus-plus": 1, "turn-right": 3, "turn-right-plus": 2, "turn-right-plus-plus": 1, "turn-around": 2 };
  for (const [typeId, value] of Object.entries(points))
    assert.deepEqual(run({ cards: [typeId, "walk"] }).match.scores, [value, 0], typeId);
});
test("การ์ดโดนโคตรไวรัส: ค่าเริ่มต้นไม่ได้คะแนน เปิดสวิตช์แล้วได้", () => {
  for (const [flag, expected] of [[false, [3, 0]], [true, [3, 3]]]) {
    let g = placeAll(makeGame({ cards: ["turn-left", "walk"], viruses: ["mega-virus"], rules: { scoreCancelledCard: flag } }));
    g = playTurn(playTurn(g));
    assert.equal(g.lastMove.cancelled, true);
    assert.deepEqual(g.match.scores, expected);
  }
});
test("ไม่มีใครเข้าเงื่อนไข = เล่นต่อ", () => assert.equal(judge({}), null));
test("ภารกิจครบ ชนะแม้คะแนนน้อย", () => {
  const out = judge({ scores: [1, 9, 9], progress: { ...createProgress(), fall: 2 } });
  assert.deepEqual([out.winners, out.reason], [[0], "goal"]);
});
test("ภารกิจครบชนะคนที่คะแนนถึงเป้า / ครบหลายคนเทียบคะแนน เท่ากันชนะร่วม", () => {
  const progress = { ...createProgress(), fall: 2 };
  assert.deepEqual(judge({ scores: [4, 17, 0], progress }).winners, [0]);
  const two = { ...progress, crash: 3 };
  assert.deepEqual(judge({ scores: [4, 11, 17], progress: two }).winners, [1]);
  assert.deepEqual(judge({ scores: [11, 11, 17], progress: two }).winners, [0, 1]);
});
test("Crash ครบ: คะแนนสูงสุดทั้งโต๊ะ / คนทำภารกิจครบในตานั้นชนะก่อน", () => {
  assert.deepEqual(judge({ scores: [2, 8, 8], crashCount: 3 }).winners, [1, 2]);
  assert.equal(judge({ scores: [2, 8, 8], crashCount: 3 }).reason, "crash");
  assert.deepEqual(judge({ scores: [2, 8, 8], crashCount: 3, progress: { ...createProgress(), crash: 3 } }).winners, [1]);
  assert.deepEqual(judge({ scores: [2, 8, 8], crashCount: 3, progress: { ...createProgress(), fall: 2 } }).winners, [0]);
});
test("คะแนนถึงเป้ากลางรอบ: เล่นต่อจนจบรอบ แล้วจึงตัดสิน ไม่มีแลกการ์ด", () => {
  let g = placeAll(makeGame({ cards: ["walk-plus-plus", "walk", "turn-left"], rules: { scoreTarget: 1 }, missions: ["fall", "crash", "chaos"] }));
  g = playTurn(g);
  assert.equal(g.match.result, null);
  g = playTurn(g);
  assert.equal(g.match.result, null);
  g = playTurn(g);
  assert.deepEqual(g.match.result.winners, [1, 2]); // 1 / 3 / 3 คะแนน คนที่แซงทีหลังชนะได้
  assert.equal(g.program, null);
  assert.equal(revealNextAction(g, {}).ok, false);
  assert.equal(placeProgramAction(g, { cardUid: "k0" }).ok, false);
});
test("Crash ครั้งที่ 3 จบเกมหลังกดจบตา", () => {
  const g = run({ cards: ["walk", "walk"], robo: { row: 0, col: 4, facing: "UP" }, crashCount: 2, missions: ["crash", "chaos"] });
  assert.equal(g.match.result.reason, "crash");
  assert.equal(g.crashCount, 3);
});
test("ไม่มี match = พฤติกรรมเดิม (ไม่มีฟิลด์ใหม่ใน patch)", () => {
  let g = makeGame({ cards: ["walk", "walk"] });
  delete g.match;
  g = placeAll(g);
  const out = revealNextAction(g, { randomFn: makeRng(2) });
  assert.equal("match" in out.patch, false);
  assert.equal("match" in finishRevealAction(apply(g, out), { step: 1 }).patch, false);
});

test("สุ่ม 600 เกม: เกมจบได้จริง ผลตรงกับผู้ตรวจแยก และ match ไม่เปลี่ยนการเดินของเกม", () => {
  const CARD = ["walk", "walk-plus", "walk-plus-plus", "turn-left", "turn-left-plus", "turn-right", "turn-right-plus-plus", "turn-around"];
  const VIRUS = [null, null, "broken-leg", "repair-yes", "repair-why", "genius", "loose-bolt", "mega-virus", "virus-dealer"];
  const OBSTACLE = ["wall", "oil", "scrap", "hole", "magnet", "destroyer", "spring", "booster", "reset"];
  const seen = { goal: 0, crash: 0, turns: 0 };
  for (let seed = 1; seed <= 600; seed += 1) {
    const rng = makeRng(seed);
    const pick = (list) => list[Math.floor(rng() * list.length)];
    const count = 2 + (seed % 5);
    const obstacles = [];
    while (obstacles.length < 18) {
      const row = Math.floor(rng() * 9);
      const col = Math.floor(rng() * 9);
      if (Math.abs(row - 4) <= 1 && Math.abs(col - 4) <= 1) continue;
      if (!obstacles.some((item) => item[1] === row && item[2] === col)) obstacles.push([pick(OBSTACLE), row, col]);
    }
    const target = seed % 3 === 0 ? 999 : 15; // 1 ใน 3 เกมตั้งเป้าคะแนนและภารกิจสูงมาก ให้ได้ทดสอบการจบด้วย Crash
    const needs = { fall: 2, crash: 3, "no-move": 2, "return-home": 1, "oil-master": 3, "straight-line": 6, chaos: 10 };
    const need = target === 999 ? Object.fromEntries(Object.keys(needs).map((id) => [id, 999])) : needs;
    let g = makeGame({ cards: Array(count).fill("walk"), obstacles, rules: { scoreTarget: target, missionNeeds: need } });
    const expected = Array(count).fill(0);
    for (let round = 0; round < 500 && !g.match.result; round += 1) {
      g.cardState = { ...g.cardState, hands: Array.from({ length: count }, (_, p) => [{ uid: `m${p}`, typeId: pick(CARD) }]) };
      g.virusState = { ...g.virusState, hands: Array.from({ length: count }, (_, p) => { const v = pick(VIRUS); return v ? [{ uid: `v${p}`, typeId: v }] : []; }) };
      g.program = createProgram({ firstPlayerIndex: 0, playerCount: count, step: 1 });
      g.exchange = null;
      g = placeAll(g);
      let guard = 0;
      while (g.program && getProgramPhase(g.program) === "reveal" && guard < 10) {
        guard += 1;
        const player = g.program.order[g.program.revealedCount];
        const typeId = g.program.slots[g.program.revealedCount].movement.typeId;
        const plain = { ...g };
        delete plain.match;
        const a = must(revealNextAction(g, { randomFn: makeRng(round) }), "reveal");
        const b = must(revealNextAction(plain, { randomFn: makeRng(round) }), "reveal plain");
        const { match: _ignored, ...rest } = a.patch;
        assert.deepEqual(rest, b.patch);
        g = apply(g, a);
        while (g.pendingWarp) g = apply(g, must(chooseWarpAction(g, { destinationUid: pick(g.pendingWarp.destinations).uid, randomFn: rng }), "warp"));
        if (!g.lastMove.cancelled) expected[player] += g.match.rules.cardPoints[typeId];
        g = apply(g, must(finishRevealAction(g, { step: 1, randomFn: rng, withExchange: true }), "finish"));
        seen.turns += 1;
        assert.deepEqual(g.match.scores, expected, `seed ${seed}`);
        // ผู้ตรวจแยก: เขียนเงื่อนไขจบเกมใหม่จากกติกา
        const m = g.match;
        let group = [...expected.keys()].filter((i) => m.progress[m.missionIds[i]] >= need[m.missionIds[i]]);
        if (group.length === 0) group = [...expected.keys()].filter((i) => expected[i] >= target);
        const roundOver = !g.program || getProgramPhase(g.program) !== "reveal" || g.crashCount >= 3;
        if (!roundOver) group = [];
        const byCrash = group.length === 0 && g.crashCount >= 3;
        if (byCrash) group = [...expected.keys()];
        const best = Math.max(...group.map((i) => expected[i]));
        assert.deepEqual(m.result?.winners ?? [], group.filter((i) => expected[i] === best), `seed ${seed}`);
        if (m.result) {
          seen[m.result.reason] += 1;
          break;
        }
      }
    }
    assert.ok(g.match.result, `seed ${seed} เกมไม่จบ`);
  }
  assert.ok(seen.goal > 0 && seen.crash > 0, JSON.stringify(seen));
});

console.log(`\nผ่านทั้งหมด ${passed} รายการ${process.exitCode ? " (มีรายการที่ไม่ผ่าน)" : ""}`);
