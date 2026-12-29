// M6.1 ชุด B — จำตัวเลขกติกาที่ปรับไว้ในเบราว์เซอร์
import { createRules } from './gameConfig.js'

const KEY = 'theRobo.rules'

export function loadRules() {
  try {
    return createRules(JSON.parse(window.localStorage.getItem(KEY)) ?? {})
  } catch {
    return createRules()
  }
}

export function saveRules(rules) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(rules))
  } catch {
    // เบราว์เซอร์ไม่ให้บันทึก: ใช้ค่าได้จนปิดหน้า
  }
}
