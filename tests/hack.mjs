// tests/hack.mjs — ขั้น Hack (M5.4 ชุด A) (รันด้วย: node tests/hack.mjs)
// กติกา (OWNER): หลังแลกการ์ด ก่อนจั่ว ทุกคนเข้าตา Hack ตามลำดับตา (แม้ไม่มีการ์ด Hack) ใช้ได้คนละ 1 ใบหรือข้าม ใบที่ใช้ไปกองทิ้ง Virus
//   ฉันขอละนะ = ผู้ใช้เลือกใบของตัวเอง → เลือก 1 ใบจากมือ B → สลับ / เปลี่ยนกับฉัน = สลับ Movement ทั้งมือ / เปลี่ยนกับฉันซะ = สลับ Movement + Virus ทั้งมือ
//   ส่งไวรัสมา = เป้าหมายเลือกส่ง Virus ให้ผู้ใช้ / ยอดสายลับ = ดู Mission (ตรรกะแค่บันทึก) / ม้าโทรจัน = ผู้ใช้ส่ง Virus ให้เป้าหมาย (ต้องมี Virus อื่น ≥ 1)
//   ถือ Virus เกิน 2 ใบได้ ขั้นจั่วเติมเฉพาะคนที่ต่ำกว่า 2 ใบ
// โค้ดอยู่ที่ src/game/turn/hack.js + programPhase.js (finishExchangeAction withHack / finishHackAction)

import assert from "node:assert/strict";
import {
  createHack,
  getHackOptions,
  getHackPhase,
  nextHacker,
  skipHackAction,
  useHackAction,
} from "../src/game/turn/hack.js";
import { createExchange } from "../src/game/turn/exchange.js";
import {
  finishExchangeAction,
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

// ---------- ตัวช่วย ----------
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
const moveOf = (g) => g.cardState.hands.map((h) => h.map((c) => c.uid));
const virusOf = (g) => g.virusState.hands.map((h) => h.map((c) => c.uid));
const HACKS = [
  "i-take",
  "swap-with-me",
  "swap-with-me-now",
  "send-virus",
  "super-spy",
  "trojan-horse",
];

// movement/virus = รายการชนิดการ์ดของมือแต่ละคน uid = m<คน>_<ลำดับ> / v<คน>_<ลำดับ>
function makeGame({ movement, virus, first = 0, step = 1, drawViruses = 10 }) {
  const p = movement.length;
  const mk = (lists, key) =>
    lists.map((list, pl) =>
      list.map((typeId, i) => ({ uid: `${key}${pl}_${i}`, typeId })),
    );
  return {
    players: Array.from({ length: p }, (_, i) => ({ name: `Player ${i + 1}` })),
    firstPlayerIndex: first,
    currentIndex: first,
    cardLog: "",
    cardState: {
      hands: mk(movement, "m"),
      drawPile: Array.from({ length: 30 }, (_, i) => ({
        uid: `d${i}`,
        typeId: "walk",
      })),
      discardPile: [],
    },
    virusState: {
      hands: mk(virus, "v"),
      drawPile: Array.from({ length: drawViruses }, (_, i) => ({
        uid: `vd${i}`,
        typeId: "broken-leg",
      })),
      discardPile: [],
    },
    exchange: null,
    program: null,
    hack: createHack({ firstPlayerIndex: first, playerCount: p, step }),
  };
}
const W = ["walk", "walk-plus", "turn-left"]; // มือ Movement ตัวอย่าง
const three = (a, b, c) => [a, b, c];

console.log("ส่วนที่ 1: ลำดับตา / ข้าม / ตัวเลือก");

test("createHack: ลำดับตามผู้เล่นคนแรกและทิศ / เริ่มที่ acting / nextHacker / ไม่มี hack = null", () => {
  const a = createHack({ firstPlayerIndex: 2, playerCount: 4, step: 1 });
  assert.deepEqual(a.order, [2, 3, 0, 1]);
  assert.equal(getHackPhase(a), "acting");
  assert.equal(nextHacker(a), 2);
  assert.deepEqual(a.uses, []);
  const b = createHack({ firstPlayerIndex: 1, playerCount: 3, step: -1 });
  assert.deepEqual(b.order, [1, 0, 2]);
  assert.equal(getHackPhase(null), null);
  assert.equal(nextHacker(null), null);
});

test("ข้ามทุกคนตามลำดับตา → done / ข้ามต่อไม่ได้ / ไม่แก้ game เดิม / ไม่แตะการ์ดและไม่บันทึกการใช้", () => {
  let g = makeGame({
    movement: three(W, W, W),
    virus: three(["broken-leg"], ["broken-leg"], ["broken-leg"]),
    first: 1,
  });
  const before = JSON.stringify(g);
  const cardsBefore = JSON.stringify([g.cardState, g.virusState]);
  const out = skipHackAction(g);
  assert.equal(JSON.stringify(g), before);
  assert.equal(out.ok, true);
  assert.equal(nextHacker(g.hack), 1);
  g = apply(g, out.patch);
  assert.equal(nextHacker(g.hack), 2);
  g = apply(g, skipHackAction(g).patch);
  g = apply(g, skipHackAction(g).patch);
  assert.equal(getHackPhase(g.hack), "done");
  assert.equal(nextHacker(g.hack), null);
  assert.deepEqual(g.hack.uses, []);
  assert.equal(skipHackAction(g).reason, "not-acting");
  assert.equal(JSON.stringify([g.cardState, g.virusState]), cardsBefore);
  assert.equal(skipHackAction({ ...g, hack: null }).reason, "no-hack");
});

test("getHackOptions: คนที่ไม่มี Hack ได้ [] / WITH ไม่นับ / เป้าหมายที่ใช้ได้แยกตามเงื่อนไข", () => {
  const g = makeGame({
    movement: [W, [], W],
    virus: [["broken-leg", "swap-with-me"], ["broken-leg"], ["send-virus", "i-take"]],
  });
  assert.deepEqual(getHackOptions(g, 1), []);
  assert.deepEqual(getHackOptions(g, 0), [
    { cardUid: "v0_1", typeId: "swap-with-me", usable: true, targets: [1, 2] },
  ]);
  // ผู้เล่น 2: ส่งไวรัสมา → ใช้ได้กับ 0 และ 1 (ทั้งคู่มี Virus) / ฉันขอละนะ → มือเขาว่าง (คน 1) ใช้กับ 1 ไม่ได้
  assert.deepEqual(getHackOptions(g, 2), [
    { cardUid: "v2_0", typeId: "send-virus", usable: true, targets: [0, 1] },
    { cardUid: "v2_1", typeId: "i-take", usable: true, targets: [0] },
  ]);
});

test("getHackOptions: ใบที่ไม่มีเป้าหมายให้ใช้ได้ = usable false", () => {
  const g = makeGame({
    movement: [[], []],
    virus: [["swap-with-me"], []],
  });
  assert.deepEqual(getHackOptions(g, 0), [
    { cardUid: "v0_0", typeId: "swap-with-me", usable: false, targets: [] },
  ]);
});

console.log("ส่วนที่ 2: ฉันขอละนะ / เปลี่ยนกับฉัน / เปลี่ยนกับฉันซะ");

test("ฉันขอละนะ: ผู้ใช้ให้ m0_1 และเลือก m1_2 → สลับกัน (ต่อท้ายมือ) / ใบที่ใช้ไปกองทิ้ง Virus / บันทึกการใช้ / ไม่แตะคนอื่น", () => {
  let g = makeGame({
    movement: [
      ["walk", "walk-plus", "turn-left"],
      ["turn-right", "turn-around", "walk-plus-plus"],
      ["walk", "walk"],
    ],
    virus: [["i-take", "broken-leg"], ["broken-leg"], ["broken-leg"]],
  });
  const before = JSON.stringify(g);
  const out = useHackAction(g, {
    cardUid: "v0_0",
    targetIndex: 1,
    giveUid: "m0_1",
    takeUid: "m1_2",
  });
  assert.equal(JSON.stringify(g), before);
  assert.equal(out.ok, true);
  g = apply(g, out.patch);
  assert.deepEqual(moveOf(g), [
    ["m0_0", "m0_2", "m1_2"],
    ["m1_0", "m1_1", "m0_1"],
    ["m2_0", "m2_1"],
  ]);
  assert.deepEqual(virusOf(g), [["v0_1"], ["v1_0"], ["v2_0"]]);
  assert.deepEqual(
    g.virusState.discardPile.map((c) => c.uid),
    ["v0_0"],
  );
  assert.deepEqual(g.hack.uses, [{ by: 0, target: 1, typeId: "i-take" }]);
  assert.equal(nextHacker(g.hack), 1);
  assert.equal(out.reveal, null);
});

test("ฉันขอละนะ: ใช้ไม่ได้เมื่อ มือ Movement ของผู้ใช้หรือเป้าหมายว่าง / เลือกใบผิด (ไม่ใช่ของตัวเอง / ไม่ใช่ของเป้าหมาย)", () => {
  const base = makeGame({
    movement: [["walk", "walk"], ["walk", "walk"], ["walk"]],
    virus: [["i-take"], ["broken-leg"], ["broken-leg"]],
  });
  const use = (g, extra) =>
    useHackAction(g, { cardUid: "v0_0", targetIndex: 1, ...extra }).reason;
  assert.equal(use(base, { giveUid: "m1_0", takeUid: "m1_1" }), "bad-give"); // ใบของเป้าหมายให้ไม่ได้
  assert.equal(use(base, { giveUid: "m0_0", takeUid: "m0_1" }), "bad-take"); // ใบของตัวเองหยิบไม่ได้
  assert.equal(use(base, { giveUid: "m0_0", takeUid: "m2_0" }), "bad-take"); // ใบของคนอื่นหยิบไม่ได้
  assert.equal(use(base, { giveUid: "zzz", takeUid: "m1_0" }), "bad-give");
  assert.equal(use(base, {}), "bad-give");
  const noMine = makeGame({
    movement: [[], ["walk"], ["walk"]],
    virus: [["i-take"], [], []],
  });
  assert.equal(use(noMine, { giveUid: "x", takeUid: "m1_0" }), "no-movement");
  const noTheirs = makeGame({
    movement: [["walk"], [], ["walk"]],
    virus: [["i-take"], [], []],
  });
  assert.equal(use(noTheirs, { giveUid: "m0_0", takeUid: "x" }), "no-movement");
});

test("เปลี่ยนกับฉัน: สลับ Movement ทั้งมือ (ลำดับในมือเดิมครบ) / ไม่แตะ Virus ที่เหลือ / ใช้ได้ถ้าฝั่งหนึ่งมือว่าง / ใช้ไม่ได้ถ้าว่างทั้งคู่", () => {
  let g = makeGame({
    movement: [["walk"], ["walk-plus", "turn-left", "turn-around"], []],
    virus: [["swap-with-me", "broken-leg"], ["anti-virus"], []],
  });
  g = apply(
    g,
    useHackAction(g, { cardUid: "v0_0", targetIndex: 1 }).patch,
  );
  assert.deepEqual(moveOf(g), [["m1_0", "m1_1", "m1_2"], ["m0_0"], []]);
  assert.deepEqual(virusOf(g), [["v0_1"], ["v1_0"], []]);
  // ว่างฝั่งเดียว: ผู้ใช้ได้มือทั้งหมดของเป้าหมาย
  let h = makeGame({
    movement: [[], ["walk", "walk"]],
    virus: [["swap-with-me"], []],
  });
  h = apply(h, useHackAction(h, { cardUid: "v0_0", targetIndex: 1 }).patch);
  assert.deepEqual(moveOf(h), [["m1_0", "m1_1"], []]);
  const none = makeGame({ movement: [[], []], virus: [["swap-with-me"], []] });
  assert.equal(
    useHackAction(none, { cardUid: "v0_0", targetIndex: 1 }).reason,
    "nothing-to-swap",
  );
});

test("เปลี่ยนกับฉันซะ: สลับ Movement + Virus ทั้งมือ (หลังหักใบที่ใช้ ใบที่ใช้ไปกองทิ้ง ไม่ถูกสลับ) / ผู้ใช้ได้ Virus ของเป้าหมาย 2 ใบ", () => {
  let g = makeGame({
    movement: [["walk", "walk-plus"], ["turn-left"]],
    virus: [["swap-with-me-now", "broken-leg"], ["anti-virus", "jump"]],
  });
  g = apply(g, useHackAction(g, { cardUid: "v0_0", targetIndex: 1 }).patch);
  assert.deepEqual(moveOf(g), [["m1_0"], ["m0_0", "m0_1"]]);
  assert.deepEqual(virusOf(g), [["v1_0", "v1_1"], ["v0_1"]]); // ผู้ใช้ได้ 2 ใบ เป้าหมายเหลือ 1 ใบ (ใบเดียวที่ผู้ใช้เหลือ)
  assert.deepEqual(
    g.virusState.discardPile.map((c) => c.uid),
    ["v0_0"],
  );
  // ผู้ใช้เหลือ Virus 0 ใบ (ใช้ใบเดียว) → เป้าหมายเหลือ 0 ใบ
  let h = makeGame({
    movement: [["walk"], ["walk"]],
    virus: [["swap-with-me-now"], ["anti-virus"]],
  });
  h = apply(h, useHackAction(h, { cardUid: "v0_0", targetIndex: 1 }).patch);
  assert.deepEqual(virusOf(h), [["v1_0"], []]);
  // ไม่มีอะไรให้สลับเลย (ทั้ง 4 มือว่าง หลังหักใบที่ใช้)
  const none = makeGame({
    movement: [[], []],
    virus: [["swap-with-me-now"], []],
  });
  assert.equal(
    useHackAction(none, { cardUid: "v0_0", targetIndex: 1 }).reason,
    "nothing-to-swap",
  );
});

console.log("ส่วนที่ 3: ส่งไวรัสมา / ยอดสายลับ / ม้าโทรจัน");

test("ส่งไวรัสมา: เป้าหมายเลือกเองว่าส่งใบไหน (ผู้ใช้เลือกไม่ได้) → เข้ามือผู้ใช้ / ใบอื่นของผู้ใช้เลือกไม่ได้ / เป้าหมายไม่มี Virus ใช้ไม่ได้", () => {
  let g = makeGame({
    movement: three(W, W, W),
    virus: [["send-virus", "broken-leg"], ["anti-virus", "jump"], []],
  });
  assert.equal(
    useHackAction(g, { cardUid: "v0_0", targetIndex: 1, virusUid: "v0_1" })
      .reason,
    "bad-virus",
  ); // ใบของผู้ใช้เอง
  assert.equal(
    useHackAction(g, { cardUid: "v0_0", targetIndex: 1 }).reason,
    "bad-virus",
  );
  assert.equal(
    useHackAction(g, { cardUid: "v0_0", targetIndex: 2, virusUid: "x" }).reason,
    "target-no-virus",
  );
  g = apply(
    g,
    useHackAction(g, { cardUid: "v0_0", targetIndex: 1, virusUid: "v1_1" })
      .patch,
  );
  assert.deepEqual(virusOf(g), [["v0_1", "v1_1"], ["v1_0"], []]);
  assert.deepEqual(
    g.virusState.discardPile.map((c) => c.uid),
    ["v0_0"],
  );
});

test("ยอดสายลับ: ไม่แตะการ์ดใด ๆ (นอกจากใบที่ใช้ไปกองทิ้ง) / คืน reveal ให้หน้าจอรู้เป้าหมาย / บันทึกการใช้ / ใช้กับตัวเองไม่ได้", () => {
  let g = makeGame({
    movement: three(W, W, W),
    virus: [["super-spy"], [], []],
  });
  const out = useHackAction(g, { cardUid: "v0_0", targetIndex: 2 });
  assert.equal(out.ok, true);
  assert.deepEqual(out.reveal, { targetIndex: 2 });
  g = apply(g, out.patch);
  assert.deepEqual(moveOf(g), moveOf(makeGame({ movement: three(W, W, W), virus: [[], [], []] })));
  assert.deepEqual(g.hack.uses, [{ by: 0, target: 2, typeId: "super-spy" }]);
  const again = makeGame({ movement: three(W, W, W), virus: [["super-spy"], [], []] });
  assert.equal(
    useHackAction(again, { cardUid: "v0_0", targetIndex: 0 }).reason,
    "bad-target",
  );
});

test("ม้าโทรจัน: ผู้ใช้เลือก Virus ใบอื่นส่งให้เป้าหมาย / ส่งม้าโทรจันตัวเองไม่ได้ / ผู้ใช้ต้องมี Virus อื่น ≥ 1 / เป้าหมายต้องมี Virus ≥ 1 / เป้าหมายถือเกิน 2 ใบได้", () => {
  let g = makeGame({
    movement: three(W, W, W),
    virus: [["trojan-horse", "broken-leg"], ["anti-virus", "jump"], []],
  });
  assert.equal(
    useHackAction(g, { cardUid: "v0_0", targetIndex: 1, virusUid: "v0_0" })
      .reason,
    "bad-virus",
  ); // ม้าโทรจันส่งตัวเองไม่ได้
  assert.equal(
    useHackAction(g, { cardUid: "v0_0", targetIndex: 1, virusUid: "v1_0" })
      .reason,
    "bad-virus",
  ); // ใบของเป้าหมาย
  assert.equal(
    useHackAction(g, { cardUid: "v0_0", targetIndex: 2, virusUid: "v0_1" })
      .reason,
    "target-no-virus",
  );
  g = apply(
    g,
    useHackAction(g, { cardUid: "v0_0", targetIndex: 1, virusUid: "v0_1" })
      .patch,
  );
  assert.deepEqual(virusOf(g), [[], ["v1_0", "v1_1", "v0_1"], []]); // เป้าหมายถือ 3 ใบ
  const only = makeGame({
    movement: three(W, W, W),
    virus: [["trojan-horse"], ["anti-virus"], []],
  });
  assert.equal(
    useHackAction(only, { cardUid: "v0_0", targetIndex: 1, virusUid: "x" })
      .reason,
    "no-virus-to-send",
  ); // มี Virus เพียง 1 ใบ (ตัวมันเอง)
});

console.log("ส่วนที่ 4: ปฏิเสธการใช้ที่ไม่ถูกต้อง");

test("ใช้ไม่ได้เมื่อ: ไม่มี Hack phase / ครบทุกคนแล้ว / ไม่ใช่การ์ดในมือของผู้ที่ถึงคิว (ของคนอื่น) / ไม่ใช่การ์ด Hack (WITH) / เป้าหมายผิด (ตัวเอง นอกช่วง ไม่ใช่จำนวนเต็ม)", () => {
  const g = makeGame({
    movement: three(W, W, W),
    virus: [["broken-leg", "swap-with-me"], ["swap-with-me"], ["broken-leg"]],
  });
  const u = (game, extra) =>
    useHackAction(game, { cardUid: "v0_1", targetIndex: 1, ...extra }).reason;
  assert.equal(u({ ...g, hack: null }, {}), "no-hack");
  assert.equal(u(g, { cardUid: "v1_0" }), "not-in-hand"); // ถึงคิวผู้เล่น 0 แต่ใช้ใบของผู้เล่น 1
  assert.equal(u(g, { cardUid: "v0_0" }), "not-hack-card"); // WITH
  assert.equal(u(g, { cardUid: "nope" }), "not-in-hand");
  assert.equal(u(g, { targetIndex: 0 }), "bad-target");
  assert.equal(u(g, { targetIndex: 3 }), "bad-target");
  assert.equal(u(g, { targetIndex: -1 }), "bad-target");
  assert.equal(u(g, { targetIndex: "1" }), "bad-target");
  assert.equal(u(g, {}), undefined); // ใช้ได้ (ยืนยันว่าข้อด้านบนล้มเพราะเหตุผลที่ตั้งใจ)
  let done = g;
  for (let k = 0; k < 3; k += 1) done = apply(done, skipHackAction(done).patch);
  assert.equal(u(done, {}), "not-acting");
});

test("ถึงคิวใครคนนั้นใช้ได้เท่านั้น: ลำดับตามผู้เล่นคนแรก/ทิศ / ผู้ใช้ 1 ใบต่อคน / ใช้แล้วคิวเลื่อนไปคนถัดไป", () => {
  let g = makeGame({
    movement: three(W, W, W),
    virus: [["swap-with-me", "swap-with-me"], ["swap-with-me"], ["swap-with-me"]],
    first: 2,
    step: -1,
  }); // ลำดับ 2 → 1 → 0
  assert.equal(nextHacker(g.hack), 2);
  assert.equal(
    useHackAction(g, { cardUid: "v0_0", targetIndex: 1 }).reason,
    "not-in-hand",
  );
  g = apply(g, useHackAction(g, { cardUid: "v2_0", targetIndex: 0 }).patch);
  assert.equal(nextHacker(g.hack), 1);
  g = apply(g, skipHackAction(g).patch);
  assert.equal(nextHacker(g.hack), 0);
  g = apply(g, useHackAction(g, { cardUid: "v0_0", targetIndex: 1 }).patch);
  assert.equal(getHackPhase(g.hack), "done");
  assert.deepEqual(
    g.hack.uses.map((x) => [x.by, x.target]),
    [
      [2, 0],
      [0, 1],
    ],
  ); // ผู้เล่น 0 มี swap-with-me 2 ใบ แต่ใช้ได้เพียง 1 ใบ
  assert.deepEqual(
    g.virusState.discardPile.map((c) => c.uid),
    ["v2_0", "v0_0"],
  );
});

console.log("ส่วนที่ 5: ต่อกับขั้นแลกและขั้นจั่ว (programPhase.js)");

function afterExchange(g) {
  // game ที่แลกเสร็จแล้ว (exchange.done) พร้อมปิดด้วย finishExchangeAction
  const exchange = {
    ...createExchange({
      firstPlayerIndex: g.firstPlayerIndex,
      playerCount: g.players.length,
      step: 1,
      protectCount: 0,
    }),
    done: true,
    report: { recipients: [], sent: [], kept: [], received: [] },
  };
  return { ...g, hack: null, exchange };
}

test("finishExchangeAction({ withHack: true }): เข้าขั้น Hack (ยังไม่จั่ว ยังไม่เริ่มรอบใหม่ มือเดิมครบ) / ไม่ใส่ = พฤติกรรมเดิม (จั่วและเริ่มรอบใหม่ทันที)", () => {
  const g = afterExchange(
    makeGame({
      movement: [[], ["walk"], ["walk"]],
      virus: [["broken-leg"], ["broken-leg"], ["broken-leg"]],
    }),
  );
  const out = finishExchangeAction(g, { step: 1, withHack: true });
  assert.equal(out.ok, true);
  const n = apply(g, out.patch);
  assert.equal(n.exchange, null);
  assert.equal(getHackPhase(n.hack), "acting");
  assert.deepEqual(n.hack.order, [0, 1, 2]);
  assert.equal(n.program, null);
  assert.deepEqual(moveOf(n), moveOf(g)); // ยังไม่จั่ว (มือ 0 ยังว่าง)
  const plain = finishExchangeAction(g, { step: 1, randomFn: () => 0 });
  assert.equal(plain.patch.hack, undefined);
  assert.equal(getProgramPhase(plain.patch.program), "placing");
  assert.equal(plain.patch.cardState.hands[0].length, 4);
});

test("finishHackAction: ต้อง Hack ครบทุกคนก่อน / ไม่มี Hack ปฏิเสธ / จั่ว Movement ว่างได้ 4 / Virus ต่ำกว่า 2 จั่วให้ครบ ถือ ≥ 2 ไม่จั่ว (ถือเกินไม่ถูกตัด) / เริ่ม Program รอบใหม่ที่ผู้เล่นคนแรก / ข้อความสรุป Hack", () => {
  let g = makeGame({
    movement: [[], ["walk"], ["walk"]],
    virus: [
      ["trojan-horse", "broken-leg"],
      ["anti-virus", "jump"],
      ["backtrack"],
    ],
    first: 1,
  });
  g = { ...g, cardLog: "แลกการ์ด: ..." };
  assert.equal(finishHackAction(g, { step: 1 }).reason, "not-hacked");
  assert.equal(finishHackAction({ ...g, hack: null }, { step: 1 }).reason, "no-hack");
  // ลำดับ 1 → 2 → 0 : ผู้เล่น 1 ข้าม / ผู้เล่น 2 ข้าม / ผู้เล่น 0 ใช้ม้าโทรจันส่ง v0_1 ให้ผู้เล่น 1
  g = apply(g, skipHackAction(g).patch);
  g = apply(g, skipHackAction(g).patch);
  g = apply(
    g,
    useHackAction(g, { cardUid: "v0_0", targetIndex: 1, virusUid: "v0_1" }).patch,
  );
  assert.deepEqual(virusOf(g), [[], ["v1_0", "v1_1", "v0_1"], ["v2_0"]]);
  const out = finishHackAction(g, { step: 1, randomFn: () => 0 });
  assert.equal(out.ok, true);
  const n = apply(g, out.patch);
  assert.equal(n.hack, null);
  assert.equal(getProgramPhase(n.program), "placing");
  assert.equal(n.program.order[0], 1);
  assert.equal(n.cardState.hands[0].length, 4); // มือ Movement ว่างจั่ว 4
  assert.equal(n.cardState.hands[1].length, 1);
  assert.deepEqual(
    n.virusState.hands.map((h) => h.length),
    [2, 3, 2], // ผู้เล่น 0 มี 0 จั่ว 2 / ผู้เล่น 1 ถือ 3 ใบ ไม่จั่ว ไม่ถูกตัด / ผู้เล่น 2 มี 1 จั่ว 1
  );
  assert.match(n.cardLog, /แลกการ์ด/);
  assert.match(n.cardLog, /Hack: Player 1 ใช้ ม้าโทรจัน กับ Player 2/);
  assert.match(n.cardLog, /Player 1 จั่ว Virus เติมให้ครบ 2 ใบ \(จั่ว 2 ใบ\)/);
});

console.log("ส่วนที่ 6: สุ่มหลายเกม");

test("สุ่ม 400 เกม (2–6 คน ทั้ง 2 ทิศ): Movement และ Virus ทุก uid ไม่หาย/ไม่ซ้ำ / ทุกคนใช้ได้ไม่เกิน 1 ใบ / การใช้ที่ผิดไม่เปลี่ยนสถานะ / คนอื่นที่ไม่เกี่ยวข้องมือไม่เปลี่ยน / จบแล้วจั่วและเริ่มรอบใหม่ได้", () => {
  const seen = { uses: 0, skips: 0, rejected: 0, perType: {} };
  const moveTypes = ["walk", "walk-plus", "turn-left", "turn-around", "walk-plus-plus"];
  const virusTypes = [...HACKS, "broken-leg", "backtrack", "anti-virus", "jump"];
  for (let seed = 1; seed <= 400; seed += 1) {
    const r = makeRng(seed * 97);
    const pick = (list) => list[Math.floor(r() * list.length)];
    const players = 2 + (seed % 5);
    const step = seed % 2 === 0 ? 1 : -1;
    const first = seed % players;
    let g = makeGame({
      movement: Array.from({ length: players }, () =>
        Array.from({ length: Math.floor(r() * 5) }, () => pick(moveTypes)),
      ),
      virus: Array.from({ length: players }, () =>
        Array.from({ length: Math.floor(r() * 4) }, () => pick(virusTypes)),
      ),
      first,
      step,
      drawViruses: 40, // กองจั่วพอสำหรับเติมให้ครบ 6 คน
    });
    const allUids = (state) =>
      [
        ...state.cardState.hands.flat(),
        ...state.cardState.drawPile,
        ...state.cardState.discardPile,
      ]
        .map((c) => c.uid)
        .sort();
    const allVirus = (state) =>
      [
        ...state.virusState.hands.flat(),
        ...state.virusState.drawPile,
        ...state.virusState.discardPile,
      ]
        .map((c) => c.uid)
        .sort();
    const m0 = allUids(g);
    const v0 = allVirus(g);
    const actedBy = new Set();
    for (let guard = 0; nextHacker(g.hack) !== null; guard += 1) {
      assert.ok(guard <= players, "ขั้น Hack ไม่จบ");
      const actor = nextHacker(g.hack);
      const options = getHackOptions(g, actor);
      // การใช้ที่ผิดต้องไม่เปลี่ยนสถานะ
      const snapshot = JSON.stringify(g);
      const bad = [
        { cardUid: "nope", targetIndex: 0 },
        { cardUid: options[0]?.cardUid ?? "nope", targetIndex: actor },
        { cardUid: options[0]?.cardUid ?? "nope", targetIndex: 99 },
      ];
      for (const attempt of bad) {
        assert.equal(useHackAction(g, attempt).ok, false);
        seen.rejected += 1;
      }
      assert.equal(JSON.stringify(g), snapshot);
      const usable = options.filter((o) => o.usable);
      if (usable.length > 0 && r() < 0.75) {
        const option = pick(usable);
        const target = pick(option.targets);
        const params = { cardUid: option.cardUid, targetIndex: target };
        if (option.typeId === "i-take") {
          params.giveUid = pick(g.cardState.hands[actor]).uid;
          params.takeUid = pick(g.cardState.hands[target]).uid;
        } else if (option.typeId === "send-virus") {
          params.virusUid = pick(g.virusState.hands[target]).uid;
        } else if (option.typeId === "trojan-horse") {
          params.virusUid = pick(
            g.virusState.hands[actor].filter((c) => c.uid !== option.cardUid),
          ).uid;
        }
        const before = g;
        const out = useHackAction(g, params);
        assert.equal(out.ok, true, `seed ${seed} ${option.typeId} ${out.reason}`);
        g = apply(g, out.patch);
        seen.uses += 1;
        seen.perType[option.typeId] = (seen.perType[option.typeId] ?? 0) + 1;
        assert.equal(actedBy.has(actor), false, "ใช้เกิน 1 ใบต่อคน");
        actedBy.add(actor);
        // คนที่ไม่เกี่ยวข้อง (ไม่ใช่ผู้ใช้/เป้าหมาย) มือ Movement และ Virus ต้องเหมือนเดิม
        for (let i = 0; i < players; i += 1) {
          if (i === actor || i === target) continue;
          assert.deepEqual(g.cardState.hands[i], before.cardState.hands[i]);
          assert.deepEqual(g.virusState.hands[i], before.virusState.hands[i]);
        }
        // ใบที่ใช้อยู่บนสุดของกองทิ้ง Virus
        assert.equal(g.virusState.discardPile.at(-1).uid, option.cardUid);
      } else {
        g = apply(g, skipHackAction(g).patch);
        seen.skips += 1;
      }
      assert.deepEqual(allUids(g), m0, `seed ${seed} Movement เปลี่ยน`);
      assert.deepEqual(allVirus(g), v0, `seed ${seed} Virus เปลี่ยน`);
    }
    assert.equal(getHackPhase(g.hack), "done");
    assert.equal(g.hack.uses.length, actedBy.size);
    const out = finishHackAction(g, { step, randomFn: r });
    assert.equal(out.ok, true, out.reason);
    g = apply(g, out.patch);
    assert.equal(g.hack, null);
    assert.equal(getProgramPhase(g.program), "placing");
    assert.equal(g.program.order[0], first);
    for (const hand of g.cardState.hands) assert.ok(hand.length > 0);
    for (const hand of g.virusState.hands) assert.ok(hand.length >= 2);
    assert.equal(new Set(allUids(g)).size, allUids(g).length, "uid Movement ซ้ำ");
    assert.equal(new Set(allVirus(g)).size, allVirus(g).length, "uid Virus ซ้ำ");
  }
  for (const id of HACKS)
    assert.ok((seen.perType[id] ?? 0) >= 40, `ครอบคลุม ${id} น้อยเกินไป`);
  console.log(
    `    ครอบคลุม: ใช้ ${seen.uses} ครั้ง / ข้าม ${seen.skips} / ปฏิเสธที่ลอง ${seen.rejected} | ${HACKS.map((id) => `${id} ${seen.perType[id]}`).join(" · ")}`,
  );
});

console.log(
  `\nผ่านทั้งหมด ${passed} รายการ${process.exitCode ? " (มีรายการที่ไม่ผ่าน)" : ""}`,
);
