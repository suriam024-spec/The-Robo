// ตาบอทให้เห็นกระดาน — แพตช์ src/App.jsx (node patchApp22.mjs)
import { readFileSync, writeFileSync } from 'node:fs'

const FILE = 'src/App.jsx'
const original = readFileSync(FILE, 'utf8')
const eol = original.includes('\r\n') ? '\r\n' : '\n'
let text = original.replace(/\r\n/g, '\n')
if (text.includes('BotStage')) {
  console.log('แพตช์ไว้แล้ว ไม่ต้องทำซ้ำ')
  process.exit(0)
}
const missing = []
function swap(name, anchor, next) {
  if (text.split(anchor).length !== 2) missing.push(name)
  else text = text.replace(anchor, () => next)
}
const css = "import './styles/main.css'\n"
swap('import', css, `${css}import BotStage from './components/Game/BotStage.jsx'\n`)
const anchor = "  const botPlacing = programStage === 'placing' && Boolean(players[currentIndex]?.bot)\n"
swap('สถานะบอท', anchor, `${anchor}  // ตาบอท (นอกหน้ากระดาน) แสดงกระดานแทนหน้าจอของคน / หน้าส่วนรวมวางกระดานไว้คู่กัน
  const actingBot = botStep && botStep.index !== null && players[botStep.index]?.bot ? players[botStep.index] : null
  const botActing = Boolean(actingBot) && phase !== 'board'
  const withBoard = !botActing && ['exchange', 'hack', 'draw'].includes(phase) && players.some((p) => p.bot)
  const BOT_DOING = {
    direction: 'เลือกทิศวน', obstacleStart: 'เตรียมวางอุปสรรค', obstaclePick: 'เลือกช่องวางอุปสรรค',
    obstacleConfirm: 'วางอุปสรรค', obstacleFinish: 'วางอุปสรรคเสร็จ', place: 'วางการ์ด',
    keep: 'เลือกการ์ดที่จะเก็บ', hackSkip: 'ขั้น Hack', drawSkip: 'ขั้นจั่ว Virus',
  }
`)
swap('class', "`game-shell ${isScreenMode ? 'screen-mode' : ''}", "`game-shell ${botActing ? 'bot-acting' : ''} ${withBoard ? 'with-board' : ''} ${isScreenMode ? 'screen-mode' : ''}")
swap('กระดานของตาบอท', "      {phase === 'persistent' && (\n", `      {(botActing || withBoard) && (
        <BotStage
          status={botActing ? \`\${actingBot.name} กำลังคิด… · \${BOT_DOING[botStep.type] ?? ''}\` : ''}
          robo={animation.robo}
          boardSize={boardSize}
          obstacles={animation.obstacles}
          pendingCell={botActing ? pendingCell : undefined}
          pendingTypeId={botActing ? selectedObstacle?.typeId : undefined}
          log={botActing ? turnLog : null}
        />
      )}

      {phase === 'persistent' && (
`)
const typeProp = text.match(/pendingTypeId=\{(?!botActing)([^}]+)\}/)
if (!typeProp) missing.push('pendingTypeId')
else text = text.replace('selectedObstacle?.typeId', () => typeProp[1])
if (missing.length > 0) {
  console.error(`ไม่ได้แก้ไฟล์ใด ๆ: หาจุดแก้ไม่พบ: ${missing.join(', ')}`)
  process.exit(1)
}
writeFileSync(`${FILE}.bak`, original)
writeFileSync(FILE, text.replace(/\n/g, eol))
console.log('แพตช์ให้เห็นกระดานตอนตาบอทสำเร็จ (สำรองเดิมที่ src/App.jsx.bak)')
