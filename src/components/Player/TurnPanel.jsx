// M2: แผงตาของผู้เล่น (เริ่มตา / เปิด-ซ่อน Hand และ Secret Mission / จบตา)
// M4.1: Hand แสดง Movement Cards จริง กดเล่นได้ 1 ใบต่อตา + แสดงผลการเดินและกล่องเลือกปลายทาง Hole (แทนแผงทดสอบเดิม)
// M4.2: Hand แสดง Virus Cards จริง (ชื่อ / WITH-HACK / ข้อความย่อ) + ปุ่มสลับใต้กอง ตาละ 1 ครั้ง
// M4.3 กลุ่ม 1-2: Virus ที่ทำงานแล้ว (ขาหัก / ขาหัก+ / ย้อนรอย / กระโดด / โคตรไวรัส / โคตรไวรัส+ / แอนตี้ไวรัส / แอนตี้ไวรัส+)
//   กดแนบกับ Movement ของตาได้ 1 ใบ + กล่อง "VIRUS ที่รอผล" (ทุกคนเห็น) แสดง Virus ที่จะไปติดกับ Movement ใบถัดไป และโล่กัน Virus
// M4.4c: ถ้ามี Crash ในรอบนี้ (roundForcedEnd) แสดงข้อความ และปุ่มจบตาเปลี่ยนเป็น "จบรอบ" (ข้ามผู้เล่นที่เหลือ)
// M4.4a: แสดงบัพ Booster ที่ติดอยู่ (boostBuff) ใต้กล่อง "VIRUS ที่รอผล" — บวกเข้า Movement ทุกใบจนจบเทิร์นหรือ Crash
// M5.1 (ชุด B): ขั้น Program — stage 'placing' ผู้เล่นเลือก Movement 1 ใบ (แนบ Virus ได้) แล้วกดยืนยันวางคว่ำ / stage 'reveal' ทุกคนดูร่วมกัน กดเปิดการ์ดทีละคนแล้วจบตา
// M4.3 กลุ่ม 3 (ชุด B): Virus ซ่อม/ทำให้ชำรุด Obstacle แนบได้เช่นกัน ผลเกิดทันทีหลัง Movement ของตานี้ (ข้อความเตือนใต้การ์ด) + บอกเมื่อผลรอเลือกปลายทาง Hole
import { CRASH_LIMIT } from '../../data/constants.js'
import { MOVEMENT_HAND_SIZE, getCardCommand } from '../../game/cards/movementCards.js'
import { VIRUS_HAND_SIZE, getVirusType } from '../../game/cards/virusCards.js'
import { isAttachableVirus } from '../../game/viruses/virusPlay.js'
import { describeCell, describeCommand, describeLastMove } from '../../utils/describe.js'

// ข้อความบอกผลของ Virus กลุ่ม 3 ที่แนบไว้ (ผลเกิดทันทีหลัง Movement ตานี้ ที่ตำแหน่งสุดท้ายของ Robo)
const IMMEDIATE_VIRUS_NOTES = {
  'repair-yes': 'ซ่อม Obstacle ที่ชำรุดใต้ Robo ให้เต็ม แล้วทำงานเหมือน Robo เพิ่งก้าวลงช่องนั้น',
  'repair-sure': 'ซ่อม Obstacle ที่ชำรุดใต้ Robo แต่ยังไม่ทำงานใน Turn นี้ (ตัวนับเหลือ 1)',
  'repair-why': 'ซ่อม Obstacle ที่ชำรุดใน 8 ช่องรอบ Robo ให้เต็ม มีผลทำงานทันทีเฉพาะ Magnet',
  genius: 'ซ่อม Obstacle ที่ชำรุดใน 8 ช่องรอบ Robo แต่ยังไม่ทำงานใน Turn นี้ (ตัวนับเหลือ 1)',
  'virus-spreader': 'ทำให้ Obstacle ใต้ Robo ชำรุด',
  'virus-dealer': 'ทำให้ Obstacle ใน 8 ช่องรอบ Robo ชำรุด',
}

function TurnPanel({
  players,
  currentIndex,
  turnOrder,
  turnDirectionLabel,
  turnActive,
  handOpen,
  missionOpen,
  crashCount,
  lastMove,
  pendingWarp,
  hand,
  drawCount,
  discardCount,
  cardPlayed,
  virusHand,
  virusDrawCount,
  virusDiscardCount,
  virusSwapped,
  virusPlay,
  boostBuff = 0,
  roundForcedEnd = false,
  attachedVirusUid,
  cardLog,
  stage = 'placing',
  selectedCardUid = null,
  doneFlags = [],
  nextRevealerName = '',
  lastReveal = false,
  onSelectCard,
  onConfirmPlace,
  onReveal,
  onStartTurn,
  onToggleHand,
  onToggleMission,
  onSwapVirus,
  onToggleAttachVirus,
  onChooseWarp,
  onEndTurn,
  onResetGame,
}) {
  const currentPlayer = players[currentIndex]
  const isReveal = stage === 'reveal'
  const isChoosingWarp = Boolean(pendingWarp)
  // สลับ Virus ใต้กองได้ตาละ 1 ครั้ง และเฉพาะตอนมี Virus ครบ 2 ใบ (V3)
  const virusHandFull = virusHand.length >= VIRUS_HAND_SIZE
  const canSwapVirus = virusHandFull && !virusSwapped
  // Virus ที่แนบกับ Movement ของตานี้ (ถ้ามี) — ใช้แสดงข้อความเตือนใต้การ์ด Movement
  const attachedCard = virusHand.find((item) => item.uid === attachedVirusUid) ?? null
  const attachedType = attachedCard ? getVirusType(attachedCard.typeId) : null
  // ข้อความบอกว่า Virus ที่แนบไว้จะมีผลกับอะไร (ผลไม่ได้เกิดกับ Movement ของตานี้ ยกเว้นที่แนบแล้วถูกยกเลิก)
  const attachedNote = !attachedCard
    ? ''
    : attachedCard.typeId === 'anti-virus'
      ? 'จะกัน Virus ใบถัดไปที่ถูกใช้ (ไม่ใช่ใบที่แนบตานี้)'
      : attachedCard.typeId === 'anti-virus-plus'
        ? 'จะกัน Virus ทุกใบที่ใช้หลังจากนี้จนจบ Turn'
        : attachedCard.typeId === 'loose-bolt'
          ? 'Movement ใบถัดไปที่ถูกเปิดจะทำ Virus → Movement (ถ้าใบนั้นแนบ Virus ซ่อม/ทำให้ชำรุด Obstacle มา มันจะทำงานก่อนเดิน)'
          : IMMEDIATE_VIRUS_NOTES[attachedCard.typeId]
          ? `ผลเกิดทันทีหลัง Movement ตานี้: ${IMMEDIATE_VIRUS_NOTES[attachedCard.typeId]}`
          : 'ผลจะไปติด Movement ใบถัดไป (ไม่ใช่ใบที่เล่นตานี้)'
  const hasVirusPlayItems =
    virusPlay.pending.length > 0 || virusPlay.blockNext !== null || virusPlay.blockTurn !== null
  const ownerName = (index) => players[index]?.name ?? '?'

  return (
    <section className="turn-panel" aria-labelledby="turn-title">
      <div className="turn-heading">
        <span className="step-label">
          {isReveal ? 'REVEAL · เปิดการ์ด' : 'PROGRAM · วางการ์ดคว่ำ'} · {turnDirectionLabel}
        </span>
        <h2 id="turn-title">
          {isReveal ? 'เปิดการ์ดของ' : 'ตาวางการ์ดของ'}{' '}
          <span className="highlight-name">{currentPlayer.name}</span>
        </h2>
      </div>

      <ol className="turn-order" aria-label="ลำดับตาของผู้เล่น">
        {turnOrder.map((playerIndex) => (
          <li
            className={`turn-chip ${playerIndex === currentIndex ? 'current' : ''}`}
            key={players[playerIndex].id}
          >
            {players[playerIndex].name}
            {doneFlags[playerIndex] ? ' ✓' : ''}
          </li>
        ))}
      </ol>

      {!turnActive && (
        <div className="turn-ready">
          <p className="screen-text">
            ส่งอุปกรณ์ให้ {currentPlayer.name} แล้วกดเริ่มวางการ์ด
            Hand และ Secret Mission จะยังถูกซ่อนไว้จนกว่าจะกดปุ่ม
          </p>
          <button className="primary-button" type="button" onClick={onStartTurn}>
            เริ่มวางการ์ด · {currentPlayer.name}
          </button>
        </div>
      )}

      {turnActive && (
        <div className="turn-active">
          {!isReveal && (
          <div className="private-toggles">
            <button
              className={`toggle-button ${handOpen ? 'open' : ''}`}
              type="button"
              aria-expanded={handOpen}
              onClick={onToggleHand}
            >
              {handOpen ? 'ซ่อน Hand' : 'เปิด Hand'}
            </button>
            <button
              className={`toggle-button ${missionOpen ? 'open' : ''}`}
              type="button"
              aria-expanded={missionOpen}
              onClick={onToggleMission}
            >
              {missionOpen ? 'ซ่อน Secret Mission' : 'เปิด Secret Mission'}
            </button>
          </div>
          )}

          <p className="private-note" aria-live="polite">
            Movement กองจั่ว {drawCount} ใบ · กองทิ้ง {discardCount} ใบ
            {' | '}
            Virus กองจั่ว {virusDrawCount} ใบ · กองทิ้ง {virusDiscardCount} ใบ
            {cardLog ? ` · ล่าสุด: ${cardLog}` : ''}
          </p>

          <div className="private-card">
            <div className="private-card-title">
              VIRUS ที่รอผล <span>· ติดกับ Movement ใบถัดไป / โล่กัน Virus</span>
            </div>
            {!hasVirusPlayItems ? (
              <p className="private-note">ไม่มี</p>
            ) : (
              <ul className="card-row">
                {virusPlay.pending.map((item) => {
                  const type = getVirusType(item.typeId)
                  return (
                    <li className="game-card virus-card" key={item.uid}>
                      {type ? type.label : item.typeId} · จาก {ownerName(item.ownerIndex)}
                      {item.typeId === 'loose-bolt' ? ' · Movement ใบถัดไปทำ Virus → Movement' : ''}
                    </li>
                  )
                })}
                {virusPlay.blockNext && (
                  <li className="game-card virus-card" key={virusPlay.blockNext.uid}>
                    แอนตี้ไวรัส · จาก {ownerName(virusPlay.blockNext.ownerIndex)} · Virus ใบถัดไปไม่ทำงาน
                  </li>
                )}
                {virusPlay.blockTurn && (
                  <li className="game-card virus-card" key={virusPlay.blockTurn.uid}>
                    แอนตี้ไวรัส+ · จาก {ownerName(virusPlay.blockTurn.ownerIndex)} · Virus ทุกใบไม่ทำงานจนจบ Turn
                  </li>
                )}
              </ul>
            )}
          </div>
          {roundForcedEnd && (
            <p className="private-note">
              Crash! รอบนี้จบทันที ผู้เล่นที่เหลือข้ามตา กด จบรอบ เพื่อปิดรอบและเริ่มรอบใหม่ที่ผู้เล่นคนแรก (Virus ที่รอผลอยู่จะถูกล้าง)
            </p>
          )}
          {boostBuff > 0 && (
            <p className="private-note">
              บัพ Booster ที่ติดอยู่ +{boostBuff} ก้าว · บวกเข้า Movement ทุกใบที่เล่นต่อจากนี้ (รวมการ์ดหัน) จนจบเทิร์น หรือจน Robo Crash
            </p>
          )}

          {!isReveal && handOpen && (
            <div className="private-card hand-card">
              <div className="private-card-title">
                HAND <span>· เห็นได้เฉพาะ {currentPlayer.name}</span>
              </div>

              <div className="card-group-label">
                Movement Cards ({hand.length}) · กดการ์ดเพื่อเลือกวางคว่ำ (ต้องวาง 1 ใบ)
              </div>
              {hand.length === 0 ? (
                <p className="private-note">
                  มือว่าง ไม่มี Movement ให้วางรอบนี้ (จะเติมให้ครบ {MOVEMENT_HAND_SIZE} ใบปลายรอบ)
                </p>
              ) : (
                <div className="test-command-grid">
                  {hand.map((card) => {
                    const command = getCardCommand(card)
                    return (
                      <button
                        className="test-command-button"
                        key={card.uid}
                        type="button"
                        disabled={!command}
                        aria-pressed={selectedCardUid === card.uid}
                        onClick={() => onSelectCard(card.uid)}
                      >
                        <span className="test-command-name">
                          {selectedCardUid === card.uid ? '✓ ' : ''}
                          {command ? command.label : card.typeId}
                        </span>
                        <span className="test-command-desc">{command ? describeCommand(command) : ''}</span>
                      </button>
                    )
                  })}
                </div>
              )}

              {selectedCardUid && (
                <p className="private-note">
                  เลือกวาง {getCardCommand(hand.find((item) => item.uid === selectedCardUid) ?? {})?.label ?? ''} แล้ว กดยืนยันด้านล่างเพื่อวางคว่ำ (วางแล้วเปลี่ยนไม่ได้)
                </p>
              )}
              {attachedType && !cardPlayed && (
                <p className="private-note">
                  แนบ {attachedType.label} ไว้แล้ว (จะทำงานตอนเปิดการ์ดของคุณ): {attachedNote}
                </p>
              )}

              <div className="card-group-label">
                Virus Cards ({virusHand.length}) · แนบกับ Movement ที่วางได้ 1 ใบ
              </div>
              {virusHand.length === 0 ? (
                <p className="private-note">
                  มือ Virus ว่าง จะจั่วให้ครบ {VIRUS_HAND_SIZE} ใบเมื่อจบตา
                </p>
              ) : (
                <ul className="card-row">
                  {virusHand.map((card) => {
                    const type = getVirusType(card.typeId)
                    return (
                      <li className="game-card virus-card" key={card.uid}>
                        <div>
                          {type ? type.label : card.typeId}
                          {type ? ` · ${type.kind}` : ''}
                        </div>
                        <p className="private-note">{type ? type.summary : ''}</p>
                        {isAttachableVirus(card.typeId) ? (
                          <button
                            className={`toggle-button ${attachedVirusUid === card.uid ? 'open' : ''}`}
                            type="button"
                            aria-pressed={attachedVirusUid === card.uid}
                            disabled={cardPlayed || isChoosingWarp}
                            onClick={() => onToggleAttachVirus(card.uid)}
                          >
                            {attachedVirusUid === card.uid
                              ? '✓ แนบอยู่ (กดเพื่อยกเลิก)'
                              : 'แนบกับ Movement ตานี้'}
                          </button>
                        ) : (
                          <p className="private-note">ยังใช้งานไม่ได้ (ผลของการ์ดนี้ยังไม่ได้ทำ)</p>
                        )}
                        <button
                          className="secondary-button"
                          type="button"
                          disabled={!canSwapVirus}
                          onClick={() => onSwapVirus(card.uid)}
                        >
                          ใต้กอง + จั่วใหม่
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
              <p className="private-note">
                {virusSwapped
                  ? 'สลับ Virus ใต้กองแล้วในตานี้ (ตาละ 1 ครั้ง)'
                  : virusHandFull
                    ? 'สลับ Virus 1 ใบไปไว้ใต้กอง แล้วจั่วใบบนสุดมาแทนได้ตาละ 1 ครั้ง'
                    : `สลับใต้กองได้เฉพาะตอนมี Virus ครบ ${VIRUS_HAND_SIZE} ใบ`}
              </p>
            </div>
          )}

          {!isReveal && missionOpen && (
            <div className="private-card mission-card">
              <div className="private-card-title">
                SECRET MISSION <span>· ข้อมูลทดสอบชั่วคราว</span>
              </div>
              <div className="mission-name">{currentPlayer.mission}</div>
              <p className="private-note">เห็นได้เฉพาะ {currentPlayer.name} เท่านั้น</p>
            </div>
          )}

          {isReveal && !cardPlayed && (
            <div className="turn-ready">
              <p className="screen-text">
                ทุกคนวางการ์ดคว่ำครบแล้ว ถึงตาเปิดการ์ดของ {currentPlayer.name} (ทุกคนดูหน้าจอร่วมกันได้)
              </p>
              <button className="primary-button" type="button" onClick={onReveal}>
                เปิดการ์ดของ {currentPlayer.name}
              </button>
            </div>
          )}

          {isReveal && cardPlayed && (
          <div className="private-card">
            <div className="private-card-title">ผลการเคลื่อนที่ · {currentPlayer.name}</div>

            <div className="crash-counter" aria-live="polite">
              <span className="crash-label">CRASH</span>
              <strong>{crashCount} / {CRASH_LIMIT}</strong>
              <span className="crash-note">แสดงผลอย่างเดียว</span>
            </div>

            {isChoosingWarp && (
              <div className="warp-chooser" role="group" aria-label="เลือกปลายทางของ The Hole">
                <p className="warp-note">
                  Robo ก้าวเข้า The Hole ที่ {describeCell(pendingWarp.row, pendingWarp.col)}
                  เลือกปลายทางที่จะวาร์ปไป (ช่องที่เลือกได้ถูกไฮไลต์บนกระดาน)
                </p>
                {pendingWarp.source === 'virus' && (
                  <p className="warp-note">Hole นี้เกิดจากผลของ Virus ที่แนบกับ Movement ตานี้</p>
                )}
                {pendingWarp.thenMovement && (
                  <p className="warp-note">
                    น็อตหลุด: Virus ทำงานก่อน Movement ใบนี้ยังไม่ได้เดิน จะเดินต่อจากช่องที่วาร์ปไปหลังเลือกปลายทางเสร็จ
                  </p>
                )}
                {lastMove?.virusDeferred && (
                  <p className="warp-note">
                    {lastMove.virusDeferred.label} (จาก {lastMove.virusDeferred.ownerName}) จะทำงานต่อหลังเลือกปลายทางเสร็จ
                  </p>
                )}
                <div className="warp-choice-list">
                  {pendingWarp.destinations.map((item) => (
                    <button
                      className="warp-choice-button"
                      key={item.uid}
                      type="button"
                      onClick={() => onChooseWarp(item.uid)}
                    >
                      Hole ที่ {describeCell(item.row, item.col)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="test-result" aria-live="polite">
              {lastMove ? describeLastMove(lastMove) : `${currentPlayer.name} ไม่มี Movement ให้วางในรอบนี้ (ข้ามตา)`}
            </p>
          </div>
          )}

          {!isReveal && (
            <button
              className="primary-button end-turn-button"
              type="button"
              disabled={hand.length > 0 && !selectedCardUid}
              onClick={onConfirmPlace}
            >
              {hand.length === 0
                ? 'ไม่มีการ์ดให้วาง · ส่งต่อ'
                : selectedCardUid
                  ? 'ยืนยันวางการ์ดคว่ำ · ส่งต่อ'
                  : 'เปิด Hand แล้วเลือก Movement 1 ใบก่อน'}
            </button>
          )}

          {isReveal && cardPlayed && (
            <button
              className="primary-button end-turn-button"
              type="button"
              disabled={isChoosingWarp}
              onClick={onEndTurn}
            >
              {isChoosingWarp
                ? 'เลือกปลายทาง Hole ก่อนจบตา'
                : roundForcedEnd
                  ? 'จบรอบ · ข้ามผู้เล่นที่เหลือ'
                  : lastReveal
                    ? 'จบรอบ · เริ่มรอบใหม่'
                    : `จบตา · เปิดการ์ดของ ${nextRevealerName}`}
            </button>
          )}
        </div>
      )}

      <button className="text-button" type="button" onClick={onResetGame}>
        รีเซ็ตเกม (กลับไปตั้งค่าผู้เล่น)
      </button>
    </section>
  )
}

export default TurnPanel