import { useEffect, useState } from 'react'
import { buildRoboFrames } from './roboPath.js'

// คืน { robo ที่ควรวาดตอนนี้, moving }
export function useRoboAnimation(robo, lastMove, pendingWarp, boardSize, delay) {
  const [state, setState] = useState({ robo, lastMove, pendingWarp, frames: [] })

  // ปรับ state ระหว่าง render เมื่อหุ่นเปลี่ยน (กันภาพกระโดดไปจุดจบก่อนเริ่มเดิน)
  if (state.robo !== robo || state.lastMove !== lastMove || state.pendingWarp !== pendingWarp) {
    const played = delay > 0 && lastMove && lastMove !== state.lastMove && !state.pendingWarp
    const frames = played ? buildRoboFrames(state.robo, robo, lastMove, boardSize) : []
    const shown = frames.length > 0 ? [state.robo, ...frames] : []
    setState({ robo, lastMove, pendingWarp, frames: shown })
  }

  const { frames } = state
  useEffect(() => {
    if (frames.length === 0) return undefined
    const timer = window.setTimeout(
      () => setState((current) => ({ ...current, frames: current.frames.length > 2 ? current.frames.slice(1) : [] })),
      delay,
    )
    return () => window.clearTimeout(timer)
  }, [frames, delay])

  return { robo: frames[0] ?? robo, moving: frames.length > 0 }
}
