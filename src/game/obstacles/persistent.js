// Persistent Obstacle (GDD หัวข้อ 8, 32): อุปสรรคที่ค้างข้ามเกม สูงสุด 3 ใบ (ฟังก์ชันล้วน)
// รายการ = [{ typeId, row, col }]
import { canPlaceObstacle } from "./placement.js";

export const PERSISTENT_LIMIT = 3;

// removeIndex = ใบเดิมที่ถอดออก (บังคับเมื่อครบ 3 ใบแล้ว)
export function addPersistent(list, item, boardSize, removeIndex = null) {
  const kept = removeIndex === null ? list : list.filter((_, index) => index !== removeIndex);
  if (kept.length >= PERSISTENT_LIMIT) return { ok: false, message: "ครบ 3 ใบแล้ว ต้องเลือกใบเดิมออกก่อน" };
  const check = canPlaceObstacle(item.row, item.col, boardSize, kept);
  if (!check.ok) return { ok: false, message: check.message };
  return { ok: true, list: [...kept, { typeId: item.typeId, row: item.row, col: item.col }] };
}

// แปลงเป็น Obstacle บนกระดานของเกมใหม่ (ไม่ชำรุด ไม่มีเจ้าของ)
export function toPlacedObstacles(list) {
  return list.map((item, index) => ({
    uid: `persist-${index}-${item.typeId}`,
    typeId: item.typeId,
    row: item.row,
    col: item.col,
    ownerIndex: null,
    damagedTurns: 0,
    persistent: true,
  }));
}
