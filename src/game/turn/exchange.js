// M5.3 (ชุด A) — ขั้นแลกการ์ด (Exchange) + The Protect: ปลายรอบทุกคนส่งมือ Movement ที่เหลือให้ผู้เล่นข้างเคียง (ฟังก์ชันล้วน ไม่มี React)
// ใช้ต่อจากขั้น Program ของ programPhase.js (เรียก createExchange ตอนจบรอบด้วย finishRevealAction({ withExchange: true }))
//
// กติกาที่ OWNER ตัดสินแล้ว (M5.3)
//   · แลกทุกรอบ หลังเปิดการ์ดครบ (รวมรอบที่จบเพราะ Crash) ก่อนขั้นจั่ว: Exchange → (Hack M5.4) → Draw
//   · แต่ละคนส่ง "Movement ที่เหลือในมือทั้งหมด" ให้ผู้เล่นข้างเคียงตามทิศแลก = ตรงข้ามทิศการเล่น แล้วรับของอีกฝั่งมาแทน (2 คน = สลับมือกัน)
//     ตัวอย่าง 3 คน เล่นวนขวา A→B→C: A ส่งให้ C, B ส่งให้ A, C ส่งให้ B / ใบที่วางคว่ำและเปิดไปแล้วไม่เกี่ยว (ไปกองทิ้งแล้ว)
//   · The Protect: ทุกครั้งที่ Protect ทำงานในรอบ (protectCount) ทุกคนเก็บ Movement จากมือไว้ได้ 1 ใบ ใบที่เก็บไม่ถูกส่งต่อ
//     (แก้ตอน M5.3 ชุด B ตามที่ OWNER ยืนยัน) ต้องเก็บให้ครบสิทธิ์พอดี = min(สิทธิ์, จำนวนใบในมือ) ไม่เก็บหรือเก็บน้อยกว่านี้ไม่ได้
//     เพื่อให้จำนวนการ์ดในมือของทุกคนเท่ากัน / ผู้เล่นที่มือว่างถูกข้ามขั้นเลือกเก็บอัตโนมัติ
//     เลือกทีละคนตามลำดับตาของรอบ (ผู้เล่นคนแรกก่อน) เพราะเป็นข้อมูลลับ
//   · ใบที่ได้รับเข้ามือต่อท้ายใบที่เก็บไว้ จำนวนใบในมือแต่ละคนจึงเปลี่ยนได้ ไม่มีการจั่วในขั้นนี้ (ขั้น Draw ทำทีหลัง)
//   · Virus ไม่ถูกแลก (Hack ใน M5.4 เป็นอีกขั้น)
//
// โครงสร้าง game.exchange (null = ไม่อยู่ในขั้นแลก)
//   { order: [ผู้เล่นตามลำดับตา], step, keepLimit, keeps: [[uid ที่เก็บ] ตาม order], decidedCount, done, report }
//   report (หลังแลกเสร็จ) = { recipients, sent, kept, received } ต่อผู้เล่น (ตามเลข index) ไม่บอกชื่อการ์ด
//
// ฟังก์ชัน (คืน { ok: false, reason } หรือ { ok: true, patch } ไม่แก้ game เดิม)
//   createExchange({ firstPlayerIndex, playerCount, step, protectCount, hands })  (hands = มือ Movement ของทุกคน ถ้าใส่ จะข้ามผู้เล่นที่มือว่างตั้งแต่ต้น)
//   getExchangeRecipient(playerIndex, playerCount, step)
//   getKeepQuota(exchange, handLength)  จำนวนใบที่ต้องเก็บ = min(keepLimit, handLength)
//   getExchangePhase(exchange)  'keeping' | 'ready' | 'done' | null
//   nextKeeper(exchange)        ผู้เล่นที่ต้องเลือกเก็บคนถัดไป (null ถ้าไม่มี)
//   keepCardsAction(game, { cardUids })   ผู้เล่นคนถัดไปเลือกเก็บ (ต้องพอดี min(สิทธิ์, ใบในมือ) ใบ: น้อยไป = too-few / มากไป = too-many)
//                                         เลือกเสร็จแล้วข้ามผู้เล่นคนถัดไปที่มือว่างให้อัตโนมัติ (ไม่ต้องกดอะไร)
//   performExchangeAction(game)           ส่งต่อมือทั้งหมด (ต้องผ่านขั้นเลือกเก็บครบทุกคนก่อน ถ้ามี Protect)
// การปิดขั้นแลก (จั่ว + เริ่ม Program รอบใหม่) อยู่ที่ finishExchangeAction ใน programPhase.js (กัน import วน)

import { getTurnOrder } from "../players.js";

const fail = (reason) => ({ ok: false, reason });

// ผู้รับมือของ playerIndex: ทิศตรงข้ามกับทิศการเล่น (step = +1 วนขวา / -1 วนซ้าย)
export function getExchangeRecipient(playerIndex, playerCount, step) {
  return (((playerIndex - step) % playerCount) + playerCount) % playerCount;
}

// จำนวนใบที่ผู้เล่นต้องเก็บ (ต้องเก็บให้ครบสิทธิ์เสมอ ข้ามได้เฉพาะเมื่อมือว่าง = 0)
export function getKeepQuota(exchange, handLength) {
  return Math.min(Math.max(0, exchange.keepLimit), handLength);
}

// ข้ามผู้เล่นคนถัดไปที่มือว่าง (ไม่มีอะไรให้เก็บ) ไปเรื่อย ๆ จนเจอคนที่ต้องเลือกจริงหรือครบทุกคน
function skipEmptyKeepers(exchange, hands) {
  let current = exchange;
  while (
    current.keepLimit > 0 &&
    current.decidedCount < current.order.length &&
    hands[current.order[current.decidedCount]].length === 0
  ) {
    current = { ...current, decidedCount: current.decidedCount + 1 };
  }
  return current;
}

export function createExchange({
  firstPlayerIndex,
  playerCount,
  step,
  protectCount = 0,
  hands = null,
}) {
  const order = getTurnOrder(firstPlayerIndex, playerCount, step);
  const exchange = {
    order,
    step,
    keepLimit: Math.max(0, protectCount),
    keeps: order.map(() => []),
    decidedCount: 0,
    done: false,
    report: null,
  };
  return hands ? skipEmptyKeepers(exchange, hands) : exchange;
}

export function getExchangePhase(exchange) {
  if (!exchange) return null;
  if (exchange.done) return "done";
  if (exchange.keepLimit > 0 && exchange.decidedCount < exchange.order.length)
    return "keeping";
  return "ready";
}

export function nextKeeper(exchange) {
  return getExchangePhase(exchange) === "keeping"
    ? exchange.order[exchange.decidedCount]
    : null;
}

export function keepCardsAction(game, { cardUids = [] } = {}) {
  const { exchange, cardState } = game;
  if (!exchange || !cardState) return fail("no-exchange");
  if (getExchangePhase(exchange) !== "keeping") return fail("not-keeping");
  const playerIndex = exchange.order[exchange.decidedCount];
  const hand = cardState.hands[playerIndex];
  const quota = getKeepQuota(exchange, hand.length);
  if (new Set(cardUids).size !== cardUids.length) return fail("duplicate");
  if (cardUids.length > quota) return fail("too-many");
  if (cardUids.some((uid) => !hand.some((card) => card.uid === uid)))
    return fail("not-in-hand");
  if (cardUids.length < quota) return fail("too-few"); // ต้องเก็บให้ครบสิทธิ์
  const decided = {
    ...exchange,
    keeps: exchange.keeps.map((list, index) =>
      index === exchange.decidedCount ? [...cardUids] : list,
    ),
    decidedCount: exchange.decidedCount + 1,
  };
  return {
    ok: true,
    patch: { exchange: skipEmptyKeepers(decided, cardState.hands) },
  };
}

export function performExchangeAction(game) {
  const { exchange, cardState } = game;
  if (!exchange || !cardState) return fail("no-exchange");
  if (getExchangePhase(exchange) !== "ready")
    return fail(exchange.done ? "already-done" : "keeping-first");
  const count = cardState.hands.length;
  const kept = Array(count).fill(null);
  const passed = Array(count).fill(null);
  exchange.order.forEach((playerIndex, position) => {
    const keepSet = new Set(exchange.keeps[position]);
    const hand = cardState.hands[playerIndex];
    kept[playerIndex] = hand.filter((card) => keepSet.has(card.uid));
    passed[playerIndex] = hand.filter((card) => !keepSet.has(card.uid));
  });
  const recipients = cardState.hands.map((_, index) =>
    getExchangeRecipient(index, count, exchange.step),
  );
  const hands = cardState.hands.map((_, index) => {
    const sender = recipients.indexOf(index); // ผู้ที่ส่งมาให้คนนี้ (ผู้รับของแต่ละคนไม่ซ้ำกัน)
    return [...kept[index], ...passed[sender]];
  });
  const report = {
    recipients,
    sent: passed.map((list) => list.length),
    kept: kept.map((list) => list.length),
    received: hands.map((hand, index) => hand.length - kept[index].length),
  };
  const keptTotal = report.kept.reduce((sum, n) => sum + n, 0);
  const sentTotal = report.sent.reduce((sum, n) => sum + n, 0);
  const protectText =
    exchange.keepLimit > 0 ? ` (The Protect: เก็บไว้ ${keptTotal} ใบ)` : "";
  return {
    ok: true,
    patch: {
      cardState: { ...cardState, hands },
      exchange: { ...exchange, done: true, report },
      cardLog: `แลกการ์ด: ทุกคนส่งมือที่เหลือให้ผู้เล่นข้างเคียง ส่งต่อรวม ${sentTotal} ใบ${protectText}`,
    },
  };
}
