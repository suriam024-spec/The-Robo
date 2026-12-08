// M4.4c — Crash บังคับจบรอบ (OWNER ตัดสินแล้ว) ฟังก์ชันล้วน ไม่ผูกกับหน้าจอ
// กติกา:
//   · Crash ทุกแบบ (ตกแมพ / พังจาก Destroyer / Crash ที่เกิดจาก Virus) ทำให้ "จบรอบทันที" ผู้เล่นคนถัดไปในรอบนั้นไม่ได้เล่น
//     (ดูจาก crashes ของ resolvePlay: crashes > 0) การกลับ Starting Point ที่ไม่ใช่ Crash (Hole ไม่มีปลายทาง, Reset) ไม่ทำให้จบรอบ
//   · ผลของตาที่ Crash ทำครบก่อน (Virus กลุ่ม 3, Magnet, เลือก Hole) แล้วเมื่อผู้เล่นกดจบตา ข้ามผู้เล่นที่เหลือไปขั้นปิดรอบ
//   · ขั้นปิดรอบเหมือนรอบปกติ: นับชำรุดลด 1, บัพ Booster หมดอายุ, แอนตี้ไวรัส+ หมดอายุ
//     เพิ่ม: ถ้าจบรอบเพราะ Crash คิว "VIRUS ที่รอผล" ที่หลงเหลือถูกล้าง (ส่วนโล่แอนตี้ไวรัสใบถัดไปยังอยู่ตามกติกาปกติ)
//   · รอบถัดไปเริ่มจากผู้เล่นคนแรกตามปกติ
//   · "การ์ดที่ผู้เล่นที่ถูกข้ามวางไว้แต่ไม่ได้เล่น กลับกองทิ้งและไม่ได้คะแนน" ต้องรอ M5 (ขั้นวางโปรแกรมพร้อมกัน) ตอนนี้ยังไม่มีการวางล่วงหน้า

import { tickDamage } from "../obstacles/obstacles.js";
import { endTurnRound } from "../viruses/virusPlay.js";
import { getNextIndex } from "../players.js";

// Crash ในใบที่เพิ่งเล่นต้องจบรอบหรือไม่ (crashes = จำนวน Crash ทั้งหมดของใบนั้น รวม Movement และ Virus)
export function crashEndsRound(crashes) {
  return crashes > 0;
}

// ตัดสินว่าหลังผู้เล่นปัจจุบันกดจบตา ใครเล่นต่อ และรอบจบหรือไม่
//   forced = true เมื่อมี Crash ในรอบนี้ (ข้ามผู้เล่นที่เหลือ ไปเริ่มรอบใหม่ที่ผู้เล่นคนแรก)
// คืนค่า { nextIndex, roundEnds, skipped } skipped = รายการผู้เล่นที่ถูกข้ามตามลำดับ (ว่างถ้าไม่มี)
export function decideNextTurn({ currentIndex, playerCount, step, firstPlayerIndex, forced }) {
  const natural = getNextIndex(currentIndex, playerCount, step);
  if (!forced) {
    return { nextIndex: natural, roundEnds: natural === firstPlayerIndex, skipped: [] };
  }
  const skipped = [];
  let index = natural;
  while (index !== firstPlayerIndex) {
    skipped.push(index);
    index = getNextIndex(index, playerCount, step);
  }
  return { nextIndex: firstPlayerIndex, roundEnds: true, skipped };
}

// ขั้นปิดรอบ: คืนสถานะ Obstacle / บัพ / Virus ใหม่ (ไม่แก้ของเดิม)
//   forced = จบเพราะ Crash → ล้างคิว Virus ที่รอผล
export function finishRound({ obstacles, virusPlay, forced }) {
  const closed = endTurnRound(virusPlay);
  return {
    obstacles: tickDamage(obstacles),
    boostBuff: 0,
    virusPlay: forced ? { ...closed, pending: [] } : closed,
  };
}