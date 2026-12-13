// M4.3 กลุ่ม 3 — ขั้น "เล่น Movement พร้อม Virus" ครบทั้งสาย (ฟังก์ชันล้วน ไม่ผูกกับหน้าจอ):
//   Movement (เอนจินเดิน หรือถูกยกเลิก) → Virus ที่ไม่ถูกยกเลิกและมีผลทันที (กลุ่ม 3) ทำงานที่ตำแหน่งสุดท้ายของ Robo
// ใช้ผลของ playWithVirus (virusPlay.js) ที่ตัดสินแล้วว่า Movement ถูกยกเลิกหรือไม่ และ Virus ที่แนบถูกยกเลิกหรือไม่
//
// ถ้า Movement จบด้วย Hole ที่ต้องเลือกปลายทาง (pendingWarp) ผลของ Virus จะ "รอ" (deferred) จนผู้เล่นเลือกปลายทางเสร็จ
// แล้วผู้เรียกเรียก resolveDeferredVirus ด้วย Robo/Obstacle หลังวาร์ป (Movement → Virus ตามลำดับ)
//
// M4.4a — บัพของ The Booster / Booster+ (OWNER ตัดสินแล้ว):
//   Robo หยุดบน Booster → ได้บัพ +1 / +2 ก้าว (resolvePlay รายงานใน boostGained รวมของ Movement และ Virus ที่ทำงานทันที)
//   บัพบวกเข้าจำนวนก้าวของ Movement ทุกใบที่เล่นต่อจากนั้น (withBoostBuff) ก่อนที่ Virus จะปรับ (เช่น ขาหักลดทีหลัง)
//   บัพอยู่จนจบเทิร์น (ผู้เล่นคนสุดท้ายของรอบกดจบตา) หรือจน Robo Crash (nextBoostBuff) ไม่ถูกใช้หมดไปกับใบเดียว
//   Movement ที่ถูกโคตรไวรัสยกเลิกก็ไม่ทำให้บัพหาย
//
// M5.2 — น็อตหลุด: ถ้า withVirus.virusFirst และมี Virus ที่ทำงานทันที (กลุ่ม 3) ให้ทำ Virus → Movement
//   Virus ทำงานที่ตำแหน่งของ Robo ก่อนเดิน (travel = ทิศที่ Robo หันอยู่ตอนนี้) แล้ว Movement เดินต่อจากตำแหน่งหลัง Virus
//   ถ้าผลของ Virus ทำให้ Crash ส่วน Movement ยังทำต่อจากตำแหน่งใหม่ (เหมือนเดิมที่ Movement Crash แล้ว Virus ยังทำงาน)
//   บัพ Booster ที่ Virus เพิ่งทำให้ได้ (เช่น ซ่อม Booster ใต้ Robo) บวกเข้าก้าวของ Movement ใบเดียวกันนี้ด้วย เพราะ Movement เดินหลังจากได้บัพ (ถ้า Virus ทำให้ Crash บัพถูกล้าง ไม่บวก)
//   ถ้า Virus ทำให้ต้องเลือกปลายทาง Hole: Movement รอ (deferredMovement) จนเลือกเสร็จ (chooseWarpAction เรียก runMovement ต่อ)
//   คืนค่า pendingWarpSource = "virus" | "movement" | null บอกว่า pendingWarp มาจากส่วนไหน
//
// M4.4b — เหตุการณ์การ์ดของ Shuffler / Blue Screen / Support / Reset: resolvePlay รายงานรวมใน cardEvents (Movement ตามด้วย Virus ที่ทำงานทันที)
//   ผู้เรียกนำไปใช้กับกองการ์ดด้วย applyCardEvents (game/turn/cardEffects.js) หลังเล่นการ์ดใบนี้เสร็จ

import { applyMovementCommand } from "../movement/movement.js";
import { damageObstacle, getDamageDuration } from "../obstacles/obstacles.js";
import { applyObstacleVirus } from "../viruses/obstacleVirus.js";

const OPPOSITE = { UP: "DOWN", DOWN: "UP", LEFT: "RIGHT", RIGHT: "LEFT" };

// บวกบัพเข้าจำนวนก้าวของคำสั่งเดิน (ใช้กับ Movement ทุกใบรวมการ์ดหันที่ปกติเดิน 0 ก้าว) ไม่แก้คำสั่งเดิม
// เรียกก่อน playWithVirus เพื่อให้ Virus (เช่น ขาหัก) ปรับจำนวนก้าวหลังจากบวกบัพแล้ว
export function withBoostBuff(command, buff) {
  if (!(buff > 0)) return command;
  return { ...command, steps: command.steps + buff };
}

// บัพหลังเล่น Movement 1 ใบ: Crash (ตกแมพ/พัง/Crash จาก Virus) ล้างบัพทั้งหมด (รวมบัพที่เพิ่งได้ในใบนี้) ไม่เช่นนั้นบวกบัพที่ได้ใหม่
// (ล้างตอนจบเทิร์นทำที่ผู้เรียก: ตั้งเป็น 0)
export function nextBoostBuff({ buff, gained, crashes }) {
  if (crashes > 0) return 0;
  return buff + gained;
}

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

// เดิน Movement 1 คำสั่งจาก robo ที่ให้มา แล้วคืนสถานะรวม (ใช้ทั้งในเส้นทางปกติและตอนรอ Hole ของน็อตหลุด)
export function runMovement({ robo, obstacles, boardSize, command }) {
  const engine = applyMovementCommand(robo, command, boardSize, obstacles);
  return {
    engine,
    robo: engine.robo,
    obstacles: applyDamageUids(obstacles, engine.damageUids),
    crashes: engine.crashed || engine.destroyed ? 1 : 0,
    boostGained: engine.boostGained,
    cardEvents: [...engine.cardEvents],
    pendingWarp: engine.pendingWarp,
  };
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
    boostGained: virus.immediate?.engine?.boostGained ?? 0,
    cardEvents: virus.immediate?.engine?.cardEvents ?? [],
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
//    boostGained,        บัพ Booster ที่ได้ในใบนี้ทั้งหมด (Movement + Virus ที่ทำงานทันที) ดู nextBoostBuff
//    cardEvents,         เหตุการณ์การ์ดทั้งหมดในใบนี้ [{ uid, typeId, event }] ตามลำดับเกิด (Movement ก่อน Virus) ดู applyCardEvents
//    pendingWarp,        รอเลือกปลายทาง Hole (จาก Movement หรือจาก Virus) หรือ null
//    movement,           { cancelled, command, engine } (engine = ผลดิบของเอนจินเดิน หรือ null เมื่อถูกยกเลิก)
//    virus,              ผลของ Virus กลุ่ม 3 (ดู applyObstacleVirus + uid/typeId/ownerIndex) หรือ null
//    deferred,           null หรือ { uid, typeId, ownerIndex, travel } เมื่อผลของ Virus ต้องรอการเลือกปลายทาง Hole ของ Movement
//  }
export function resolvePlay({ robo, obstacles, boardSize, withVirus }) {
  if (withVirus.virusFirst && withVirus.immediate) {
    return resolveVirusFirst({ robo, obstacles, boardSize, withVirus });
  }
  let currentRobo = robo;
  let list = obstacles;
  let crashes = 0;
  let boostGained = 0;
  const cardEvents = [];
  let pendingWarp = null;
  let movement;

  if (withVirus.movementCancelled) {
    movement = { cancelled: true, command: null, engine: null };
  } else {
    const ran = runMovement({
      robo,
      obstacles,
      boardSize,
      command: withVirus.command,
    });
    movement = {
      cancelled: false,
      command: withVirus.command,
      engine: ran.engine,
    };
    currentRobo = ran.robo;
    list = ran.obstacles;
    crashes += ran.crashes;
    boostGained += ran.boostGained;
    cardEvents.push(...ran.cardEvents);
    pendingWarp = ran.pendingWarp;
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
      boostGained += ran.boostGained;
      cardEvents.push(...ran.cardEvents);
      pendingWarp = ran.pendingWarp;
      virus = ran.virus;
    }
  }

  return {
    robo: currentRobo,
    obstacles: list,
    crashes,
    boostGained,
    cardEvents,
    pendingWarp,
    pendingWarpSource: pendingWarp ? (virus ? "virus" : "movement") : null,
    movement,
    virus,
    deferred,
    deferredMovement: null,
  };
}

// น็อตหลุด: Virus → Movement (ดูหัวไฟล์ M5.2)
function resolveVirusFirst({ robo, obstacles, boardSize, withVirus }) {
  const ranVirus = runVirus({
    robo,
    obstacles,
    boardSize,
    immediate: withVirus.immediate,
    travel: robo.facing,
  });
  let currentRobo = ranVirus.robo;
  let list = ranVirus.obstacles;
  let crashes = ranVirus.crashes;
  let boostGained = ranVirus.boostGained;
  const cardEvents = [...ranVirus.cardEvents];
  let pendingWarp = ranVirus.pendingWarp;
  let pendingWarpSource = pendingWarp ? "virus" : null;
  let movement;
  let deferredMovement = null;
  // บัพที่ได้จาก Virus ก่อนเดิน (ถ้าไม่ Crash) บวกเข้า Movement ใบนี้
  const command =
    !withVirus.movementCancelled && ranVirus.crashes === 0
      ? withBoostBuff(withVirus.command, ranVirus.boostGained)
      : withVirus.command;

  if (withVirus.movementCancelled) {
    movement = { cancelled: true, command: null, engine: null };
  } else if (pendingWarp) {
    // ต้องเลือกปลายทาง Hole ของ Virus ก่อน Movement จึงรอ
    movement = { cancelled: false, command, engine: null, deferred: true };
    deferredMovement = { command };
  } else {
    const ran = runMovement({
      robo: currentRobo,
      obstacles: list,
      boardSize,
      command,
    });
    movement = { cancelled: false, command, engine: ran.engine };
    currentRobo = ran.robo;
    list = ran.obstacles;
    crashes += ran.crashes;
    boostGained += ran.boostGained;
    cardEvents.push(...ran.cardEvents);
    pendingWarp = ran.pendingWarp;
    pendingWarpSource = pendingWarp ? "movement" : null;
  }

  return {
    robo: currentRobo,
    obstacles: list,
    crashes,
    boostGained,
    cardEvents,
    pendingWarp,
    pendingWarpSource,
    movement,
    virus: ranVirus.virus,
    deferred: null,
    deferredMovement,
  };
}

// ผลของ Virus ที่รอ (deferred) หลังผู้เล่นเลือกปลายทาง Hole เสร็จ (robo/obstacles = สถานะหลังวาร์ปและ Magnet แล้ว)
// คืนค่า { robo, obstacles, crashes, boostGained, cardEvents, pendingWarp, virus }
export function resolveDeferredVirus({ robo, obstacles, boardSize, deferred }) {
  return runVirus({
    robo,
    obstacles,
    boardSize,
    immediate: deferred,
    travel: deferred.travel,
  });
}
