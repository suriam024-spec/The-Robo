// บอท: ตัดสินใจจาก "สิ่งที่ผู้เล่นคนนั้นเห็นได้" เท่านั้น (มือตัวเอง ภารกิจตัวเอง กระดาน) ไม่แอบดูคนอื่น
import { getCardCommand } from "../cards/movementCards.js";
import { applyMovementCommand, getStartPosition } from "../movement/movement.js";
import { isAttachableVirus } from "../viruses/virusPlay.js";
import { canPlaceObstacle } from "../obstacles/placement.js";

export const BOT_LEVELS = [
  { id: "easy", label: "ง่าย" },
  { id: "medium", label: "ปานกลาง" },
];

const pick = (list, rng) => list[Math.floor(rng() * list.length)];
const distance = (a, b) => Math.abs(a.row - b.row) + Math.abs(a.col - b.col);

// ให้คะแนนการ์ด 1 ใบ โดยลองเดินบนกระดานปัจจุบัน (คิดหนึ่งตา)
export function rateCard(view, card) {
  const { robo, boardSize, obstacles, mission, rules, line } = view;
  const command = getCardCommand(card);
  const out = applyMovementCommand(robo, command, boardSize, obstacles);
  const end = out.robo;
  const home = getStartPosition(boardSize);
  const moved = end.row !== robo.row || end.col !== robo.col;
  const broke = Boolean(out.crashed || out.destroyed);
  const types = (out.triggers ?? []).map((item) => item.typeId);
  let value = rules.cardPoints[card.typeId] ?? 0;

  if (broke && mission !== "fall" && mission !== "crash") value -= 6;
  if (mission === "fall") value += out.crashed ? 10 : 0;
  if (mission === "crash") value += broke ? 10 : 0;
  if (mission === "no-move") value += card.typeId.startsWith("turn-") && !moved ? 6 : -1;
  if (mission === "return-home") {
    if (moved && !broke && distance(end, home) === 0) value += 12;
    else value -= distance(end, home) * 0.8;
  }
  if (mission === "oil-master") value += types.includes("oil") ? 8 : 0;
  if (mission === "chaos") value += types.length * 4;
  if (mission === "straight-line") {
    if (end.facing !== robo.facing) value -= line.cells;
    else if (moved && !broke) value += distance(robo, end) * 2;
  }
  return value;
}

export function chooseProgram(view, level, rng) {
  let card = pick(view.hand, rng);
  if (level === "medium") {
    // สุ่มเศษเล็กน้อยไว้ตัดสินใบที่ค่าเท่ากัน
    const rated = view.hand.map((item) => ({ item, value: rateCard(view, item) + rng() * 0.1 }));
    card = rated.reduce((best, next) => (next.value > best.value ? next : best)).item;
  }
  const attachable = view.virusHand.filter((item) => isAttachableVirus(item.typeId));
  const virus = attachable.length > 0 && rng() < 0.25 ? pick(attachable, rng) : null;
  return { cardUid: card.uid, virusUid: virus?.uid };
}

export function choosePlacement(view, level, rng) {
  const cells = [];
  for (let row = 0; row < view.boardSize; row += 1)
    for (let col = 0; col < view.boardSize; col += 1)
      if (canPlaceObstacle(row, col, view.boardSize, view.obstacles).ok) cells.push({ row, col });
  const home = getStartPosition(view.boardSize);
  // บอทระดับปานกลางที่ถือภารกิจพึ่งอุปสรรค วางใกล้กลางสนามให้โดนง่าย
  const wantsNear = level === "medium" && ["oil-master", "chaos", "crash"].includes(view.mission);
  const near = wantsNear ? cells.filter((cell) => distance(cell, home) <= 3) : [];
  return pick(near.length > 0 ? near : cells, rng);
}

export function chooseWarpUid(view, destinations, level, rng) {
  if (level === "medium" && view.mission === "return-home") {
    const home = getStartPosition(view.boardSize);
    return destinations.reduce((best, next) => (distance(next, home) < distance(best, home) ? next : best)).uid;
  }
  return pick(destinations, rng).uid;
}
