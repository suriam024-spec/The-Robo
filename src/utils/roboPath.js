// อนิเมชันหุ่น: สร้าง "เฟรม" จากตำแหน่งก่อน/หลัง และผลการเดิน (ใช้แสดงผลเท่านั้น ไม่กระทบกติกา)
const DELTA = { UP: [-1, 0], DOWN: [1, 0], LEFT: [0, -1], RIGHT: [0, 1] }
const OPPOSITE = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' }

export function buildRoboFrames(from, to, move, boardSize) {
  const facing = move.facingAfterTurn ?? to.facing
  const travel = move.reversed ? OPPOSITE[facing] : facing
  const frames = []
  let { row, col } = from
  if (facing !== from.facing) frames.push({ row, col, facing })
  const walk = (direction, steps) => {
    for (let i = 0; i < steps; i += 1) {
      const nextRow = row + DELTA[direction][0]
      const nextCol = col + DELTA[direction][1]
      if (nextRow < 0 || nextCol < 0 || nextRow >= boardSize || nextCol >= boardSize) return
      row = nextRow
      col = nextCol
      frames.push({ row, col, facing })
    }
  }
  walk(travel, move.stepsTaken ?? 0)
  walk(OPPOSITE[travel], move.retreatSteps ?? 0)
  // ดูด / วาร์ป / กลับจุดเริ่ม: ไปตำแหน่งจริงเป็นเฟรมสุดท้าย
  const last = frames[frames.length - 1] ?? from
  if (last.row !== to.row || last.col !== to.col || last.facing !== to.facing) frames.push({ ...to })
  return frames
}
