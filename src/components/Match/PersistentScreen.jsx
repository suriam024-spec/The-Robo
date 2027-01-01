// ผู้ชนะเลือก Persistent Obstacle 1 ใบ ก่อนเริ่มเกมถัดไป (ข้ามได้)
import { useState } from 'react'
import Board from '../Board/Board.jsx'
import { OBSTACLE_TYPES, getObstacleType } from '../../game/obstacles/obstacles.js'
import { addPersistent, PERSISTENT_LIMIT, toPlacedObstacles } from '../../game/obstacles/persistent.js'
import { createRobo } from '../../game/movement/movement.js'

function PersistentScreen({ chooser, list, boardSize, onDone }) {
  const [typeId, setTypeId] = useState(null)
  const [cell, setCell] = useState(null)
  const [removeIndex, setRemoveIndex] = useState(null)
  const full = list.length >= PERSISTENT_LIMIT
  const kept = removeIndex === null ? list : list.filter((_, index) => index !== removeIndex)
  const result = typeId && cell && (!full || removeIndex !== null)
    ? addPersistent(list, { typeId, ...cell }, boardSize, removeIndex)
    : null
  const types = Object.values(OBSTACLE_TYPES)

  return (
    <>
      <Board
        robo={createRobo(boardSize, 'UP')}
        boardSize={boardSize}
        obstacles={toPlacedObstacles(kept)}
        pendingCell={cell}
        pendingTypeId={typeId}
        onCellClick={(row, col) => setCell({ row, col })}
      />
      <div className="side-stack">
        <section className="turn-panel">
          <div className="turn-heading">
            <span className="step-label">PERSISTENT OBSTACLE · {list.length}/{PERSISTENT_LIMIT}</span>
            <h2 id="obstacle-title">
              <span className="highlight-name">{chooser}</span> เลือกอุปสรรคค้างสนาม
            </h2>
          </div>
          {full && (
            <>
              <p className="screen-text">ครบ 3 ใบแล้ว เลือกใบเดิมที่จะถอดออกก่อน</p>
              <ul className="card-row">
                {list.map((item, index) => (
                  <li key={`${item.row}-${item.col}`}>
                    <button
                      type="button"
                      className={`obstacle-choice ${removeIndex === index ? 'selected' : ''}`}
                      onClick={() => setRemoveIndex(index)}
                    >
                      ถอด {getObstacleType(item.typeId).label} ({item.row + 1},{item.col + 1})
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <ul className="card-row persistent-types" aria-label="ชนิดอุปสรรค">
            {types.map((type) => (
              <li key={type.id}>
                <button
                  type="button"
                  className={`obstacle-choice ${typeId === type.id ? 'selected' : ''}`}
                  aria-pressed={typeId === type.id}
                  onClick={() => setTypeId(type.id)}
                >
                  {type.label}
                </button>
              </li>
            ))}
          </ul>
          {result && !result.ok && <p className="placement-message" role="alert">{result.message}</p>}
          <button
            className="primary-button confirm-place-button"
            type="button"
            disabled={!result?.ok}
            onClick={() => onDone(result.list)}
          >
            ยืนยัน แล้วเริ่มเกมใหม่
          </button>
          <button className="text-button" type="button" onClick={() => onDone(list)}>
            ข้าม (ไม่เพิ่มอุปสรรค)
          </button>
        </section>
      </div>
    </>
  )
}

export default PersistentScreen
