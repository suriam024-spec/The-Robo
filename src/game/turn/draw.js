// M5.5 (ชุด A) — ขั้นจั่ว Virus (GDD หัวข้อ 25): หลัง Hack ก่อนจั่วเติม (ฟังก์ชันล้วน ไม่มี React)
// ลำดับปลายรอบ: เปิดการ์ดครบ → แลก (exchange.js) → Hack (hack.js) → ขั้นจั่ว Virus (ไฟล์นี้) → จั่วเติม → Program รอบใหม่ (programPhase.js)
//
// กติกาที่ OWNER ตัดสินแล้ว (M5.5)
//   · ทุกคนเข้าตาตามลำดับตา (ผู้เล่นคนแรกก่อน) แม้สลับไม่ได้ เพื่อให้หน้าตาเหมือนกันทุกคน
//   · สลับได้เฉพาะคนที่มี Virus ตั้งแต่ 2 ใบขึ้นไป "อยู่แล้ว" ตอนถึงตา (ก่อนจั่วเติม ไม่ใช่จั่วแล้วค่อยสลับ เพราะให้ทุกคนมีสิทธิ์เท่ากัน)
//   · สลับ = Virus 1 ใบที่เลือก → ใต้กอง แล้วจั่วใบบนสุด 1 ใบ (ใช้ swapUnderDeck เดิม) / มีเกิน 2 ใบก็สลับได้ จำนวนในมือเท่าเดิม
//   · คนที่ Virus ไม่ถึง 2 ใบ: สลับไม่ได้ ได้จั่วเติมให้ครบ 2 ใบตอนจบขั้น (finishDrawAction ใน programPhase.js)
//   · สลับได้คนละ 1 ครั้งต่อรอบ / สรุปสาธารณะบอกแค่จำนวนคนที่สลับ ไม่บอกว่าใคร
//
// API (ไม่แก้ game เดิม; ฟังก์ชันที่เปลี่ยนสถานะคืน { ok, patch } หรือ { ok:false, reason })
//   createDraw({ firstPlayerIndex, playerCount, step })
//   getDrawPhase(draw)    'acting' | 'done' | null
//   nextDrawer(draw)      ผู้เล่นที่ถึงคิว (null ถ้าครบทุกคนแล้ว)
//   canSwapVirus(game, playerIndex)   มี Virus ตั้งแต่ 2 ใบขึ้นไปหรือไม่
//   skipDrawAction(game)              ไม่สลับ / สลับไม่ได้ → ส่งต่อ
//   swapVirusAction(game, { cardUid, randomFn })   คืน { ok, patch, put, drawn } (put = ใบที่ใส่ใต้กอง, drawn = ใบที่จั่วได้ ให้หน้าจอแสดงเฉพาะผู้สลับ)
// ปิดขั้น (จั่วเติม + Program รอบใหม่) อยู่ที่ programPhase.js: finishDrawAction / เข้าขั้นนี้: finishHackAction({ withDraw: true })
import { swapUnderDeck } from "../cards/deck.js";
import { VIRUS_HAND_SIZE } from "../cards/virusCards.js";
import { getTurnOrder } from "../players.js";

const fail = (reason) => ({ ok: false, reason });

export function createDraw({ firstPlayerIndex, playerCount, step }) {
  return {
    order: getTurnOrder(firstPlayerIndex, playerCount, step),
    step,
    decidedCount: 0,
    swapCount: 0, // จำนวนคนที่สลับ (สาธารณะ)
  };
}

export function getDrawPhase(draw) {
  if (!draw) return null;
  return draw.decidedCount < draw.order.length ? "acting" : "done";
}

export function nextDrawer(draw) {
  return getDrawPhase(draw) === "acting" ? draw.order[draw.decidedCount] : null;
}

export function canSwapVirus(game, playerIndex) {
  return game.virusState.hands[playerIndex].length >= VIRUS_HAND_SIZE;
}

export function skipDrawAction(game) {
  const { draw } = game;
  if (!draw) return fail("no-draw");
  if (getDrawPhase(draw) !== "acting") return fail("not-acting");
  return {
    ok: true,
    patch: { draw: { ...draw, decidedCount: draw.decidedCount + 1 } },
  };
}

export function swapVirusAction(game, { cardUid, randomFn } = {}) {
  const { draw, virusState } = game;
  if (!draw || !virusState) return fail("no-draw");
  if (getDrawPhase(draw) !== "acting") return fail("not-acting");
  const player = nextDrawer(draw);
  if (!canSwapVirus(game, player)) return fail("not-enough-virus");
  if (!virusState.hands[player].some((card) => card.uid === cardUid))
    return fail("not-in-hand");
  const result = swapUnderDeck(virusState, player, cardUid, randomFn);
  return {
    ok: true,
    put: result.card,
    drawn: result.drawn,
    patch: {
      virusState: result.state,
      draw: {
        ...draw,
        decidedCount: draw.decidedCount + 1,
        swapCount: draw.swapCount + 1,
      },
    },
  };
}
