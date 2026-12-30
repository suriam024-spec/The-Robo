// ปุ่มจบรอบใช้คำกลาง (อาจไปหน้าจบเกม) — แพตช์ src/App.jsx (node patchApp18.mjs)
import { readFileSync, writeFileSync } from 'node:fs'

const FILE = 'src/App.jsx'
const text = readFileSync(FILE, 'utf8')
if (!text.includes('ไปต่อ ▶ แลกการ์ด')) {
  console.log('ไม่พบข้อความเดิม (อาจแพตช์แล้ว) ไม่ได้แก้ไฟล์')
  process.exit(0)
}
writeFileSync(FILE, text.replace('ไปต่อ ▶ แลกการ์ด', 'จบรอบ · ไปต่อ ▶'))
console.log('แพตช์สำเร็จ')
