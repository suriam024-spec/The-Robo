// หน้าแรก: เริ่มเกม / ตั้งค่าเกม / ทดสอบ / Log Details
function HomeScreen({ onStart, onSettings, onTest, onLog }) {
  return (
    <section className="screen-card menu-card">
      <button className="primary-button" type="button" onClick={onStart}>เริ่มเกม</button>
      <button className="secondary-button" type="button" onClick={onSettings}>ตั้งค่าเกม</button>
      {onTest && <button className="secondary-button" type="button" onClick={onTest}>ทดสอบ</button>}
      <button className="secondary-button menu-log" type="button" onClick={onLog}>Log Details</button>
    </section>
  )
}

export default HomeScreen
