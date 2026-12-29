// M6.1 — Secret Mission: นิยามภารกิจ, บันทึกเหตุการณ์ของ Robo ในตา, นับความคืบหน้า (ฟังก์ชันล้วน ไม่มี React)
// ตัวนับเป็นของ Robo ตัวเดียว นับจากทุกตา ไม่ว่าใครทำให้เกิด
//   fall / crash / oil-master  นับได้สูงสุดตาละ 1
//   no-move        นับเป็น "รอบ": ทุกใบที่เปิดในรอบต้องเป็นการ์ดหัน และ Robo ไม่ออกจากช่องเลยทั้งรอบ
//   return-home    เริ่มตาที่ช่องอื่น แล้ว "เดิน" จบตรง Starting Point (ไม่นับ Hole/Magnet/Spring/Reset/Crash/Virus ซ่อม)
//   straight-line  จำนวนช่องที่เดินทิศเดียวต่อเนื่อง (ข้ามตาได้) หัน/วาร์ป/ดูด/ดีด/พัง เริ่มใหม่
//   chaos          Obstacle ทำงานหรือขวาง 1 ครั้ง = 1 (ตาเดียวได้หลายครั้ง)
import { getStartPosition } from "../movement/movement.js";

export const MISSIONS = [
  { id: "fall", label: "หุ่นยนต์ตกแมพ" },
  { id: "crash", label: "หุ่นยนต์พัง" },
  { id: "no-move", label: "No Movement" },
  { id: "return-home", label: "Return Home" },
  { id: "oil-master", label: "Oil Master", requires: "oil" },
  { id: "straight-line", label: "Straight Line" },
  { id: "chaos", label: "Chaos", requiresAny: true },
];

// ภารกิจที่ทำได้จริงกับ Obstacle ของเกมนี้ (obstacleTypeIds = ชนิดของทุกใบในเกม)
export function getAvailableMissions(obstacleTypeIds) {
  return MISSIONS.filter(
    (mission) =>
      (!mission.requires || obstacleTypeIds.includes(mission.requires)) &&
      (!mission.requiresAny || obstacleTypeIds.length > 0),
  );
}

// แจกแบบไม่ซ้ำ คืน [missionId ของผู้เล่นแต่ละคน]
export function dealMissions(playerCount, obstacleTypeIds, randomFn = Math.random) {
  const pool = getAvailableMissions(obstacleTypeIds).map((item) => item.id);
  if (playerCount > pool.length) throw new Error("Not enough missions");
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(randomFn() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, playerCount);
}

export function createProgress() {
  return Object.fromEntries(MISSIONS.map((mission) => [mission.id, 0]));
}

// ---------- บันทึกเหตุการณ์ระหว่างตา ----------
// match.turn = { playerIndex, typeId, start: {row,col}, end: {row,col}, cancelled, segments: [] }

const cell = (robo) => ({ row: robo.row, col: robo.col });

// ช่วงการเคลื่อนที่ 1 ช่วง: kind = 'movement' | 'virus' | 'warp', engine = ผลดิบของเอนจินเดิน
export function makeSegment(kind, from, to, engine) {
  const interrupted =
    kind === "warp" ||
    Boolean(
      engine.crashed ||
        engine.destroyed ||
        engine.returnedToStart ||
        engine.resetToStart ||
        engine.warp ||
        engine.bounces?.length ||
        engine.magnetEvents?.some((event) => event.effect === "pull"),
    );
  return {
    kind,
    from: cell(from),
    to: cell(to),
    turned: kind === "movement" && engine.facingAfterTurn !== from.facing,
    interrupted,
    // Virus "ซ่อมได้ใช่ไหม?" จำลองการก้าวเข้าช่องเดิม 1 ก้าว จึงไม่นับก้าวนั้น
    walked:
      (kind === "movement" && engine.stepsTaken > 0) ||
      (kind === "virus" && engine.stepsTaken > 1),
    crashed: Boolean(engine.crashed),
    destroyed: Boolean(engine.destroyed),
    triggers: (engine.triggers ?? []).map((item) => item.typeId),
  };
}

// ต่อช่วงการเคลื่อนที่เข้าตาปัจจุบัน (ไม่แก้ของเดิม) ถ้ายังไม่มีตา คืน match เดิม
export function recordSegments(match, segments, finalRobo, extra = {}) {
  if (!match.turn) return match;
  return {
    ...match,
    turn: {
      ...match.turn,
      ...extra,
      end: cell(finalRobo),
      segments: [...match.turn.segments, ...segments],
    },
  };
}

// ---------- นับเมื่อจบตา ----------
const same = (a, b) => a.row === b.row && a.col === b.col;

// คืน { progress, line } ใหม่ (line = เส้นตรงที่กำลังนับ { dir, cells })
export function countTurn({ progress, line, turn, boardSize, rules, roundStill = true, roundEnds = false }) {
  const next = { ...progress };
  let { dir, cells } = line;
  let best = next["straight-line"];
  const { segments } = turn;

  if (segments.some((item) => item.crashed)) next.fall += 1;
  if (segments.some((item) => item.crashed || item.destroyed)) next.crash += 1;
  if (segments.some((item) => item.triggers.includes("oil"))) next["oil-master"] += 1;
  next.chaos += segments.reduce((sum, item) => sum + item.triggers.length, 0);

  for (const item of segments) {
    if (item.turned) cells = 0;
    if (item.interrupted) {
      dir = null;
      cells = 0;
      continue;
    }
    const dRow = item.to.row - item.from.row;
    const dCol = item.to.col - item.from.col;
    if (dRow === 0 && dCol === 0) continue;
    const moveDir = dRow < 0 ? "UP" : dRow > 0 ? "DOWN" : dCol < 0 ? "LEFT" : "RIGHT";
    const distance = Math.abs(dRow) + Math.abs(dCol);
    cells = moveDir === dir ? cells + distance : distance;
    dir = moveDir;
    best = Math.max(best, cells);
  }
  next["straight-line"] = best;

  let still = roundStill;
  if (turn.typeId) {
    const moved =
      !same(turn.start, turn.end) ||
      segments.some((item) => item.walked || item.interrupted || !same(item.from, item.to));
    still = still && !moved && turn.typeId.startsWith("turn-");

    const home = getStartPosition(boardSize);
    const walkedHome = segments.some(
      (item) =>
        item.kind === "movement" && item.walked && !item.interrupted && same(item.to, home),
    );
    if (walkedHome && !same(turn.start, home) && same(turn.end, home)) next["return-home"] += 1;
  }

  // No Movement ตัดสินเมื่อจบรอบ
  if (roundEnds) {
    if (still) next["no-move"] += 1;
    else if (rules.noMoveConsecutive && next["no-move"] < rules.missionNeeds["no-move"])
      next["no-move"] = 0;
    still = true;
  }

  return { progress: next, line: { dir, cells }, roundStill: still };
}

export function isMissionDone(missionId, progress, rules) {
  return progress[missionId] >= rules.missionNeeds[missionId];
}
