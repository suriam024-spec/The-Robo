// ชุด B: จากสถานะบนจอ ตอนนี้ต้องกดแทนอะไร (null = รอคน) ฟังก์ชันล้วน
// คนจริงคนเดียว: ข้ามหน้าส่งต่ออุปกรณ์ให้ / บอทล้วน: กดปุ่มส่วนรวมให้ด้วย
import { nextPlacer } from "../turn/programPhase.js";
import { getExchangePhase, nextKeeper } from "../turn/exchange.js";
import { nextHacker } from "../turn/hack.js";
import { nextDrawer } from "../turn/draw.js";

const FAST = 150; // ข้ามหน้าส่งต่อ
const THINK = 900; // เวลา "คิด" ของบอท

export function nextBotStep(s) {
  const { phase, players } = s;
  if (!players.some((p) => p.bot)) return null;
  const humans = players.filter((p) => !p.bot).length;
  const isBot = (index) => Boolean(players[index]?.bot);
  const act = (type, index = null, delay = THINK) => ({ type, index, delay });
  // คนจริงคนเดียวไม่ต้องรอส่งต่อ
  const handOver = (type, index) => (humans === 1 && !isBot(index) ? act(type, index, FAST) : null);
  const shared = (type) => (humans === 0 ? act(type) : null);

  if (phase === "direction") return isBot(s.firstPlayerIndex) ? act("direction", s.firstPlayerIndex) : null;
  if (phase === "obstacle-handoff")
    return isBot(s.obstaclePlayerIndex) ? act("obstacleStart", s.obstaclePlayerIndex, FAST) : handOver("obstacleStart", s.obstaclePlayerIndex);
  if (phase === "obstacle") {
    if (!isBot(s.obstaclePlayerIndex)) return null;
    if (s.obstacleCount === 0) return act("obstacleFinish", s.obstaclePlayerIndex, FAST);
    return act(s.hasPendingCell ? "obstacleConfirm" : "obstaclePick", s.obstaclePlayerIndex, 400);
  }
  if ((phase === "handoff" || phase === "board") && s.programStage === "placing") {
    const index = nextPlacer(s.program);
    if (isBot(index)) return act("place", index);
    return phase === "handoff" || !s.turnActive ? handOver("startTurn", index) : null;
  }
  if (phase === "board") {
    if (s.pendingWarp) return isBot(s.currentIndex) ? act("warp", s.currentIndex) : null;
    return s.waiting ? shared("endRound") : null;
  }
  if (phase === "exchange" && s.exchange) {
    const stage = getExchangePhase(s.exchange);
    if (stage === "keeping") {
      const index = nextKeeper(s.exchange);
      if (isBot(index)) return act("keep", index);
      return s.keeperReady ? null : handOver("keepStart", index);
    }
    return shared(stage === "ready" ? "exchange" : "finishExchange");
  }
  if (phase === "hack" && s.hack) {
    const index = nextHacker(s.hack);
    if (index === null) return shared("finishHack");
    if (isBot(index)) return act("hackSkip", index);
    return s.hackStep === "handoff" ? handOver("hackStart", index) : null;
  }
  if (phase === "draw" && s.draw) {
    const index = nextDrawer(s.draw);
    if (index === null) return shared("finishDraw");
    if (isBot(index)) return act("drawSkip", index);
    return s.drawStep === "handoff" ? handOver("drawStart", index) : null;
  }
  if (phase === "persistent") return humans === 0 ? act("persistentSkip") : null;
  return null;
}
