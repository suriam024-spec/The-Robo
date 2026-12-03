// M4.3 กลุ่ม 3 — ขั้น "เล่น Movement พร้อม Virus" ครบทั้งสาย (ฟังก์ชันล้วน ไม่ผูกกับหน้าจอ):
//   Movement (เอนจินเดิน หรือถูกยกเลิก) → Virus ที่ไม่ถูกยกเลิกและมีผลทันที (กลุ่ม 3) ทำงานที่ตำแหน่งสุดท้ายของ Robo
// ใช้ผลของ playWithVirus (virusPlay.js) ที่ตัดสินแล้วว่า Movement ถูกยกเลิกหรือไม่ และ Virus ที่แนบถูกยกเลิกหรือไม่
//
// ถ้า Movement จบด้วย Hole ที่ต้องเลือกปลายทาง (pendingWarp) ผลของ Virus จะ "รอ" (deferred) จนผู้เล่นเลือกปลายทางเสร็จ
// แล้วผู้เรียกเรียก resolveDeferredVirus ด้วย Robo/Obstacle หลังวาร์ป (Movement → Virus ตามลำดับ)

import { applyMovementCommand } from "../movement/movement.js";
import { damageObstacle, getDamageDuration } from "../obstacles/obstacles.js";
import { applyObstacleVirus } from "../viruses/obstacleVirus.js";

const OPPOSITE = { UP: "DOWN", DOWN: "UP", LEFT: "RIGHT", RIGHT: "LEFT" };

// ทำให้ Obstacle ที่เอนจินรายงานว่าทำงานแล้ว ชำรุดตามระยะของชนิดนั้น (เหมือน App.damagePlacedObstacle)
export function applyDamageUids(obstacles, uids) {
  return uids.reduce((list, uid) => {
    const target = list.find((item) => item.uid === uid);
    if (!target) return list;
    return damageObstacle(list, uid, getDamageDuration(target.typeId));
  }, obstacles);
}

// ทิศที่ Robo เคลื่อนที่ใน Movement ใบนี้: ถ้ามีการเดินใช้ทิศหลังหัน (กลับด้านถ้าถอยหลัง) ไม่เช่นนั้นใช้ทิศที่ Robo หันอยู่
function getTravelDirection(movement, roboAfterMovement) {
  if (movement.cancelled || !movement.command || movement.command.steps <= 0) {
    return roboAfterMovement.facing;
  }
  const facing = movement.engine.facingAfterTurn;
  return movement.command.reverse === true ? OPPOSITE[facing] : facing;
}

// รันผล Virus ที่มีผลทันที (กลุ่ม 3) แล้วคืนสถานะรวม
function runVirus({ robo, obstacles, boardSize, immediate, travel }) {
  const virus = applyObstacleVirus({
    typeId: immediate.typeId,
    robo,
    obstacles,
    boardSize,
    travel,
  });
  return {
    robo: virus.robo,
    obstacles: virus.obstacles,
    crashes: virus.crashes,
    pendingWarp: virus.pendingWarp,
    virus: {
      uid: immediate.uid,
      typeId: immediate.typeId,
      ownerIndex: immediate.ownerIndex,
      ...virus,
    },
  };
}

// เล่น Movement 1 ใบพร้อม Virus (ตามผล playWithVirus)
//  input = { robo, obstacles, boardSize, withVirus }
//    withVirus = ผลของ playWithVirus(...) (ใช้ withVirus.command เดินจริง เมื่อ Movement ไม่ถูกยกเลิก)
//  คืนค่า {
//    robo, obstacles,    สถานะหลังจบทั้ง Movement และ Virus
//    crashes,            จำนวน Crash ที่เพิ่มทั้งหมด (Movement + Virus)
//    pendingWarp,        รอเลือกปลายทาง Hole (จาก Movement หรือจาก Virus) หรือ null
//    movement,           { cancelled, command, engine } (engine = ผลดิบของเอนจินเดิน หรือ null เมื่อถูกยกเลิก)
//    virus,              ผลของ Virus กลุ่ม 3 (ดู applyObstacleVirus + uid/typeId/ownerIndex) หรือ null
//    deferred,           null หรือ { uid, typeId, ownerIndex, travel } เมื่อผลของ Virus ต้องรอการเลือกปลายทาง Hole ของ Movement
//  }
export function resolvePlay({ robo, obstacles, boardSize, withVirus }) {
  let currentRobo = robo;
  let list = obstacles;
  let crashes = 0;
  let pendingWarp = null;
  let movement;

  if (withVirus.movementCancelled) {
    movement = { cancelled: true, command: null, engine: null };
  } else {
    const engine = applyMovementCommand(
      robo,
      withVirus.command,
      boardSize,
      obstacles,
    );
    movement = { cancelled: false, command: withVirus.command, engine };
    currentRobo = engine.robo;
    list = applyDamageUids(obstacles, engine.damageUids);
    crashes += engine.crashed || engine.destroyed ? 1 : 0;
    pendingWarp = engine.pendingWarp;
  }

  let virus = null;
  let deferred = null;
  if (withVirus.immediate) {
    const travel = getTravelDirection(movement, currentRobo);
    if (pendingWarp) {
      deferred = { ...withVirus.immediate, travel };
    } else {
      const ran = runVirus({
        robo: currentRobo,
        obstacles: list,
        boardSize,
        immediate: withVirus.immediate,
        travel,
      });
      currentRobo = ran.robo;
      list = ran.obstacles;
      crashes += ran.crashes;
      pendingWarp = ran.pendingWarp;
      virus = ran.virus;
    }
  }

  return {
    robo: currentRobo,
    obstacles: list,
    crashes,
    pendingWarp,
    movement,
    virus,
    deferred,
  };
}

// ผลของ Virus ที่รอ (deferred) หลังผู้เล่นเลือกปลายทาง Hole เสร็จ (robo/obstacles = สถานะหลังวาร์ปและ Magnet แล้ว)
// คืนค่า { robo, obstacles, crashes, pendingWarp, virus }
export function resolveDeferredVirus({ robo, obstacles, boardSize, deferred }) {
  return runVirus({
    robo,
    obstacles,
    boardSize,
    immediate: deferred,
    travel: deferred.travel,
  });
}
