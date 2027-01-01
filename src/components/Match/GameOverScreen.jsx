// M6.1 ชุด B — หน้าจบเกม: ผู้ชนะ เหตุผล ภารกิจและคะแนนของทุกคน
import { describeMission, describeProgress } from '../../utils/missionText.js'

function GameOverScreen({ players, match, crashCount, onBack, onAgain }) {
  const { winners, reason, achievers, reached } = match.result
  const why = (index) => {
    if (reason === 'crash') return `Robo พังครบ ${crashCount} ครั้ง จึงนับคะแนน`
    if (achievers.includes(index)) return achievers.length > 1 ? 'ทำภารกิจครบ และคะแนนสูงสุดในกลุ่มที่ทำครบ' : 'ทำภารกิจครบ'
    return reached.includes(index) ? 'คะแนนถึงเป้า (ไม่มีใครทำภารกิจครบ)' : ''
  }
  return (
    <section className="screen-card">
      <span className="step-label">GAME OVER</span>
      <h2>
        {winners.length > 1 ? 'ชนะร่วมกัน: ' : 'ผู้ชนะ: '}
        <span className="highlight-name">{winners.map((index) => players[index].name).join(', ')}</span>
      </h2>
      {winners.map((index) => (
        <p className="screen-text" key={index}>{players[index].name}: {why(index)}</p>
      ))}
      {players.map((player, index) => (
        <div className="private-card mission-card" key={player.id}>
          <div className="private-card-title">{player.name} · {match.scores[index]} คะแนน{achievers.includes(index) ? ' · ✓ ภารกิจสำเร็จ' : ''}</div>
          <div className="mission-name">{describeMission(match.missionIds[index], match.rules)}</div>
          <p className="private-note">{describeProgress(match, index)}</p>
        </div>
      ))}
      <div className="screen-actions">
        {onAgain && <button className="primary-button" type="button" onClick={onAgain}>เล่นต่ออีกเกม</button>}
        <button className={onAgain ? 'secondary-button' : 'primary-button'} type="button" onClick={onBack}>กลับหน้าแรก</button>
      </div>
    </section>
  )
}

export default GameOverScreen
