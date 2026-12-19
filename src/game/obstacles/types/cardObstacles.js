// พฤติกรรมของ Obstacle ที่ผูกกับการ์ด 5 ชนิด: The Shuffler, The Blue Screen, The Support, The Reset (M4.4b) และ The Protect (M5.3)
// กติกา (GDD v0.2 หัวข้อ 17 + OWNER ตัดสินใน M4.4):
//   C1 ทำงานเมื่อ Robo "หยุด/ลงพอดี" บนช่องนั้น (เหมือน The Spring และ The Booster: เดินผ่านกลางทางไม่ทำงาน)
//   C2 ชำรุดทันทีที่ทำงาน: Shuffler 3 / Reset 3 / Blue Screen 2 / Support 2 Turns (ค่าใน typesData.js)
//   C3 ตัวเดินไม่รู้จักการ์ด จึงแค่ "รายงานเหตุการณ์" (cardEvents ในผลของ applyMovementCommand) แล้ว game/turn/cardEffects.js
//      นำเหตุการณ์ไปใช้กับกองการ์ดและมือผู้เล่น (Shuffler / Blue Screen / Support / Reset ตามกติกาในไฟล์นั้น)
//   C4 The Reset เป็นข้อยกเว้น: นอกจากรายงานเหตุการณ์ ตัวเดินพา Robo กลับ Starting Point ให้เลย (คงทิศ ไม่นับ Crash)
//   C5 The Protect (M5.3): ทำงานแบบเดียวกัน แต่ไม่แตะการ์ดทันที เป็นแค่เหตุการณ์ "protect" ให้ตัวเล่นรอบนับ (protectCount) ใช้ในขั้นแลกการ์ดปลายรอบ
//      (ทุกคนเก็บ Movement จากมือไว้ได้ 1 ใบต่อ 1 ครั้งที่ Protect ทำงานในรอบนั้น ใบที่เก็บไม่ถูกแลก) ชำรุด 3 Turns
// ลูปเดินใน movement.js ทำตามผลชนิด card-event ของ hook onLand

import { isDamaged } from "../damage.js";

function makeCardBehavior(event) {
  return {
    // เรียกเมื่อการเดินช่วงหนึ่งจบลงที่ช่องที่มี Obstacle ชนิดนี้ (และ Robo ก้าวเข้าช่องนั้นในช่วงนี้)
    onLand({ obstacle }) {
      if (isDamaged(obstacle)) return null;
      return { kind: "card-event", event, damageUid: obstacle.uid };
    },
  };
}

export const shufflerBehavior = makeCardBehavior("shuffle");
export const blueScreenBehavior = makeCardBehavior("blue-screen");
export const supportBehavior = makeCardBehavior("support");
export const resetBehavior = makeCardBehavior("reset");
export const protectBehavior = makeCardBehavior("protect");