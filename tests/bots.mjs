// tests/bots.mjs — บอทชุด A (รันด้วย: node tests/bots.mjs)
import assert from "node:assert/strict";
import { rateCard } from "../src/game/bots/bot.js";
import { nextBotStep } from "../src/game/bots/driver.js";
import { botView, playBotGame } from "../src/game/bots/simulate.js";
import { createRules } from "../src/data/gameConfig.js";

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
const view = (mission, robo) => ({ boardSize: 9, robo, obstacles: [], mission, rules: createRules(), line: { dir: null, cells: 0 } });
const walk = { uid: "a", typeId: "walk" };
const turn = { uid: "b", typeId: "turn-left" };

test("เลี่ยงตกแมพ แต่ถ้าภารกิจคือตกแมพจะเลือกตก", () => {
  const edge = { row: 0, col: 4, facing: "UP" };
  assert.ok(rateCard(view("chaos", edge), turn) > rateCard(view("chaos", edge), walk));
  assert.ok(rateCard(view("fall", edge), walk) > rateCard(view("fall", edge), turn));
});
test("Return Home เลือกเดินเข้าจุดเริ่ม / No Movement เลือกหัน", () => {
  const below = { row: 5, col: 4, facing: "UP" };
  assert.ok(rateCard(view("return-home", below), walk) > rateCard(view("return-home", below), turn));
  assert.ok(rateCard(view("no-move", below), turn) > rateCard(view("no-move", below), walk));
});
test("บอทเห็นเฉพาะมือและภารกิจของตัวเอง", () => {
  const { game } = playBotGame({ levels: ["medium", "easy"], seed: 3 });
  const seen = botView(game, 0);
  assert.deepEqual(Object.keys(seen).sort(), ["boardSize", "hand", "line", "mission", "obstacles", "robo", "rules", "virusHand"]);
  assert.equal(seen.mission, game.match.missionIds[0]);
});
test("seed เดียวกันได้ผลเดิม", () => {
  const run = () => playBotGame({ levels: ["medium", "medium", "easy"], seed: 11 }).game.match;
  assert.deepEqual(run().result, run().result);
  assert.deepEqual(run().scores, run().scores);
});
test("900 เกม ทุกจำนวนผู้เล่นและขนาดกระดาน จบได้ การ์ดไม่หายไม่เพิ่ม", () => {
  for (let seed = 1; seed <= 900; seed += 1) {
    const count = 2 + (seed % 5);
    const levels = Array.from({ length: count }, (_, i) => (i % 2 ? "medium" : "easy"));
    const { game } = playBotGame({ levels, seed, boardSize: [9, 11, 13][seed % 3] });
    const { hands, drawPile, discardPile } = game.cardState;
    assert.equal(hands.flat().length + drawPile.length + discardPile.length, 40, `seed ${seed}`);
    assert.ok(game.match.result.winners.length > 0);
  }
});
test("ระดับปานกลางชนะบ่อยกว่าระดับง่าย (2 ต่อ 2, 1,000 เกม)", () => {
  const wins = { easy: 0, medium: 0 };
  for (let seed = 1; seed <= 1000; seed += 1) {
    const levels = seed % 2 ? ["easy", "medium", "easy", "medium"] : ["medium", "easy", "medium", "easy"];
    const { game } = playBotGame({ levels, seed: seed + 5000 });
    for (const winner of game.match.result.winners) wins[levels[winner]] += 1;
  }
  const share = wins.medium / (wins.medium + wins.easy);
  console.log(`        สัดส่วนชนะของปานกลาง ${Math.round(share * 100)}%`);
  assert.ok(share > 0.55);
});

test("บนจอ: ไม่มีบอทไม่กดแทนเลย / คนเดียวข้ามส่งต่อ / หลายคนยังต้องส่งต่อ / บอทล้วนกดปุ่มส่วนรวมให้", () => {
  const program = { order: [0, 1, 2], slots: [], placedCount: 0, revealedCount: 0 };
  const state = (bots, phase, extra = {}) => ({ phase, players: bots.map((bot) => ({ bot })), program, programStage: "placing", turnActive: false, ...extra });
  assert.equal(nextBotStep(state([null, null], "handoff")), null);
  assert.equal(nextBotStep(state([null, "easy"], "handoff")).type, "startTurn");
  assert.equal(nextBotStep(state([null, null, "easy"], "handoff")), null);
  assert.equal(nextBotStep(state(["easy", null], "handoff")).type, "place");
  const waiting = { programStage: "done", waiting: true };
  assert.equal(nextBotStep(state(["easy", "easy"], "board", waiting)).type, "endRound");
  assert.equal(nextBotStep(state([null, "easy"], "board", waiting)), null);
});

console.log(`\nผ่านทั้งหมด ${passed} รายการ${process.exitCode ? " (มีรายการที่ไม่ผ่าน)" : ""}`);
