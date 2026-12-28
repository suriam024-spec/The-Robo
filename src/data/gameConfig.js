// M6.1 — ตัวเลขกติกาที่ปรับได้ทั้งหมด แก้ที่ไฟล์นี้ไฟล์เดียว (ข้อมูลล้วน ไม่มีตรรกะเกม)
import { CRASH_LIMIT } from "./constants.js";

export const DEFAULT_RULES = {
  crashLimit: CRASH_LIMIT, // Crash ครบเท่านี้จบเกม
  scoreTarget: 15, // คะแนนถึงเท่านี้ชนะ
  scoreCancelledCard: false, // true = การ์ดที่โดนโคตรไวรัสยกเลิกก็ได้คะแนน
  noMoveConsecutive: false, // false = นับสะสม / true = ต้องนิ่งติดกัน
  cardPoints: {
    walk: 3,
    "walk-plus": 2,
    "walk-plus-plus": 1,
    "turn-left": 3,
    "turn-left-plus": 2,
    "turn-left-plus-plus": 1,
    "turn-right": 3,
    "turn-right-plus": 2,
    "turn-right-plus-plus": 1,
    "turn-around": 2,
  },
  // จำนวนที่ต้องทำให้ครบของแต่ละภารกิจ
  missionNeeds: {
    fall: 2,
    crash: 3,
    "no-move": 2,
    "return-home": 1,
    "oil-master": 3,
    "straight-line": 6,
    chaos: 10,
  },
};

// สร้างกติกาของเกมหนึ่งจากค่าเริ่มต้น + ค่าที่ปรับ (ไม่แก้ค่าเริ่มต้น)
export function createRules(overrides = {}) {
  return {
    ...DEFAULT_RULES,
    ...overrides,
    cardPoints: { ...DEFAULT_RULES.cardPoints, ...overrides.cardPoints },
    missionNeeds: { ...DEFAULT_RULES.missionNeeds, ...overrides.missionNeeds },
  };
}
