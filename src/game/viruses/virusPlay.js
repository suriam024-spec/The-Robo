// M4.3 กลุ่ม 2 — Virus WITH "ปิดการทำงาน": โคตรไวรัส / โคตรไวรัส+ / แอนตี้ไวรัส / แอนตี้ไวรัส+ (ฟังก์ชันล้วน ไม่ผูกกับหน้าจอ)
// รวมกับกลุ่ม 1 (ขาหัก / ขาหัก+ / ย้อนรอย / กระโดด ที่อยู่ใน withModifiers.js ซึ่งไม่ถูกแก้) เป็นขั้น "เล่น Movement พร้อม Virus" ขั้นเดียว
//
// กติกา (OWNER ตัดสิน กลุ่ม 2):
//  Q1 โคตรไวรัส: Movement ใบถัดไปที่ถูกเล่น "ใช้ไม่ได้เลย" = ถูกยกเลิกทั้งใบ (ไม่หัน ไม่เดิน) การ์ดใบนั้นยังนับว่าเล่นแล้ว
//  Q2 โคตรไวรัส+: เหมือนโคตรไวรัส และ Virus ที่แนบมากับ Movement ใบถัดไปนั้นก็ใช้ไม่ได้ (ไปกองทิ้งแต่ไม่ทำงาน ไม่เข้าคิว/ไม่ตั้งโล่)
//  Q3 แอนตี้ไวรัส: Virus ใบถัดไปที่ถูกใช้จากนี้ (ของใครก็ได้ ข้ามรอบได้ ไม่หมดอายุจนกว่าจะมี Virus ถูกใช้) ไม่ทำงาน แล้วหมด
//     Virus ที่ใช้ไปแล้วและผลรอในคิวอยู่ ไม่ถูกยกเลิกย้อนหลัง
//  Q4 แอนตี้ไวรัส+: Virus ทุกใบที่ถูกใช้หลังจากนี้จนจบ Turn (ของทุกคน) ไม่ทำงาน ผลที่ค้างอยู่ก่อนหน้าไม่ถูกยกเลิก
//     หมดอายุตอนจบ Turn (ผู้เรียกเรียก endTurnRound ตอนจบรอบเกม — ตัวแทนชั่วคราวจนถึง M5)
//  น็อตหลุด (M5.2): เป็น Virus แนบ 1 ใบเหมือนใบอื่น ผลไม่เกิดกับคนที่แนบ แต่เกิดกับ Movement ใบถัดไปที่ถูกเปิด (ของใครก็ได้) ใบเดียวแล้วหมด
//     = Movement ใบนั้นเปลี่ยนลำดับเป็น Virus → Movement: Virus ที่แนบมากับ Movement ใบนั้นและมีผลทันที (กลุ่ม 3) ทำงาน "ก่อน" เดิน
//     Virus กลุ่มอื่นลำดับไม่มีความหมาย (กลุ่ม 1-2 ตั้งค่าไว้ให้ Movement ใบถัดไปอยู่แล้ว) น็อตหลุดจึงหมดไปโดยไม่เกิดอะไร
//     ถูกกันด้วยแอนตี้ไวรัส / แอนตี้ไวรัส+ / โคตรไวรัส+ ได้เหมือน Virus ทั่วไป (ถ้าถูกกันก็ไม่เข้าคิว)
//  กลุ่ม 3 (ซ่อม/ทำให้ชำรุด Obstacle — obstacleVirus.js): ผลเกิดทันทีหลัง Movement ของผู้ใช้ จึงไม่เข้าคิว/ไม่ตั้งโล่
//     แต่ยังถูกยกเลิกได้เหมือนใบอื่น ถ้าไม่ถูกยกเลิก playWithVirus คืน immediate ให้ผู้เรียกไปสั่งทำงาน (ดู turn/playResolution.js)
//
// ลำดับตอนผู้เล่นเล่น Movement M พร้อม Virus V (หรือไม่แนบ V) — Movement → Virus:
//  1) Virus ที่ค้างในคิวทำงานกับ M: โคตรไวรัส/โคตรไวรัส+ ยกเลิก M ทั้งใบ มิฉะนั้น ขาหัก/ขาหัก+/ย้อนรอย/กระโดด ปรับ M
//  2) V (ถ้ามี) จะถูกยกเลิกถ้ามีแหล่งใดแหล่งหนึ่ง: โคตรไวรัส+ ในคิว / แอนตี้ไวรัส+ ที่ยังมีผล / แอนตี้ไวรัส ที่รออยู่
//     แอนตี้ไวรัส ที่รออยู่ถูกใช้หมดไปกับ V ใบนี้เสมอ (แม้ V ถูกยกเลิกด้วยแหล่งอื่นอยู่แล้ว) / แอนตี้ไวรัส+ ยังคงอยู่จนจบ Turn
//  3) V ที่ไม่ถูกยกเลิกทำงาน: กลุ่ม 1 และ โคตรไวรัส/+ เข้าคิวรอ Movement ใบถัดไป / แอนตี้ไวรัส ตั้งโล่ใบถัดไป / แอนตี้ไวรัส+ ตั้งโล่ทั้ง Turn
//
// สถานะ = { pending: [{ uid, typeId, ownerIndex }], blockNext: { uid, ownerIndex } | null, blockTurn: { uid, ownerIndex } | null }

import { getVirusType } from "../cards/virusCards.js";
import { OBSTACLE_VIRUS_IDS } from "./obstacleVirus.js";
import {
  MOVEMENT_MODIFIER_IDS,
  applyVirusModifiers,
  isMovementModifier,
} from "./withModifiers.js";

// Virus ที่ยกเลิก Movement ใบถัดไป
export const CANCEL_MOVEMENT_IDS = ["mega-virus", "mega-virus-plus"];

// Virus ที่ตั้งโล่กัน Virus
export const SHIELD_IDS = ["anti-virus", "anti-virus-plus"];

// Virus ที่เปลี่ยนลำดับของ Movement ใบถัดไปเป็น Virus → Movement (M5.2)
export const REORDER_IDS = ["loose-bolt"];

// Virus ที่ผลผ่านคิว/โล่ (กลุ่ม 1-2 และน็อตหลุด) — ใช้ในการทดสอบกลุ่ม 1-2
export const ATTACHABLE_VIRUS_IDS = [
  ...MOVEMENT_MODIFIER_IDS,
  ...CANCEL_MOVEMENT_IDS,
  ...SHIELD_IDS,
  ...REORDER_IDS,
];

// Virus ที่มีผลทันทีหลัง Movement (กลุ่ม 3: ซ่อม/ทำให้ชำรุด Obstacle)
export const IMMEDIATE_VIRUS_IDS = OBSTACLE_VIRUS_IDS;

// Virus ทั้งหมดที่แนบกับ Movement ได้แล้ว (กลุ่ม 1-3 และน็อตหลุด) ใบอื่น (Hack ฯลฯ) ยังไม่ทำ
export function isAttachableVirus(typeId) {
  return (
    ATTACHABLE_VIRUS_IDS.includes(typeId) ||
    IMMEDIATE_VIRUS_IDS.includes(typeId)
  );
}

// Virus ที่ผลเข้าคิวรอ Movement ใบถัดไป (ส่วนที่เหลือคือโล่)
function isQueued(typeId) {
  return (
    isMovementModifier(typeId) ||
    CANCEL_MOVEMENT_IDS.includes(typeId) ||
    REORDER_IDS.includes(typeId)
  );
}

const labelOf = (typeId) => getVirusType(typeId)?.label ?? typeId;

export function createVirusState() {
  return { pending: [], blockNext: null, blockTurn: null };
}

// จบ Turn (รอบเกม): แอนตี้ไวรัส+ หมดอายุ ส่วนคิวและแอนตี้ไวรัส (ใบถัดไป) ยังอยู่
export function endTurnRound(state) {
  return { ...state, blockTurn: null };
}

// เล่น Movement 1 คำสั่ง พร้อม (หรือไม่มี) Virus ที่แนบ
//  attached = { uid, typeId } หรือ null (ต้องเป็น Virus ที่ isAttachableVirus ไม่เช่นนั้น throw)
// คืนค่า:
//  {
//    state,              สถานะใหม่ (ไม่แก้ของเดิม)
//    command,            คำสั่งที่ต้องเอาไปเดินจริง (null ถ้า Movement ถูกยกเลิก → ผู้เรียกไม่ต้องเรียกเอนจินเดิน)
//    movementCancelled,  true เมื่อโคตรไวรัส/โคตรไวรัส+ ยกเลิก Movement ใบนี้
//    virusFirst,         true เมื่อมีน็อตหลุดในคิว: Movement ใบนี้ทำตามลำดับ Virus → Movement (มีผลเมื่อ immediate ไม่เป็น null)
//    applied,            Virus ที่ค้างในคิวและทำงานกับ Movement ใบนี้ ตามลำดับคิว:
//                        [{ uid, typeId, label, ownerIndex, changed, effect }]
//                        effect = "modify" (กลุ่ม 1) | "cancel-movement" | "cancel-movement-and-virus" | "overridden" (กลุ่ม 1 ที่ Movement ถูกยกเลิกอยู่แล้ว)
//                               | "reorder" (น็อตหลุด changed = true เมื่อ Virus ที่แนบมีผลทันทีและไม่ถูกยกเลิก คือลำดับเปลี่ยนจริง)
//    virus,              null (ไม่ได้แนบ) หรือ { uid, typeId, label, cancelled, cancelledBy: [{ typeId, label, uid, ownerIndex }] }
//    immediate,          null หรือ { uid, typeId, ownerIndex } เมื่อ Virus กลุ่ม 3 ที่แนบไม่ถูกยกเลิก (ผู้เรียกต้องสั่งให้ทำงานทันทีหลัง Movement)
//  }
export function playWithVirus(state, command, attached, ownerIndex) {
  if (attached && !isAttachableVirus(attached.typeId)) {
    throw new Error(`Virus not supported yet: ${attached.typeId}`);
  }

  // 1) Virus ที่ค้างในคิวทำงานกับ Movement ใบนี้
  const movementCancelled = state.pending.some((item) =>
    CANCEL_MOVEMENT_IDS.includes(item.typeId),
  );
  const virusFirst = state.pending.some((item) =>
    REORDER_IDS.includes(item.typeId),
  );
  let finalCommand = null;
  let applied;
  if (movementCancelled) {
    applied = state.pending.map((item) => ({
      uid: item.uid,
      typeId: item.typeId,
      label: labelOf(item.typeId),
      ownerIndex: item.ownerIndex,
      changed: !isMovementModifier(item.typeId),
      effect: REORDER_IDS.includes(item.typeId)
        ? "reorder"
        : isMovementModifier(item.typeId)
          ? "overridden"
          : item.typeId === "mega-virus-plus"
            ? "cancel-movement-and-virus"
            : "cancel-movement",
    }));
  } else {
    // ไม่มีตัวยกเลิก: ใบกลุ่ม 1 ในคิวปรับคำสั่งตามลำดับ (น็อตหลุดไม่ปรับคำสั่ง ไม่นับ)
    const modifiers = state.pending.filter((item) =>
      isMovementModifier(item.typeId),
    );
    const result = applyVirusModifiers(
      command,
      modifiers.map((item) => item.typeId),
    );
    finalCommand = result.command;
    applied = state.pending.map((item) => {
      if (REORDER_IDS.includes(item.typeId)) {
        return {
          uid: item.uid,
          typeId: item.typeId,
          label: labelOf(item.typeId),
          ownerIndex: item.ownerIndex,
          changed: false,
          effect: "reorder",
        };
      }
      const index = modifiers.indexOf(item);
      return {
        uid: item.uid,
        typeId: item.typeId,
        label: result.applied[index].label,
        ownerIndex: item.ownerIndex,
        changed: result.applied[index].changed,
        effect: "modify",
      };
    });
  }

  // 2) Virus ที่แนบ: ถูกยกเลิกหรือไม่
  let virus = null;
  let blockNext = state.blockNext;
  if (attached) {
    const cancelledBy = [];
    for (const item of state.pending) {
      if (item.typeId === "mega-virus-plus") {
        cancelledBy.push({
          typeId: item.typeId,
          label: labelOf(item.typeId),
          uid: item.uid,
          ownerIndex: item.ownerIndex,
        });
      }
    }
    if (state.blockTurn) {
      cancelledBy.push({
        typeId: "anti-virus-plus",
        label: labelOf("anti-virus-plus"),
        uid: state.blockTurn.uid,
        ownerIndex: state.blockTurn.ownerIndex,
      });
    }
    if (state.blockNext) {
      cancelledBy.push({
        typeId: "anti-virus",
        label: labelOf("anti-virus"),
        uid: state.blockNext.uid,
        ownerIndex: state.blockNext.ownerIndex,
      });
      blockNext = null; // Virus ใบถัดไปมาถึงแล้ว โล่ใบนี้หมดไป
    }
    virus = {
      uid: attached.uid,
      typeId: attached.typeId,
      label: labelOf(attached.typeId),
      cancelled: cancelledBy.length > 0,
      cancelledBy,
    };
  }

  // 3) Virus ที่ไม่ถูกยกเลิกทำงาน (เข้าคิว / ตั้งโล่)
  let pending = [];
  let blockTurn = state.blockTurn;
  let immediate = null;
  if (virus && !virus.cancelled) {
    const entry = { uid: virus.uid, typeId: virus.typeId, ownerIndex };
    if (IMMEDIATE_VIRUS_IDS.includes(virus.typeId)) {
      immediate = entry;
    } else if (isQueued(virus.typeId)) {
      pending = [entry];
    } else if (virus.typeId === "anti-virus") {
      blockNext = { uid: virus.uid, ownerIndex };
    } else {
      blockTurn = { uid: virus.uid, ownerIndex };
    }
  }

  // น็อตหลุด: ลำดับเปลี่ยนจริงก็ต่อเมื่อมี Virus ที่ทำงานทันทีให้ทำก่อน Movement
  if (virusFirst && immediate) {
    for (const item of applied)
      if (item.effect === "reorder") item.changed = true;
  }

  return {
    state: { pending, blockNext, blockTurn },
    command: finalCommand,
    movementCancelled,
    virusFirst,
    applied,
    virus,
    immediate,
  };
}
