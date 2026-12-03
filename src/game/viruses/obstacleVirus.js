// M4.3 กลุ่ม 3 — Virus WITH "ซ่อม / ทำให้ชำรุด Obstacle": ซ่อมได้ใช่ไหม? / ซ่อมได้แน่นอน! / ซ่อมทำไมเนี่ย!! / อัจฉริยะ! /
// ตัวกระจายไวรัส! / ตัวการแจกไวรัส! (ฟังก์ชันล้วน ไม่ผูกกับหน้าจอ)
//
// กติกา (OWNER ตัดสิน กลุ่ม 3 Q1–Q5):
//  Q1 จังหวะ: ผลเกิดทันทีหลัง Movement ของผู้ใช้เอง ที่ตำแหน่งสุดท้ายของ Robo (หลัง Magnet ดึงแล้ว)
//     (ไม่ไปติด Movement ใบถัดไป) และยังถูกแอนตี้ไวรัส / โคตรไวรัส+ ยกเลิกได้ (ดู virusPlay.js)
//  Q2 เป้าหมาย: "ที่ Robo ลง" = Obstacle ในช่องที่ Robo ยืนอยู่ / "รอบ Robo" = Obstacle ใน 8 ช่องรอบตัว (รวมแนวทแยง ไม่รวมช่อง Robo)
//     ได้ผลทุกตัวที่เป็นเป้าหมาย (ไม่ต้องเลือก) / การ์ดซ่อมมีผลเฉพาะตัวที่กำลังชำรุด / การ์ดทำให้ชำรุดไม่มีผลกับชนิดที่ไม่มีระบบชำรุด (Wall)
//     ไม่มีเป้าหมาย = ไม่เกิดอะไร (การ์ดยังถูกใช้)
//  Q3 ตัวกระจายไวรัส! / ตัวการแจกไวรัส!: ตัวนับชำรุดเป็น max(เดิม, 1) (ถ้าเดิมมากกว่า 1 เช่น Destroyer เหลือ 3 คงเดิม ไม่ย่อ)
//  Q4 ซ่อมได้แน่นอน! / อัจฉริยะ!: "คืนสภาพ แต่ไม่ทำงานใน Turn นี้" ตัวนับเหลือ min(เดิม, 1) (ถ้าเดิมเหลือ 1 อยู่แล้วก็คงเดิม)
//  Q5 ซ่อมได้ใช่ไหม? / ซ่อมทำไมเนี่ย!!: คืนสภาพเต็ม (ตัวนับ 0) และ "ทำงานทันที":
//     · ซ่อมได้ใช่ไหม? (ตัวใต้ Robo ที่ถูกซ่อมจริง): ผลเกิดเหมือน Robo เพิ่งก้าวลงช่องนั้น (Hole วาร์ป/กลับ Start, Scrap หยุดและชำรุดอีก,
//       Oil เดินเพิ่ม 1, Destroyer พัง Crash +1, Spring ถอย 2, Magnet ยกเลิก) ทิศที่ก้าวเข้าใช้ทิศที่ Robo เคลื่อนที่ใน Movement ล่าสุด
//       (travel — ถ้าไม่ได้เดินใช้ทิศที่หัน) ทิศหันของ Robo ไม่เปลี่ยน
//       วิธีทำ: จำลองให้ Robo ก้าวเข้าช่องนั้น 1 ก้าวจากช่องก่อนหน้า (ช่องที่อยู่ถอยหลังตามทิศ travel) ผ่านเอนจินเดินเดิมทุกอย่าง
//       จึงได้กติกาของ Obstacle ทุกชนิดตามที่ทดสอบไว้แล้ว (ต่อเป็นทอดของ Spring, Oil ต่อกัน, Magnet หลังขยับ ฯลฯ)
//     · ซ่อมทำไมเนี่ย!! (ตัวรอบ Robo): มีผลทันทีเฉพาะ Magnet ที่ถูกซ่อมจริง (Robo อยู่ในระยะ Aura จึงถูกดึงตามกติกาเดิม)
//       ตัวอื่นรอบ Robo แค่คืนสภาพ (เงื่อนไข "ก้าวเข้า" ยังไม่เข้า)

import { applyMovementCommand } from "../movement/movement.js";
import { damageObstacle, getDamageDuration } from "../obstacles/obstacles.js";

// Virus ทั้ง 6 ใบของกลุ่มนี้ (id ตรงกับ virusCards.js)
export const OBSTACLE_VIRUS_IDS = [
  "repair-yes",
  "repair-sure",
  "repair-why",
  "genius",
  "virus-spreader",
  "virus-dealer",
];

// ชนิดผลของแต่ละใบ: mode = repair (ซ่อม) | damage (ทำให้ชำรุด) / scope = under (ช่องที่ Robo ยืน) | around (8 ช่องรอบ) / now = ซ่อมแล้วทำงานทันทีหรือไม่
const SPECS = {
  "repair-yes": { mode: "repair", scope: "under", now: true },
  "repair-sure": { mode: "repair", scope: "under", now: false },
  "repair-why": { mode: "repair", scope: "around", now: true },
  genius: { mode: "repair", scope: "around", now: false },
  "virus-spreader": { mode: "damage", scope: "under" },
  "virus-dealer": { mode: "damage", scope: "around" },
};

export function isObstacleVirus(typeId) {
  return OBSTACLE_VIRUS_IDS.includes(typeId);
}

// ทิศ → การขยับ (row, col) ต่อ 1 ก้าว
const DIRECTION_DELTAS = {
  UP: [-1, 0],
  RIGHT: [0, 1],
  DOWN: [1, 0],
  LEFT: [0, -1],
};

// 8 ช่องรอบ (row, col) ที่อยู่ในกระดาน เรียงจากบนซ้ายไปล่างขวา (ไม่รวมช่องตัวเอง)
export function getAroundCells(row, col, boardSize) {
  const cells = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < boardSize && c >= 0 && c < boardSize)
        cells.push({ row: r, col: c });
    }
  }
  return cells;
}

// Obstacle ที่เป็นเป้าหมายของ Virus ใบนี้ (เฉพาะชนิดที่มีระบบชำรุด) เรียงตามช่อง
function findTargets(spec, robo, obstacles, boardSize) {
  const cells =
    spec.scope === "under"
      ? [{ row: robo.row, col: robo.col }]
      : getAroundCells(robo.row, robo.col, boardSize);
  const targets = [];
  for (const cell of cells) {
    const found = obstacles.find(
      (item) => item.row === cell.row && item.col === cell.col,
    );
    if (found && getDamageDuration(found.typeId) > 0) targets.push(found);
  }
  return targets;
}

// ทำให้ Obstacle ที่เอนจินรายงานว่าทำงานแล้ว ชำรุดตามระยะของชนิดนั้น (เหมือน App.damagePlacedObstacle)
function applyEngineDamage(obstacles, uids) {
  return uids.reduce((list, uid) => {
    const target = list.find((item) => item.uid === uid);
    if (!target) return list;
    return damageObstacle(list, uid, getDamageDuration(target.typeId));
  }, obstacles);
}

// ใช้ Virus 1 ใบกับสถานะปัจจุบัน
//  input = { typeId, robo, obstacles, boardSize, travel }
//    travel = ทิศ (UP|RIGHT|DOWN|LEFT) ที่ Robo เคลื่อนที่ใน Movement ล่าสุด (ไม่ได้เดินให้ใช้ทิศที่หัน) — ใช้เฉพาะ ซ่อมได้ใช่ไหม?
//  คืนค่า {
//    obstacles,   รายการ Obstacle ใหม่ (ตัวนับชำรุดหลังใช้ Virus และหลังผลที่ทำงานทันที) ไม่แก้ของเดิม
//    robo,        Robo ใหม่ (เปลี่ยนเมื่อผลที่ทำงานทันทีขยับ Robo)
//    crashes,     จำนวน Crash ที่เพิ่ม (0 หรือ 1: ตกแมพหรือพัง)
//    pendingWarp, รอผู้เล่นเลือกปลายทาง Hole (หรือ null)
//    changes,     ตัวนับที่เปลี่ยนจริง [{ uid, typeId, row, col, before, after, kind: "repair" | "damage" }]
//    targets,     เป้าหมายทั้งหมด [{ uid, typeId, row, col }] (รวมตัวที่ไม่เปลี่ยน เช่น ซ่อมตัวที่ไม่ชำรุดไม่นับเป็นเป้าหมาย)
//    immediate,   null หรือ { kind: "enter" | "settle", engine } ผลที่ทำงานทันที (engine = ผลดิบจากเอนจินเดิน)
//  }
export function applyObstacleVirus({
  typeId,
  robo,
  obstacles,
  boardSize,
  travel,
}) {
  const spec = SPECS[typeId];
  if (!spec) throw new Error(`Not an obstacle virus: ${typeId}`);

  const allTargets = findTargets(spec, robo, obstacles, boardSize);
  const changes = [];
  const targets = [];
  let list = obstacles.map((item) => ({ ...item }));

  for (const target of allTargets) {
    const before = target.damagedTurns ?? 0;
    let after = before;
    if (spec.mode === "repair") {
      if (before <= 0) continue; // ไม่ชำรุด → ไม่ใช่เป้าหมายของการ์ดซ่อม
      after = spec.now ? 0 : Math.min(before, 1);
    } else {
      after = Math.max(before, 1);
    }
    targets.push({
      uid: target.uid,
      typeId: target.typeId,
      row: target.row,
      col: target.col,
    });
    if (after !== before) {
      changes.push({
        uid: target.uid,
        typeId: target.typeId,
        row: target.row,
        col: target.col,
        before,
        after,
        kind: spec.mode,
      });
      list = list.map((item) =>
        item.uid === target.uid ? { ...item, damagedTurns: after } : item,
      );
    }
  }

  const result = {
    obstacles: list,
    robo: { ...robo },
    crashes: 0,
    pendingWarp: null,
    changes,
    targets,
    immediate: null,
  };

  if (spec.mode !== "repair" || !spec.now) return result;

  if (spec.scope === "under") {
    // ซ่อมได้ใช่ไหม?: ตัวใต้ Robo ถูกซ่อมจริง → ทำงานเหมือน Robo เพิ่งก้าวลงช่องนั้น
    if (changes.length === 0) return result;
    const delta = DIRECTION_DELTAS[travel];
    if (!delta) throw new Error(`Invalid travel direction: ${travel}`);
    const virtualStart = {
      row: robo.row - delta[0],
      col: robo.col - delta[1],
      facing: travel,
    };
    const engine = applyMovementCommand(
      virtualStart,
      { id: "obstacle-virus", label: "Obstacle Virus", turn: "NONE", steps: 1 },
      boardSize,
      list,
    );
    result.obstacles = applyEngineDamage(list, engine.damageUids);
    result.robo = { ...engine.robo, facing: robo.facing }; // ผลของ Obstacle ไม่หมุน Robo
    result.crashes = engine.crashed || engine.destroyed ? 1 : 0;
    result.pendingWarp = engine.pendingWarp;
    result.immediate = { kind: "enter", engine };
    return result;
  }

  // ซ่อมทำไมเนี่ย!!: มีผลทันทีเฉพาะ Magnet ที่ถูกซ่อมจริง → ให้ขั้นหลังเดินจบ (settle) ทำงานจากตำแหน่งปัจจุบัน
  if (changes.some((change) => change.typeId === "magnet")) {
    const engine = applyMovementCommand(
      robo,
      { id: "obstacle-virus", label: "Obstacle Virus", turn: "NONE", steps: 0 },
      boardSize,
      list,
    );
    result.obstacles = applyEngineDamage(list, engine.damageUids);
    result.robo = { ...engine.robo };
    result.crashes = 0;
    result.pendingWarp = engine.pendingWarp;
    result.immediate = { kind: "settle", engine };
  }
  return result;
}
