// M4.4b — ผลของ Obstacle ที่ผูกกับการ์ดต่อกองการ์ด/มือผู้เล่น (ฟังก์ชันล้วน ไม่ผูกกับหน้าจอ)
// ตัวเดิน (movement.js) รายงานเหตุการณ์ { uid, typeId, event } ใน cardEvents แล้วผู้เรียก (App) เรียก applyCardEvents ตามลำดับ
// กติกา (OWNER ตัดสินใน M4.4) — ทุกเหตุการณ์ใช้กับ "ทุกคน" (รวมผู้เล่นที่เพิ่งเล่นการ์ดใบนี้ไปแล้ว นับมือที่เหลืออยู่):
//   shuffle      (The Shuffler)    คืน Movement ในมือทุกคนเข้ากองจั่ว สับกองจั่ว (ไม่รวมกองทิ้ง) แล้วจั่วกลับจำนวนเท่าเดิมของแต่ละคน
//   blue-screen  (The Blue Screen) ทุกคนทิ้ง Movement 1 ใบแบบสุ่ม (ชั่วคราว: OWNER ขอปรับเป็นผู้เล่นเลือกทิ้งเองเมื่อพัฒนาต่อ) คนมือว่างข้าม
//   support      (The Support)     ทุกคนจั่ว Movement เพิ่ม 1 ใบ เกิน 4 ใบได้ ไม่ต้องทิ้ง (กองจั่วหมดสับกองทิ้งตามกติกาจั่วปกติ)
//   protect      (The Protect)     (M5.3) ไม่แตะการ์ดทันที แค่บันทึกว่า Protect ทำงาน 1 ครั้ง (ผู้เรียกนับ protectCount) ไปใช้ในขั้นแลกการ์ด: ทุกคนเก็บ Movement ไว้ได้ 1 ใบต่อ 1 ครั้ง
//   reset        (The Reset)       ทุกคนเติม Movement ถึง 4 ใบ และ Virus ถึง 2 ใบ ถ้าครบหรือเกินแล้วไม่จั่ว (การพา Robo กลับ Starting Point ทำที่ตัวเดิน)
// randomFn คืนค่า [0, 1) ฉีดเข้าได้เพื่อทดสอบ (ค่าเริ่มต้น Math.random) ไม่แก้สถานะเดิม
// คืนค่า { cardState, virusState, report }  report = รายการสรุปผลของแต่ละเหตุการณ์ไว้แสดงข้อความ (ไม่บอกชื่อการ์ด เพื่อให้มือยังเป็นความลับ)

import { drawToHand, shuffle, topUpHand } from "../cards/deck.js";
import { MOVEMENT_HAND_SIZE } from "../cards/movementCards.js";
import { VIRUS_HAND_SIZE } from "../cards/virusCards.js";

function applyShuffle(state, randomFn) {
  const sizes = state.hands.map((hand) => hand.length);
  let next = {
    drawPile: shuffle([...state.drawPile, ...state.hands.flat()], randomFn),
    discardPile: [...state.discardPile],
    hands: state.hands.map(() => []),
  };
  sizes.forEach((size, playerIndex) => {
    if (size > 0) next = drawToHand(next, playerIndex, size, randomFn).state;
  });
  return { state: next, report: { event: "shuffle", handSizes: sizes } };
}

function applyBlueScreen(state, randomFn) {
  const discardPile = [...state.discardPile];
  let discarded = 0;
  const hands = state.hands.map((hand) => {
    if (hand.length === 0) return [...hand];
    const index = Math.min(
      hand.length - 1,
      Math.floor(randomFn() * hand.length),
    );
    discardPile.push(hand[index]);
    discarded += 1;
    return hand.filter((_, i) => i !== index);
  });
  return {
    state: { drawPile: [...state.drawPile], discardPile, hands },
    report: { event: "blue-screen", discarded },
  };
}

function applySupport(state, randomFn) {
  let next = state;
  let drawn = 0;
  for (
    let playerIndex = 0;
    playerIndex < state.hands.length;
    playerIndex += 1
  ) {
    const out = drawToHand(next, playerIndex, 1, randomFn);
    next = out.state;
    drawn += out.drawn.length;
  }
  return { state: next, report: { event: "support", drawn } };
}

function topUpAll(state, target, randomFn) {
  let next = state;
  let drawn = 0;
  for (
    let playerIndex = 0;
    playerIndex < state.hands.length;
    playerIndex += 1
  ) {
    const out = topUpHand(next, playerIndex, target, randomFn);
    next = out.state;
    drawn += out.drawn.length;
  }
  return { state: next, drawn };
}

export function applyCardEvents({
  events,
  cardState,
  virusState = null,
  randomFn = Math.random,
}) {
  let cards = cardState;
  let virus = virusState;
  const report = [];

  for (const item of events) {
    if (item.event === "shuffle") {
      const out = applyShuffle(cards, randomFn);
      cards = out.state;
      report.push(out.report);
    } else if (item.event === "blue-screen") {
      const out = applyBlueScreen(cards, randomFn);
      cards = out.state;
      report.push(out.report);
    } else if (item.event === "support") {
      const out = applySupport(cards, randomFn);
      cards = out.state;
      report.push(out.report);
    } else if (item.event === "protect") {
      report.push({ event: "protect" });
    } else if (item.event === "reset") {
      const moved = topUpAll(cards, MOVEMENT_HAND_SIZE, randomFn);
      cards = moved.state;
      let virusDrawn = 0;
      if (virus) {
        const topped = topUpAll(virus, VIRUS_HAND_SIZE, randomFn);
        virus = topped.state;
        virusDrawn = topped.drawn;
      }
      report.push({ event: "reset", movementDrawn: moved.drawn, virusDrawn });
    } else {
      throw new Error(`Unsupported card event: ${item.event}`);
    }
  }

  return { cardState: cards, virusState: virus, report };
}
