// tests/persistent.mjs — Persistent Obstacle (รันด้วย: node tests/persistent.mjs)
import assert from "node:assert/strict";
import { addPersistent, toPlacedObstacles } from "../src/game/obstacles/persistent.js";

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
const item = (row, col, typeId = "wall") => ({ typeId, row, col });
const three = [item(0, 0), item(0, 1), item(0, 2)];

test("เพิ่มได้ ไม่แก้รายการเดิม", () => {
  const list = [];
  const out = addPersistent(list, item(0, 0), 9);
  assert.deepEqual(out.list, [item(0, 0)]);
  assert.equal(list.length, 0);
});
test("ห้ามวางบน Start / Locked Zone / นอกกระดาน / ช่องซ้ำ", () => {
  for (const cell of [item(4, 4), item(3, 3), item(9, 0)]) assert.equal(addPersistent([], cell, 9).ok, false);
  assert.equal(addPersistent([item(0, 0)], item(0, 0, "oil"), 9).ok, false);
});
test("ครบ 3 ใบต้องถอดใบเก่าก่อน และวางลงช่องที่เพิ่งถอดได้", () => {
  assert.equal(addPersistent(three, item(8, 8), 9).ok, false);
  assert.deepEqual(addPersistent(three, item(8, 8), 9, 1).list, [item(0, 0), item(0, 2), item(8, 8)]);
  assert.equal(addPersistent(three, item(0, 0, "oil"), 9, 0).ok, true);
});
test("บนกระดานเกมใหม่: ไม่ชำรุด uid ไม่ซ้ำ มีเครื่องหมายค้างสนาม", () => {
  const placed = toPlacedObstacles(three);
  assert.equal(new Set(placed.map((o) => o.uid)).size, 3);
  assert.ok(placed.every((o) => o.damagedTurns === 0 && o.persistent && o.ownerIndex === null));
});

console.log(`\nผ่านทั้งหมด ${passed} รายการ${process.exitCode ? " (มีรายการที่ไม่ผ่าน)" : ""}`);
