// ปุ่มดูกระดานจากหน้าส่งต่ออุปกรณ์ / แลกการ์ด / Hack / จั่ว
import { useState } from 'react'
import Board from '../Board/Board.jsx'

function BoardPeek({ robo, boardSize, obstacles }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="secondary-button peek-button" type="button" onClick={() => setOpen(!open)}>
        {open ? '✕ ปิดบอร์ด' : 'ดูบอร์ด'}
      </button>
      {open && (
        <div className="peek-overlay">
          <Board robo={robo} boardSize={boardSize} obstacles={obstacles} />
        </div>
      )}
    </>
  )
}

export default BoardPeek
