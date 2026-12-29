// M6.1 ชุด B — คะแนนของทุกคน (เปิดเผย)
function ScorePanel({ players, match, crashCount }) {
  return (
    <section className="screen-card">
      <span className="step-label">SCORE · CRASH {crashCount} / {match.rules.crashLimit}</span>
      <p className="screen-text">
        {players.map((player, index) => (
          <span key={player.id}>
            {index > 0 ? ' · ' : ''}
            {player.name} <strong className="highlight-name">{match.scores[index]} / {match.rules.scoreTarget}</strong>
          </span>
        ))}
      </p>
    </section>
  )
}

export default ScorePanel
