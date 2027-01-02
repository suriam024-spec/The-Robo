// ตัวรันเกมบอทล้วนแบบไม่มีหน้าจอ: ใช้ฟังก์ชันกติกาชุดเดียวกับที่คนเล่น
import { createCardState } from "../cards/deck.js";
import { buildMovementDeck, DEFAULT_MOVEMENT_COUNTS, MOVEMENT_HAND_SIZE } from "../cards/movementCards.js";
import { buildVirusDeck, DEFAULT_VIRUS_COUNTS, VIRUS_HAND_SIZE } from "../cards/virusCards.js";
import { createRules } from "../../data/gameConfig.js";
import { createRobo } from "../movement/movement.js";
import { dealObstacles, placeObstacle } from "../obstacles/placement.js";
import { createVirusState } from "../viruses/virusPlay.js";
import { createMatch } from "../rules/victory.js";
import {
  createProgram, finishDrawAction, finishExchangeAction, finishHackAction,
  finishRevealAction, getProgramPhase, nextPlacer, placeProgramAction, revealNextAction,
} from "../turn/programPhase.js";
import { chooseWarpAction } from "../turn/turnActions.js";
import { getExchangePhase, getKeepQuota, keepCardsAction, performExchangeAction } from "../turn/exchange.js";
import { getHackPhase, skipHackAction } from "../turn/hack.js";
import { getDrawPhase, skipDrawAction } from "../turn/draw.js";
import { chooseProgram, choosePlacement, chooseWarpUid } from "./bot.js";

export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function apply(game, out, label) {
  if (!out.ok) throw new Error(`${label}: ${out.reason}`);
  return { ...game, ...out.patch };
}

// สิ่งที่บอทคนที่ index มองเห็น
export function botView(game, index) {
  return {
    boardSize: game.boardSize,
    robo: game.robo,
    obstacles: game.placedObstacles,
    hand: game.cardState?.hands[index] ?? [],
    virusHand: game.virusState?.hands[index] ?? [],
    mission: game.match.missionIds[index],
    rules: game.match.rules,
    line: game.match.line,
  };
}

// levels = ระดับบอทของแต่ละที่นั่ง เช่น ['easy', 'medium']
export function playBotGame({
  levels, boardSize = 9, seed = 1, rules = createRules(),
  movementCounts = DEFAULT_MOVEMENT_COUNTS, virusCounts = DEFAULT_VIRUS_COUNTS, maxRounds = 200,
}) {
  const rng = makeRng(seed);
  const count = levels.length;
  const players = levels.map((level, i) => ({ id: i + 1, name: `บอท ${i + 1}`, level }));
  const first = Math.floor(rng() * count);
  const step = rng() < 0.5 ? 1 : -1;
  const order = Array.from({ length: count }, (_, i) => (first + step * i + count * i) % count);
  const hands = dealObstacles(count, boardSize, rng);
  const match = createMatch({
    playerCount: count,
    obstacleTypeIds: hands.flat().map((item) => item.typeId),
    rules,
    randomFn: rng,
  });

  let game = {
    players, boardSize, firstPlayerIndex: first, currentIndex: first, match,
    robo: createRobo(boardSize, "UP"), crashCount: 0, placedObstacles: [],
    cardState: createCardState(buildMovementDeck(movementCounts), count, MOVEMENT_HAND_SIZE, rng),
    virusState: createCardState(buildVirusDeck(virusCounts), count, VIRUS_HAND_SIZE, rng),
    virusPlay: createVirusState(), attachedVirusUid: null, pendingWarp: null, deferredVirus: null,
    boostBuff: 0, roundForcedEnd: false, cardPlayed: false, virusSwapped: false,
    lastMove: null, protectCount: 0, cardLog: "",
    program: createProgram({ firstPlayerIndex: first, playerCount: count, step }),
    exchange: null, hack: null, draw: null,
  };

  // วาง Obstacle ทีละคนตามลำดับตา
  for (const index of order) {
    for (const item of hands[index]) {
      const cell = choosePlacement({ ...botView(game, index) }, levels[index], rng);
      const out = placeObstacle(game.placedObstacles, item, cell.row, cell.col, boardSize, index);
      if (!out.ok) throw new Error(out.reason);
      game.placedObstacles = out.placed;
    }
  }

  let rounds = 0;
  while (!game.match.result && rounds < maxRounds) {
    rounds += 1;
    while (getProgramPhase(game.program) === "placing") {
      const index = nextPlacer(game.program);
      if (game.cardState.hands[index].length === 0) throw new Error("empty-hand");
      const choice = chooseProgram(botView(game, index), levels[index], rng);
      game = apply(game, placeProgramAction(game, choice), "place");
    }
    while (game.program && !game.match.result && !game.exchange) {
      game = apply(game, revealNextAction(game, { randomFn: rng }), "reveal");
      while (game.pendingWarp) {
        const index = game.currentIndex;
        const destinationUid = chooseWarpUid(botView(game, index), game.pendingWarp.destinations, levels[index], rng);
        game = apply(game, chooseWarpAction(game, { destinationUid, randomFn: rng }), "warp");
      }
      game = apply(game, finishRevealAction(game, { step, randomFn: rng, withExchange: true }), "finish");
    }
    if (game.match.result) break;

    while (getExchangePhase(game.exchange) === "keeping") {
      const index = game.exchange.order[game.exchange.decidedCount];
      const hand = game.cardState.hands[index];
      const cardUids = hand.slice(0, getKeepQuota(game.exchange, hand.length)).map((card) => card.uid);
      game = apply(game, keepCardsAction(game, { cardUids }), "keep");
    }
    game = apply(game, performExchangeAction(game), "exchange");
    game = apply(game, finishExchangeAction(game, { step, randomFn: rng, withHack: true }), "end exchange");
    while (getHackPhase(game.hack) !== "done") game = apply(game, skipHackAction(game), "hack");
    game = apply(game, finishHackAction(game, { step, randomFn: rng, withDraw: true }), "end hack");
    while (getDrawPhase(game.draw) !== "done") game = apply(game, skipDrawAction(game), "draw");
    game = apply(game, finishDrawAction(game, { step, randomFn: rng }), "end draw");
  }
  if (!game.match.result) throw new Error(`เกมไม่จบใน ${maxRounds} รอบ (seed ${seed})`);
  return { game, order, rounds };
}
