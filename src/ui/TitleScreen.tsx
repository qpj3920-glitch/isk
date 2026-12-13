import { useState } from 'react';
import { TIER_META, ZONES } from '../game/data';
import { useGameStore } from '../game/store';
import type { Tier } from '../game/types';

const ODDS: Tier[] = ['F', 'E', 'D', 'C', 'B', 'A', 'S', 'SR', 'SSR', 'EX'];

export default function TitleScreen() {
  const hasSave = useGameStore((s) => s.hasSave);
  const char = useGameStore((s) => s.char);
  const lives = useGameStore((s) => s.lives);
  const karma = useGameStore((s) => s.karma);
  const playerName = useGameStore((s) => s.playerName);
  const setPlayerName = useGameStore((s) => s.setPlayerName);
  const beginRoll = useGameStore((s) => s.beginRoll);
  const continueSave = useGameStore((s) => s.continueSave);
  const newGame = useGameStore((s) => s.newGame);
  const [name, setName] = useState(playerName || 'อลิส');

  const startFresh = () => {
    setPlayerName(name.trim() || 'อลิส');
    if (hasSave && !window.confirm('ล้างวิญญาณเดิมและเริ่มจุติใหม่หรือไม่?')) return;
    newGame();
    setPlayerName(name.trim() || 'อลิส');
    beginRoll();
  };

  return (
    <div className="screen title-screen">
      <div className="title-glow" />
      <div className="title-inner">
        <p className="eyebrow">ISEKAI · MMORPG · OPEN WORLD</p>
        <h1 className="game-logo">
          CHRONICLES <span>OF</span> AETHERIA
        </h1>
        <p className="game-logo-th">พงศาวดารแห่งแอธิเรีย</p>
        <p className="tagline">
          ตายแล้วเกิดใหม่ในโลกที่พระเจ้ากรีดรอยแยกไว้ — จุติ 4 ชั้น เลือกเผ่า พรสวรรค์ อาชีพ
          และสกิลด้วยลิขิตของคุณเอง
        </p>

        <div className="title-card glass">
          <label className="field">
            <span>ชื่อนักเดินทาง</span>
            <input
              value={name}
              maxLength={18}
              onChange={(e) => setName(e.target.value)}
              placeholder="ตั้งชื่อตัวละคร"
            />
          </label>
          <div className="title-actions">
            <button className="btn primary lg" onClick={startFresh}>
              จุติใหม่ <small>ROLL 4 LAYERS</small>
            </button>
            {hasSave && (
              <button className="btn ghost lg" onClick={() => continueSave()}>
                เล่นต่อ <small>{char ? `Lv.${char.level} · ${char.race.name}` : 'SAVE DATA'}</small>
              </button>
            )}
          </div>
          {hasSave && char && (
            <div className="save-summary">
              <span className="chip tier" style={{ color: TIER_META[char.tier].color, borderColor: TIER_META[char.tier].color }}>
                {char.tier}
              </span>
              <span>{char.name}</span>
              <span className="dim">{char.klass.name}</span>
              <span className="dim">ชีวิตที่เหลือ {lives}</span>
              <span className="dim">กรรม {karma}</span>
            </div>
          )}
        </div>

        <div className="zone-strip">
          {Object.values(ZONES).map((z) => (
            <div className="zone-pill" key={z.id} style={{ borderColor: `${z.accent}55` }}>
              <i style={{ background: z.accent }} />
              <b>{z.name}</b>
              <small>{z.en}</small>
            </div>
          ))}
        </div>

        <div className="odds-strip glass">
          <span className="odds-label">อัตราจุติ</span>
          {ODDS.map((t) => (
            <span className="odds-item" key={t} style={{ color: TIER_META[t].color }}>
              <b>{t}</b>
              <small>{TIER_META[t].rate}</small>
            </span>
          ))}
        </div>

        <p className="title-foot">
          WASD / ลากหน้าจอเพื่อเดิน · คลิกซ้ายโจมตี · 1–4 สกิล · Space หลบ · Q ป้องกัน · E โต้กลับ
        </p>
      </div>
    </div>
  );
}
