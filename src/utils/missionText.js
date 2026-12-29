// M6.1 ชุด B — ข้อความภารกิจสำหรับหน้าจอ
const TEXT = {
  fall: (n) => `หุ่นยนต์ตกแมพ ${n} ครั้ง`,
  crash: (n) => `หุ่นยนต์พัง ${n} ครั้ง`,
  'no-move': (n) => `No Movement: ${n} รอบ ที่ทุกคนลงการ์ดหันและ Robo ไม่ออกจากช่อง`,
  'return-home': (n) => `Return Home: เดินกลับมาจบที่ Starting Point ${n} ครั้ง`,
  'oil-master': (n) => `Oil Master: The Oil ทำงาน ${n} ครั้ง`,
  'straight-line': (n) => `Straight Line: เดินตรง ${n} ช่องโดยไม่เปลี่ยนทิศ`,
  chaos: (n) => `Chaos: Robo โดน Obstacle ${n} ครั้ง`,
}

export function describeMission(id, rules) {
  return TEXT[id](rules.missionNeeds[id])
}

export function describeProgress(match, playerIndex) {
  const id = match.missionIds[playerIndex]
  const text = `ความคืบหน้า ${match.progress[id]} / ${match.rules.missionNeeds[id]}`
  return id === 'straight-line' ? `${text} (สูงสุดที่ทำได้) · เส้นที่กำลังเดิน ${match.line.cells} ช่อง` : text
}

export const MISSION_IDS = Object.keys(TEXT)
