// พฤติกรรมของ The Booster และ The Booster+ (M4.4a — แก้ใหม่: ให้ "บัพ" ไม่ใช่เดินเพิ่มทันที)
// กติกา (GDD v0.2 หัวข้อ 17 ประเภท "เหยียบ" + OWNER ตัดสินใน M4.4 และแก้ความเข้าใจภายหลัง):
//   B1 ทำงานเมื่อ Robo "หยุด/ลงพอดี" บนช่องนั้น (เหมือน The Spring: เดินผ่านกลางทางไม่ทำงาน
//      หยุดบนช่องเพราะก้าวต่อไปติด Wall ก็ทำงาน นับเฉพาะช่องที่ก้าวเข้าไปใหม่)
//   B2 Robo ได้ "บัพ" ติดตัว: Booster +1 ก้าว / Booster+ +2 ก้าว ยังไม่เดินเพิ่มทันที (Robo อยู่ที่ช่องนั้น)
//      บัพถูกบวกเข้าจำนวนก้าวของ Movement ทุกใบที่เล่นหลังจากนี้ (ใครเล่นก็ได้ รวมการ์ดหันที่ปกติเดิน 0 ก้าว) จนจบเทิร์น
//      หยุดบน Booster หลายอันบัพบวกกัน / บัพหายเมื่อจบเทิร์น หรือเมื่อ Robo Crash (ดูฟังก์ชันใน game/turn/playResolution.js)
//   B3 ชำรุดทันทีที่ให้บัพ: Booster 1 Turn / Booster+ 3 Turns (ค่าใน typesData.js)
// ลูปเดินใน movement.js ทำตาม "ผล" ชนิด buff ของ hook onLand: ไม่ขยับ Robo แค่รายงาน boostGained และให้ Booster ชำรุด

import { isDamaged } from "../damage.js";

// จำนวนก้าวที่บัพให้ของแต่ละชนิด (แก้ค่าได้จุดเดียวถ้าต้องปรับสมดุลหรือใส่เพดาน)
export const BOOSTER_BUFF_STEPS = 1;
export const BOOSTER_PLUS_BUFF_STEPS = 2;

function makeBoosterBehavior(boostSteps) {
  return {
    // เรียกเมื่อการเดินช่วงหนึ่งจบลงที่ช่องที่มี Booster (และ Robo ก้าวเข้าช่องนั้นในช่วงนี้)
    onLand({ obstacle }) {
      if (isDamaged(obstacle)) return null;
      return { kind: "buff", boostSteps, damageUid: obstacle.uid };
    },
  };
}

export const boosterBehavior = makeBoosterBehavior(BOOSTER_BUFF_STEPS);
export const boosterPlusBehavior = makeBoosterBehavior(BOOSTER_PLUS_BUFF_STEPS);