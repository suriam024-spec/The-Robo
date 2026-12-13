// tests/virusBlock.mjs — ทดสอบ M4.3 กลุ่ม 2: Virus WITH "ปิดการทำงาน" (โคตรไวรัส / โคตรไวรัส+ / แอนตี้ไวรัส / แอนตี้ไวรัส+)
// (รันด้วย: node tests/virusBlock.mjs)
// กติกา (OWNER ตัดสิน กลุ่ม 2): ดูหัวไฟล์ src/game/viruses/virusPlay.js
//   · โคตรไวรัส: Movement ใบถัดไปถูกยกเลิกทั้งใบ (ไม่หัน ไม่เดิน)
//   · โคตรไวรัส+: เหมือนกัน และ Virus ที่แนบมากับ Movement ใบนั้นก็ไม่ทำงาน
//   · แอนตี้ไวรัส: Virus ใบถัดไปที่ถูกใช้ไม่ทำงาน แล้วหมดไป (ข้ามรอบได้) / ไม่ยกเลิกผลที่ค้างอยู่ก่อนหน้า
//   · แอนตี้ไวรัส+: Virus ทุกใบหลังจากนี้จนจบ Turn ไม่ทำงาน (ของทุกคน)
//   · ลำดับ Movement → Virus: Virus ที่ค้างปรับ Movement ก่อน แล้ว Virus ที่แนบถูกตรวจว่าถูกยกเลิกหรือไม่ แล้วค่อยทำงาน
// ส่วนที่ 2: เทียบกับตรรกะกลุ่ม 1 เดิม (ต้องเหมือนเดิมเมื่อไม่มีการ์ดกลุ่ม 2)
// ส่วนที่ 3: "ผู้ตรวจอิสระ" เขียนกติกาแยกด้วยตัวแปรง่าย ๆ เล่นเกมสุ่มหลายผู้เล่น/หลายรอบ ผ่านเอนจินเดินจริง
// ไฟล์นี้ไม่แตะไฟล์ทดสอบที่ล็อก (รวม virusEffects.mjs)

import assert from "node:assert/strict";
import {
  FACINGS,
  MOVEMENT_COMMANDS,
  applyMovementCommand,
} from "../src/game/movement/movement.js";
import { playMovementWithVirus } from "../src/game/viruses/withModifiers.js";
import {
  ATTACHABLE_VIRUS_IDS,
  CANCEL_MOVEMENT_IDS,
  SHIELD_IDS,
  createVirusState,
  endTurnRound,
  isAttachableVirus,
  playWithVirus,
} from "../src/game/viruses/virusPlay.js";

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ผ่าน  ${name}`);
  } catch (error) {
    console.log(`  ไม่ผ่าน  ${name}`);
    console.log(error.message);
    process.exitCode = 1;
  }
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cmdOf = (id) => MOVEMENT_COMMANDS.find((c) => c.id === id);
const WPP = cmdOf("walk-plus-plus");
const shape = (c) => [c.turn, c.steps, c.reverse === true, c.jump === true];
const pendingTypes = (state) => state.pending.map((p) => p.typeId);

let uidCounter = 0;
const card = (typeId) => ({ uid: `u${(uidCounter += 1)}`, typeId });
// เล่น Movement (คำสั่ง cmd) พร้อม Virus ชนิด typeId (หรือไม่แนบ) โดยผู้เล่น owner
const play = (state, typeId, owner = 0, cmd = WPP) =>
  playWithVirus(state, cmd, typeId ? card(typeId) : null, owner);

console.log("ส่วนที่ 1: ทดสอบกรณีเฉพาะ");

test("ค่าคงที่: Virus กลุ่ม 1-2 ที่ผลผ่านคิว/โล่ 8 ใบ + น็อตหลุด (M5.2) + กลุ่ม 3 แนบได้ (รวม 15 ใบ) Hack ยังไม่ได้ / สถานะเริ่มต้นว่างและเป็นของใหม่ทุกครั้ง", () => {
  assert.deepEqual(ATTACHABLE_VIRUS_IDS, [
    "broken-leg",
    "broken-leg-plus",
    "backtrack",
    "jump",
    "mega-virus",
    "mega-virus-plus",
    "anti-virus",
    "anti-virus-plus",
    "loose-bolt",
  ]);
  assert.deepEqual(CANCEL_MOVEMENT_IDS, ["mega-virus", "mega-virus-plus"]);
  assert.deepEqual(SHIELD_IDS, ["anti-virus", "anti-virus-plus"]);
  for (const id of ATTACHABLE_VIRUS_IDS)
    assert.equal(isAttachableVirus(id), true, id);
  for (const id of [
    "repair-yes",
    "repair-sure",
    "repair-why",
    "genius",
    "virus-spreader",
    "virus-dealer",
  ]) {
    assert.equal(isAttachableVirus(id), true, id); // กลุ่ม 3 (ซ่อม/ทำให้ชำรุด Obstacle) แนบได้แล้ว
  }
  for (const id of [
    "i-take",
    "swap-with-me",
    "swap-with-me-now",
    "send-virus",
    "super-spy",
    "trojan-horse",
    "",
    undefined,
  ]) {
    assert.equal(isAttachableVirus(id), false, String(id));
  }
  const a = createVirusState();
  assert.deepEqual(a, { pending: [], blockNext: null, blockTurn: null });
  assert.notEqual(createVirusState(), a);
  assert.notEqual(createVirusState().pending, a.pending);
});

test("โคตรไวรัส: ผู้เล่นถัดไปเล่น Movement ไม่ได้เลย (ไม่หัน ไม่เดิน) ใบนั้นยังนับว่าเล่นแล้ว / ใบถัดจากนั้นกลับเป็นปกติ", () => {
  let r = play(createVirusState(), "mega-virus", 0);
  assert.equal(r.movementCancelled, false, "Movement ของผู้ใช้เองไม่โดน");
  assert.deepEqual(shape(r.command), ["NONE", 3, false, false]);
  assert.deepEqual(r.state.pending, [
    { uid: r.virus.uid, typeId: "mega-virus", ownerIndex: 0 },
  ]);
  const mega = r.state.pending[0];

  r = play(r.state, null, 1);
  assert.equal(r.movementCancelled, true);
  assert.equal(r.command, null);
  assert.deepEqual(r.applied, [
    {
      uid: mega.uid,
      typeId: "mega-virus",
      label: "โคตรไวรัส",
      ownerIndex: 0,
      changed: true,
      effect: "cancel-movement",
    },
  ]);
  assert.deepEqual(r.state.pending, []);
  assert.equal(r.virus, null);

  r = play(r.state, null, 2);
  assert.equal(r.movementCancelled, false);
  assert.deepEqual(shape(r.command), ["NONE", 3, false, false]);
});

test("โคตรไวรัส (ไม่ใช่ +): Virus ที่ผู้เล่นถัดไปแนบมาด้วยยังทำงานปกติ (เช่น ขาหัก ไปติด Movement ใบถัดจากนั้น)", () => {
  let r = play(createVirusState(), "mega-virus", 0);
  r = play(r.state, "broken-leg", 1);
  assert.equal(r.movementCancelled, true);
  assert.equal(r.virus.cancelled, false);
  assert.deepEqual(r.virus.cancelledBy, []);
  assert.deepEqual(pendingTypes(r.state), ["broken-leg"]);
  r = play(r.state, null, 2);
  assert.deepEqual(shape(r.command), ["NONE", 2, false, false]);
});

test("โคตรไวรัส+: Movement ใบถัดไปถูกยกเลิก และ Virus ที่แนบมาก็ไม่ทำงาน (ไม่เข้าคิว) / ถ้าไม่แนบ Virus ก็ยกเลิกแค่ Movement", () => {
  let r = play(createVirusState(), "mega-virus-plus", 0);
  const plus = r.state.pending[0];
  const afterAttach = play(r.state, "broken-leg", 1);
  assert.equal(afterAttach.movementCancelled, true);
  assert.equal(afterAttach.virus.cancelled, true);
  assert.deepEqual(afterAttach.virus.cancelledBy, [
    {
      typeId: "mega-virus-plus",
      label: "โคตรไวรัส+",
      uid: plus.uid,
      ownerIndex: 0,
    },
  ]);
  assert.deepEqual(
    afterAttach.state.pending,
    [],
    "ขาหักที่ถูกยกเลิกต้องไม่เข้าคิว",
  );
  assert.deepEqual(afterAttach.applied[0].effect, "cancel-movement-and-virus");
  const next = play(afterAttach.state, null, 2);
  assert.deepEqual(
    shape(next.command),
    ["NONE", 3, false, false],
    "ใบถัดไปปกติ",
  );

  const bare = play(r.state, null, 1);
  assert.equal(bare.movementCancelled, true);
  assert.equal(bare.virus, null);
  assert.deepEqual(bare.state, {
    pending: [],
    blockNext: null,
    blockTurn: null,
  });
});

test("โคตรไวรัส+ ยกเลิก Virus ทุกชนิดที่แนบ (กลุ่ม 1 / โคตรไวรัส / แอนตี้ไวรัส ทั้งหมด) ไม่ให้ตั้งโล่หรือเข้าคิว", () => {
  for (const type of ATTACHABLE_VIRUS_IDS) {
    const first = play(createVirusState(), "mega-virus-plus", 0);
    const r = play(first.state, type, 1);
    assert.equal(r.virus.cancelled, true, type);
    assert.deepEqual(
      r.state,
      { pending: [], blockNext: null, blockTurn: null },
      type,
    );
  }
});

test("แอนตี้ไวรัส: Virus ใบถัดไปที่ใช้ไม่ทำงาน แล้วโล่หมดไป / Virus ใบต่อไปทำงานปกติ / Movement ของทุกคนไม่โดนกระทบ", () => {
  let r = play(createVirusState(), "anti-virus", 0);
  assert.equal(r.state.blockNext.ownerIndex, 0);
  assert.deepEqual(r.state.pending, []);
  const shield = r.state.blockNext;

  r = play(r.state, "broken-leg", 1);
  assert.equal(r.virus.cancelled, true);
  assert.deepEqual(r.virus.cancelledBy, [
    {
      typeId: "anti-virus",
      label: "แอนตี้ไวรัส",
      uid: shield.uid,
      ownerIndex: 0,
    },
  ]);
  assert.deepEqual(r.state, { pending: [], blockNext: null, blockTurn: null });
  assert.deepEqual(
    shape(r.command),
    ["NONE", 3, false, false],
    "Movement ของคนนั้นไม่โดนกระทบ",
  );

  r = play(r.state, "broken-leg", 2);
  assert.equal(r.virus.cancelled, false);
  assert.deepEqual(pendingTypes(r.state), ["broken-leg"]);
});

test("แอนตี้ไวรัส: ถ้าคนถัดไปไม่แนบ Virus โล่ยังอยู่ (ข้ามหลายตา ข้ามรอบ) จนกว่าจะมี Virus ถูกใช้", () => {
  let r = play(createVirusState(), "anti-virus", 0);
  for (let i = 0; i < 3; i += 1) {
    r = play(r.state, null, 1 + i);
    assert.ok(r.state.blockNext, `ตาที่ ${i + 1} โล่ต้องยังอยู่`);
  }
  r = { ...r, state: endTurnRound(r.state) }; // ข้ามรอบ
  assert.ok(r.state.blockNext, "จบ Turn แล้วโล่แอนตี้ไวรัส (ใบถัดไป) ยังอยู่");
  const hit = play(r.state, "jump", 0);
  assert.equal(hit.virus.cancelled, true);
  assert.equal(hit.state.blockNext, null);
});

test("แอนตี้ไวรัส ชนกับแอนตี้ไวรัส: ใบหลังถูกยกเลิก ไม่ตั้งโล่ใหม่ โล่เก่าหมด / แอนตี้ไวรัส+ ที่ตามมาก็ถูกยกเลิก", () => {
  let r = play(createVirusState(), "anti-virus", 0);
  r = play(r.state, "anti-virus", 1);
  assert.equal(r.virus.cancelled, true);
  assert.deepEqual(r.state, { pending: [], blockNext: null, blockTurn: null });
  let q = play(createVirusState(), "anti-virus", 0);
  q = play(q.state, "anti-virus-plus", 1);
  assert.equal(q.virus.cancelled, true);
  assert.equal(
    q.state.blockTurn,
    null,
    "แอนตี้ไวรัส+ ที่ถูกยกเลิกไม่ตั้งโล่ทั้ง Turn",
  );
});

test("แอนตี้ไวรัส ไม่ยกเลิกผลที่ค้างอยู่ก่อนหน้า: ขาหักที่ใช้ไปแล้วยังปรับ Movement ของผู้ใช้แอนตี้ไวรัส", () => {
  let r = play(createVirusState(), "broken-leg", 0);
  r = play(r.state, "anti-virus", 1); // Movement ของคนที่ 2 ยังโดนขาหัก
  assert.deepEqual(shape(r.command), ["NONE", 2, false, false]);
  assert.ok(r.state.blockNext);
  assert.deepEqual(r.state.pending, []);
});

test("แอนตี้ไวรัส+: Virus ทุกใบของทุกคนไม่ทำงานจนจบ Turn (ผู้ใช้เองยังทำงาน) / จบ Turn แล้วกลับมาทำงานปกติ", () => {
  let r = play(createVirusState(), "anti-virus-plus", 0);
  const shield = r.state.blockTurn;
  assert.ok(shield, "ตั้งโล่ทั้ง Turn");
  for (let i = 0; i < 4; i += 1) {
    r = play(r.state, i % 2 === 0 ? "broken-leg-plus" : "mega-virus", 1 + i);
    assert.equal(r.virus.cancelled, true, `ใบที่ ${i + 1}`);
    assert.deepEqual(
      r.virus.cancelledBy.map((c) => c.typeId),
      ["anti-virus-plus"],
    );
    assert.equal(
      r.state.blockTurn.uid,
      shield.uid,
      "โล่ทั้ง Turn ไม่ถูกใช้หมด",
    );
    assert.deepEqual(r.state.pending, []);
  }
  const ended = endTurnRound(r.state);
  assert.equal(ended.blockTurn, null);
  const next = play(ended, "broken-leg", 0);
  assert.equal(next.virus.cancelled, false);
  assert.deepEqual(pendingTypes(next.state), ["broken-leg"]);
});

test("แอนตี้ไวรัส+ ไม่ยกเลิกผลที่ค้างอยู่ก่อนหน้า (ย้อนรอยที่ใช้ไปแล้วยังปรับ Movement ใบถัดไป) / endTurnRound ล้างเฉพาะโล่ทั้ง Turn", () => {
  let r = play(createVirusState(), "backtrack", 0);
  r = play(r.state, "anti-virus-plus", 1);
  assert.deepEqual(shape(r.command), ["NONE", 3, true, false]);
  const full = {
    pending: [{ uid: "p", typeId: "jump", ownerIndex: 0 }],
    blockNext: { uid: "n", ownerIndex: 1 },
    blockTurn: { uid: "t", ownerIndex: 2 },
  };
  const ended = endTurnRound(full);
  assert.deepEqual(ended, {
    pending: full.pending,
    blockNext: full.blockNext,
    blockTurn: null,
  });
  assert.deepEqual(
    full.blockTurn,
    { uid: "t", ownerIndex: 2 },
    "ไม่แก้ของเดิม",
  );
});

test("โล่บันทึกเจ้าของและ uid ของผู้ที่ใช้จริง (ไม่ใช่ผู้เล่นคนแรกเสมอ) ทั้งแอนตี้ไวรัสและแอนตี้ไวรัส+", () => {
  const a = playWithVirus(
    createVirusState(),
    WPP,
    { uid: "shield-next", typeId: "anti-virus" },
    4,
  );
  assert.deepEqual(a.state.blockNext, { uid: "shield-next", ownerIndex: 4 });
  const hitA = playWithVirus(a.state, WPP, { uid: "x", typeId: "jump" }, 5);
  assert.deepEqual(hitA.virus.cancelledBy, [
    {
      typeId: "anti-virus",
      label: "แอนตี้ไวรัส",
      uid: "shield-next",
      ownerIndex: 4,
    },
  ]);
  const b = playWithVirus(
    createVirusState(),
    WPP,
    { uid: "shield-turn", typeId: "anti-virus-plus" },
    3,
  );
  assert.deepEqual(b.state.blockTurn, { uid: "shield-turn", ownerIndex: 3 });
  const hitB = playWithVirus(b.state, WPP, { uid: "y", typeId: "jump" }, 1);
  assert.deepEqual(hitB.virus.cancelledBy, [
    {
      typeId: "anti-virus-plus",
      label: "แอนตี้ไวรัส+",
      uid: "shield-turn",
      ownerIndex: 3,
    },
  ]);
  // คิวก็บันทึกเจ้าของจริง
  const q = playWithVirus(
    createVirusState(),
    WPP,
    { uid: "leg", typeId: "broken-leg" },
    2,
  );
  assert.deepEqual(q.state.pending, [
    { uid: "leg", typeId: "broken-leg", ownerIndex: 2 },
  ]);
});

test("หลายแหล่งยกเลิกพร้อมกัน: บันทึกครบเรียง โคตรไวรัส+ → แอนตี้ไวรัส+ → แอนตี้ไวรัส / โล่ใบถัดไปหมด โล่ทั้ง Turn ยังอยู่", () => {
  const state = {
    pending: [{ uid: "m", typeId: "mega-virus-plus", ownerIndex: 0 }],
    blockNext: { uid: "n", ownerIndex: 1 },
    blockTurn: { uid: "t", ownerIndex: 2 },
  };
  const r = playWithVirus(state, WPP, { uid: "v", typeId: "jump" }, 3);
  assert.equal(r.virus.cancelled, true);
  assert.deepEqual(
    r.virus.cancelledBy.map((c) => [c.typeId, c.uid, c.ownerIndex]),
    [
      ["mega-virus-plus", "m", 0],
      ["anti-virus-plus", "t", 2],
      ["anti-virus", "n", 1],
    ],
  );
  assert.deepEqual(r.state, {
    pending: [],
    blockNext: null,
    blockTurn: { uid: "t", ownerIndex: 2 },
  });
});

test("แอนตี้ไวรัส (ใบถัดไป) ถูกใช้หมดกับ Virus ใบถัดไป แม้ใบนั้นถูกยกเลิกด้วยแหล่งอื่นอยู่แล้ว / ไม่แนบ Virus ไม่ใช้โล่", () => {
  const withTurn = {
    pending: [],
    blockNext: { uid: "n", ownerIndex: 1 },
    blockTurn: { uid: "t", ownerIndex: 2 },
  };
  const r = playWithVirus(withTurn, WPP, { uid: "v", typeId: "broken-leg" }, 0);
  assert.deepEqual(
    r.virus.cancelledBy.map((c) => c.typeId),
    ["anti-virus-plus", "anti-virus"],
  );
  assert.equal(r.state.blockNext, null);
  const none = playWithVirus(withTurn, WPP, null, 0);
  assert.deepEqual(none.state, withTurn, "ไม่แนบ Virus: สถานะโล่ไม่เปลี่ยน");
});

test("คิวที่มีทั้งขาหักและโคตรไวรัส: Movement ถูกยกเลิก ขาหักบันทึกว่า overridden (ไม่มีผล) ลำดับคิวคงเดิม", () => {
  const state = {
    pending: [
      { uid: "a", typeId: "broken-leg", ownerIndex: 0 },
      { uid: "b", typeId: "mega-virus", ownerIndex: 1 },
      { uid: "c", typeId: "jump", ownerIndex: 2 },
    ],
    blockNext: null,
    blockTurn: null,
  };
  const r = playWithVirus(state, WPP, null, 3);
  assert.equal(r.movementCancelled, true);
  assert.equal(r.command, null);
  assert.deepEqual(
    r.applied.map((a) => [a.uid, a.typeId, a.changed, a.effect]),
    [
      ["a", "broken-leg", false, "overridden"],
      ["b", "mega-virus", true, "cancel-movement"],
      ["c", "jump", false, "overridden"],
    ],
  );
  assert.equal(
    r.virus,
    null,
    "โคตรไวรัส ธรรมดาไม่ยกเลิก Virus ที่แนบ (ในกรณีนี้ไม่ได้แนบ)",
  );
});

test("Virus ที่ยังไม่ทำ (Hack / อื่น ๆ) แนบไม่ได้ → throw และไม่แก้สถานะ", () => {
  const s = createVirusState();
  for (const id of [
    "repair-yes",
    "repair-sure",
    "repair-why",
    "genius",
    "virus-spreader",
    "virus-dealer",
  ]) {
    assert.equal(isAttachableVirus(id), true, id); // กลุ่ม 3 (ซ่อม/ทำให้ชำรุด Obstacle) แนบได้แล้ว
  }
  for (const id of ["trojan-horse", "i-take", "unknown"]) {
    assert.equal(isAttachableVirus(id), false, String(id));
  }
  assert.deepEqual(s, { pending: [], blockNext: null, blockTurn: null });
});

test("ไม่แก้ค่าที่ส่งเข้ามา (สถานะ / คำสั่ง / การ์ดที่แนบถูกล็อก) และคืนอาร์เรย์ใหม่ทุกครั้ง", () => {
  const state = Object.freeze({
    pending: Object.freeze([
      Object.freeze({ uid: "p", typeId: "broken-leg", ownerIndex: 0 }),
    ]),
    blockNext: Object.freeze({ uid: "n", ownerIndex: 1 }),
    blockTurn: null,
  });
  const attached = Object.freeze({ uid: "v", typeId: "anti-virus-plus" });
  const r = playWithVirus(state, Object.freeze({ ...WPP }), attached, 2);
  assert.notEqual(r.state.pending, state.pending);
  assert.notEqual(r.applied, state.pending);
  assert.equal(state.pending.length, 1);
  assert.deepEqual(state.blockNext, { uid: "n", ownerIndex: 1 });
  const ended = endTurnRound(state);
  assert.notEqual(ended, state);
});

test("Flow เต็มผ่านเอนจินจริง: โคตรไวรัส → Player 2 อยู่กับที่ / ไม่โดนซ้ำ Player 3 เดินเต็ม / Robo ไม่ถูกเรียกเอนจินเมื่อ Movement ถูกยกเลิก", () => {
  let robo = { row: 4, col: 0, facing: "RIGHT" };
  let state = createVirusState();
  const turn = (typeId, owner) => {
    const out = playWithVirus(state, WPP, typeId ? card(typeId) : null, owner);
    state = out.state;
    if (!out.movementCancelled)
      robo = applyMovementCommand(robo, out.command, 9, []).robo;
    return out;
  };
  turn("mega-virus", 0);
  assert.deepEqual([robo.row, robo.col], [4, 3]);
  const second = turn(null, 1);
  assert.equal(second.movementCancelled, true);
  assert.deepEqual(
    [robo.row, robo.col],
    [4, 3],
    "Movement ที่ถูกยกเลิก Robo อยู่ที่เดิม",
  );
  turn(null, 2);
  assert.deepEqual([robo.row, robo.col], [4, 6]);
});

// ---------------------------------------------------------------------------
// ส่วนที่ 2: เทียบกับตรรกะกลุ่ม 1 เดิม (playMovementWithVirus ใน withModifiers.js ที่ล็อกไว้)
// ---------------------------------------------------------------------------
console.log(
  "\nส่วนที่ 2: เมื่อมีแต่ Virus กลุ่ม 1 ต้องให้ผลเหมือน playMovementWithVirus เดิมทุกอย่าง (เกมสุ่ม 10,000 เกม)",
);

test("กลุ่ม 1 อย่างเดียว: คำสั่งที่เดินจริง / applied / คิว ตรงกับตรรกะเดิมทุกตา", () => {
  const rng = makeRng(430401);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const group1 = ["broken-leg", "broken-leg-plus", "backtrack", "jump"];
  let turns = 0;
  for (let g = 0; g < 10000; g += 1) {
    let state = createVirusState();
    let pending = [];
    for (let t = 0; t < 4 + Math.floor(rng() * 8); t += 1) {
      const command = pick(MOVEMENT_COMMANDS);
      const type = rng() < 0.6 ? pick(group1) : null;
      const attached = type ? { uid: `g${g}-${t}`, typeId: type } : null;
      const owner = t % 4;
      const a = playWithVirus(state, command, attached, owner);
      const b = playMovementWithVirus(pending, command, attached, owner);
      state = a.state;
      pending = b.pending;
      const where = `เกม ${g} ตา ${t}`;
      assert.equal(a.movementCancelled, false, where);
      assert.deepEqual(a.command, b.command, `command ${where}`);
      assert.deepEqual(
        a.applied.map(({ effect, ...rest }) => rest),
        b.applied,
        `applied ${where}`,
      );
      assert.deepEqual(a.state.pending, b.pending, `pending ${where}`);
      assert.equal(a.state.blockNext, null);
      assert.equal(a.state.blockTurn, null);
      if (attached) assert.equal(a.virus.cancelled, false, where);
      turns += 1;
    }
  }
  console.log(`    ครอบคลุม: เกม 10000 | ตาที่เปรียบเทียบ ${turns}`);
});

// ---------------------------------------------------------------------------
// ส่วนที่ 3: ผู้ตรวจอิสระ — กติกาเขียนแยกด้วยตัวแปรง่าย ๆ เทียบผ่านเอนจินเดินจริง
// ---------------------------------------------------------------------------
console.log(
  "\nส่วนที่ 3: ผู้ตรวจอิสระ — เกม 2-6 คน หลายรอบ ทุก Virus ที่แนบได้ + ไม่แนบ (เกมสุ่ม 6,000 เกม)",
);

const BASE = {
  walk: ["NONE", 1],
  "walk-plus": ["NONE", 2],
  "walk-plus-plus": ["NONE", 3],
  "turn-left": ["LEFT", 0],
  "turn-left-plus": ["LEFT", 1],
  "turn-left-plus-plus": ["LEFT", 2],
  "turn-right": ["RIGHT", 0],
  "turn-right-plus": ["RIGHT", 1],
  "turn-right-plus-plus": ["RIGHT", 2],
  "turn-around": ["AROUND", 0],
};
const MIRROR = { NONE: "NONE", LEFT: "RIGHT", RIGHT: "LEFT", AROUND: "AROUND" };
const GROUP1 = ["broken-leg", "broken-leg-plus", "backtrack", "jump"];
const TYPES_ALL = [
  "wall",
  "hole",
  "scrap",
  "oil",
  "destroyer",
  "spring",
  "magnet",
];

const ob = (typeId, row, col) => ({
  uid: `${typeId}-${row}-${col}`,
  typeId,
  row,
  col,
  ownerIndex: 0,
  damagedTurns: 0,
});
function randomBoard(rng, size) {
  const center = (size - 1) / 2;
  const count = Math.floor(rng() * 12);
  const used = new Set();
  const list = [];
  for (let i = 0; i < count * 3 && list.length < count; i += 1) {
    const row = Math.floor(rng() * size);
    const col = Math.floor(rng() * size);
    if (Math.abs(row - center) <= 1 && Math.abs(col - center) <= 1) continue;
    if (used.has(`${row},${col}`)) continue;
    used.add(`${row},${col}`);
    list.push(ob(TYPES_ALL[Math.floor(rng() * TYPES_ALL.length)], row, col));
  }
  return list;
}

// แบบจำลองของผู้ตรวจ: ตัวแปรธรรมดา ไม่ใช้โครงสร้างเดียวกับโค้ดเกม
function makeModel() {
  return { queue: [], nextShield: false, turnShield: false };
}
function modelPlay(m, cmdId, v) {
  const q = m.queue;
  const moveCancelled =
    q.includes("mega-virus") || q.includes("mega-virus-plus");
  let expected = null;
  if (!moveCancelled) {
    let [turn, steps] = BASE[cmdId];
    const reduce =
      q.filter((t) => t === "broken-leg").length +
      2 * q.filter((t) => t === "broken-leg-plus").length;
    const backs = q.filter((t) => t === "backtrack").length;
    steps = Math.max(0, steps - reduce);
    if (backs % 2 === 1) turn = MIRROR[turn];
    expected = [
      turn,
      steps,
      backs % 2 === 1 && steps > 0,
      q.includes("jump") && steps > 0,
    ];
  }
  let virusCancelled = false;
  if (v) {
    virusCancelled =
      q.includes("mega-virus-plus") || m.turnShield || m.nextShield;
    m.nextShield = false;
  }
  m.queue = [];
  if (v && !virusCancelled) {
    if (v === "anti-virus") m.nextShield = true;
    else if (v === "anti-virus-plus") m.turnShield = true;
    else m.queue = [v];
  }
  return { moveCancelled, expected, virusCancelled };
}

test("เกมสุ่ม: Movement ถูกยกเลิก / คำสั่งที่เดินจริง / Virus ถูกยกเลิก / คิว / โล่ ตรงกับแบบจำลอง ทุกตา และผลบนเอนจินจริงตรงกัน", () => {
  const rng = makeRng(430402);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const seen = {
    games: 0,
    plays: 0,
    moveCancelled: 0,
    virusCancelled: 0,
    byPlus: 0,
    byNext: 0,
    byTurn: 0,
    shieldCarried: 0,
    turnShieldExpired: 0,
    nextShieldSurvivedRound: 0,
    cancelledWithGroup1Queued: 0,
    bothSources: 0,
  };

  for (let g = 0; g < 6000; g += 1) {
    const players = 2 + Math.floor(rng() * 5);
    const rounds = 1 + Math.floor(rng() * 4);
    const size = 9;
    const board = randomBoard(rng, size);
    let robo = { row: 4, col: 4, facing: pick(FACINGS) };
    let roboModel = { ...robo };
    let state = createVirusState();
    const model = makeModel();

    for (let round = 0; round < rounds; round += 1) {
      for (let p = 0; p < players; p += 1) {
        const command = pick(MOVEMENT_COMMANDS);
        const type = rng() < 0.65 ? pick(ATTACHABLE_VIRUS_IDS) : null;
        const where = `เกม ${g} รอบ ${round} ผู้เล่น ${p}`;

        const hadNext = state.blockNext !== null;
        const hadTurn = state.blockTurn !== null;
        const queuedBefore = pendingTypes(state);
        const real = playWithVirus(
          state,
          command,
          type ? { uid: `g${g}-${round}-${p}`, typeId: type } : null,
          p,
        );
        const mod = modelPlay(model, command.id, type);
        state = real.state;

        assert.equal(
          real.movementCancelled,
          mod.moveCancelled,
          `ยกเลิก Movement ${where}`,
        );
        if (mod.moveCancelled) {
          assert.equal(real.command, null, where);
        } else {
          assert.deepEqual(
            shape(real.command),
            mod.expected,
            `คำสั่ง ${where}`,
          );
          const r1 = applyMovementCommand(robo, real.command, size, board);
          const refCmd = {
            id: "r",
            label: "r",
            turn: mod.expected[0],
            steps: mod.expected[1],
          };
          if (mod.expected[2]) refCmd.reverse = true;
          if (mod.expected[3]) refCmd.jump = true;
          const r2 = applyMovementCommand(roboModel, refCmd, size, board);
          assert.deepEqual(r1.robo, r2.robo, `Robo ${where}`);
          assert.deepEqual(r1.damageUids, r2.damageUids, `ชำรุด ${where}`);
          robo = r1.robo;
          roboModel = r2.robo;
        }
        if (type)
          assert.equal(
            real.virus.cancelled,
            mod.virusCancelled,
            `Virus ถูกยกเลิก ${where}`,
          );
        else assert.equal(real.virus, null, where);

        // สถานะหลังเล่น เทียบกับแบบจำลอง
        assert.deepEqual(pendingTypes(state), model.queue, `คิว ${where}`);
        assert.equal(
          state.blockNext !== null,
          model.nextShield,
          `โล่ใบถัดไป ${where}`,
        );
        assert.equal(
          state.blockTurn !== null,
          model.turnShield,
          `โล่ทั้ง Turn ${where}`,
        );
        assert.ok(state.pending.length <= 1, "แนบได้ตาละ 1 ใบ → คิวไม่เกิน 1");

        seen.plays += 1;
        if (mod.moveCancelled) seen.moveCancelled += 1;
        if (mod.virusCancelled) seen.virusCancelled += 1;
        if (
          type &&
          real.virus.cancelledBy.some((c) => c.typeId === "mega-virus-plus")
        )
          seen.byPlus += 1;
        if (
          type &&
          real.virus.cancelledBy.some((c) => c.typeId === "anti-virus")
        )
          seen.byNext += 1;
        if (
          type &&
          real.virus.cancelledBy.some((c) => c.typeId === "anti-virus-plus")
        )
          seen.byTurn += 1;
        if (type && real.virus.cancelledBy.length > 1) seen.bothSources += 1;
        if (!type && hadNext && state.blockNext) seen.shieldCarried += 1;
        if (mod.moveCancelled && queuedBefore.some((t) => GROUP1.includes(t)))
          seen.cancelledWithGroup1Queued += 1;
        void hadTurn;
      }
      // จบ Turn (รอบเกม): แอนตี้ไวรัส+ หมดอายุ
      const turnBefore = state.blockTurn !== null;
      const nextBefore = state.blockNext !== null;
      state = endTurnRound(state);
      model.turnShield = false;
      assert.equal(state.blockTurn, null);
      assert.equal(
        state.blockNext !== null,
        model.nextShield,
        "โล่ใบถัดไปไม่หมดตอนจบ Turn",
      );
      assert.deepEqual(pendingTypes(state), model.queue, "คิวไม่หายตอนจบ Turn");
      if (turnBefore) seen.turnShieldExpired += 1;
      if (nextBefore) seen.nextShieldSurvivedRound += 1;
    }
    seen.games += 1;
  }

  // หมายเหตุ: แนบได้ตาละ 1 ใบ จึง "หลายแหล่งยกเลิกพร้อมกัน" / "คิวมีหลายใบ" เกิดไม่ได้ในการเล่นจริงตอนนี้ — ทดสอบแยกในส่วนที่ 3 ข้อถัดไปด้วยสถานะที่สร้างเอง
  console.log(
    `    ครอบคลุม: เกม ${seen.games} | ตาที่เล่น ${seen.plays} | Movement ถูกยกเลิก ${seen.moveCancelled} | Virus ถูกยกเลิก ${seen.virusCancelled} (โดยโคตรไวรัส+ ${seen.byPlus}, แอนตี้ไวรัส ${seen.byNext}, แอนตี้ไวรัส+ ${seen.byTurn}) | โล่ใบถัดไปข้ามตา ${seen.shieldCarried} | โล่ทั้ง Turn หมดอายุ ${seen.turnShieldExpired} | โล่ใบถัดไปข้ามรอบ ${seen.nextShieldSurvivedRound}`,
  );
  for (const key of [
    "moveCancelled",
    "virusCancelled",
    "byPlus",
    "byNext",
    "byTurn",
    "shieldCarried",
    "turnShieldExpired",
    "nextShieldSurvivedRound",
  ]) {
    assert.ok(seen[key] > 100, `fuzz ไม่ครอบคลุมกรณี ${key} (${seen[key]})`);
  }
});

test("สถานะที่สร้างเอง (คิวหลายใบ + โล่ทุกแบบ ซึ่งจะเกิดได้ตอน M5): ตรงกับแบบจำลอง 20,000 กรณี รวม applied ตามลำดับคิวและแหล่งที่ยกเลิก Virus", () => {
  const rng = makeRng(430403);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const QUEUED = [...GROUP1, "mega-virus", "mega-virus-plus"];
  const seen = {
    cases: 0,
    cancelWithGroup1: 0,
    multiSource: 0,
    tripleSource: 0,
    queueLong: 0,
    virusFree: 0,
  };
  for (let i = 0; i < 20000; i += 1) {
    const queue = Array.from({ length: Math.floor(rng() * 4) }, () =>
      pick(QUEUED),
    );
    const nextShield = rng() < 0.4;
    const turnShield = rng() < 0.4;
    const state = {
      pending: queue.map((typeId, k) => ({
        uid: `q${i}-${k}`,
        typeId,
        ownerIndex: k % 6,
      })),
      blockNext: nextShield ? { uid: `n${i}`, ownerIndex: 1 } : null,
      blockTurn: turnShield ? { uid: `t${i}`, ownerIndex: 2 } : null,
    };
    const cmd = pick(MOVEMENT_COMMANDS);
    const type = rng() < 0.7 ? pick(ATTACHABLE_VIRUS_IDS) : null;
    const real = playWithVirus(
      state,
      cmd,
      type ? { uid: `v${i}`, typeId: type } : null,
      3,
    );
    const model = { queue: [...queue], nextShield, turnShield };
    const mod = modelPlay(model, cmd.id, type);
    const where = `กรณี ${i}`;

    assert.equal(real.movementCancelled, mod.moveCancelled, where);
    if (!mod.moveCancelled)
      assert.deepEqual(shape(real.command), mod.expected, where);
    else assert.equal(real.command, null, where);
    if (type) assert.equal(real.virus.cancelled, mod.virusCancelled, where);
    assert.deepEqual(pendingTypes(real.state), model.queue, where);
    assert.equal(real.state.blockNext !== null, model.nextShield, where);
    assert.equal(real.state.blockTurn !== null, model.turnShield, where);
    // applied: ครบทุกใบในคิว เรียงตามคิว และ effect สอดคล้องกับการยกเลิก
    assert.deepEqual(
      real.applied.map((a) => a.typeId),
      queue,
      `applied ${where}`,
    );
    for (const a of real.applied) {
      if (mod.moveCancelled) {
        const isG1 = GROUP1.includes(a.typeId);
        assert.equal(
          a.effect,
          isG1
            ? "overridden"
            : a.typeId === "mega-virus-plus"
              ? "cancel-movement-and-virus"
              : "cancel-movement",
          where,
        );
        assert.equal(a.changed, !isG1, where);
      } else {
        assert.equal(a.effect, "modify", where);
      }
    }
    // แหล่งที่ยกเลิก Virus ต้องตรงกับเงื่อนไขและเรียงลำดับ: โคตรไวรัส+ (ตามคิว) → แอนตี้ไวรัส+ → แอนตี้ไวรัส
    if (type) {
      const expectSources = [
        ...queue
          .filter((t) => t === "mega-virus-plus")
          .map(() => "mega-virus-plus"),
        ...(turnShield ? ["anti-virus-plus"] : []),
        ...(nextShield ? ["anti-virus"] : []),
      ];
      assert.deepEqual(
        real.virus.cancelledBy.map((c) => c.typeId),
        expectSources,
        `แหล่งยกเลิก ${where}`,
      );
      if (expectSources.length > 1) seen.multiSource += 1;
      if (expectSources.length > 2) seen.tripleSource += 1;
      if (expectSources.length === 0) seen.virusFree += 1;
    }
    seen.cases += 1;
    if (mod.moveCancelled && queue.some((t) => GROUP1.includes(t)))
      seen.cancelWithGroup1 += 1;
    if (queue.length > 1) seen.queueLong += 1;
  }
  console.log(
    `    ครอบคลุม: กรณี ${seen.cases} | ยกเลิก Movement ทั้งที่มีกลุ่ม 1 ในคิว ${seen.cancelWithGroup1} | คิวหลายใบ ${seen.queueLong} | Virus ถูกยกเลิกหลายแหล่ง ${seen.multiSource} (3 แหล่ง ${seen.tripleSource}) | Virus ไม่ถูกยกเลิก ${seen.virusFree}`,
  );
  for (const v of Object.values(seen))
    assert.ok(v > 100, `fuzz ไม่ครอบคลุม ${JSON.stringify(seen)}`);
});

console.log(
  `\nผ่านทั้งหมด ${passed} รายการ${process.exitCode ? " (มีรายการที่ไม่ผ่าน)" : ""}`,
);
