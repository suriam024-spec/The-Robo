// M5.4 (ชุด A) — ขั้น Hack: หลังแลกการ์ด ก่อนจั่ว (ฟังก์ชันล้วน ไม่มี React)
// ลำดับปลายรอบ: เปิดการ์ดครบ → แลก (exchange.js) → Hack (ไฟล์นี้) → จั่ว → Program รอบใหม่ (programPhase.js)
//
// กติกาที่ OWNER ตัดสินแล้ว (M5.4)
//   · ทุกคนเข้าตา Hack ตามลำดับตา (ผู้เล่นคนแรกก่อน) แม้ไม่มีการ์ด Hack ในมือ (เพื่อให้บลัฟกันได้) ใช้ได้คนละ 1 ใบต่อรอบ หรือข้าม
//   · การ์ดที่ใช้แล้วไปกองทิ้ง Virus / สรุปว่าใครใช้อะไรกับใครเป็นข้อมูลสาธารณะ (uses) แต่ไม่บอกว่าแลกใบอะไร
//   · ฉันขอละนะ (i-take): ผู้ใช้เลือกใบของตัวเองให้ B → เปิดมือ Movement ของ B ให้ผู้ใช้ดู → เลือก 1 ใบ → สลับกัน
//   · เปลี่ยนกับฉัน (swap-with-me): สลับ Movement ทั้งมือกับเป้าหมาย
//   · เปลี่ยนกับฉันซะ (swap-with-me-now): สลับ Movement ทั้งมือ + Virus ทั้งมือ (หลังหักใบที่ใช้) กับเป้าหมาย
//   · ส่งไวรัสมา (send-virus): เป้าหมายเลือกเองว่าส่ง Virus ใบไหนให้ผู้ใช้
//   · ยอดสายลับ (super-spy): ผู้ใช้ดู Secret Mission ของเป้าหมาย (ตรรกะไม่ยุ่งกับข้อมูล Mission แค่บันทึกว่าใช้ ให้หน้าจอไปอ่านเอง)
//   · ม้าโทรจัน (trojan-horse): ผู้ใช้เลือก Virus 1 ใบส่งให้เป้าหมาย / เป้าหมายต้องมี Virus ≥ 1 ใบ / ผู้ใช้ต้องมี Virus อื่นนอกจากม้าโทรจัน ≥ 1 ใบ (GDD)
//   · ถือ Virus เกิน 2 ใบได้ (ขั้นจั่วเติมเฉพาะคนที่ต่ำกว่า 2 ใบ ไม่ตัดใบเกิน)
//   ส่วนที่ผมตัดสินเอง: เงื่อนไข "ใช้ได้เมื่อ" ของการ์ดที่ GDD ไม่ระบุ (ดู checkHackCard) / ใน ฉันขอละนะ ผู้ใช้เลือกจากมือเดิมของ B ที่ยังไม่ได้ใบของผู้ใช้
//
// API (ทุกฟังก์ชันไม่แก้ game เดิม; ฟังก์ชันที่เปลี่ยนสถานะคืน { ok, patch } หรือ { ok:false, reason })
//   createHack({ firstPlayerIndex, playerCount, step })
//   getHackPhase(hack)   'acting' | 'done' | null
//   nextHacker(hack)     ผู้เล่นที่ถึงคิวใช้ Hack (null ถ้าครบทุกคนแล้ว)
//   getHackOptions(game, playerIndex)  การ์ด Hack ในมือผู้เล่น + เป้าหมายที่ใช้ได้ของแต่ละใบ
//   skipHackAction(game)
//   useHackAction(game, { cardUid, targetIndex, giveUid, takeUid, virusUid })
// ปิดขั้น Hack (จั่ว + Program รอบใหม่) อยู่ที่ programPhase.js: finishHackAction  /  เข้าขั้น Hack: finishExchangeAction({ withHack: true })
import { getVirusType } from "../cards/virusCards.js";
import { getTurnOrder } from "../players.js";

const fail = (reason) => ({ ok: false, reason });

export function createHack({ firstPlayerIndex, playerCount, step }) {
  return {
    order: getTurnOrder(firstPlayerIndex, playerCount, step),
    step,
    decidedCount: 0,
    uses: [], // [{ by, target, typeId }] สาธารณะ ไม่มีรายละเอียดใบที่แลก
  };
}

export function getHackPhase(hack) {
  if (!hack) return null;
  return hack.decidedCount < hack.order.length ? "acting" : "done";
}

export function nextHacker(hack) {
  return getHackPhase(hack) === "acting" ? hack.order[hack.decidedCount] : null;
}

const isHackCard = (card) => getVirusType(card.typeId)?.kind === "HACK";

// เหตุผลที่ผู้ใช้ actor ใช้การ์ด card กับ target ไม่ได้ (null = ใช้ได้) ยังไม่ตรวจใบที่ผู้เล่นเลือก (give/take/virus)
function checkHackCard(game, actor, card, target) {
  const moveHands = game.cardState.hands;
  const virusHands = game.virusState.hands;
  const actorViruses = virusHands[actor].filter((c) => c.uid !== card.uid); // หักใบที่ใช้
  const targetViruses = virusHands[target];
  switch (card.typeId) {
    case "i-take":
      return moveHands[actor].length > 0 && moveHands[target].length > 0
        ? null
        : "no-movement";
    case "swap-with-me":
      return moveHands[actor].length > 0 || moveHands[target].length > 0
        ? null
        : "nothing-to-swap";
    case "swap-with-me-now":
      return moveHands[actor].length +
        moveHands[target].length +
        actorViruses.length +
        targetViruses.length >
        0
        ? null
        : "nothing-to-swap";
    case "send-virus":
      return targetViruses.length > 0 ? null : "target-no-virus";
    case "super-spy":
      return null;
    case "trojan-horse":
      if (targetViruses.length === 0) return "target-no-virus";
      return actorViruses.length > 0 ? null : "no-virus-to-send";
    default:
      return "not-hack-card";
  }
}

// การ์ด Hack ในมือของผู้เล่น (ผู้เล่นที่ไม่มี Hack ได้ [] ) พร้อมเป้าหมายที่ใช้ได้
export function getHackOptions(game, playerIndex) {
  const { virusState, players } = game;
  return virusState.hands[playerIndex].filter(isHackCard).map((card) => {
    const targets = players
      .map((_, index) => index)
      .filter(
        (index) =>
          index !== playerIndex &&
          checkHackCard(game, playerIndex, card, index) === null,
      );
    return {
      cardUid: card.uid,
      typeId: card.typeId,
      usable: targets.length > 0,
      targets,
    };
  });
}

function advance(game, extra = {}) {
  const { hack } = game;
  return {
    ...hack,
    decidedCount: hack.decidedCount + 1,
    ...extra,
  };
}

export function skipHackAction(game) {
  const { hack } = game;
  if (!hack) return fail("no-hack");
  if (getHackPhase(hack) !== "acting") return fail("not-acting");
  return { ok: true, patch: { hack: advance(game) } };
}

const without = (list, uid) => list.filter((card) => card.uid !== uid);
const find = (list, uid) => list.find((card) => card.uid === uid);

export function useHackAction(
  game,
  { cardUid, targetIndex, giveUid, takeUid, virusUid } = {},
) {
  const { hack, cardState, virusState, players } = game;
  if (!hack || !cardState || !virusState) return fail("no-hack");
  if (getHackPhase(hack) !== "acting") return fail("not-acting");
  const actor = nextHacker(hack);
  const card = find(virusState.hands[actor], cardUid);
  if (!card) return fail("not-in-hand");
  if (!isHackCard(card)) return fail("not-hack-card");
  if (
    !Number.isInteger(targetIndex) ||
    targetIndex < 0 ||
    targetIndex >= players.length ||
    targetIndex === actor
  )
    return fail("bad-target");
  const blocked = checkHackCard(game, actor, card, targetIndex);
  if (blocked) return fail(blocked);

  // เริ่มจากใบที่ใช้ไปกองทิ้ง Virus
  const moveHands = cardState.hands.map((hand) => [...hand]);
  const virusHands = virusState.hands.map((hand) => [...hand]);
  virusHands[actor] = without(virusHands[actor], card.uid);
  const virusDiscard = [...virusState.discardPile, card];
  const target = targetIndex;

  switch (card.typeId) {
    case "i-take": {
      const give = find(moveHands[actor], giveUid);
      if (!give) return fail("bad-give");
      const take = find(moveHands[target], takeUid);
      if (!take) return fail("bad-take");
      moveHands[actor] = [...without(moveHands[actor], give.uid), take];
      moveHands[target] = [...without(moveHands[target], take.uid), give];
      break;
    }
    case "swap-with-me":
      [moveHands[actor], moveHands[target]] = [
        moveHands[target],
        moveHands[actor],
      ];
      break;
    case "swap-with-me-now":
      [moveHands[actor], moveHands[target]] = [
        moveHands[target],
        moveHands[actor],
      ];
      [virusHands[actor], virusHands[target]] = [
        virusHands[target],
        virusHands[actor],
      ];
      break;
    case "send-virus": {
      const sent = find(virusHands[target], virusUid); // เป้าหมายเลือกเองว่าส่งใบไหน
      if (!sent) return fail("bad-virus");
      virusHands[target] = without(virusHands[target], sent.uid);
      virusHands[actor] = [...virusHands[actor], sent];
      break;
    }
    case "super-spy":
      break; // ไม่แตะการ์ด (หน้าจอไปอ่าน Secret Mission ของเป้าหมายเอง)
    case "trojan-horse": {
      const sent = find(virusHands[actor], virusUid); // ใบอื่นของผู้ใช้ (ม้าโทรจันถูกหักออกแล้ว)
      if (!sent) return fail("bad-virus");
      virusHands[actor] = without(virusHands[actor], sent.uid);
      virusHands[target] = [...virusHands[target], sent];
      break;
    }
    default:
      return fail("not-hack-card");
  }

  return {
    ok: true,
    reveal: card.typeId === "super-spy" ? { targetIndex: target } : null,
    patch: {
      cardState: { ...cardState, hands: moveHands },
      virusState: {
        ...virusState,
        hands: virusHands,
        discardPile: virusDiscard,
      },
      hack: advance(game, {
        uses: [
          ...hack.uses,
          { by: actor, target, typeId: card.typeId },
        ],
      }),
    },
  };
}
