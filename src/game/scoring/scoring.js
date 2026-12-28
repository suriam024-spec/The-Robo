// M6.1 — คะแนนจากการ์ด Movement ที่ถูกเปิดใช้ (ฟังก์ชันล้วน)
// การ์ดที่ไม่ได้เปิดเพราะ Crash จบรอบ ไม่ผ่านฟังก์ชันนี้ จึงไม่ได้คะแนน
export function getCardPoints({ typeId, cancelled }, rules) {
  if (!typeId) return 0;
  if (cancelled && !rules.scoreCancelledCard) return 0;
  return rules.cardPoints[typeId] ?? 0;
}

export function addTurnScore(scores, turn, rules) {
  const points = getCardPoints(turn, rules);
  return scores.map((score, index) => (index === turn.playerIndex ? score + points : score));
}
