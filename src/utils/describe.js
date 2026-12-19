// ข้อความอธิบายสำหรับแสดงบนหน้าจอ (ฟังก์ชันล้วน ไม่ผูกกับ React)

import { DIRECTIONS } from "../data/constants.js";
import { getObstacleType } from "../game/obstacles/obstacles.js";

export function getDirectionInfo(facing) {
  return DIRECTIONS.find((item) => item.id === facing);
}

// อธิบายคำสั่งเคลื่อนที่เป็นภาษาไทย เช่น "หันซ้าย + เดิน 1 ช่อง"
// คำสั่งที่ถูก Virus ปรับ (M4.3) อาจมี reverse (ถอยหลัง) / jump (กระโดด) เช่น "หันขวา + ถอยหลัง 1 ช่อง"
export function describeCommand(command) {
  const turnText = {
    NONE: "",
    LEFT: "หันซ้าย",
    RIGHT: "หันขวา",
    AROUND: "กลับหลังหัน",
  }[command.turn];
  let stepText = "";
  if (command.steps > 0) {
    if (command.jump) {
      stepText = `${command.reverse ? "ถอยหลังแบบกระโดด" : "กระโดด"} ${command.steps} ครั้ง (ข้ามทีละช่อง)`;
    } else {
      stepText = `${command.reverse ? "ถอยหลัง" : "เดิน"} ${command.steps} ช่อง`;
    }
  }
  return [turnText, stepText].filter(Boolean).join(" + ");
}

// พิกัดแบบอ่านง่าย (นับจาก 1) เช่น "แถว 5 · คอลัมน์ 7"
export function describeCell(row, col) {
  return `แถว ${row + 1} · คอลัมน์ ${col + 1}`;
}

// สรุปผลการเคลื่อนที่ครั้งล่าสุดเป็นข้อความ
// ถ้ามี Oil ทำงานระหว่างทาง (extraSteps > 0) จะต่อท้ายว่าเดินเพิ่มกี่ช่อง และ Oil ชำรุดกี่อัน
// ถ้ามี Spring ทำงาน (bounces) จะต่อท้ายว่า Spring กี่อัน ถอย/ดีด Robo รวมกี่ช่อง และ Spring ชำรุดกี่อัน
// M4.4c: ถ้า Crash (lastMove.roundForcedEnd) จะต่อท้ายว่ารอบนี้จบทันที ผู้เล่นที่เหลือข้ามตา
// M4.4b: ถ้า Robo หยุดบน Shuffler / Blue Screen / Support / Reset (lastMove.cardReport) จะต่อท้ายสั้น ๆ ว่าเกิดอะไรกับมือทุกคน (บอกแค่จำนวน ไม่บอกชื่อการ์ด)
// M4.4a: บัพ Booster — ถ้าใบนี้ใช้บัพที่ติดอยู่ (boostApplied) / หยุดบน Booster ได้บัพ (boosters, boostGained) / Crash ล้างบัพ (boostCleared)
//   จะต่อท้ายพร้อมบัพที่ติดอยู่ตอนนี้ (boostTotal) บัพไม่ทำให้เดินทันที แต่บวกเข้า Movement ใบถัดไปจนจบเทิร์น
// ถ้ามี Magnet ทำงาน (magnetEvents) จะต่อท้ายว่าดึง Robo จากไหนไปไหน / หักล้างกัน / Robo หยุดบนช่อง Magnet และ Magnet ชำรุดกี่อัน
// ถ้า Movement นี้ถูก Virus ปรับ (lastMove.viruses) จะขึ้นต้นด้วยบอกว่า Virus อะไรทำงาน และปรับเป็นอะไร (M4.3)
// ถ้า Movement ถูกยกเลิกทั้งใบ (lastMove.cancelled — โคตรไวรัส/โคตรไวรัส+) จะบอกว่าไม่ได้ใช้งานและ Robo อยู่ที่เดิม
// M5.2 น็อตหลุด: Virus ในคิวที่ effect = "reorder" บอกว่าลำดับเปลี่ยนเป็น Virus → Movement (ลำดับเปลี่ยนจริงเมื่อ changed) ถ้าเปลี่ยนจริง
//   ผลของ Virus ที่ทำงานทันทีจะถูกเล่าก่อนผลการเดิน / ถ้า Virus ทำให้ต้องเลือก Hole ก่อน Movement (movementDeferred) จะบอกว่า Movement ยังไม่เดิน
// ถ้า Virus ที่ผู้เล่นแนบถูกยกเลิก (lastMove.attached) จะต่อท้ายว่าถูกอะไรยกเลิก
// M4.3 กลุ่ม 3: ถ้ามีผล Virus ซ่อม/ทำให้ชำรุด Obstacle (lastMove.virusResult) จะต่อท้ายว่า Obstacle ตัวไหนเปลี่ยนตัวนับจากเท่าไรเป็นเท่าไร และผลที่ทำงานทันที
//   ถ้าผลของ Virus ยังรอการเลือกปลายทาง Hole (lastMove.virusDeferred) จะบอกว่า Virus ใบไหนรออยู่
export function describeLastMove(lastMove) {
  if (!lastMove) return "ยังไม่ได้สั่งเคลื่อนที่";
  const oilText =
    lastMove.extraSteps > 0
      ? ` · ก้าวเข้า Oil ทำให้เดินเพิ่ม ${lastMove.extraSteps} ช่อง (Oil ชำรุด ${lastMove.extraSteps} อัน)`
      : "";
  const springCount = lastMove.bounces?.length ?? 0;
  const springText =
    springCount > 0
      ? ` · Spring ทำงาน ${springCount} อัน ถอย/ดีด Robo รวม ${lastMove.retreatSteps} ช่อง (Spring ชำรุด ${springCount} อัน)`
      : "";
  // น็อตหลุดที่ทำให้ลำดับเปลี่ยนจริง: เล่าผลของ Virus ก่อนผลการเดิน
  const virusFirst = (lastMove.viruses ?? []).some(
    (item) => item.effect === "reorder" && item.changed,
  );
  const virusFirstText = virusFirst
    ? `${describeObstacleVirus(lastMove).replace(/^ · /, "")} · `
    : "";
  return (
    describeViruses(lastMove) +
    virusFirstText +
    describeOutcome(lastMove) +
    oilText +
    springText +
    describeBoost(lastMove) +
    describeMagnet(lastMove.magnetEvents) +
    (virusFirst ? "" : describeObstacleVirus(lastMove)) +
    describeBoostTotal(lastMove) +
    describeCardReport(lastMove) +
    describeForcedEnd(lastMove) +
    describeAttachedCancelled(lastMove)
  );
}

// Booster / Booster+ ที่ทำงาน (M4.4a): fields = { boostSteps, boosters: [typeId ตามลำดับที่ทำงาน] } คืนข้อความขึ้นต้นด้วย " · " หรือค่าว่าง
function boostPart(fields) {
  const count = fields.boosters?.length ?? 0;
  if (count === 0) return "";
  return `หยุดบน Booster ได้บัพ +${fields.boostGained} ก้าว (Booster ชำรุด ${count} อัน)`;
}

function describeBoost(lastMove) {
  const parts = [];
  if (lastMove.boostApplied > 0) {
    parts.push(
      `บัพ Booster +${lastMove.boostApplied} ก้าวถูกบวกเข้าการ์ดใบนี้`,
    );
  }
  const gained = boostPart(lastMove);
  if (gained) parts.push(gained);
  return parts.length > 0 ? ` · ${parts.join(" · ")}` : "";
}

// Crash บังคับจบรอบ (M4.4c)
function describeForcedEnd(lastMove) {
  return lastMove.roundForcedEnd
    ? " · Crash! รอบนี้จบทันที ผู้เล่นที่เหลือข้ามตา (กด จบรอบ เพื่อไปรอบถัดไป)"
    : "";
}

// ผลของ Obstacle ที่ผูกการ์ด (M4.4b) ตามลำดับที่เกิด — บอกแค่จำนวน ไม่บอกว่าการ์ดใบไหน (มือยังเป็นความลับ)
function describeCardReport(lastMove) {
  const reports = lastMove.cardReport ?? [];
  const parts = reports.map((item) => {
    if (item.event === "shuffle") {
      return "The Shuffler ทำงาน: ทุกคนคืนการ์ดเดินเข้ากองแล้วสับ จั่วกลับเท่าเดิม";
    }
    if (item.event === "blue-screen") {
      return `The Blue Screen ทำงาน: ทุกคนทิ้งการ์ดเดินคนละ 1 ใบ (ทิ้งรวม ${item.discarded} ใบ)`;
    }
    if (item.event === "support") {
      return `The Support ทำงาน: ทุกคนจั่วการ์ดเดินเพิ่ม 1 ใบ (จั่วรวม ${item.drawn} ใบ)`;
    }
    if (item.event === "protect") {
      return "The Protect ทำงาน: ในขั้นแลกการ์ดปลายรอบ ทุกคนเก็บการ์ดเดินจากมือไว้ได้เพิ่ม 1 ใบ (ใบที่เก็บไม่ถูกส่งต่อ)";
    }
    return `The Reset ทำงาน: Robo กลับ Starting Point (ไม่นับ Crash) ทุกคนเติมการ์ดเดินถึง 4 ใบ (จั่วรวม ${item.movementDrawn} ใบ) และ Virus ถึง 2 ใบ (จั่วรวม ${item.virusDrawn} ใบ)`;
  });
  return parts.length > 0 ? ` · ${parts.join(" · ")}` : "";
}

// บัพที่ติดอยู่หลังจบทุกอย่างของใบนี้ (รวมผล Virus ที่ทำงานทันที) หรือ Crash ล้างบัพ
function describeBoostTotal(lastMove) {
  if (lastMove.boostCleared) return " · Crash ทำให้บัพ Booster หายทั้งหมด";
  if (lastMove.boostTotal > 0) {
    return ` · บัพ Booster ที่ติดอยู่ตอนนี้ +${lastMove.boostTotal} ก้าว (หมดเมื่อจบเทิร์น)`;
  }
  return "";
}

// ผลของ Virus กลุ่มปรับการเดิน/ปิดการทำงานต่อ Movement ใบนี้ (ว่างเมื่อไม่มี Virus ทำงาน)
const VIRUS_EFFECT_TEXT = {
  "broken-leg": "ลดระยะเดิน 1 ช่อง",
  "broken-leg-plus": "ลดระยะเดิน 2 ช่อง",
  backtrack: "เปลี่ยนเป็นผลตรงข้าม",
  jump: "เดินแบบเว้นช่อง",
  "mega-virus": "ยกเลิก Movement นี้",
  "mega-virus-plus": "ยกเลิก Movement นี้และ Virus ที่แนบ",
};

function describeViruses(lastMove) {
  const viruses = lastMove.viruses ?? [];
  if (viruses.length === 0) return "";

  const items = viruses.map((virus) => {
    if (virus.effect === "reorder") {
      const note = virus.changed
        ? "ลำดับเปลี่ยนเป็น Virus → Movement: Virus ที่แนบมากับใบนี้ทำงานก่อนเดิน"
        : "ไม่มีผลกับใบนี้ (ไม่มี Virus ที่มีผลทันทีให้ทำก่อนเดิน)";
      return `${virus.label} (จาก ${virus.ownerName}) ${note}`;
    }
    let effect = virus.changed
      ? (VIRUS_EFFECT_TEXT[virus.typeId] ?? "ทำงาน")
      : "ไม่มีผล";
    if (virus.effect === "overridden")
      effect = "ไม่มีผล (Movement ถูกยกเลิกอยู่แล้ว)";
    return `${virus.label} (จาก ${virus.ownerName}) ${effect}`;
  });
  if (lastMove.cancelled) {
    return `Virus ที่ทำงานกับ Movement นี้: ${items.join(" · ")} → Movement ถูกยกเลิก (ไม่หันและไม่เดิน) · `;
  }
  if (viruses.every((virus) => virus.effect === "reorder")) {
    // มีแต่น็อตหลุด: ไม่ได้ปรับคำสั่งเดิน จึงไม่ต้องบอกว่าปรับเป็นอะไร
    return `Virus ที่ทำงานกับ Movement นี้: ${items.join(" · ")} · `;
  }
  const finalText =
    describeCommand({
      turn: lastMove.turn,
      steps: lastMove.steps,
      reverse: lastMove.reversed,
      jump: lastMove.jumped,
    }) || "ไม่หันและไม่เดิน";
  return `Virus ที่ทำงานกับ Movement นี้: ${items.join(" · ")} → ปรับเป็น ${finalText} · `;
}

// ผลของ Virus กลุ่ม 3 (ซ่อม / ทำให้ชำรุด Obstacle) — ว่างเมื่อไม่มี Virus กลุ่มนี้ทำงาน
function describeObstacleVirus(lastMove) {
  const deferred = lastMove.virusDeferred;
  if (deferred) {
    return ` · Virus ${deferred.label} (จาก ${deferred.ownerName}) รอทำงานหลังเลือกปลายทาง Hole`;
  }
  const virus = lastMove.virusResult;
  if (!virus) return "";

  const head = `Virus ${virus.label} (จาก ${virus.ownerName})`;
  const typeName = (typeId) => getObstacleType(typeId)?.label ?? typeId;
  let body;
  if (virus.targets.length === 0) {
    body = "ไม่มี Obstacle ที่เป็นเป้าหมาย ไม่เกิดอะไร";
  } else if (virus.changes.length === 0) {
    body = `เป้าหมาย ${virus.targets.length} อัน แต่ตัวนับชำรุดไม่เปลี่ยน`;
  } else {
    body = virus.changes
      .map((change) => {
        const verb = change.kind === "repair" ? "ซ่อม" : "ทำให้ชำรุด";
        return `${verb} ${typeName(change.typeId)} ที่ ${describeCell(change.row, change.col)} (ตัวนับชำรุด ${change.before} → ${change.after})`;
      })
      .join(" · ");
  }
  return ` · ${head}: ${body}${describeVirusEffect(virus.effect)}`;
}

// ผลที่ทำงานทันทีของ Virus ซ่อม (ซ่อมได้ใช่ไหม? = เหมือน Robo เพิ่งก้าวลงช่อง / ซ่อมทำไมเนี่ย!! = Magnet ที่ซ่อมแล้วทำงาน)
function describeVirusEffect(effect) {
  if (!effect) return "";
  const parts = [];
  if (effect.crashed) {
    parts.push("Robo ตกแมพ! Crash +1 · Robo กลับ Starting Point");
  } else if (effect.destroyed) {
    const typeName = getObstacleType("destroyer")?.label ?? "Destroyer";
    parts.push(
      `Robo ก้าวเข้า ${typeName} แล้วพัง! Crash +1 · Robo กลับ Starting Point · ${typeName} ชำรุด`,
    );
  } else if (effect.returnedToStart) {
    parts.push(
      "Robo ก้าวเข้า Hole แต่ไม่มีปลายทางที่ใช้ได้ · Robo กลับ Starting Point (ไม่นับ Crash) · Hole ชำรุด",
    );
  } else if (effect.stoppedBy) {
    const typeName =
      getObstacleType(effect.stoppedBy)?.label ?? effect.stoppedBy;
    parts.push(
      `Robo ก้าวเข้า ${typeName} แล้วหยุดบนช่องนั้น · ${typeName} ชำรุด`,
    );
  } else if (effect.pendingWarp) {
    parts.push("Robo ก้าวเข้า Hole · หยุดเดิน · เลือกปลายทางการวาร์ปด้านบน");
  } else if (effect.warp) {
    parts.push(
      `Robo ก้าวเข้า Hole แล้ววาร์ปจาก ${describeCell(effect.warp.fromRow, effect.warp.fromCol)} ไป ${describeCell(effect.warp.toRow, effect.warp.toCol)} · Hole ปลายทางชำรุด`,
    );
  }
  if (effect.extraSteps > 0) {
    parts.push(
      `ก้าวเข้า Oil ทำให้เดินเพิ่ม ${effect.extraSteps} ช่อง (Oil ชำรุด ${effect.extraSteps} อัน)`,
    );
  }
  const springCount = effect.bounces?.length ?? 0;
  const boostText = boostPart(effect);
  if (boostText) parts.push(boostText);
  if (springCount > 0) {
    parts.push(
      `Spring ทำงาน ${springCount} อัน ถอย/ดีด Robo รวม ${effect.retreatSteps} ช่อง (Spring ชำรุด ${springCount} อัน)`,
    );
  }
  const magnetText = describeMagnet(effect.magnetEvents).replace(/^ · /, "");
  if (magnetText) parts.push(magnetText);
  for (const item of effect.cardEvents ?? []) {
    parts.push(
      `${getObstacleType(item.typeId)?.label ?? item.typeId} ทำงาน (ผลต่อการ์ดดูต่อท้าย)`,
    );
  }
  if (parts.length === 0) return " → ไม่มีผลที่ทำงานทันทีเพิ่ม";
  return ` → ผลที่ทำงานทันที: ${parts.join(" · ")}`;
}

// Virus ที่ผู้เล่นแนบกับ Movement นี้ถูกยกเลิก (แอนตี้ไวรัส / แอนตี้ไวรัส+ / โคตรไวรัส+) — ว่างเมื่อไม่ถูกยกเลิก
function describeAttachedCancelled(lastMove) {
  const attached = lastMove.attached;
  if (!attached) return "";
  const sources = attached.cancelledBy
    .map((item) => `${item.label} (จาก ${item.ownerName})`)
    .join(", ");
  return ` · Virus ที่แนบ ${attached.label} ถูกยกเลิกโดย ${sources} → ไม่ทำงาน`;
}

// คำบอกการเคลื่อนที่ตามโหมดของ Movement นี้ (M4.3):
//   done = true → "เดินได้ N ช่อง" / "ถอยหลังได้ N ช่อง" / "กระโดดได้ N ครั้ง" / "ถอยหลังแบบกระโดดได้ N ครั้ง"
//   done = false → ตัดคำว่า "ได้" ออก เช่น "เดิน N ช่อง"
function describeMotion(lastMove, done) {
  const count = lastMove.stepsTaken;
  const suffix = done ? "ได้" : "";
  if (lastMove.jumped) {
    return `${lastMove.reversed ? "ถอยหลังแบบกระโดด" : "กระโดด"}${suffix} ${count} ครั้ง`;
  }
  return `${lastMove.reversed ? "ถอยหลัง" : "เดิน"}${suffix} ${count} ช่อง`;
}

// ข้อความของ The Magnet (ขั้นหลังเดินจบ) ตามลำดับที่เกิดขึ้น
// event: { uid, effect: "pull" | "cancel", reason: "aura" | "on-cell" | "tie", fromRow, fromCol, toRow, toCol }
function describeMagnet(events) {
  if (!events || events.length === 0) return "";

  const parts = [];
  let index = 0;
  while (index < events.length) {
    const event = events[index];
    if (event.effect === "pull") {
      parts.push(
        `Magnet ดึง Robo จาก ${describeCell(event.fromRow, event.fromCol)} ไป ${describeCell(event.toRow, event.toCol)}`,
      );
      index += 1;
    } else if (event.reason === "tie") {
      let count = 0;
      while (index < events.length && events[index].reason === "tie") {
        count += 1;
        index += 1;
      }
      parts.push(
        `Robo อยู่ในระยะ Magnet ${count} อันพร้อมกัน จึงอยู่กับที่ที่ ${describeCell(event.fromRow, event.fromCol)}`,
      );
    } else {
      parts.push(
        `Robo อยู่บนช่อง Magnet ที่ ${describeCell(event.fromRow, event.fromCol)} Magnet ทำงานแต่ไม่ดึง`,
      );
      index += 1;
    }
  }

  return ` · ${parts.join(" · ")} (Magnet ชำรุด ${events.length} อัน)`;
}

// ข้อความตามผลที่ทำให้การเดินจบ (ไม่รวมส่วนของ Oil)
function describeOutcome(lastMove) {
  const facingText = getDirectionInfo(lastMove.facingAfterTurn).label;
  if (lastMove.movementDeferred) {
    return `${lastMove.label}: ยังไม่เดิน · รอเลือกปลายทาง Hole ของ Virus ที่ทำงานก่อน แล้ว Movement จึงจะเดินต่อ`;
  }
  if (lastMove.cancelled) {
    return `${lastMove.label}: ใช้ไม่ได้ (ถูกยกเลิก) · Robo อยู่ที่เดิม ยังหันไปทาง${facingText}`;
  }
  if (lastMove.crashed) {
    return `${lastMove.label}: ${describeMotion(lastMove, true)} แล้วตกแมพ! Crash +1 · Robo กลับ Starting Point โดยหันไปทาง${facingText}`;
  }
  if (lastMove.destroyed) {
    const typeName = getObstacleType("destroyer")?.label ?? "Destroyer";
    return `${lastMove.label}: ก้าวเข้า ${typeName} · ${describeMotion(lastMove, true)} แล้ว Robo พัง! Crash +1 · Robo กลับ Starting Point โดยหันไปทาง${facingText} · ${typeName} ชำรุด`;
  }
  if (lastMove.blocked) {
    const jumpWallText = lastMove.jumped
      ? " (ช่องที่จะลงเป็น Wall จึงหยุดที่ช่องที่ข้าม)"
      : "";
    return `${lastMove.label}: ชน Wall · ${describeMotion(lastMove, true)} แล้วหยุด${jumpWallText} · หันไปทาง${facingText}`;
  }
  if (lastMove.returnedToStart) {
    return `${lastMove.label}: ก้าวเข้า Hole แต่ไม่มีปลายทางที่ใช้ได้ · Robo กลับ Starting Point (ไม่นับ Crash) · Hole ที่ก้าวเข้าชำรุด · หันไปทาง${facingText}`;
  }
  if (lastMove.stoppedBy) {
    const typeName =
      getObstacleType(lastMove.stoppedBy)?.label ?? lastMove.stoppedBy;
    return `${lastMove.label}: ก้าวเข้า ${typeName} · ${describeMotion(lastMove, true)} แล้วหยุดบนช่องนั้น · ${typeName} ชำรุด · หันไปทาง${facingText}`;
  }
  if (lastMove.pendingWarp) {
    return `${lastMove.label}: ก้าวเข้า Hole · หยุดเดิน · เลือกปลายทางการวาร์ปด้านบน`;
  }
  if (lastMove.warp) {
    return `${lastMove.label}: ก้าวเข้า Hole แล้ววาร์ปจาก ${describeCell(lastMove.warp.fromRow, lastMove.warp.fromCol)} ไป ${describeCell(lastMove.warp.toRow, lastMove.warp.toCol)} · หยุดเดิน · Hole ปลายทางชำรุด · หันไปทาง${facingText}`;
  }
  if (lastMove.steps === 0) {
    if (lastMove.turn === "NONE") {
      return `${lastMove.label}: ไม่ได้เคลื่อนที่ (ระยะเดินเหลือ 0) · ยังหันไปทาง${facingText}`;
    }
    return `${lastMove.label}: หันไปทาง${facingText}`;
  }
  return `${lastMove.label}: หันไปทาง${facingText} แล้ว${describeMotion(lastMove, false)}`;
}
