import { useEffect, useState } from 'react'
import { buildRoboFrames } from './roboPath.js'

// คืน { robo และ obstacles ที่ควรวาดตอนนี้, moving }
// ระหว่างเดินยังแสดง Obstacle สภาพเดิม (ไม่ให้ขึ้นชำรุดก่อนหุ่นไปถึง)
export function useRoboAnimation(robo, lastMove, pendingWarp, boardSize, delay, obstacles) {
  const [state, setState] = useState({ robo, lastMove, pendingWarp, obstacles, before: obstacles, frames: [] })

  // ปรับ state ระหว่าง render เมื่อหุ่นเปลี่ยน (กันภาพกระโดดไปจุดจบก่อนเริ่มเดิน)
  if (state.robo !== robo || state.lastMove !== lastMove || state.pendingWarp !== pendingWarp || state.obstacles !== obstacles) {
    const played = delay > 0 && lastMove && lastMove !== state.lastMove && !state.pendingWarp
    const frames = played ? buildRoboFrames(state.robo, robo, lastMove, boardSize) : []
    const shown = frames.length > 0 ? [state.robo, ...frames] : []
    const before = shown.length > 0 ? state.obstacles : state.before
    setState({ robo, lastMove, pendingWarp, obstacles, before, frames: shown.length > 0 || state.robo !== robo ? shown : state.frames })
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

  const moving = frames.length > 0
  return { robo: frames[0] ?? robo, obstacles: moving ? state.before : obstacles, moving }
}
