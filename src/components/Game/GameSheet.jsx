// pop-up ของตาเล่น: พับเพื่อดูกระดานได้ตลอด และพับเองระหว่างหุ่นเดิน
import { useState } from 'react'

function GameSheet({ title, moving, children }) {
  const [open, setOpen] = useState(true)
  if (moving) return null
  if (!open) {
    return (
      <button className="primary-button sheet-fab" type="button" onClick={() => setOpen(true)}>
        ▲ กลับไปที่ {title}
      </button>
    )
  }
  return (
    <div className="sheet-backdrop">
      <div className="game-sheet" role="dialog" aria-label={title}>
        <div className="sheet-head">
          <strong>{title}</strong>
          <button className="secondary-button" type="button" onClick={() => setOpen(false)}>ดูบอร์ด</button>
        </div>
        <div className="side-stack">{children}</div>
      </div>
    </div>
  )
}

export default GameSheet
