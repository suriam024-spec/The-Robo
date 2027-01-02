// เกมที่มีบอท: แสดงกระดานแทนหน้า "ส่งอุปกรณ์" ตอนตาบอท และวางคู่กับหน้าส่วนรวม
import Board from '../Board/Board.jsx'
import TurnLog from './TurnLog.jsx'

function BotStage({ status, robo, boardSize, obstacles, pendingCell, pendingTypeId, log }) {
  return (
    <section className="bot-stage">
      {status && <p className="bot-status" role="status">{status}</p>}
      <Board robo={robo} boardSize={boardSize} obstacles={obstacles} pendingCell={pendingCell} pendingTypeId={pendingTypeId} />
      {log && <TurnLog entries={log} />}
    </section>
  )
}

export default BotStage
