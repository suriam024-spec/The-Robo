// tests/draw.mjs — ขั้นจั่ว Virus (M5.5 ชุด A) (รันด้วย: node tests/draw.mjs)
// กติกา (OWNER): หลัง Hack ทุกคนเข้าตาตามลำดับตา (แม้สลับไม่ได้) สลับได้เฉพาะคนที่มี Virus ตั้งแต่ 2 ใบขึ้นไป "อยู่แล้ว" ก่อนจั่วเติม
//   สลับ = Virus 1 ใบ → ใต้กอง แล้วจั่วใบบนสุด 1 ใบ (จำนวนในมือเท่าเดิม แม้มีเกิน 2 ใบ) คนละ 1 ครั้ง
//   คนที่ Virus ไม่ถึง 2 ใบสลับไม่ได้ ได้จั่วเติมให้ครบ 2 ใบตอนจบขั้น / มือ Movement ว่างจั่ว 4 ใบตอนจบขั้นเหมือนเดิม
// โค้ดอยู่ที่ src/game/turn/draw.js + programPhase.js (finishHackAction withDraw / finishDrawAction)

import assert from "node:assert/strict";
import {
  canSwapVirus,
  createDraw,
  getDrawPhase,
  nextDrawer,
  skipDrawAction,
  swapVirusAction,
} from "../src/game/turn/draw.js";
import { createHack, skipHackAction } from "../src/game/turn/hack.js";
import {
  finishDrawAction,
  finishHackAction,
  getProgramPhase,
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
const apply = (g, patch) => ({ ...g, ...patch });
const uidsOf = (hands) => hands.map((h) => h.map((c) => c.uid));
const pile = (list) => list.map((c) => c.uid);

// virus = มือ Virus ของแต่ละคน (รายการชนิด) / movement = มือ Movement / drawPile ชื่อ vd0.. ที่ปลายกองคือใต้กอง
function makeGame({
  virus,
  movement = null,
  first = 0,
  step = 1,
  drawViruses = 12,
  discardViruses = 0,
}) {
  const p = virus.length;
  return {
    players: Array.from({ length: p }, (_, i) => ({ name: `Player ${i + 1}` })),
    firstPlayerIndex: first,
    cardLog: "",
    cardState: {
      hands: (movement ?? virus.map(() => ["walk", "walk"])).map((list, pl) =>
        list.map((typeId, i) => ({ uid: `m${pl}_${i}`, typeId })),
      ),
      drawPile: Array.from({ length: 30 }, (_, i) => ({
        uid: `d${i}`,
        typeId: "walk",
      })),
      discardPile: [],
    },
    virusState: {
      hands: virus.map((list, pl) =>
        list.map((typeId, i) => ({ uid: `v${pl}_${i}`, typeId })),
      ),
      drawPile: Array.from({ length: drawViruses }, (_, i) => ({
        uid: `vd${i}`,
        typeId: "broken-leg",
      })),
      discardPile: Array.from({ length: discardViruses }, (_, i) => ({
        uid: `vx${i}`,
        typeId: "anti-virus",
      })),
    },
    hack: null,
    draw: createDraw({ firstPlayerIndex: first, playerCount: p, step }),
  };
}
const BL = "broken-leg";
const AV = "anti-virus";

console.log("ส่วนที่ 1: ลำดับตา / สิทธิ์สลับ / ข้าม");

test("createDraw: ลำดับตามผู้เล่นคนแรกและทิศ / เริ่มที่ acting / nextDrawer / ไม่มี draw = null", () => {
  const a = createDraw({ firstPlayerIndex: 2, playerCount: 4, step: 1 });
  assert.deepEqual(a.order, [2, 3, 0, 1]);
  assert.equal(getDrawPhase(a), "acting");
  assert.equal(nextDrawer(a), 2);
  assert.equal(a.swapCount, 0);
  const b = createDraw({ firstPlayerIndex: 1, playerCount: 3, step: -1 });
  assert.deepEqual(b.order, [1, 0, 2]);
  assert.equal(getDrawPhase(null), null);
  assert.equal(nextDrawer(null), null);
});

test("canSwapVirus: 0 และ 1 ใบสลับไม่ได้ / ตั้งแต่ 2 ใบขึ้นไปสลับได้ (รวมเกิน 2 ใบ)", () => {
  const g = makeGame({
    virus: [[], [BL], [BL, AV], [BL, AV, BL], [BL, AV, BL, AV]],
  });
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((i) => canSwapVirus(g, i)),
    [false, false, true, true, true],
  );
});

test("ข้ามทุกคนตามลำดับตา → done / ข้ามต่อไม่ได้ / ไม่แก้ game เดิม / ไม่แตะการ์ด / swapCount 0", () => {
  let g = makeGame({ virus: [[BL], [BL, AV], []], first: 1 });
  const before = JSON.stringify(g);
  const out = skipDrawAction(g);
  assert.equal(JSON.stringify(g), before);
  assert.equal(nextDrawer(g.draw), 1);
  g = apply(g, out.patch);
  assert.equal(nextDrawer(g.draw), 2);
  g = apply(g, skipDrawAction(g).patch);
  g = apply(g, skipDrawAction(g).patch);
  assert.equal(getDrawPhase(g.draw), "done");
  assert.equal(nextDrawer(g.draw), null);
  assert.equal(g.draw.swapCount, 0);
  assert.equal(skipDrawAction(g).reason, "not-acting");
  assert.equal(skipDrawAction({ ...g, draw: null }).reason, "no-draw");
  assert.equal(
    JSON.stringify(g.virusState),
    JSON.stringify(makeGame({ virus: [[BL], [BL, AV], []], first: 1 }).virusState),
  );
});

console.log("ส่วนที่ 2: สลับ Virus ใต้กอง");

test("สลับเมื่อมีครบ 2 ใบ: ใบที่เลือกไปท้ายกอง ใบบนสุดเข้ามือ (ต่อท้าย) จำนวนมือเท่าเดิม / คืน put และ drawn / คนอื่นไม่เปลี่ยน / ไม่แก้ game เดิม", () => {
  let g = makeGame({ virus: [[BL, AV], [BL, AV], [BL]] });
  const before = JSON.stringify(g);
  const out = swapVirusAction(g, { cardUid: "v0_0" });
  assert.equal(JSON.stringify(g), before);
  assert.equal(out.ok, true);
  assert.equal(out.put.uid, "v0_0");
  assert.equal(out.drawn.uid, "vd0");
  g = apply(g, out.patch);
  assert.deepEqual(uidsOf(g.virusState.hands), [["v0_1", "vd0"], ["v1_0", "v1_1"], ["v2_0"]]);
  assert.equal(g.virusState.drawPile.at(-1).uid, "v0_0"); // ใต้กอง = ท้ายกอง
  assert.equal(g.virusState.drawPile[0].uid, "vd1");
  assert.equal(g.virusState.drawPile.length, 12); // เอาออก 1 ใส่เข้า 1 (ใส่ก่อนแล้วจั่ว) = เท่าเดิม
  assert.equal(g.draw.decidedCount, 1);
  assert.equal(g.draw.swapCount, 1);
  assert.equal(nextDrawer(g.draw), 1);
});

test("สลับเมื่อมีเกิน 2 ใบ (3 ใบ): ได้ จำนวนในมือยังเป็น 3 ใบ ไม่ถูกบังคับให้ลดเหลือ 2", () => {
  let g = makeGame({ virus: [[BL, AV, BL], [BL, AV]] });
  g = apply(g, swapVirusAction(g, { cardUid: "v0_1" }).patch);
  assert.equal(g.virusState.hands[0].length, 3);
  assert.deepEqual(uidsOf(g.virusState.hands)[0], ["v0_0", "v0_2", "vd0"]);
});

test("สลับไม่ได้เมื่อ: มี Virus น้อยกว่า 2 ใบ (0 / 1) / ไม่ใช่ใบในมือของคนที่ถึงคิว (ใบของคนอื่น / uid ผิด / ไม่ใส่) / ไม่มี draw / ครบทุกคนแล้ว", () => {
  const g = makeGame({ virus: [[BL, AV], [BL], []] });
  const swap = (game, uid) => swapVirusAction(game, { cardUid: uid }).reason;
  assert.equal(swap(g, "v1_0"), "not-in-hand"); // ถึงคิวผู้เล่น 0 แต่เลือกใบของผู้เล่น 1
  assert.equal(swap(g, "zzz"), "not-in-hand");
  assert.equal(swapVirusAction(g).reason, "not-in-hand");
  assert.equal(swap({ ...g, draw: null }, "v0_0"), "no-draw");
  const one = apply(g, skipDrawAction(g).patch); // ถึงคิวผู้เล่น 1 (มี 1 ใบ)
  assert.equal(swap(one, "v1_0"), "not-enough-virus");
  const zero = apply(one, skipDrawAction(one).patch); // ผู้เล่น 2 (0 ใบ)
  assert.equal(swap(zero, "v1_0"), "not-enough-virus");
  const done = apply(zero, skipDrawAction(zero).patch);
  assert.equal(swap(done, "v0_0"), "not-acting");
});

test("กองจั่วว่างแต่กองทิ้งมี: สับกองทิ้งเป็นกองจั่วก่อน ใบที่เลือกอยู่ในมือไม่ถูกสับรวม ใส่ใต้กองแล้วจั่วใบบนสุด / กองจั่วและกองทิ้งว่างทั้งคู่: ได้ใบเดิมกลับมา", () => {
  let g = makeGame({ virus: [[BL, AV], [BL, AV]], drawViruses: 0, discardViruses: 3 });
  const out = swapVirusAction(g, { cardUid: "v0_0", randomFn: makeRng(5) });
  assert.equal(out.ok, true);
  g = apply(g, out.patch);
  assert.equal(g.virusState.discardPile.length, 0);
  assert.equal(g.virusState.drawPile.length, 3); // 3 ใบที่สับ + ใบที่เลือก - ใบที่จั่ว = 3
  assert.ok(pile(g.virusState.drawPile).includes("v0_0"));
  assert.equal(g.virusState.drawPile.at(-1).uid, "v0_0");
  assert.match(out.drawn.uid, /^vx/); // ใบที่จั่วมาจากกองทิ้งเดิม ไม่ใช่ใบที่เลือก
  const empty = makeGame({ virus: [[BL, AV]], drawViruses: 0 });
  const back = swapVirusAction(empty, { cardUid: "v0_0" });
  assert.equal(back.drawn.uid, "v0_0"); // ยอมรับตามกติกา M4.2 (V2)
  assert.deepEqual(uidsOf(apply(empty, back.patch).virusState.hands), [["v0_1", "v0_0"]]);
});

console.log("ส่วนที่ 3: ต่อกับขั้น Hack และการจั่วเติม (programPhase.js)");

test("finishHackAction({ withDraw: true }): เข้าขั้นจั่ว Virus (ยังไม่จั่ว ยังไม่เริ่มรอบใหม่ มือเดิมครบ) / ข้อความสรุป Hack ติดไปกับ cardLog / ไม่ใส่ = พฤติกรรมเดิม (จั่วและเริ่มรอบใหม่ทันที)", () => {
  let g = makeGame({
    virus: [[BL], [BL, AV], [BL, AV, BL]],
    movement: [[], ["walk"], ["walk"]],
    first: 1,
  });
  g = { ...g, draw: null, hack: createHack({ firstPlayerIndex: 1, playerCount: 3, step: 1 }), cardLog: "แลกการ์ด: ..." };
  assert.equal(finishHackAction(g, { step: 1, withDraw: true }).reason, "not-hacked");
  for (let k = 0; k < 3; k += 1) g = apply(g, skipHackAction(g).patch);
  const out = finishHackAction(g, { step: 1, withDraw: true });
  assert.equal(out.ok, true);
  const n = apply(g, out.patch);
  assert.equal(n.hack, null);
  assert.equal(getDrawPhase(n.draw), "acting");
  assert.deepEqual(n.draw.order, [1, 2, 0]);
  assert.equal(n.program, undefined);
  assert.deepEqual(uidsOf(n.virusState.hands), uidsOf(g.virusState.hands)); // ยังไม่จั่ว
  assert.deepEqual(uidsOf(n.cardState.hands), uidsOf(g.cardState.hands));
  assert.match(n.cardLog, /แลกการ์ด/);
  const plain = finishHackAction(g, { step: 1, randomFn: () => 0 });
  assert.equal(plain.patch.draw, undefined);
  assert.equal(getProgramPhase(plain.patch.program), "placing");
  assert.equal(plain.patch.virusState.hands[0].length, 2);
});

test("finishDrawAction: ต้องผ่านขั้นจั่วครบทุกคนก่อน / ไม่มี draw ปฏิเสธ / คนที่ Virus ต่ำกว่า 2 จั่วให้ครบ 2 / คนที่สลับแล้วจำนวนเท่าเดิมไม่จั่วเพิ่ม / ถือ ≥ 2 ไม่จั่ว (เกินไม่ถูกตัด) / Movement ว่างจั่ว 4 / เริ่ม Program รอบใหม่ที่ผู้เล่นคนแรก / ข้อความสรุป", () => {
  let g = makeGame({
    virus: [[BL, AV], [BL], [], [BL, AV, BL]],
    movement: [["walk"], ["walk"], [], ["walk"]],
    first: 1,
  });
  g = { ...g, cardLog: "แลกการ์ด: ..." };
  assert.equal(finishDrawAction(g, { step: 1 }).reason, "not-drawn");
  assert.equal(finishDrawAction({ ...g, draw: null }, { step: 1 }).reason, "no-draw");
  // ลำดับ 1 → 2 → 3 → 0 : ผู้เล่น 1 (1 ใบ) ข้าม / 2 (0 ใบ) ข้าม / 3 (3 ใบ) สลับ v3_1 / 0 (2 ใบ) ข้าม
  g = apply(g, skipDrawAction(g).patch);
  g = apply(g, skipDrawAction(g).patch);
  g = apply(g, swapVirusAction(g, { cardUid: "v3_1" }).patch);
  g = apply(g, skipDrawAction(g).patch);
  assert.equal(getDrawPhase(g.draw), "done");
  const out = finishDrawAction(g, { step: 1, randomFn: () => 0 });
  assert.equal(out.ok, true);
  const n = apply(g, out.patch);
  assert.equal(n.draw, null);
  assert.equal(getProgramPhase(n.program), "placing");
  assert.equal(n.program.order[0], 1);
  assert.deepEqual(
    n.virusState.hands.map((h) => h.length),
    [2, 2, 2, 3], // 0 ครบแล้ว / 1 จั่ว 1 / 2 จั่ว 2 / 3 ถือ 3 ใบ (สลับแล้วเท่าเดิม ไม่ถูกตัด ไม่จั่วเพิ่ม)
  );
  assert.deepEqual(
    n.cardState.hands.map((h) => h.length),
    [1, 1, 4, 1], // เฉพาะมือว่างจั่ว 4
  );
  assert.match(n.cardLog, /แลกการ์ด/);
  assert.match(n.cardLog, /สลับ Virus ใต้กอง 1 คน/);
  assert.match(n.cardLog, /Player 3 มือหมด เติมมือ 4 ใบ/);
  assert.match(n.cardLog, /Player 3 จั่ว Virus เติมให้ครบ 2 ใบ \(จั่ว 2 ใบ\)/);
  assert.doesNotMatch(n.cardLog, /Player 4 จั่ว Virus/);
});

test("ไม่มีใครสลับ: ข้อความสรุปไม่มีบรรทัดสลับ / คนที่ Virus ครบ 2 ใบเท่านั้นสลับได้ในรอบ ไม่ใช่คนที่เพิ่งได้ครบจากการจั่วเติม (สิทธิ์ตัดสินตอนถึงตา ก่อนจั่วเติม)", () => {
  let g = makeGame({ virus: [[BL], [BL, AV]] });
  assert.equal(canSwapVirus(g, 0), false); // มี 1 ใบ แม้จะได้ครบ 2 ใบตอนจบขั้น ก็ยังสลับไม่ได้ในขั้นนี้
  g = apply(g, skipDrawAction(g).patch);
  g = apply(g, skipDrawAction(g).patch);
  const n = apply(g, finishDrawAction(g, { step: 1, randomFn: () => 0 }).patch);
  assert.doesNotMatch(n.cardLog, /สลับ Virus/);
  assert.equal(n.virusState.hands[0].length, 2);
});

console.log("ส่วนที่ 4: สุ่มหลายเกม");

test("สุ่ม 400 เกม (2–6 คน ทั้ง 2 ทิศ มือ Virus 0–4 ใบ): สลับได้เฉพาะคนที่มี ≥ 2 ใบ (อื่น ๆ ถูกปฏิเสธ) / จำนวนมือหลังสลับเท่าเดิม / การ์ด Virus และ Movement ทุก uid ไม่หายไม่ซ้ำ / จบแล้วมือ Virus ทุกคน ≥ 2 และคนที่ถือ ≥ 2 ใบไม่ถูกตัด / เริ่มรอบใหม่ได้", () => {
  const seen = { swaps: 0, skips: 0, rejected: 0, refilled: 0 };
  for (let seed = 1; seed <= 400; seed += 1) {
    const r = makeRng(seed * 131);
    const players = 2 + (seed % 5);
    const step = seed % 2 === 0 ? 1 : -1;
    const first = seed % players;
    const types = [BL, AV, "backtrack", "jump"];
    let g = makeGame({
      virus: Array.from({ length: players }, () =>
        Array.from({ length: Math.floor(r() * 5) }, () => types[Math.floor(r() * 4)]),
      ),
      movement: Array.from({ length: players }, () =>
        Array.from({ length: Math.floor(r() * 3) }, () => "walk"),
      ),
      first,
      step,
      drawViruses: 20 + Math.floor(r() * 10),
      discardViruses: Math.floor(r() * 6),
    });
    const allVirus = (s) =>
      [...s.virusState.hands.flat(), ...s.virusState.drawPile, ...s.virusState.discardPile]
        .map((c) => c.uid)
        .sort();
    const allMove = (s) =>
      [...s.cardState.hands.flat(), ...s.cardState.drawPile, ...s.cardState.discardPile]
        .map((c) => c.uid)
        .sort();
    const v0 = allVirus(g);
    const m0 = allMove(g);
    const sizeBefore = g.virusState.hands.map((h) => h.length);
    for (let guard = 0; nextDrawer(g.draw) !== null; guard += 1) {
      assert.ok(guard <= players, "ขั้นจั่วไม่จบ");
      const who = nextDrawer(g.draw);
      const hand = g.virusState.hands[who];
      const snapshot = JSON.stringify(g);
      if (hand.length < 2) {
        const bad = swapVirusAction(g, { cardUid: hand[0]?.uid ?? "x" });
        assert.equal(bad.ok, false);
        assert.equal(JSON.stringify(g), snapshot);
        seen.rejected += 1;
        g = apply(g, skipDrawAction(g).patch);
        seen.skips += 1;
      } else if (r() < 0.6) {
        const card = hand[Math.floor(r() * hand.length)];
        const out = swapVirusAction(g, { cardUid: card.uid, randomFn: r });
        assert.equal(out.ok, true, out.reason);
        g = apply(g, out.patch);
        assert.equal(g.virusState.hands[who].length, hand.length);
        seen.swaps += 1;
      } else {
        g = apply(g, skipDrawAction(g).patch);
        seen.skips += 1;
      }
      assert.deepEqual(allVirus(g), v0, `seed ${seed} Virus เปลี่ยน`);
    }
    assert.equal(getDrawPhase(g.draw), "done");
    const out = finishDrawAction(g, { step, randomFn: r });
    assert.equal(out.ok, true, out.reason);
    g = apply(g, out.patch);
    assert.equal(g.draw, null);
    assert.equal(getProgramPhase(g.program), "placing");
    assert.equal(g.program.order[0], first);
    g.virusState.hands.forEach((hand, i) => {
      assert.ok(hand.length >= 2, `seed ${seed} มือ Virus ไม่ครบ 2`);
      if (sizeBefore[i] >= 2) assert.equal(hand.length, sizeBefore[i]); // ถือ ≥ 2 ไม่ถูกตัด ไม่จั่วเพิ่ม
      else seen.refilled += 1;
    });
    g.cardState.hands.forEach((hand) => assert.ok(hand.length > 0));
    assert.deepEqual(allVirus(g), v0, `seed ${seed} Virus หลังจั่วเติมเปลี่ยน`);
    assert.deepEqual(allMove(g), m0, `seed ${seed} Movement หายหรือซ้ำ`); // Movement แค่ย้ายจากกองจั่วเข้ามือ ทั้งหมดต้องครบเท่าเดิม
  }
  assert.ok(seen.swaps >= 200, "ครอบคลุมการสลับน้อยเกินไป");
  assert.ok(seen.rejected >= 100, "ครอบคลุมการปฏิเสธน้อยเกินไป");
  console.log(
    `    ครอบคลุม: สลับ ${seen.swaps} ครั้ง / ข้าม ${seen.skips} / สลับไม่ได้แล้วถูกปฏิเสธ ${seen.rejected} / คนที่ต้องจั่วเติม ${seen.refilled}`,
  );
});

console.log(
  `\nผ่านทั้งหมด ${passed} รายการ${process.exitCode ? " (มีรายการที่ไม่ผ่าน)" : ""}`,
);
