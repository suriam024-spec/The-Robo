// M6.1 — สร้างเกม (match), ปิดตา และตัดสินผู้ชนะ (ฟังก์ชันล้วน)
// ลำดับตัดสินหลังจบแต่ละตา:
//   1. มีคนทำภารกิจครบ → ชนะก่อนคะแนน (ครบหลายคน คะแนนสูงกว่าชนะ)
//   2. ไม่มีใครครบภารกิจ แต่มีคนคะแนนถึงเป้า → คะแนนสูงสุดในกลุ่มนั้นชนะ
//   3. ไม่เข้าข้อ 1-2 แต่ Crash ครบ → คะแนนสูงสุดของทั้งโต๊ะชนะ
//   คะแนนเท่ากัน = ชนะร่วม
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
    roundStill: true, // รอบปัจจุบันยังไม่มีใครทำให้ No Movement เสีย
    turn: null,
    result: null, // { winners: [ลำดับผู้เล่น], reason: 'goal' | 'crash', achievers, reached }
  };
}

export function checkVictory({ missionIds, scores, progress, crashCount, rules }) {
  const all = scores.map((_, index) => index);
  const achievers = all.filter((index) => isMissionDone(missionIds[index], progress, rules));
  const reached = all.filter((index) => scores[index] >= rules.scoreTarget);
  let candidates = achievers.length > 0 ? achievers : reached;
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
export function settleTurn(match, { boardSize, crashCount, roundEnds }) {
  const { turn, rules } = match;
  if (!turn || match.result) return match;
  const scores = addTurnScore(match.scores, turn, rules);
  const { progress, line, roundStill } = countTurn({
    roundStill: match.roundStill,
    roundEnds,
    progress: match.progress,
    line: match.line,
    turn,
    boardSize,
    rules,
  });
  // ตัดสินเมื่อจบรอบเท่านั้น (Crash ครบ = จบรอบทันทีอยู่แล้ว) ให้ทุกคนได้เล่นครบก่อน
  const result =
    roundEnds || crashCount >= rules.crashLimit
      ? checkVictory({ missionIds: match.missionIds, scores, progress, crashCount, rules })
      : null;
  return { ...match, scores, progress, line, roundStill, rounds: (match.rounds ?? 0) + (roundEnds ? 1 : 0), turn: null, result };
}
