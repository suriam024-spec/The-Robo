// tests/exchange.mjs — ขั้นแลกการ์ด (Exchange) + The Protect (M5.3 ชุด A) (รันด้วย: node tests/exchange.mjs)
// กติกา (OWNER): ปลายทุกรอบ (รวมรอบที่จบเพราะ Crash) แต่ละคนส่ง Movement ที่เหลือในมือทั้งหมดให้ผู้เล่นข้างเคียง ทิศตรงข้ามกับทิศการเล่น
//   The Protect: ทุกครั้งที่ทำงานในรอบ ทุกคนเก็บ Movement ไว้ได้เพิ่ม 1 ใบ (เลือกลับทีละคนตามลำดับตา) ใบที่เก็บไม่ถูกแลก
//   (ชุด B: OWNER ยืนยันให้ "ต้องเก็บให้ครบสิทธิ์" = min(สิทธิ์, ใบในมือ) เก็บน้อยกว่าไม่ได้ ข้ามได้เฉพาะมือว่าง เพื่อให้มือทุกคนเท่ากัน)
//   ลำดับขั้นปลายรอบ: เปิดครบ → แลก → จั่ว (มือ Movement ว่างจั่ว 4 / Virus ครบ 2) → Program รอบใหม่
// โค้ดอยู่ที่ src/game/turn/exchange.js + programPhase.js (finishRevealAction withExchange / finishExchangeAction) + obstacles/types/cardObstacles.js

import assert from "node:assert/strict";
import { createVirusState } from "../src/game/viruses/virusPlay.js";
import { OBSTACLE_TYPES } from "../src/game/obstacles/obstacles.js";
import {
  chooseWarpAction,
  playCardAction,
} from "../src/game/turn/turnActions.js";
import {
  createExchange,
  getExchangePhase,
  getExchangeRecipient,
  getKeepQuota,
  keepCardsAction,
  nextKeeper,
  performExchangeAction,
} from "../src/game/turn/exchange.js";
import {
  createProgram,
  finishExchangeAction,
  finishRevealAction,
  getProgramPhase,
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
const ob = (uid, typeId, row, col, damagedTurns = 0) => ({
  uid,
  typeId,
  row,
  col,
  ownerIndex: 0,
  damagedTurns,
});
const apply = (g, patch) => ({ ...g, ...patch });
const handsOf = (g) =>
  g.cardState.hands.map((hand) => hand.map((card) => card.uid));
const total = (state) =>
  state.drawPile.length +
  state.discardPile.length +
  state.hands.reduce((n, h) => n + h.length, 0);

// มือ Movement ระบุเป็นชื่อการ์ด: uid = m<คน>_<ลำดับ>
function makeGame(over = {}) {
  const p = over.playerCount ?? 3;
  const step = over.step ?? 1;
  const first = over.firstPlayerIndex ?? 0;
  const cards =
    over.hands ??
    Array.from({ length: p }, () => ["walk", "walk", "walk", "walk"]);
  const mk = (lists, key) =>
    lists.map((list, pl) =>
      list.map((typeId, i) => ({ uid: `${key}${pl}_${i}`, typeId })),
    );
  const game = {
    robo: { row: 4, col: 4, facing: "RIGHT" },
    crashCount: 0,
    placedObstacles: [],
    boardSize: 9,
    players: Array.from({ length: p }, (_, i) => ({ name: `Player ${i + 1}` })),
    currentIndex: first,
    firstPlayerIndex: first,
    cardState: {
      hands: mk(cards, "m"),
      drawPile: Array.from({ length: 20 }, (_, i) => ({
        uid: `d${i}`,
        typeId: "walk",
      })),
      discardPile: [],
    },
    virusState: {
      hands: mk(
        over.viruses ??
          Array.from({ length: p }, () => ["broken-leg", "backtrack"]),
        "v",
      ),
      drawPile: Array.from({ length: 10 }, (_, i) => ({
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
    protectCount: 0,
    exchange: null,
    program: createProgram({ firstPlayerIndex: first, playerCount: p, step }),
    ...over,
  };
  delete game.hands;
  delete game.viruses;
  delete game.playerCount;
  delete game.step;
  return game;
}
// เฉพาะส่วนแลก: game ที่มี exchange พร้อมมือที่ระบุ
function exchangeGame({ hands, step = 1, first = 0, protectCount = 0 }) {
  const g = makeGame({
    playerCount: hands.length,
    hands: hands.map((h) => h),
    step,
    firstPlayerIndex: first,
  });
  return {
    ...g,
    exchange: createExchange({
      firstPlayerIndex: first,
      playerCount: hands.length,
      step,
      protectCount,
    }),
  };
}

console.log("ส่วนที่ 1: การส่งมือให้ผู้ข้างเคียง (exchange.js)");

test("ผู้รับมือ: ตรงข้ามทิศการเล่น (วนขวา +1 → ส่งไปซ้าย) ครบทุกคนเป็นวงกลม 1 รอบไม่ซ้ำ 2-6 คน", () => {
  assert.deepEqual(
    [0, 1, 2].map((i) => getExchangeRecipient(i, 3, 1)),
    [2, 0, 1],
  ); // A→C, B→A, C→B
  assert.deepEqual(
    [0, 1, 2].map((i) => getExchangeRecipient(i, 3, -1)),
    [1, 2, 0],
  ); // วนซ้าย: ส่งไปขวา
  for (let n = 2; n <= 6; n += 1) {
    for (const step of [1, -1]) {
      const to = Array.from({ length: n }, (_, i) =>
        getExchangeRecipient(i, n, step),
      );
      assert.equal(new Set(to).size, n, `ผู้รับซ้ำ n=${n}`);
      to.forEach((r, i) => assert.notEqual(r, i));
    }
  }
});

test("createExchange: ลำดับตามผู้เล่นคนแรก / keepLimit = จำนวนครั้งที่ Protect ทำงาน / เฟสเริ่มต้น", () => {
  const a = createExchange({
    firstPlayerIndex: 2,
    playerCount: 4,
    step: 1,
    protectCount: 0,
  });
  assert.deepEqual(a.order, [2, 3, 0, 1]);
  assert.equal(a.keepLimit, 0);
  assert.equal(getExchangePhase(a), "ready");
  assert.equal(nextKeeper(a), null);
  const b = createExchange({
    firstPlayerIndex: 1,
    playerCount: 3,
    step: -1,
    protectCount: 2,
  });
  assert.deepEqual(b.order, [1, 0, 2]);
  assert.equal(b.keepLimit, 2);
  assert.equal(getExchangePhase(b), "keeping");
  assert.equal(nextKeeper(b), 1);
  assert.equal(getExchangePhase(null), null);
});

test("แลก 3 คน (วนขวา): A ส่งให้ C, B ส่งให้ A, C ส่งให้ B / มือเดิมของทุกคนหมด รับของข้างเคียงมาแทน / ไม่แก้ game เดิม", () => {
  const g = exchangeGame({
    hands: [
      ["walk", "walk", "walk"],
      ["turn-left", "turn-left"],
      ["turn-around"],
    ],
  });
  const before = JSON.stringify(g);
  const out = performExchangeAction(g);
  assert.equal(JSON.stringify(g), before);
  assert.equal(out.ok, true);
  const n = apply(g, out.patch);
  assert.deepEqual(handsOf(n), [
    ["m1_0", "m1_1"],
    ["m2_0"],
    ["m0_0", "m0_1", "m0_2"],
  ]); // A ได้ของ B / B ได้ของ C / C ได้ของ A
  assert.equal(n.exchange.done, true);
  assert.deepEqual(n.exchange.report, {
    recipients: [2, 0, 1],
    sent: [3, 2, 1],
    kept: [0, 0, 0],
    received: [2, 1, 3],
  });
  assert.equal(getExchangePhase(n.exchange), "done");
  assert.match(n.cardLog, /แลกการ์ด/);
  assert.deepEqual(n.cardState.drawPile, g.cardState.drawPile);
  assert.deepEqual(n.cardState.discardPile, []);
});

test("วนซ้าย (step -1): ส่งไปทางขวา A→B, B→C, C→A", () => {
  const g = exchangeGame({
    hands: [["walk"], ["walk", "walk"], ["walk", "walk", "walk"]],
    step: -1,
  });
  const n = apply(g, performExchangeAction(g).patch);
  assert.deepEqual(handsOf(n), [
    ["m2_0", "m2_1", "m2_2"],
    ["m0_0"],
    ["m1_0", "m1_1"],
  ]);
});

test("2 คน: สลับมือกัน / มือว่างของบางคน: ผู้ที่ไม่มีอะไรส่งก็ส่งความว่างเปล่า ผู้รับได้แต่ของที่มี", () => {
  const two = exchangeGame({ hands: [["walk", "turn-left"], ["turn-around"]] });
  const n2 = apply(two, performExchangeAction(two).patch);
  assert.deepEqual(handsOf(n2), [["m1_0"], ["m0_0", "m0_1"]]);
  const empty = exchangeGame({ hands: [[], ["walk", "walk"], []] });
  const ne = apply(empty, performExchangeAction(empty).patch);
  assert.deepEqual(handsOf(ne), [["m1_0", "m1_1"], [], []]);
  assert.deepEqual(ne.exchange.report.sent, [0, 2, 0]);
});

console.log("ส่วนที่ 2: เลือกเก็บด้วย The Protect");

test("เลือกเก็บทีละคนตามลำดับตา: ใบที่เก็บไม่ถูกส่ง ใบที่ได้รับต่อท้ายใบที่เก็บไว้ / ทุกคนต้องเก็บ 1 ใบ", () => {
  let g = exchangeGame({
    hands: [
      ["walk", "turn-left", "turn-around"],
      ["walk", "walk"],
      ["turn-left"],
    ],
    protectCount: 1,
    first: 1,
  });
  assert.equal(nextKeeper(g.exchange), 1); // ผู้เล่นคนแรกของรอบ (index 1) เลือกก่อน
  g = apply(g, keepCardsAction(g, { cardUids: ["m1_1"] }).patch);
  assert.equal(nextKeeper(g.exchange), 2);
  g = apply(g, keepCardsAction(g, { cardUids: ["m2_0"] }).patch); // C มี 1 ใบ ต้องเก็บใบนั้น
  assert.equal(nextKeeper(g.exchange), 0);
  g = apply(g, keepCardsAction(g, { cardUids: ["m0_2"] }).patch);
  assert.equal(nextKeeper(g.exchange), null);
  assert.equal(getExchangePhase(g.exchange), "ready");
  const n = apply(g, performExchangeAction(g).patch);
  // ผู้รับ (วนขวา): 0→2, 1→0, 2→1 : A เก็บ m0_2 รับ m1_0 / B เก็บ m1_1 (C เก็บใบเดียวของตัวเองจึงไม่ส่งอะไรให้ B) / C เก็บ m2_0 รับ m0_0 m0_1
  assert.deepEqual(handsOf(n), [
    ["m0_2", "m1_0"],
    ["m1_1"],
    ["m2_0", "m0_0", "m0_1"],
  ]);
  assert.deepEqual(n.exchange.report.kept, [1, 1, 1]);
  assert.match(n.cardLog, /The Protect: เก็บไว้ 3 ใบ/);
});

test("Protect หลายครั้งในรอบ (keepLimit 2): ต้องเก็บ 2 ใบพอดี (เก็บ 1 ใบหรือ 3 ใบไม่ได้)", () => {
  let g = exchangeGame({
    hands: [
      ["walk", "walk", "walk"],
      ["walk", "walk", "walk"],
    ],
    protectCount: 2,
  });
  assert.equal(keepCardsAction(g, { cardUids: ["m0_0"] }).reason, "too-few");
  assert.equal(
    keepCardsAction(g, { cardUids: ["m0_0", "m0_1", "m0_2"] }).reason,
    "too-many",
  );
  g = apply(g, keepCardsAction(g, { cardUids: ["m0_0", "m0_2"] }).patch);
  g = apply(g, keepCardsAction(g, { cardUids: ["m1_1", "m1_2"] }).patch);
  const n = apply(g, performExchangeAction(g).patch);
  assert.deepEqual(handsOf(n), [
    ["m0_0", "m0_2", "m1_0"],
    ["m1_1", "m1_2", "m0_1"],
  ]);
});

test("เลือกเก็บไม่ได้เมื่อ: ไม่ได้อยู่ในขั้นแลก / เก็บเกินจำนวน / เก็บไม่ครบสิทธิ์ (ไม่เก็บเลย) / ซ้ำ / ไม่ใช่การ์ดในมือตัวเอง (ของคนอื่นหรือ uid ผิด) / ไม่มี Protect / เลือกครบแล้ว", () => {
  const g = exchangeGame({
    hands: [
      ["walk", "walk"],
      ["walk", "walk"],
    ],
    protectCount: 1,
  });
  assert.equal(
    keepCardsAction({ ...g, exchange: null }, { cardUids: [] }).reason,
    "no-exchange",
  );
  assert.equal(
    keepCardsAction(g, { cardUids: ["m0_0", "m0_1"] }).reason,
    "too-many",
  );
  assert.equal(keepCardsAction(g, { cardUids: [] }).reason, "too-few"); // มือไม่ว่าง ต้องเก็บ 1 ใบ
  assert.equal(
    keepCardsAction(g, { cardUids: ["m0_0", "m0_0"] }).reason,
    "duplicate",
  );
  assert.equal(
    keepCardsAction(g, { cardUids: ["m1_0"] }).reason,
    "not-in-hand",
  ); // ของผู้เล่นอีกคน
  assert.equal(keepCardsAction(g, { cardUids: ["zzz"] }).reason, "not-in-hand");
  const none = exchangeGame({ hands: [["walk"], ["walk"]] });
  assert.equal(keepCardsAction(none, { cardUids: [] }).reason, "not-keeping");
  const done = apply(
    g,
    keepCardsAction(
      apply(g, keepCardsAction(g, { cardUids: ["m0_0"] }).patch),
      { cardUids: ["m1_0"] },
    ).patch,
  );
  assert.equal(keepCardsAction(done, { cardUids: [] }).reason, "not-keeping");
});

test("แลกไม่ได้จนกว่าจะเลือกเก็บครบทุกคน / แลกซ้ำไม่ได้ / ไม่มีขั้นแลก", () => {
  let g = exchangeGame({
    hands: [["walk"], ["walk"], ["walk"]],
    protectCount: 1,
  });
  assert.equal(performExchangeAction(g).reason, "keeping-first");
  g = apply(g, keepCardsAction(g, { cardUids: ["m0_0"] }).patch);
  assert.equal(performExchangeAction(g).reason, "keeping-first");
  g = apply(g, keepCardsAction(g, { cardUids: ["m1_0"] }).patch);
  g = apply(g, keepCardsAction(g, { cardUids: ["m2_0"] }).patch);
  const done = apply(g, performExchangeAction(g).patch);
  assert.equal(performExchangeAction(done).reason, "already-done");
  assert.equal(
    performExchangeAction({ ...g, exchange: null }).reason,
    "no-exchange",
  );
});

test("getKeepQuota: min(สิทธิ์, ใบในมือ) / มือว่าง = 0 / ไม่มี Protect = 0", () => {
  const e2 = createExchange({ firstPlayerIndex: 0, playerCount: 3, step: 1, protectCount: 2 });
  assert.equal(getKeepQuota(e2, 5), 2);
  assert.equal(getKeepQuota(e2, 2), 2);
  assert.equal(getKeepQuota(e2, 1), 1);
  assert.equal(getKeepQuota(e2, 0), 0);
  const e0 = createExchange({ firstPlayerIndex: 0, playerCount: 3, step: 1, protectCount: 0 });
  assert.equal(getKeepQuota(e0, 4), 0);
});

test("มือน้อยกว่าสิทธิ์ (keepLimit 2 แต่มือมี 1 ใบ): ต้องเก็บใบนั้นทั้งหมด 1 ใบ ไม่เก็บไม่ได้ เก็บ 2 ใบไม่ได้", () => {
  let g = exchangeGame({
    hands: [["walk"], ["walk", "walk", "walk"]],
    protectCount: 2,
  });
  assert.equal(keepCardsAction(g, { cardUids: [] }).reason, "too-few");
  assert.equal(
    keepCardsAction(g, { cardUids: ["m0_0", "m1_0"] }).reason,
    "too-many",
  ); // มือมี 1 ใบ เก็บได้แค่ 1
  g = apply(g, keepCardsAction(g, { cardUids: ["m0_0"] }).patch);
  g = apply(g, keepCardsAction(g, { cardUids: ["m1_0", "m1_1"] }).patch);
  const n = apply(g, performExchangeAction(g).patch);
  assert.deepEqual(handsOf(n), [["m0_0", "m1_2"], ["m1_0", "m1_1"]]);
});

test("ผู้เล่นที่มือว่างถูกข้ามขั้นเลือกเก็บอัตโนมัติ: คนแรกว่าง / คนกลางว่าง / ว่างทุกคนจนข้ามไปพร้อมแลกได้เลย", () => {
  // คนแรก (index 0) ว่าง → เริ่มที่คนถัดไปเลย (สร้างแบบใส่ hands)
  const first = exchangeGame({
    hands: [[], ["walk", "walk"], ["walk"]],
    protectCount: 1,
  });
  const created = createExchange({
    firstPlayerIndex: 0,
    playerCount: 3,
    step: 1,
    protectCount: 1,
    hands: first.cardState.hands,
  });
  assert.equal(created.decidedCount, 1);
  assert.equal(nextKeeper(created), 1);
  // คนกลางว่าง: หลังคนแรกเลือกเสร็จข้ามคนกลางไปคนสุดท้ายเอง
  let g = {
    ...exchangeGame({ hands: [["walk", "walk"], [], ["walk"]], protectCount: 1 }),
  };
  g = apply(g, keepCardsAction(g, { cardUids: ["m0_1"] }).patch);
  assert.equal(g.exchange.decidedCount, 2);
  assert.equal(nextKeeper(g.exchange), 2);
  g = apply(g, keepCardsAction(g, { cardUids: ["m2_0"] }).patch);
  assert.equal(getExchangePhase(g.exchange), "ready");
  assert.deepEqual(g.exchange.keeps, [["m0_1"], [], ["m2_0"]]);
  // ว่างทุกคน: ไม่มีใครต้องเลือก พร้อมแลกทันที
  const all = createExchange({
    firstPlayerIndex: 1,
    playerCount: 3,
    step: 1,
    protectCount: 3,
    hands: [[], [], []],
  });
  assert.equal(getExchangePhase(all), "ready");
  assert.equal(nextKeeper(all), null);
  // ไม่ใส่ hands (ค่าเดิม): ไม่ข้ามใคร
  const plain = createExchange({ firstPlayerIndex: 0, playerCount: 3, step: 1, protectCount: 1 });
  assert.equal(plain.decidedCount, 0);
});

test("มือเท่ากัน: ทุกคนมือเท่ากันก่อนแลก → หลังแลกมือยังเท่ากัน ไม่ว่า Protect กี่ครั้ง 2–6 คน วนซ้าย/ขวา", () => {
  for (let players = 2; players <= 6; players += 1) {
    for (const step of [1, -1]) {
      for (let protect = 0; protect <= 4; protect += 1) {
        for (const size of [1, 2, 3, 4]) {
          let g = exchangeGame({
            hands: Array.from({ length: players }, () =>
              Array.from({ length: size }, () => "walk"),
            ),
            step,
            protectCount: protect,
          });
          for (let guard = 0; nextKeeper(g.exchange) !== null; guard += 1) {
            assert.ok(guard < 20, "เลือกเก็บไม่จบ (ถูกปฏิเสธซ้ำ)");
            const who = nextKeeper(g.exchange);
            const quota = getKeepQuota(g.exchange, g.cardState.hands[who].length);
            const uids = g.cardState.hands[who].slice(0, quota).map((c) => c.uid);
            g = apply(g, keepCardsAction(g, { cardUids: uids }).patch);
          }
          g = apply(g, performExchangeAction(g).patch);
          assert.deepEqual(
            g.cardState.hands.map((h) => h.length),
            Array(players).fill(size),
            `คน=${players} step=${step} protect=${protect} size=${size}`,
          );
        }
      }
    }
  }
});

console.log("ส่วนที่ 3: The Protect ทำงานเมื่อ Robo หยุดบนช่อง");

// Robo (4,4) หันขวา ผู้เล่น idx เล่น Walk ใบ m<idx>_0 โดยตรง (ไม่ผ่านขั้น Program)
function playAs(g, idx, cardUid = `m${idx}_0`) {
  const out = playCardAction(
    { ...g, currentIndex: idx, cardPlayed: false },
    { cardUid, randomFn: rng(0) },
  );
  assert.equal(out.ok, true);
  return apply(g, out.patch);
}

test("หยุดบน Protect: นับ protectCount +1 / รายงาน protect / Protect ชำรุด 3 Turn / การ์ดในมือไม่ถูกแตะทันที", () => {
  const g0 = makeGame({ placedObstacles: [ob("P", "protect", 4, 5)] });
  const g = playAs(g0, 0);
  assert.equal(g.protectCount, 1);
  assert.deepEqual(g.lastMove.cardReport, [{ event: "protect" }]);
  assert.equal(g.placedObstacles[0].damagedTurns, 3);
  assert.deepEqual(
    handsOf({
      ...g,
      cardState: { ...g.cardState, hands: g.cardState.hands.slice(1) },
    }),
    handsOf({
      ...g0,
      cardState: { ...g0.cardState, hands: g0.cardState.hands.slice(1) },
    }),
  );
  assert.equal(g.cardState.discardPile.length, 1); // มีแต่ Walk ที่เล่น
});

test("เดินผ่านกลางทาง / Protect ชำรุด → ไม่นับ / Walk หลายใบต่อเนื่อง (2 Protect ในรอบเดียวกัน) นับสะสม", () => {
  const pass = playAs(
    makeGame({
      placedObstacles: [ob("P", "protect", 4, 5)],
      hands: [["walk-plus"], ["walk"], ["walk"]],
    }),
    0,
    "m0_0",
  );
  assert.equal(pass.protectCount, 0); // เดิน 2 ช่องผ่านไปลง (4,6)
  const damaged = playAs(
    makeGame({ placedObstacles: [ob("P", "protect", 4, 5, 2)] }),
    0,
  );
  assert.equal(damaged.protectCount, 0);
  let g = makeGame({
    placedObstacles: [ob("P1", "protect", 4, 5), ob("P2", "protect", 4, 6)],
  });
  g = playAs(g, 0);
  g = playAs(g, 1);
  assert.equal(g.protectCount, 2);
});

test("Protect ที่ทำงานหลัง Virus ทำให้ต้องเลือก Hole ก่อน (น็อตหลุด): Movement ที่เดินต่อไปลง Protect ก็นับเหมือนกัน", () => {
  const holes = [
    ob("H1", "hole", 4, 5, 1),
    ob("H2", "hole", 1, 1),
    ob("H3", "hole", 7, 7),
    ob("P", "protect", 1, 2),
  ];
  let g = makeGame({
    placedObstacles: holes,
    viruses: [["loose-bolt"], ["repair-yes"], ["broken-leg"]],
  });
  let out = playCardAction(
    { ...g, currentIndex: 0, attachedVirusUid: "v0_0" },
    { cardUid: "m0_0", randomFn: rng(0) },
  );
  g = apply(g, out.patch);
  out = playCardAction(
    { ...g, currentIndex: 1, cardPlayed: false, attachedVirusUid: "v1_0" },
    { cardUid: "m1_0", randomFn: rng(0) },
  );
  g = apply({ ...g, currentIndex: 1 }, out.patch);
  assert.ok(g.pendingWarp?.thenMovement);
  assert.equal(g.protectCount, 0);
  g = apply(
    g,
    chooseWarpAction(g, { destinationUid: "H2", randomFn: rng(0) }).patch,
  );
  assert.deepEqual(g.robo, { row: 1, col: 2, facing: "RIGHT" });
  assert.equal(g.protectCount, 1);
  assert.deepEqual(g.lastMove.cardReport, [{ event: "protect" }]);
});

console.log(
  "ส่วนที่ 4: จบรอบ → แลก → จั่ว → Program รอบใหม่ (programPhase.js)",
);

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
const finish = (g, options = {}) => {
  const out = finishRevealAction(g, { step: 1, randomFn: rng(0), ...options });
  assert.equal(out.ok, true, out.reason);
  return apply(g, out.patch);
};
// เล่นครบหนึ่งรอบ (ทุกคนวางใบแรกในมือ) จนถึงขั้นแลก
function playRoundToExchange(g, pick = (hand) => hand[0].uid) {
  let h = g;
  while (nextPlacer(h.program) !== null)
    h = place(h, pick(h.cardState.hands[nextPlacer(h.program)]));
  for (let k = 0; k < h.players.length; k += 1) {
    h = reveal(h);
    h = finish(h, { withExchange: true });
    if (h.exchange) break;
  }
  return h;
}
const totals = (g) => ({
  movement: total(g.cardState) + programCards(g.program).movement.length,
  virus: total(g.virusState) + programCards(g.program).virus.length,
});
const completeExchange = (g, keeps = () => []) => {
  let h = g;
  for (let guard = 0; nextKeeper(h.exchange) !== null; guard += 1) {
    assert.ok(guard < 20, "เลือกเก็บไม่จบ (ถูกปฏิเสธซ้ำ)");
    h = apply(
      h,
      keepCardsAction(h, { cardUids: keeps(h, nextKeeper(h.exchange)) }).patch,
    );
  }
  h = apply(h, performExchangeAction(h).patch);
  const out = finishExchangeAction(h, { step: 1, randomFn: rng(0) });
  assert.equal(out.ok, true, out.reason);
  return apply(h, out.patch);
};

test("จบรอบแบบ withExchange: เข้าขั้นแลก (program = null) ยังไม่จั่ว ยังไม่เริ่มรอบใหม่ / protectCount รีเซ็ต / มือของทุกคนยังเหมือนเดิมก่อนแลก", () => {
  const g = playRoundToExchange(makeGame());
  assert.ok(g.exchange);
  assert.equal(g.program, null);
  assert.equal(getExchangePhase(g.exchange), "ready");
  assert.equal(g.protectCount, 0);
  assert.deepEqual(
    g.cardState.hands.map((h) => h.length),
    [3, 3, 3],
  ); // วางไปคนละ 1 ไม่มีใครมือว่าง ยังไม่แลก
  assert.equal(
    g.virusState.hands.every((h) => h.length === 2),
    true,
  );
});

test("ไม่ใส่ withExchange (ค่าเดิม): จั่วและเริ่ม Program รอบใหม่ทันที เหมือนก่อน M5.3 และ protectCount รีเซ็ตด้วย", () => {
  let g = makeGame({ protectCount: 2 });
  g = place(place(place(g, "m0_0"), "m1_0"), "m2_0");
  for (let k = 0; k < 3; k += 1) g = finish(reveal(g));
  assert.equal(g.exchange, null);
  assert.equal(getProgramPhase(g.program), "placing");
  assert.equal(g.protectCount, 0);
});

test("เปิดครบ → แลก (ไม่มี Protect) → จั่ว: Program รอบใหม่เริ่มที่ผู้เล่นคนแรก มือของทุกคนเป็นมือที่ได้รับ ไม่มีใบหาย", () => {
  const before = makeGame();
  const start = totals(before);
  let g = playRoundToExchange(before);
  assert.deepEqual(handsOf(g), [
    ["m0_1", "m0_2", "m0_3"],
    ["m1_1", "m1_2", "m1_3"],
    ["m2_1", "m2_2", "m2_3"],
  ]);
  g = completeExchange(g);
  assert.deepEqual(handsOf(g), [
    ["m1_1", "m1_2", "m1_3"],
    ["m2_1", "m2_2", "m2_3"],
    ["m0_1", "m0_2", "m0_3"],
  ]); // A ได้ของ B / B ได้ของ C / C ได้ของ A
  assert.equal(g.exchange, null);
  assert.equal(getProgramPhase(g.program), "placing");
  assert.equal(g.program.placedCount, 0);
  assert.equal(g.currentIndex, 0);
  assert.deepEqual(totals(g), start);
});

test("ลำดับถูกต้อง Exchange ก่อน Draw: คนที่มือว่างตอนจบรอบแต่ได้ของจากข้างเคียงมาแล้วไม่ต้องจั่ว / คนที่ยังว่างหลังแลกจึงจั่ว 4 ใบ", () => {
  // A วางใบสุดท้ายของมือ (มือว่าง) B มือ 3 ใบหลังวาง C ว่างหลังวาง: A ส่งให้ C ว่างเปล่า, B ส่งให้ A (3 ใบ), C ส่งให้ B ว่างเปล่า
  const g0 = makeGame({
    hands: [["walk"], ["walk", "walk", "walk", "walk"], ["walk"]],
  });
  let g = playRoundToExchange(g0);
  assert.deepEqual(
    g.cardState.hands.map((h) => h.length),
    [0, 3, 0],
  ); // ไม่จั่วตอนจบตา (รอขั้นจั่วหลังแลก)
  g = completeExchange(g);
  assert.deepEqual(
    g.cardState.hands.map((h) => h.length),
    [3, 4, 4],
  ); // A ได้ 3 ใบจาก B ไม่ต้องจั่ว / B รับว่างจาก C จึงจั่ว 4 / C รับว่างจาก A จึงจั่ว 4
  assert.deepEqual(handsOf(g)[0], ["m1_1", "m1_2", "m1_3"]);
});

test("จบรอบเพราะ Crash ก็แลกเหมือนกัน: ใบที่วางของผู้ที่ถูกข้ามกลับกองทิ้งก่อน แล้วค่อยแลกมือที่เหลือ", () => {
  let g = makeGame({ robo: { row: 4, col: 8, facing: "RIGHT" } });
  g = place(place(place(g, "m0_0"), "m1_0", "v1_0"), "m2_0");
  g = finish(reveal(g), { withExchange: true });
  assert.ok(g.exchange);
  assert.equal(g.program, null);
  assert.deepEqual(g.cardState.discardPile.map((c) => c.uid).sort(), [
    "m0_0",
    "m1_0",
    "m2_0",
  ]);
  assert.deepEqual(
    g.virusState.discardPile.map((c) => c.uid),
    ["v1_0"],
  );
  assert.match(g.cardLog, /กลับกองทิ้ง/);
  const n = apply(g, performExchangeAction(g).patch);
  assert.deepEqual(handsOf(n), [
    ["m1_1", "m1_2", "m1_3"],
    ["m2_1", "m2_2", "m2_3"],
    ["m0_1", "m0_2", "m0_3"],
  ]);
});

test("Protect ทำงาน 1 ครั้งในรอบ: keepLimit = 1 ทุกคนเลือกเก็บ 1 ใบ แลกแล้วใบที่เก็บยังอยู่กับเจ้าของ", () => {
  let g = makeGame({ placedObstacles: [ob("P", "protect", 4, 5)] });
  g = playRoundToExchange(g);
  assert.equal(g.exchange.keepLimit, 1);
  assert.equal(getExchangePhase(g.exchange), "keeping");
  assert.deepEqual(g.exchange.order, [0, 1, 2]);
  g = completeExchange(g, (game, who) => [game.cardState.hands[who][0].uid]); // ทุกคนเก็บใบแรกของมือ
  assert.deepEqual(handsOf(g), [
    ["m0_1", "m1_2", "m1_3"],
    ["m1_1", "m2_2", "m2_3"],
    ["m2_1", "m0_2", "m0_3"],
  ]);
});

test("finishExchangeAction: ต้องแลกเสร็จแล้ว / ไม่มีขั้นแลก → ปฏิเสธ", () => {
  const g = playRoundToExchange(makeGame());
  assert.equal(finishExchangeAction(g, { step: 1 }).reason, "not-exchanged");
  assert.equal(
    finishExchangeAction({ ...g, exchange: null }, { step: 1 }).reason,
    "no-exchange",
  );
});

test("รอบเต็ม 4 รอบ: มือค่อย ๆ ลด 3→2→1→0 ตามที่แลกต่อกัน แล้วรอบสุดท้ายหลังแลกมือว่างจึงจั่ว 4 ใบ", () => {
  let g = makeGame();
  const sizes = [];
  for (let round = 0; round < 4; round += 1) {
    g = playRoundToExchange(g);
    g = completeExchange(g);
    sizes.push(g.cardState.hands.map((h) => h.length));
  }
  assert.deepEqual(sizes, [
    [3, 3, 3],
    [2, 2, 2],
    [1, 1, 1],
    [4, 4, 4],
  ]);
});

console.log("ส่วนที่ 5: สุ่มหลายเกม");

test("สุ่ม 250 เกม × 6 รอบ (2–6 คน วนซ้าย/ขวา Protect หลายใบ สุ่มเก็บ Crash บ้าง): การ์ดไม่หาย/ซ้ำ ขนาดมือหลังแลกตามสูตร เก็บไม่เกินสิทธิ์ ลำดับขั้นถูกต้อง", () => {
  const cardTypes = [
    "walk",
    "walk",
    "walk-plus",
    "walk-plus-plus",
    "turn-left",
    "turn-right-plus",
    "turn-around",
  ];
  const seen = {
    rounds: 0,
    protectRounds: 0,
    keptCards: 0,
    forced: 0,
    refilled: 0,
  };
  for (let seed = 1; seed <= 250; seed += 1) {
    const r = makeRng(seed * 31);
    const pick = (list) => list[Math.floor(r() * list.length)];
    const playerCount = 2 + (seed % 5);
    const step = seed % 2 === 0 ? 1 : -1;
    const first = seed % playerCount;
    const obstacles = Array.from({ length: 6 }, (_, i) =>
      ob(
        `O${i}`,
        pick(["protect", "protect", "oil", "scrap", "support", "destroyer"]),
        1 + Math.floor(r() * 7),
        1 + Math.floor(r() * 7),
      ),
    );
    let g = makeGame({
      playerCount,
      step,
      firstPlayerIndex: first,
      currentIndex: first,
      placedObstacles: obstacles,
      robo: { row: 4, col: 4, facing: pick(["UP", "DOWN", "LEFT", "RIGHT"]) },
      hands: Array.from({ length: playerCount }, () =>
        Array.from({ length: 4 }, () => pick(cardTypes)),
      ),
    });
    g.cardState.drawPile = Array.from({ length: 30 }, (_, i) => ({
      uid: `d${i}`,
      typeId: pick(cardTypes),
    }));
    const start = totals(g);
    const startMovementUids = [
      ...g.cardState.hands.flat(),
      ...g.cardState.drawPile,
    ]
      .map((c) => c.uid)
      .sort();
    for (let round = 0; round < 6; round += 1) {
      seen.rounds += 1;
      while (nextPlacer(g.program) !== null) {
        const hand = g.cardState.hands[nextPlacer(g.program)];
        g = place(g, hand.length ? pick(hand).uid : undefined);
      }
      let ended = false;
      for (let k = 0; k < playerCount && !ended; k += 1) {
        g = reveal(g);
        while (g.pendingWarp)
          g = apply(
            g,
            chooseWarpAction(g, {
              destinationUid: pick(g.pendingWarp.destinations).uid,
              randomFn: r,
            }).patch,
          );
        const protectBefore = g.protectCount ?? 0;
        g = finish(g, { withExchange: true, randomFn: r });
        ended = Boolean(g.exchange);
        if (!ended) assert.equal(g.protectCount, protectBefore); // ไม่รีเซ็ตกลางรอบ
      }
      assert.ok(g.exchange, "จบรอบต้องเข้าขั้นแลก");
      assert.equal(g.program, null);
      assert.deepEqual(
        totals({
          ...g,
          program: createProgram({
            firstPlayerIndex: first,
            playerCount,
            step,
          }),
        }),
        start,
      );
      if (g.roundForcedEnd === false && g.exchange.order.length !== playerCount)
        assert.fail("order ผิด");
      const limit = g.exchange.keepLimit;
      if (limit > 0) seen.protectRounds += 1;
      const handsBefore = g.cardState.hands.map((h) => h.map((c) => c.uid));
      const keepsChosen = [];
      for (let guard = 0; nextKeeper(g.exchange) !== null; guard += 1) {
        assert.ok(guard < 20, "เลือกเก็บไม่จบ (ถูกปฏิเสธซ้ำ)");
        const who = nextKeeper(g.exchange);
        const hand = g.cardState.hands[who];
        const howMany = Math.min(hand.length, limit); // ชุด B: ต้องเก็บพอดี min(สิทธิ์, ใบในมือ)
        assert.ok(hand.length > 0, "คนที่มือว่างต้องถูกข้าม ไม่ควรถึงคิวเลือก");
        const uids = [...hand]
          .sort(() => r() - 0.5)
          .slice(0, howMany)
          .map((c) => c.uid);
        // เก็บเกินสิทธิ์ต้องไม่ได้
        if (limit < hand.length)
          assert.equal(
            keepCardsAction(g, {
              cardUids: hand.slice(0, limit + 1).map((c) => c.uid),
            }).reason,
            "too-many",
          );
        // เก็บไม่ครบสิทธิ์ต้องไม่ได้
        if (howMany > 0)
          assert.equal(
            keepCardsAction(g, { cardUids: uids.slice(1) }).reason,
            "too-few",
          );
        const kept = keepCardsAction(g, { cardUids: uids });
        assert.equal(kept.ok, true, kept.reason);
        g = apply(g, kept.patch);
        keepsChosen[who] = uids;
        seen.keptCards += uids.length;
      }
      g = apply(g, performExchangeAction(g).patch);
      const report = g.exchange.report;
      for (let j = 0; j < playerCount; j += 1) {
        const sender = report.recipients.indexOf(j);
        const expected =
          (keepsChosen[j] ?? []).length +
          (handsBefore[sender].length - (keepsChosen[sender] ?? []).length);
        assert.equal(
          g.cardState.hands[j].length,
          expected,
          `seed ${seed} ขนาดมือหลังแลกของผู้เล่น ${j}`,
        );
        for (const uid of keepsChosen[j] ?? [])
          assert.ok(
            g.cardState.hands[j].some((c) => c.uid === uid),
            "ใบที่เก็บต้องยังอยู่กับเจ้าของ",
          );
      }
      const emptyAfter = g.cardState.hands.filter((h) => h.length === 0).length;
      const out = finishExchangeAction(g, { step, randomFn: r });
      assert.equal(out.ok, true, out.reason);
      g = apply(g, out.patch);
      seen.refilled += emptyAfter;
      for (const hand of g.cardState.hands)
        if (hand.length === 0) assert.fail("จั่วแล้วต้องไม่มีมือว่าง");
      assert.equal(g.exchange, null);
      assert.equal(g.program.placedCount, 0);
      assert.equal(g.currentIndex, first);
      assert.deepEqual(totals(g), start);
      const now = [
        ...g.cardState.hands.flat(),
        ...g.cardState.drawPile,
        ...g.cardState.discardPile,
      ]
        .map((c) => c.uid)
        .sort();
      assert.equal(new Set(now).size, now.length, "uid ซ้ำ");
      assert.equal(now.length, startMovementUids.length);
      if (g.roundForcedEnd) assert.fail("roundForcedEnd ต้องถูกล้างตอนจบรอบ");
    }
  }
  assert.ok(
    seen.protectRounds >= 30 && seen.keptCards >= 30,
    `ครอบคลุม Protect น้อยเกินไป (${seen.protectRounds}/${seen.keptCards})`,
  );
  console.log(
    `    ครอบคลุม: ${seen.rounds} รอบ | รอบที่ Protect ทำงาน ${seen.protectRounds} (เก็บการ์ดรวม ${seen.keptCards} ใบ) | มือว่างที่ต้องจั่วหลังแลก ${seen.refilled}`,
  );
});

console.log(
  `\nผ่านทั้งหมด ${passed} รายการ${process.exitCode ? " (มีรายการที่ไม่ผ่าน)" : ""}`,
);
void OBSTACLE_TYPES;
