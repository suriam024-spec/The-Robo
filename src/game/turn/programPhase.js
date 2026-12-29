// M5.1 (ชุด A) — ขั้น Program: ทุกคนวางการ์ดคว่ำก่อน แล้วเปิดทีละคน (GDD หัวข้อ 13–14) ฟังก์ชันล้วน ไม่มี React
// ใช้ต่อยอดจาก turnActions.js โดยไม่แก้ฟังก์ชันเดิม (playCardAction / endTurnAction ยังทำงานเหมือนเดิมทุกอย่าง)
//
// กติกาที่ OWNER ตัดสินแล้ว (M5.1)
//   · ลำดับวางและลำดับเปิด = ลำดับตาของรอบ เริ่มที่ผู้เล่นคนแรก (คนเดิมทุกรอบ) ตามทิศวนของเกม
//   · เปิดของ A แล้ว Robo เดิน → Virus ของ A ทำงาน → Obstacle/เหตุการณ์ครบ → จึงถึง B (เหมือนที่ทำไว้ใน M4)
//   · บังคับวาง Movement 1 ใบ (ถ้ามือไม่ว่าง) / แนบ Virus ได้ไม่เกิน 1 ใบ (เฉพาะชนิดที่แนบได้ ใบเดียวกับกติกา M4)
//   · ใบที่วางแล้ว "ไม่ถือว่าอยู่ในมือ": ไม่ถูก Shuffler / Blue Screen / Reset / Support นับ (ทั้ง Movement และ Virus ที่แนบ)
//   · Crash กลางรอบ: ใบที่ผู้เล่นที่ถูกข้ามวางไว้ (รวม Virus ที่แนบ) กลับกองทิ้ง
//
// โครงสร้าง game.program (null = ยังไม่เข้าเกม)
//   { order: [ผู้เล่นตามลำดับตา], slots: [{ playerIndex, movement, virus, revealed }], placedCount, revealedCount }
//   movement / virus คือ "ตัวการ์ด" ที่วางไว้ (null = ไม่ได้วาง หรือเปิดไปแล้ว) การ์ดที่อยู่ใน slots ไม่ได้อยู่ในมือ กองจั่ว หรือกองทิ้ง
//   ดังนั้นการนับการ์ดทั้งหมดต้องรวมการ์ดใน slots ด้วย (ดู programCards)
//
// ฟังก์ชัน (คืน { ok: false, reason } หรือ { ok: true, patch } เหมือน turnActions.js; ไม่แก้ game เดิม)
//   createProgram({ firstPlayerIndex, playerCount, step })   สร้างรอบใหม่ (ยังไม่มีใครวาง)
//   placeProgramAction(game, { cardUid, virusUid })          ผู้เล่นคนถัดไปที่ต้องวาง วาง Movement (บังคับ) + Virus (ไม่บังคับ)
//   revealNextAction(game, { randomFn })                     เปิดของคนถัดไป = เอาการ์ดกลับเข้ามือชั่วคราวแล้วเล่นผ่าน playCardAction
//   finishRevealAction(game, { step, randomFn, withExchange })  จบตาของคนที่เปิด: เรียก endTurnAction + ถ้ารอบจบ ทิ้งใบที่ไม่ได้เปิด แล้ว
//        withExchange ไม่ใส่ (ค่าเดิม): จั่วเติมทุกคน + เริ่ม Program รอบใหม่ทันที
//        withExchange: true (M5.3): เข้าขั้นแลกการ์ด (game.exchange, ดู exchange.js) program = null จนกว่าจะเรียก finishExchangeAction
//   finishExchangeAction(game, { step, randomFn, withHack })  ปิดขั้นแลก: จั่วเติมทุกคน + เริ่ม Program รอบใหม่ (withHack: เข้าขั้น Hack แทน)
//   finishHackAction(game, { step, randomFn, withDraw })      ปิดขั้น Hack (M5.4): จั่วเติม + รอบใหม่ (withDraw: เข้าขั้นจั่ว Virus แทน M5.5)
//   finishDrawAction(game, { step, randomFn })                ปิดขั้นจั่ว Virus (M5.5): จั่วเติม + Program รอบใหม่
// ฟิลด์ที่ game ต้องมีเพิ่มจาก turnActions.js: program
// หมายเหตุ: จั่วเติมปลายรอบ (drawEveryone: Movement ว่างจั่ว 4 / Virus ต่ำกว่า 2 จั่วให้ครบ 2) ตรงกับ GDD หัวข้อ 25–26 แล้ว ส่วนตัวเลือกสลับ Virus ใต้กองอยู่ที่ draw.js (M5.5)

import { MOVEMENT_HAND_SIZE } from "../cards/movementCards.js";
import { VIRUS_HAND_SIZE, getVirusType } from "../cards/virusCards.js";
import { refillHand, topUpHand } from "../cards/deck.js";
import { isAttachableVirus } from "../viruses/virusPlay.js";
import { getTurnOrder } from "../players.js";
import { createExchange, getExchangePhase } from "./exchange.js";
import { createDraw, getDrawPhase } from "./draw.js";
import { createHack, getHackPhase } from "./hack.js";
import { endTurnAction, playCardAction } from "./turnActions.js";
import { settleTurn } from "../rules/victory.js";

export function createProgram({ firstPlayerIndex, playerCount, step }) {
  const order = getTurnOrder(firstPlayerIndex, playerCount, step);
  return {
    order,
    slots: order.map((playerIndex) => ({
      playerIndex,
      movement: null,
      virus: null,
      revealed: false,
    })),
    placedCount: 0,
    revealedCount: 0,
  };
}

// 'placing' = ยังมีคนต้องวาง / 'reveal' = วางครบแล้ว กำลังเปิดทีละคน / 'done' = เปิดครบทุกคนแล้ว
export function getProgramPhase(program) {
  if (!program) return null;
  if (program.placedCount < program.order.length) return "placing";
  return program.revealedCount < program.order.length ? "reveal" : "done";
}

// ผู้เล่นที่ต้องวางคนถัดไป / ผู้เล่นที่ต้องเปิดคนถัดไป (null ถ้าไม่มี)
export function nextPlacer(program) {
  return program && program.placedCount < program.order.length
    ? program.order[program.placedCount]
    : null;
}
export function nextRevealer(program) {
  return getProgramPhase(program) === "reveal"
    ? program.order[program.revealedCount]
    : null;
}

// การ์ดที่วางไว้แต่ยังไม่เปิด (ใช้นับการ์ดทั้งหมด / ตรวจว่าไม่มีใบหาย)
export function programCards(program) {
  const movement = [];
  const virus = [];
  if (program) {
    for (const slot of program.slots) {
      if (slot.movement) movement.push(slot.movement);
      if (slot.virus) virus.push(slot.virus);
    }
  }
  return { movement, virus };
}

const fail = (reason) => ({ ok: false, reason });

const withoutCard = (state, playerIndex, uid) => ({
  ...state,
  hands: state.hands.map((hand, index) =>
    index === playerIndex ? hand.filter((card) => card.uid !== uid) : [...hand],
  ),
});
const withCard = (state, playerIndex, card) => ({
  ...state,
  hands: state.hands.map((hand, index) =>
    index === playerIndex ? [...hand, card] : [...hand],
  ),
});

export function placeProgramAction(game, { cardUid, virusUid } = {}) {
  const { program, cardState, virusState } = game;
  if (!program || !cardState || !virusState) return fail("no-program");
  if (getProgramPhase(program) !== "placing") return fail("not-placing");

  const playerIndex = program.order[program.placedCount];
  const hand = cardState.hands[playerIndex];
  let movement = null;
  let virus = null;

  if (hand.length === 0) {
    // ไม่มี Movement ให้วางจริง ๆ (กองหมด) ข้ามผู้เล่นคนนี้ ห้ามวาง Virus ลอย ๆ
    if (cardUid != null || virusUid != null) return fail("hand-empty");
  } else {
    movement = hand.find((card) => card.uid === cardUid) ?? null;
    if (!movement) return fail(cardUid == null ? "must-place" : "no-card"); // บังคับวาง Movement / ใบนี้ไม่อยู่ในมือของคนที่ถึงตา
    if (virusUid != null) {
      virus =
        virusState.hands[playerIndex].find((card) => card.uid === virusUid) ??
        null;
      if (!virus || !isAttachableVirus(virus.typeId))
        return fail("virus-invalid"); // ไม่อยู่ในมือ หรือเป็น Hack (แนบไม่ได้)
    }
  }

  const slots = program.slots.map((slot, index) =>
    index === program.placedCount ? { ...slot, movement, virus } : slot,
  );
  return {
    ok: true,
    patch: {
      program: { ...program, slots, placedCount: program.placedCount + 1 },
      cardState: movement
        ? withoutCard(cardState, playerIndex, movement.uid)
        : cardState,
      virusState: virus
        ? withoutCard(virusState, playerIndex, virus.uid)
        : virusState,
    },
  };
}

export function revealNextAction(game, { randomFn } = {}) {
  const { program, cardState, virusState, cardPlayed, pendingWarp } = game;
  if (!program || !cardState || !virusState) return fail("no-program");
  if (getProgramPhase(program) !== "reveal") return fail("not-reveal");
  if (cardPlayed || pendingWarp) return fail("turn-busy"); // ต้องจบตาของคนก่อนหน้า (และเลือก Hole ให้เสร็จ) ก่อน
  if (game.match?.result) return fail("game-over");

  const slot = program.slots[program.revealedCount];
  const playerIndex = slot.playerIndex;
  const revealedProgram = {
    ...program,
    revealedCount: program.revealedCount + 1,
    slots: program.slots.map((item, index) =>
      index === program.revealedCount
        ? { ...item, movement: null, virus: null, revealed: true }
        : item,
    ),
  };

  // M6.1: เปิดบันทึกของตานี้ (เฉพาะเกมที่มี match)
  const match = game.match && {
    ...game.match,
    turn: {
      playerIndex,
      typeId: slot.movement?.typeId ?? null,
      start: { row: game.robo.row, col: game.robo.col },
      end: { row: game.robo.row, col: game.robo.col },
      cancelled: false,
      segments: [],
    },
  };

  if (!slot.movement) {
    // ผู้เล่นคนนี้ไม่มี Movement ให้วาง: ไม่มีอะไรเกิดขึ้น แต่ยังต้องกดจบตาเหมือนคนอื่น
    return {
      ok: true,
      revealed: { playerIndex, played: false },
      patch: {
        program: revealedProgram,
        currentIndex: playerIndex,
        cardPlayed: true,
        lastMove: null,
        attachedVirusUid: null,
        ...(match ? { match } : {}),
      },
    };
  }

  // เอาใบที่วางไว้กลับเข้ามือชั่วคราว แล้วเล่นด้วย playCardAction เดิม (พฤติกรรมเหมือนเล่นตอนถึงตา)
  // การ์ดของคนที่ยังไม่ถึงตายังอยู่ใน program จึงไม่อยู่ในมือ ไม่ถูกเหตุการณ์การ์ดของ Obstacle นับ
  const staged = {
    ...game,
    currentIndex: playerIndex,
    cardState: withCard(cardState, playerIndex, slot.movement),
    virusState: slot.virus
      ? withCard(virusState, playerIndex, slot.virus)
      : virusState,
    attachedVirusUid: slot.virus ? slot.virus.uid : null,
    cardPlayed: false,
    ...(match ? { match } : {}),
  };
  const out = playCardAction(staged, { cardUid: slot.movement.uid, randomFn });
  if (!out.ok) return fail("play-failed");
  return {
    ok: true,
    revealed: { playerIndex, played: true },
    patch: {
      ...out.patch,
      program: revealedProgram,
      currentIndex: playerIndex,
    },
  };
}

// ขั้นจั่วปลายรอบของทุกคน (ตัวแทนชั่วคราวของ GDD หัวข้อ 25–26): มือ Movement ว่างจั่ว 4 / Virus ไม่ครบจั่วให้ครบ 2
// คืน { cardState, virusState, events }
function drawEveryone(cardState, virusState, players, randomFn) {
  let cards = cardState;
  let viruses = virusState;
  const events = [];
  for (let index = 0; index < players.length; index += 1) {
    const refill = refillHand(cards, index, MOVEMENT_HAND_SIZE, randomFn);
    cards = refill.state;
    if (refill.refilled && refill.drawn.length > 0) {
      events.push(
        `${players[index].name} มือหมด เติมมือ ${refill.drawn.length} ใบ`,
      );
    }
    const topUp = topUpHand(viruses, index, VIRUS_HAND_SIZE, randomFn);
    viruses = topUp.state;
    if (topUp.drawn.length > 0)
      events.push(
        `${players[index].name} จั่ว Virus เติมให้ครบ ${VIRUS_HAND_SIZE} ใบ (จั่ว ${topUp.drawn.length} ใบ)`,
      );
  }
  return { cardState: cards, virusState: viruses, events };
}

export function finishRevealAction(
  game,
  { step, randomFn, withExchange = false } = {},
) {
  const { program, cardPlayed, players, firstPlayerIndex } = game;
  if (!program) return fail("no-program");
  if (!cardPlayed || program.revealedCount === 0) return fail("not-revealed"); // ต้องเปิดการ์ดของตาตัวเองก่อนจึงจบตาได้
  // โหมดแลกการ์ด: ไม่จั่วตอนจบตา (GDD ให้จั่วหลังแลก) ไปจั่วใน finishExchangeAction
  const out = endTurnAction(game, {
    step,
    randomFn,
    drawAfterTurn: !withExchange,
  });
  if (!out.ok) return fail("turn-busy"); // ยังรอเลือก Hole
  const { decision } = out;
  const patch = { ...out.patch };
  // M6.1: จบตาแล้วบวกคะแนน นับภารกิจ ตรวจชัยชนะ เกมจบ = ไม่ทำแลก/Hack/จั่ว
  if (game.match) {
    patch.match = settleTurn(game.match, {
      boardSize: game.boardSize,
      crashCount: game.crashCount,
      roundEnds: decision.roundEnds,
    });
  }
  const gameOver = Boolean(patch.match?.result);

  if (decision.roundEnds || gameOver) {
    // ใบที่วางไว้ของผู้เล่นที่ถูกข้าม (Crash บังคับจบรอบ) กลับกองทิ้ง ทั้ง Movement และ Virus ที่แนบ
    const left = programCards({
      ...program,
      slots: program.slots.slice(program.revealedCount),
    });
    let cardState = patch.cardState ?? game.cardState;
    let virusState = patch.virusState ?? game.virusState;
    const events = [];
    if (left.movement.length > 0 || left.virus.length > 0) {
      cardState = {
        ...cardState,
        discardPile: [...cardState.discardPile, ...left.movement],
      };
      virusState = {
        ...virusState,
        discardPile: [...virusState.discardPile, ...left.virus],
      };
      events.push("ใบที่ผู้เล่นที่ถูกข้ามวางไว้ กลับกองทิ้ง");
    }
    patch.cardState = cardState;
    patch.virusState = virusState;
    if (gameOver) {
      patch.program = null;
    } else if (withExchange) {
      // M5.3: เข้าขั้นแลกการ์ด (ยังไม่จั่ว ยังไม่เริ่มรอบใหม่) The Protect ที่ทำงานในรอบนี้กำหนดจำนวนใบที่ทุกคนเก็บได้
      if (events.length > 0)
        patch.cardLog = [patch.cardLog, ...events].filter(Boolean).join(" / ");
      patch.exchange = createExchange({
        firstPlayerIndex,
        playerCount: players.length,
        step,
        protectCount: game.protectCount ?? 0,
        hands: cardState.hands, // ผู้เล่นที่มือว่างข้ามขั้นเลือกเก็บ (M5.3 ชุด B)
      });
      patch.program = null;
    } else {
      const drawn = drawEveryone(cardState, virusState, players, randomFn);
      patch.cardState = drawn.cardState;
      patch.virusState = drawn.virusState;
      events.push(...drawn.events);
      if (events.length > 0)
        patch.cardLog = [patch.cardLog, ...events].filter(Boolean).join(" / ");
      // รอบใหม่: เริ่ม Program ใหม่ที่ผู้เล่นคนแรก
      patch.program = createProgram({
        firstPlayerIndex,
        playerCount: players.length,
        step,
      });
    }
    patch.protectCount = 0; // นับ Protect ใหม่ทุกรอบ
  } else {
    patch.program = program;
  }
  return { ok: true, patch, decision, gameOver };
}

// M5.3: ปิดขั้นแลกการ์ด (ต้องแลกเสร็จแล้ว) → ขั้นจั่ว (ตัวแทนย่อ: มือ Movement ว่างจั่ว 4 / Virus ครบ 2) → เริ่ม Program รอบใหม่ที่ผู้เล่นคนแรก
// M5.4: withHack: true = ยังไม่จั่ว ไม่เริ่มรอบใหม่ แต่เข้าขั้น Hack (patch.hack) แล้วไปปิดที่ finishHackAction (ค่าปกติ false = พฤติกรรมเดิม)
export function finishExchangeAction(
  game,
  { step, randomFn, withHack = false } = {},
) {
  const { exchange, cardState, virusState, players, firstPlayerIndex } = game;
  if (!exchange || !cardState || !virusState) return fail("no-exchange");
  if (getExchangePhase(exchange) !== "done") return fail("not-exchanged");
  if (withHack) {
    return {
      ok: true,
      patch: {
        exchange: null,
        hack: createHack({
          firstPlayerIndex,
          playerCount: players.length,
          step,
        }),
      },
    };
  }
  const drawn = drawEveryone(cardState, virusState, players, randomFn);
  return {
    ok: true,
    patch: {
      cardState: drawn.cardState,
      virusState: drawn.virusState,
      exchange: null,
      program: createProgram({
        firstPlayerIndex,
        playerCount: players.length,
        step,
      }),
      cardLog: [game.cardLog, ...drawn.events].filter(Boolean).join(" / "),
    },
  };
}

// M5.4: ปิดขั้น Hack (ทุกคนตัดสินใจครบแล้ว) → ขั้นจั่ว (Movement ว่างจั่ว 4 / Virus ต่ำกว่า 2 จั่วให้ครบ 2 คนที่ถือ ≥ 2 ใบไม่จั่ว) → Program รอบใหม่ที่ผู้เล่นคนแรก
// ข้อความสรุป Hack (ใครใช้อะไรกับใคร) ต่อเข้า cardLog ของรอบใหม่
// M5.5: withDraw: true = ยังไม่จั่ว ไม่เริ่มรอบใหม่ แต่เข้าขั้นจั่ว Virus (patch.draw) แล้วไปปิดที่ finishDrawAction (ค่าปกติ false = พฤติกรรมเดิม)
export function finishHackAction(
  game,
  { step, randomFn, withDraw = false } = {},
) {
  const { hack, cardState, virusState, players, firstPlayerIndex } = game;
  if (!hack || !cardState || !virusState) return fail("no-hack");
  if (getHackPhase(hack) !== "done") return fail("not-hacked");
  const usedEvents = hack.uses.map(
    (use) =>
      `Hack: ${players[use.by].name} ใช้ ${getVirusType(use.typeId)?.label ?? use.typeId} กับ ${players[use.target].name}`,
  );
  if (withDraw) {
    return {
      ok: true,
      patch: {
        hack: null,
        draw: createDraw({
          firstPlayerIndex,
          playerCount: players.length,
          step,
        }),
        cardLog: [game.cardLog, ...usedEvents].filter(Boolean).join(" / "),
      },
    };
  }
  const drawn = drawEveryone(cardState, virusState, players, randomFn);
  return {
    ok: true,
    patch: {
      cardState: drawn.cardState,
      virusState: drawn.virusState,
      hack: null,
      program: createProgram({
        firstPlayerIndex,
        playerCount: players.length,
        step,
      }),
      cardLog: [game.cardLog, ...usedEvents, ...drawn.events]
        .filter(Boolean)
        .join(" / "),
    },
  };
}

// M5.5: ปิดขั้นจั่ว Virus (ทุกคนตัดสินใจครบแล้ว) → จั่วเติม (Movement ว่างจั่ว 4 / Virus ต่ำกว่า 2 จั่วให้ครบ 2 คนที่ถือ ≥ 2 ใบไม่จั่ว) → Program รอบใหม่ที่ผู้เล่นคนแรก
// ข้อความสรุป: จำนวนคนที่สลับ Virus (ไม่บอกว่าใคร) ต่อเข้า cardLog
export function finishDrawAction(game, { step, randomFn } = {}) {
  const { draw, cardState, virusState, players, firstPlayerIndex } = game;
  if (!draw || !cardState || !virusState) return fail("no-draw");
  if (getDrawPhase(draw) !== "done") return fail("not-drawn");
  const drawn = drawEveryone(cardState, virusState, players, randomFn);
  const swapEvent =
    draw.swapCount > 0 ? `สลับ Virus ใต้กอง ${draw.swapCount} คน` : null;
  return {
    ok: true,
    patch: {
      cardState: drawn.cardState,
      virusState: drawn.virusState,
      draw: null,
      program: createProgram({
        firstPlayerIndex,
        playerCount: players.length,
        step,
      }),
      cardLog: [game.cardLog, swapEvent, ...drawn.events]
        .filter(Boolean)
        .join(" / "),
    },
  };
}
