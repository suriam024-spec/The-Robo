// Log Details: สถิติสมดุล + ประวัติแต่ละเกม
import { useState } from 'react'
import { clearHistory, getStats, loadHistory } from '../../data/gameHistory.js'
import { MISSIONS } from '../../game/missions/missions.js'

const REASON = { mission: 'ภารกิจลับ', score: 'คะแนน', crash: 'Crash ครบ' }
const label = (id) => MISSIONS.find((item) => item.id === id)?.label ?? id
const percent = (part, whole) => `${Math.round((100 * part) / whole)}% (${part}/${whole})`

function Table({ head, rows }) {
  return (
    <div className="log-scroll">
      <table className="log-table">
        <thead>
          <tr>{head.map((text) => <th key={text}>{text}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>{row.map((cell, i) => <td key={i}>{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function LogScreen({ onBack }) {
  const [history, setHistory] = useState(loadHistory)
  const [count, setCount] = useState(0)
  const shown = count ? history.filter((r) => r.players.length === count) : history
  const stats = getStats(shown)

  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(history, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'the-robo-history.json'
    link.click()
    URL.revokeObjectURL(url)
  }
  const clear = () => {
    if (!window.confirm('ลบประวัติการเล่นทั้งหมดในเครื่องนี้?')) return
    clearHistory()
    setHistory([])
  }

  return (
    <div className="menu-page">
      <h2 className="menu-title">Log Details</h2>
      <label className="screen-text">
        จำนวนผู้เล่น{' '}
        <select className="speed-select" value={count} onChange={(event) => setCount(Number(event.target.value))}>
          <option value={0}>ทั้งหมด</option>
          {[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} คน</option>)}
        </select>{' '}
        · {stats.games} เกม
      </label>
      {stats.games === 0 ? (
        <p className="screen-text">ยังไม่มีประวัติ เล่นจบ 1 เกมแล้วจะขึ้นที่นี่ (สถานการณ์ทดสอบไม่ถูกนับ)</p>
      ) : (
        <>
          <section className="screen-card">
            <span className="step-label">ภารกิจลับ · เรียงจาก win rate สูงไปต่ำ</span>
            <Table head={['ภารกิจ', 'ชนะ', 'ทำสำเร็จ']} rows={stats.missions.map((m) => [label(m.key), percent(m.won, m.played), percent(m.done, m.played)])} />
            <span className="step-label">จบเกมด้วย</span>
            <Table head={['วิธีจบ', 'สัดส่วน']} rows={stats.reasons.map((r) => [REASON[r.key], percent(r.count, stats.games)])} />
            <span className="step-label">ลำดับการเล่น</span>
            {count === 0 && <p className="screen-text">เลือกจำนวนผู้เล่นเพื่อเทียบลำดับได้แม่นขึ้น</p>}
            <Table head={['คนที่', 'ชนะ']} rows={stats.seats.map((s) => [s.key, percent(s.won, s.played)])} />
          </section>
          {shown.map((game, index) => (
            <details className="screen-card log-game" key={`${game.date}-${index}`}>
              <summary>
                {new Date(game.date).toLocaleString('th-TH')} · ชนะ: {game.players.filter((p) => p.won).map((p) => p.name).join(', ')} ({REASON[game.reason]})
              </summary>
              <p className="screen-text">{game.players.length} คน · กระดาน {game.boardSize}×{game.boardSize} · {game.rounds} รอบ · Crash {game.crashCount} · บอท {game.players.filter((p) => p.bot).length} ตัว</p>
              <Table
                head={['ผู้เล่น', 'คะแนน', 'ภารกิจ']}
                rows={game.players.map((p) => [`${p.won ? '★ ' : ''}${p.name} (คนที่ ${p.seat})`, p.score, `${label(p.mission)}${p.done ? ' ✓' : ''}`])}
              />
            </details>
          ))}
        </>
      )}
      <div className="menu-bar">
        <button className="secondary-button" type="button" onClick={onBack}>← ย้อนกลับ</button>
        <button className="secondary-button" type="button" disabled={history.length === 0} onClick={download}>ส่งออกไฟล์</button>
        <button className="secondary-button" type="button" disabled={history.length === 0} onClick={clear}>ล้างประวัติ</button>
      </div>
    </div>
  )
}

export default LogScreen
