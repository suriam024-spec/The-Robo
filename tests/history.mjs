// tests/history.mjs — ประวัติเกมและสถิติ (รันด้วย: node tests/history.mjs)
import assert from "node:assert/strict";
import { buildRecord, clearHistory, getStats, loadHistory, saveRecord } from "../src/data/gameHistory.js";
import { createRules } from "../src/data/gameConfig.js";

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
const record = (result, progress = {}) =>
  buildRecord({
    match: { rules: createRules(), missionIds: ["fall", "chaos"], scores: [4, 16], progress: { fall: 0, chaos: 0, ...progress }, rounds: 3, result },
    players: [{ name: "A" }, { name: "B" }],
    boardSize: 9,
    order: [1, 0],
    crashCount: 1,
    date: "2026-12-30T00:00:00.000Z",
  });
const byScore = record({ winners: [1], reason: "goal", achievers: [] });
const byMission = record({ winners: [0], reason: "goal", achievers: [0] }, { fall: 2 });

test("บันทึก: เหตุผล ลำดับการเล่น ภารกิจสำเร็จ ผู้ชนะ", () => {
  assert.equal(byScore.reason, "score");
  assert.equal(byMission.reason, "mission");
  assert.equal(record({ winners: [1], reason: "crash", achievers: [] }).reason, "crash");
  assert.deepEqual(byMission.players.map((p) => [p.seat, p.done, p.won]), [[2, true, true], [1, false, false]]);
});
test("สถิติ: win rate ต่อภารกิจ วิธีจบ และลำดับการเล่น", () => {
  const stats = getStats([byScore, byMission, byScore]);
  assert.deepEqual(stats.missions.map((m) => [m.key, m.won, m.done, m.played]), [["chaos", 2, 0, 3], ["fall", 1, 1, 3]]);
  assert.deepEqual(stats.reasons.map((r) => r.count), [1, 2, 0]);
  assert.deepEqual(stats.seats.map((s) => [s.key, s.won]), [[1, 2], [2, 1]]);
  assert.equal(getStats([]).games, 0);
});
test("เก็บ/อ่าน/ล้าง: ใหม่สุดอยู่หน้า ข้อมูลเสียหรือไม่มีที่เก็บไม่พัง", () => {
  assert.deepEqual(loadHistory(), []);
  saveRecord(byScore);
  const data = new Map();
  globalThis.window = { localStorage: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) } };
  saveRecord(byScore);
  saveRecord(byMission);
  assert.deepEqual(loadHistory().map((r) => r.reason), ["mission", "score"]);
  data.set("theRobo.history", "{เสีย");
  assert.deepEqual(loadHistory(), []);
  clearHistory();
  assert.deepEqual(loadHistory(), []);
});

console.log(`\nผ่านทั้งหมด ${passed} รายการ${process.exitCode ? " (มีรายการที่ไม่ผ่าน)" : ""}`);
