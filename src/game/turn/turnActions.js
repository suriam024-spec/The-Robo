// M4.5 (แยก App.jsx) — ตรรกะ "เล่นตา" ทั้งหมดเป็นฟังก์ชันล้วน ไม่มี React และไม่แตะหน้าจอ
// App.jsx เรียกฟังก์ชันเหล่านี้ด้วย "สถานะเกม" (game) แล้วนำ patch ที่ได้ไปตั้งค่าสถานะทีละตัว (พฤติกรรมเหมือนเดิมทุกอย่าง)
//   playCardAction(game, { cardUid, randomFn })        เล่น Movement 1 ใบ (แนบ Virus ได้) → Movement → Virus ที่ทำงานทันที → บัพ / Crash / เหตุการณ์การ์ด
//   chooseWarpAction(game, { destinationUid, randomFn })  เลือกปลายทางของ The Hole (ของ Movement หรือของ Virus) แล้วทำผลที่รอต่อ
//   endTurnAction(game, { step, randomFn })            จบตา: เติมมือ/จั่ว Virus ของผู้เล่นปัจจุบัน → ตัดสินคนถัดไป (Crash บังคับจบรอบ) → ปิดรอบถ้ารอบจบ
// แต่ละฟังก์ชันคืน { ok: false } เมื่อกติกาไม่อนุญาต (ไม่ต้องแก้สถานะ) หรือ { ok: true, patch } โดย patch มีเฉพาะฟิลด์ที่ต้องเปลี่ยน
//   (endTurnAction คืน decision เพิ่มด้วย) ไม่แก้ game เดิม randomFn คืนค่า [0, 1) ฉีดเข้าได้เพื่อทดสอบ (ค่าเริ่มต้น Math.random)
// game ที่ต้องมี: robo, crashCount, placedObstacles, boardSize, players, currentIndex, firstPlayerIndex, cardState, virusState,
//   virusPlay, attachedVirusUid, pendingWarp, deferredVirus, boostBuff, roundForcedEnd, cardPlayed, lastMove
//   (M5.3) protectCount = จำนวนครั้งที่ The Protect ทำงานในรอบนี้ (ไม่มี = 0)
// หมายเหตุ: ฟิลด์ที่เกี่ยวกับหน้าจอล้วน ๆ (turnActive, handOpen, phase, hidePrivateInfo) ยังอยู่ใน App.jsx

import { finishHoleWarp } from "../movement/movement.js";
import { MOVEMENT_HAND_SIZE, getCardCommand } from "../cards/movementCards.js";
import { VIRUS_HAND_SIZE, getVirusType } from "../cards/virusCards.js";
import { playCard, refillHand, topUpHand } from "../cards/deck.js";
import { playWithVirus } from "../viruses/virusPlay.js";
import {
  applyDamageUids,
  nextBoostBuff,
  resolveDeferredVirus,
  resolvePlay,
  runMovement,
  withBoostBuff,
} from "./playResolution.js";
import { applyCardEvents } from "./cardEffects.js";
import { makeSegment, recordSegments } from "../missions/missions.js";
import { crashEndsRound, decideNextTurn, finishRound } from "./roundEnd.js";

// M4.3 กลุ่ม 3 (ชุด B): แปลงผลดิบของเอนจินเดิน/Virus เป็นฟิลด์ของ lastMove (ข้อความที่แสดงอยู่ใน utils/describe.js)
// movement = ผล movement ของ resolvePlay { cancelled, command, engine }
// รายชื่อ Booster / Booster+ ที่ทำงานตามลำดับ (จาก triggers ของผลดิบ) ใช้แสดงข้อความ (M4.4a)
function boosterIds(engine) {
  return engine.triggers
    .filter(
      (trigger) =>
        trigger.typeId === "booster" || trigger.typeId === "booster-plus",
    )
    .map((trigger) => trigger.typeId);
}

export function buildMovementFields(label, movement, facingWhenCancelled) {
  if (movement.deferred) {
    // น็อตหลุด: Virus ทำงานก่อนและต้องเลือกปลายทาง Hole ก่อน Movement จึงยังไม่ได้เดิน (chooseWarpAction เติมผลจริงทีหลัง)
    return {
      label,
      cancelled: false,
      movementDeferred: true,
      steps: 0,
      turn: "NONE",
      reversed: false,
      jumped: false,
      stepsTaken: 0,
      crashed: false,
      blocked: false,
      returnedToStart: false,
      stoppedBy: null,
      destroyed: false,
      extraSteps: 0,
      retreatSteps: 0,
      bounces: [],
      warp: null,
      pendingWarp: false,
      magnetEvents: [],
      boostGained: 0,
      boosters: [],
      facingAfterTurn: facingWhenCancelled,
    };
  }
  if (movement.cancelled) {
    // Movement ถูกยกเลิกทั้งใบ (โคตรไวรัส / โคตรไวรัส+): ไม่เรียกตัวเดิน Robo อยู่ที่เดิมและ Magnet ไม่ทำงานจากการ์ดใบนี้
    return {
      label,
      cancelled: true,
      steps: 0,
      turn: "NONE",
      reversed: false,
      jumped: false,
      stepsTaken: 0,
      crashed: false,
      blocked: false,
      returnedToStart: false,
      stoppedBy: null,
      destroyed: false,
      extraSteps: 0,
      retreatSteps: 0,
      bounces: [],
      warp: null,
      pendingWarp: false,
      magnetEvents: [],
      boostGained: 0,
      boosters: [],
      facingAfterTurn: facingWhenCancelled,
    };
  }
  const { command, engine } = movement;
  return {
    label: command.label,
    steps: command.steps,
    turn: command.turn,
    reversed: command.reverse === true,
    jumped: command.jump === true,
    cancelled: false,
    stepsTaken: engine.stepsTaken,
    crashed: engine.crashed,
    blocked: engine.blocked,
    returnedToStart: engine.returnedToStart,
    stoppedBy: engine.stoppedBy,
    destroyed: engine.destroyed,
    extraSteps: engine.extraSteps,
    retreatSteps: engine.retreatSteps,
    bounces: engine.bounces,
    warp: engine.warp,
    pendingWarp: Boolean(engine.pendingWarp),
    magnetEvents: engine.magnetEvents,
    boostGained: engine.boostGained,
    boosters: boosterIds(engine),
    facingAfterTurn: engine.facingAfterTurn,
  };
}

// สรุปผลของ Virus กลุ่ม 3 (ผลของ applyObstacleVirus ภายใน resolvePlay / resolveDeferredVirus) เก็บใน lastMove.virusResult
export function summarizeVirus(virus, ownerName) {
  const engine = virus.immediate ? virus.immediate.engine : null;
  return {
    typeId: virus.typeId,
    label: getVirusType(virus.typeId)?.label ?? virus.typeId,
    ownerName,
    targets: virus.targets,
    changes: virus.changes,
    effect: engine
      ? {
          kind: virus.immediate.kind, // 'enter' = ทำงานเหมือน Robo เพิ่งก้าวลง / 'settle' = ขั้น Magnet หลังเดินจบ
          crashed: engine.crashed,
          destroyed: engine.destroyed,
          returnedToStart: engine.returnedToStart,
          stoppedBy: engine.stoppedBy,
          extraSteps: engine.extraSteps,
          retreatSteps: engine.retreatSteps,
          bounces: engine.bounces,
          warp: engine.warp,
          pendingWarp: Boolean(engine.pendingWarp),
          magnetEvents: engine.magnetEvents,
          boostGained: engine.boostGained,
          boosters: boosterIds(engine),
          cardEvents: engine.cardEvents,
        }
      : null,
  };
}

// M5.3: นับจำนวนครั้งที่ The Protect ทำงานจากรายงานเหตุการณ์การ์ด (ใช้เป็นจำนวนใบที่ทุกคนเก็บได้ในขั้นแลกการ์ด)
function withProtect(patch, game, report) {
  const count = report.filter((item) => item.event === "protect").length;
  if (count > 0) patch.protectCount = (game.protectCount ?? 0) + count;
  return patch;
}

export function playCardAction(game, { cardUid, randomFn } = {}) {
  const {
    cardState,
    virusState,
    virusPlay,
    attachedVirusUid,
    pendingWarp,
    cardPlayed,
    currentIndex,
    robo,
    placedObstacles,
    boardSize,
    boostBuff,
    crashCount,
    players,
  } = game;
  if (!cardState || pendingWarp || cardPlayed) return { ok: false }; // ต้องเลือกปลายทางของ Hole ให้เสร็จก่อน / เล่นได้ตาละ 1 ใบ

  const card = cardState.hands[currentIndex].find(
    (item) => item.uid === cardUid,
  );
  const command = card ? getCardCommand(card) : null;
  if (!command) return { ok: false };

  // Virus ที่ผู้เล่นแนบ (ถ้ามี): Virus ที่ค้างอยู่ทำงานกับ Movement นี้ก่อน แล้ว Virus ที่แนบถูกตรวจว่าถูกยกเลิกหรือไม่
  // ถ้าไม่ถูกยกเลิกจึงเข้าคิว/ตั้งโล่ (Movement → Virus)
  const attachedCard =
    virusState && attachedVirusUid
      ? (virusState.hands[currentIndex].find(
          (item) => item.uid === attachedVirusUid,
        ) ?? null)
      : null;
  // บัพ Booster ที่ติดอยู่ถูกบวกเข้าก้าวของ Movement ใบนี้ก่อน แล้ว Virus (เช่น ขาหัก) ค่อยปรับต่อ (M4.4a)
  const boostedCommand = withBoostBuff(command, boostBuff);
  const withVirus = playWithVirus(
    virusPlay,
    boostedCommand,
    attachedCard,
    currentIndex,
  );

  const played = playCard(cardState, currentIndex, cardUid);
  // Virus ที่แนบไปกองทิ้ง (แม้ถูกยกเลิก) และจะถูกจั่วเติมให้ครบ 2 ใบตอนจบตา
  // สถานะมือ/กองหลังเล่นใบนี้ตั้งค่าหลังรู้เหตุการณ์จาก Obstacle ที่ผูกการ์ด (M4.4b)
  const virusAfterPlay = attachedCard
    ? playCard(virusState, currentIndex, attachedCard.uid).state
    : virusState;

  const nameOf = (index) => players[index]?.name ?? "?";
  const info = {
    viruses: withVirus.applied.map((item) => ({
      ...item,
      ownerName: nameOf(item.ownerIndex),
    })),
    attached:
      withVirus.virus && withVirus.virus.cancelled
        ? {
            label: withVirus.virus.label,
            cancelledBy: withVirus.virus.cancelledBy.map((item) => ({
              ...item,
              ownerName: nameOf(item.ownerIndex),
            })),
          }
        : null,
  };

  // M4.3 กลุ่ม 3: เล่น Movement (หรือถูกยกเลิก) แล้ว Virus กลุ่ม 3 ที่ไม่ถูกยกเลิกทำงานที่ตำแหน่งสุดท้ายของ Robo
  // ถ้า Movement จบที่ Hole ที่ต้องเลือกปลายทาง ผลของ Virus จะรอ (deferredVirus) จนเลือกเสร็จ
  const result = resolvePlay({
    robo,
    obstacles: placedObstacles,
    boardSize,
    withVirus,
  });
  // บัพ Booster: หยุดบน Booster (จาก Movement หรือ Virus ที่ทำงานทันที) ได้บัพเพิ่ม / Crash ล้างบัพทั้งหมด
  const nextBuff = nextBoostBuff({
    buff: boostBuff,
    gained: result.boostGained,
    crashes: result.crashes,
  });
  // เหตุการณ์การ์ดจาก Shuffler / Blue Screen / Support / Reset (M4.4b): ใช้กับมือและกองการ์ดของทุกคนต่อจากการเล่นใบนี้
  const cardEffects = applyCardEvents({
    events: result.cardEvents,
    cardState: played.state,
    virusState: virusAfterPlay,
    randomFn,
  });
  const virusOwner = nameOf(currentIndex);

  const patch = {
    cardPlayed: true,
    virusPlay: withVirus.state,
    attachedVirusUid: null,
    robo: result.robo,
    placedObstacles: result.obstacles,
    // Hole ที่รอเลือกเพราะผลของ Virus ติดป้าย source เพื่อแยกจากของ Movement (น็อตหลุด: ถ้า Movement ยังรอ ใส่ thenMovement ไว้ใน pendingWarp)
    pendingWarp:
      result.pendingWarpSource === "virus"
        ? {
            ...result.pendingWarp,
            source: "virus",
            ...(result.deferredMovement
              ? { thenMovement: result.deferredMovement }
              : {}),
          }
        : result.pendingWarp,
    deferredVirus: result.deferred,
    boostBuff: nextBuff,
    cardState: cardEffects.cardState,
    virusState: cardEffects.virusState,
    lastMove: {
      ...buildMovementFields(command.label, result.movement, robo.facing),
      cardReport: cardEffects.report,
      roundForcedEnd: crashEndsRound(result.crashes),
      boostApplied: result.movement.cancelled ? 0 : boostBuff,
      boostTotal: nextBuff,
      boostCleared: result.crashes > 0 && boostBuff + result.boostGained > 0,
      viruses: info.viruses,
      attached: info.attached,
      virusResult: result.virus
        ? summarizeVirus(result.virus, virusOwner)
        : null,
      virusDeferred: result.deferred
        ? {
            label:
              getVirusType(result.deferred.typeId)?.label ??
              result.deferred.typeId,
            ownerName: virusOwner,
          }
        : null,
    },
  };
  // Crash จาก Movement และจาก Virus นับรวมกัน (ตกแมพ/พังจาก Destroyer = +1 ต่อครั้ง)
  if (result.crashes > 0) patch.crashCount = crashCount + result.crashes;
  // Crash ทุกแบบ (ตกแมพ / Destroyer / Crash จาก Virus) บังคับจบรอบ เมื่อผู้เล่นกดจบตา (M4.4c)
  if (crashEndsRound(result.crashes)) patch.roundForcedEnd = true;
  withProtect(patch, game, cardEffects.report);
  // M6.1: บันทึกการเคลื่อนที่ของใบนี้ไว้นับภารกิจตอนจบตา (เฉพาะเกมที่มี match)
  if (game.match) patch.match = recordPlay(game.match, robo, result, withVirus);
  return { ok: true, patch };
}

// M6.1: แปลงผลของ resolvePlay เป็นช่วงการเคลื่อนที่ตามลำดับที่เกิดจริง
function recordPlay(match, robo, result, withVirus) {
  const { movement, virus } = result;
  const virusFirst = withVirus.virusFirst && withVirus.immediate;
  const virusEngine = virus?.immediate?.engine;
  const segments = [];
  let from = robo;
  if (virusFirst && virusEngine) {
    segments.push(makeSegment("virus", from, virus.robo, virusEngine));
    from = virus.robo;
  }
  if (movement.engine) {
    segments.push(makeSegment("movement", from, movement.engine.robo, movement.engine));
    from = movement.engine.robo;
  }
  if (!virusFirst && virusEngine) {
    segments.push(makeSegment("virus", from, virus.robo, virusEngine));
  }
  return recordSegments(match, segments, result.robo, { cancelled: movement.cancelled });
}

export function chooseWarpAction(game, { destinationUid, randomFn } = {}) {
  const {
    pendingWarp,
    deferredVirus,
    robo,
    placedObstacles,
    boardSize,
    boostBuff,
    crashCount,
    cardState,
    virusState,
    lastMove,
    players,
  } = game;
  if (!pendingWarp) return { ok: false };

  // วาร์ปเสร็จแล้วต่อด้วยขั้น Magnet (ถ้าปลายทางอยู่ในระยะ Magnet จะถูกดึง)
  const done = finishHoleWarp(
    robo,
    pendingWarp,
    destinationUid,
    placedObstacles,
    boardSize,
  );
  const afterWarp = applyDamageUids(placedObstacles, done.damageUids);
  const warped = game.match ? makeSegment("warp", robo, done.robo, done) : null;

  if (pendingWarp.source === "virus" && pendingWarp.thenMovement) {
    // น็อตหลุด (Virus → Movement): Virus วาร์ปเสร็จแล้ว ตอนนี้ Movement เดินต่อจากตำแหน่งหลังวาร์ป
    const then = pendingWarp.thenMovement;
    const ran = runMovement({
      robo: done.robo,
      obstacles: afterWarp,
      boardSize,
      command: then.command,
    });
    const nextBuff = nextBoostBuff({
      buff: boostBuff,
      gained: ran.boostGained,
      crashes: ran.crashes,
    });
    const cardEffects = applyCardEvents({
      events: ran.cardEvents,
      cardState,
      virusState,
      randomFn,
    });
    const movementFields = buildMovementFields(
      then.command.label,
      { cancelled: false, command: then.command, engine: ran.engine },
      done.robo.facing,
    );
    const patch = {
      robo: ran.robo,
      placedObstacles: ran.obstacles,
      // Movement อาจจบที่ Hole ที่ต้องเลือกอีกครั้ง (ไม่มี source เพราะเป็นของ Movement และ Virus ทำงานไปแล้ว)
      pendingWarp: ran.pendingWarp,
      boostBuff: nextBuff,
      cardState: cardEffects.cardState,
      virusState: cardEffects.virusState,
      lastMove: {
        ...lastMove,
        ...movementFields,
        movementDeferred: false,
        boostTotal: nextBuff,
        boostCleared:
          lastMove.boostCleared ||
          (ran.crashes > 0 && boostBuff + ran.boostGained > 0),
        cardReport: [...(lastMove.cardReport ?? []), ...cardEffects.report],
        roundForcedEnd: lastMove.roundForcedEnd || crashEndsRound(ran.crashes),
        virusResult: {
          ...lastMove.virusResult,
          effect: {
            ...lastMove.virusResult.effect,
            pendingWarp: false,
            warp: done.warp,
            magnetEvents: done.magnetEvents,
          },
        },
      },
    };
    if (ran.crashes > 0) patch.crashCount = crashCount + ran.crashes;
    if (crashEndsRound(ran.crashes)) patch.roundForcedEnd = true;
    withProtect(patch, game, cardEffects.report);
    if (game.match) {
      const walked = makeSegment("movement", done.robo, ran.robo, ran.engine);
      patch.match = recordSegments(game.match, [warped, walked], ran.robo);
    }
    return { ok: true, patch };
  }

  const withWarp = game.match
    ? { match: recordSegments(game.match, [warped], done.robo) }
    : {};

  if (pendingWarp.source === "virus") {
    // Hole ที่รอเลือกเกิดจากผลของ Virus กลุ่ม 3: เก็บผลวาร์ปไว้ในผลของ Virus
    return {
      ok: true,
      patch: {
        ...withWarp,
        robo: done.robo,
        placedObstacles: afterWarp,
        pendingWarp: null,
        lastMove: {
          ...lastMove,
          virusResult: {
            ...lastMove.virusResult,
            effect: {
              ...lastMove.virusResult.effect,
              pendingWarp: false,
              warp: done.warp,
              magnetEvents: done.magnetEvents,
            },
          },
        },
      },
    };
  }

  if (deferredVirus) {
    // Movement จบด้วย Hole ที่ต้องเลือก: ตอนนี้วาร์ปเสร็จแล้ว ให้ Virus ที่รอทำงานที่ตำแหน่งหลังวาร์ป
    const ran = resolveDeferredVirus({
      robo: done.robo,
      obstacles: afterWarp,
      boardSize,
      deferred: deferredVirus,
    });
    const nextBuff = nextBoostBuff({
      buff: boostBuff,
      gained: ran.boostGained,
      crashes: ran.crashes,
    });
    // เหตุการณ์การ์ดของ Virus ที่ทำงานหลังเลือกปลายทาง Hole (M4.4b)
    const cardEffects = applyCardEvents({
      events: ran.cardEvents,
      cardState,
      virusState,
      randomFn,
    });
    const patch = {
      robo: ran.robo,
      placedObstacles: ran.obstacles,
      boostBuff: nextBuff,
      cardState: cardEffects.cardState,
      virusState: cardEffects.virusState,
      pendingWarp: ran.pendingWarp
        ? { ...ran.pendingWarp, source: "virus" }
        : null,
      deferredVirus: null,
      lastMove: {
        ...lastMove,
        pendingWarp: false,
        warp: done.warp,
        magnetEvents: done.magnetEvents,
        virusDeferred: null,
        boostTotal: nextBuff,
        boostCleared: ran.crashes > 0 && boostBuff + ran.boostGained > 0,
        cardReport: cardEffects.report,
        roundForcedEnd: lastMove.roundForcedEnd || crashEndsRound(ran.crashes),
        virusResult: summarizeVirus(
          ran.virus,
          players[deferredVirus.ownerIndex]?.name ?? "?",
        ),
      },
    };
    if (ran.crashes > 0) patch.crashCount = crashCount + ran.crashes;
    if (crashEndsRound(ran.crashes)) patch.roundForcedEnd = true;
    withProtect(patch, game, cardEffects.report);
    if (game.match) {
      const engine = ran.virus.immediate?.engine;
      const after = engine ? [makeSegment("virus", done.robo, ran.robo, engine)] : [];
      patch.match = recordSegments(game.match, [warped, ...after], ran.robo);
    }
    return { ok: true, patch };
  }

  return {
    ok: true,
    patch: {
      ...withWarp,
      robo: done.robo,
      placedObstacles: afterWarp,
      pendingWarp: null,
      lastMove: {
        ...lastMove,
        pendingWarp: false,
        warp: done.warp,
        magnetEvents: done.magnetEvents,
      },
    },
  };
}

// drawAfterTurn (M5.3): true (ค่าเดิม) = เติมมือ/จั่ว Virus ให้ผู้เล่นที่จบตาทันที (ตัวแทนชั่วคราว) / false = ไม่จั่วตอนจบตา
// ขั้นแลกการ์ด (finishRevealAction withExchange) ใช้ false เพราะ GDD ให้จั่วหลังแลก (finishExchangeAction)
export function endTurnAction(
  game,
  { step, randomFn, drawAfterTurn = true } = {},
) {
  const {
    pendingWarp,
    cardState,
    virusState,
    currentIndex,
    players,
    firstPlayerIndex,
    roundForcedEnd,
    placedObstacles,
    virusPlay,
  } = game;
  if (pendingWarp) return { ok: false }; // ต้องเลือกปลายทางของ Hole ก่อนจบตา

  const patch = {};
  // เติมมือเมื่อมือหมด (ตัวแทนชั่วคราวของขั้น Draw/Refill ใน GDD หัวข้อ 26 จะย้ายไปผูกระบบรอบจริงใน M5)
  // และจั่ว Virus ให้ครบ 2 ใบ (ตัวแทนชั่วคราวของ Virus Draw ใน GDD หัวข้อ 25 จะย้ายไป M5 เช่นกัน — V3)
  const events = [];
  if (cardState && drawAfterTurn) {
    const refill = refillHand(
      cardState,
      currentIndex,
      MOVEMENT_HAND_SIZE,
      randomFn,
    );
    patch.cardState = refill.state;
    if (refill.refilled) {
      events.push(
        `${players[currentIndex].name} มือหมด เติมมือ ${refill.drawn.length} ใบ${refill.reshuffled ? " (สับกองทิ้งเป็นกองจั่วใหม่)" : ""}`,
      );
    }
  }
  if (virusState && drawAfterTurn) {
    const topUp = topUpHand(
      virusState,
      currentIndex,
      VIRUS_HAND_SIZE,
      randomFn,
    );
    patch.virusState = topUp.state;
    if (topUp.drawn.length > 0) {
      events.push(
        `${players[currentIndex].name} จั่ว Virus เติมให้ครบ ${VIRUS_HAND_SIZE} ใบ (จั่ว ${topUp.drawn.length} ใบ${topUp.reshuffled ? " · สับกองทิ้งเป็นกองจั่วใหม่" : ""})`,
      );
    }
  }
  // M4.4c: Crash ทุกแบบบังคับจบรอบ — ข้ามผู้เล่นที่เหลือ แล้วทำขั้นปิดรอบเหมือนปกติ รอบใหม่เริ่มที่ผู้เล่นคนแรก
  const decision = decideNextTurn({
    currentIndex,
    playerCount: players.length,
    step,
    firstPlayerIndex,
    forced: roundForcedEnd,
  });
  if (decision.skipped.length > 0) {
    events.push(
      `Crash! รอบนี้จบทันที ข้ามผู้เล่น: ${decision.skipped.map((index) => players[index].name).join(", ")}`,
    );
  }
  if (events.length > 0) patch.cardLog = events.join(" / ");
  patch.cardPlayed = false;
  patch.virusSwapped = false;
  patch.attachedVirusUid = null; // ถ้าแนบไว้แล้วไม่ได้เล่น Movement Virus ใบนั้นยังอยู่ในมือ ไม่ถูกใช้

  // ตัวแทนชั่วคราวของ "จบรอบเกม" (M3): ผู้เล่นคนสุดท้ายของรอบกดจบตา (หรือมี Crash ในรอบนี้) → ลดตัวนับชำรุดลง 1,
  // บัพ Booster หมดอายุ, แอนตี้ไวรัส+ หมดอายุ (ถ้าจบเพราะ Crash คิว Virus ที่รอผลถูกล้างด้วย) จะย้ายไปผูกกับระบบรอบจริงใน M5
  if (decision.roundEnds) {
    const closed = finishRound({
      obstacles: placedObstacles,
      virusPlay,
      forced: roundForcedEnd,
    });
    patch.placedObstacles = closed.obstacles;
    patch.boostBuff = closed.boostBuff;
    patch.virusPlay = closed.virusPlay;
  }
  patch.roundForcedEnd = false;
  patch.currentIndex = decision.nextIndex;
  return { ok: true, patch, decision };
}
