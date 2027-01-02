// Log Details: ประวัติเกมเก็บในเบราว์เซอร์ + คำนวณสถิติ (ไม่กระทบกติกา)
const KEY = 'theRobo.history'
const LIMIT = 500

// order = ลำดับการเล่น (ดัชนีผู้เล่น คนแรกอยู่หน้า)
export function buildRecord({ match, players, boardSize, order, crashCount, date }) {
  const { winners, reason } = match.result
  return {
    date,
    boardSize,
    rounds: match.rounds ?? 0,
    reason: reason === 'crash' ? 'crash' : winners.some((i) => match.result.achievers.includes(i)) ? 'mission' : 'score',
    crashCount,
    players: players.map((player, index) => {
      const mission = match.missionIds[index]
      return {
        name: player.name,
        bot: player.bot ?? null,
        score: match.scores[index],
        mission,
        done: match.progress[mission] >= match.rules.missionNeeds[mission],
        won: winners.includes(index),
        seat: order.indexOf(index) + 1,
      }
    }),
  }
}

export function loadHistory() {
  try {
    const list = JSON.parse(window.localStorage.getItem(KEY))
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function store(list) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    // บันทึกไม่ได้ (พื้นที่เต็ม/ถูกปิด) เกมเล่นต่อได้ตามปกติ
  }
}

export const saveRecord = (record) => store([record, ...loadHistory()].slice(0, LIMIT))
export const clearHistory = () => store([])

function tally(records, keyOf) {
  const map = new Map()
  for (const record of records) {
    for (const player of record.players) {
      const key = keyOf(player)
      const row = map.get(key) ?? { key, played: 0, won: 0, done: 0 }
      row.played += 1
      row.won += player.won ? 1 : 0
      row.done += player.done ? 1 : 0
      map.set(key, row)
    }
  }
  return [...map.values()]
}

export function getStats(records) {
  return {
    games: records.length,
    missions: tally(records, (p) => p.mission).sort((a, b) => b.won / b.played - a.won / a.played),
    seats: tally(records, (p) => p.seat).sort((a, b) => a.key - b.key),
    reasons: ['mission', 'score', 'crash'].map((key) => ({ key, count: records.filter((r) => r.reason === key).length })),
  }
}
