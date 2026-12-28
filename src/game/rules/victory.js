// M6.1 — สร้างเกม (match), ปิดตา และตัดสินผู้ชนะ (ฟังก์ชันล้วน)
// ลำดับตัดสินหลังจบแต่ละตา:
//   1. ใครทำภารกิจครบ หรือคะแนนถึงเป้า → คนคะแนนสูงสุดในกลุ่มนั้นชนะ เท่ากันชนะร่วม
//   2. ไม่มีใครเข้าข้อ 1 แต่ Crash ครบ → คนคะแนนสูงสุดของทั้งโต๊ะชนะ
import { createRules } from "../../data/gameConfig.js";
import { countTurn, createProgress, dealMissions, isMissionDone } from "../missions/missions.js";
import { addTurnScore } from "../scoring/scoring.js";

export function createMatch({ playerCount, obstacleTypeIds, rules = createRules(), randomFn }) {
  return {
    rules,
    missionIds: dealMissions(playerCount, obstacleTypeIds, randomFn),
    scores: Array.from({ length: playerCount }, () => 0),
    progress: createProgress(),
    line: { dir: null, cells: 0 },
    turn: null,
    result: null, // { winners: [ลำดับผู้เล่น], reason: 'goal' | 'crash', achievers, reached }
  };
}

export function checkVictory({ missionIds, scores, progress, crashCount, rules }) {
  const all = scores.map((_, index) => index);
  const achievers = all.filter((index) => isMissionDone(missionIds[index], progress, rules));
  const reached = all.filter((index) => scores[index] >= rules.scoreTarget);
  let candidates = all.filter((index) => achievers.includes(index) || reached.includes(index));
  let reason = "goal";
  if (candidates.length === 0) {
    if (crashCount < rules.crashLimit) return null;
    candidates = all;
    reason = "crash";
  }
  const top = Math.max(...candidates.map((index) => scores[index]));
  return {
    winners: candidates.filter((index) => scores[index] === top),
    reason,
    achievers,
    reached,
  };
}

// จบตา: บวกคะแนน → นับภารกิจ → ตัดสิน คืน match ใหม่
export function settleTurn(match, { boardSize, crashCount }) {
  const { turn, rules } = match;
  if (!turn || match.result) return match;
  const scores = addTurnScore(match.scores, turn, rules);
  const { progress, line } = countTurn({
    progress: match.progress,
    line: match.line,
    turn,
    boardSize,
    rules,
  });
  const result = checkVictory({
    missionIds: match.missionIds,
    scores,
    progress,
    crashCount,
    rules,
  });
  return { ...match, scores, progress, line, turn: null, result };
}
