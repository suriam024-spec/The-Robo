// บันทึกเหตุการณ์ของเกมนี้ (ใหม่สุดอยู่บน) แสดงเฉพาะสิ่งที่เปิดเผยแล้ว
function TurnLog({ entries }) {
  return (
    <aside className="turn-log" aria-live="polite">
      <strong>บันทึกเหตุการณ์</strong>
      {entries.length === 0 && <p>ยังไม่มีการเปิดการ์ด</p>}
      <ol>
        {entries.map((entry, index) => (
          <li key={entries.length - index}>
            <b>{entry.who}</b> {entry.text}
            {entry.result && <em> · {entry.result}</em>}
          </li>
        ))}
      </ol>
    </aside>
  )
}

export default TurnLog
