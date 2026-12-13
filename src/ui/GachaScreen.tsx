import { useEffect, useMemo, useState } from 'react';
import { ELEMENT_META, TIER_META, ZONES } from '../game/data';
import { oddsRows, rollFate } from '../game/gacha';
import type { FateRoll } from '../game/gacha';
import { useGameStore } from '../game/store';
import { fmt } from '../game/stats';

const STEP_NAMES = ['ธาตุ · เผ่า', 'พรสวรรค์', 'อาชีพ', 'สกิลติดตัว', 'สรุปดวงชะตา'];

export default function GachaScreen() {
  const karma = useGameStore((s) => s.karma);
  const rateUp = useGameStore((s) => s.rateUp);
  const rigid = useGameStore((s) => s.rigid);
  const lives = useGameStore((s) => s.lives);
  const finishGacha = useGameStore((s) => s.finishGacha);
  const setPlayerName = useGameStore((s) => s.setPlayerName);
  const playerName = useGameStore((s) => s.playerName);
  const [roll, setRoll] = useState<FateRoll | null>(null);
  const [step, setStep] = useState(0);
  const [reveal, setReveal] = useState(0);
  const [showOdds, setShowOdds] = useState(false);
  const [name, setName] = useState(playerName || 'อลิส');
  const [revealing, setRevealing] = useState(false);

  const doRoll = () => {
    setRoll(rollFate(karma, rateUp, rigid));
    setStep(0);
    setReveal((n) => n + 1);
  };

  useEffect(() => {
    if (!roll) doRoll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const odds = useMemo(() => oddsRows(karma, rateUp), [karma, rateUp]);
  if (!roll) return null;

  const meta = TIER_META[roll.tier];
  const topElement = roll.klass.school === 'magic' || roll.klass.school === 'holy' || roll.klass.school === 'void'
    ? 'astral'
    : roll.race.tags.includes('Fire') ? 'fire' : 'physical';
  const el = ELEMENT_META[topElement];
  const layers = [
    { key: 'race', label: 'เผ่า', name: roll.race.name, tier: roll.race.tier, desc: roll.race.desc },
    { key: 'talent', label: 'พรสวรรค์', name: roll.talent.name, tier: roll.talent.tier, desc: roll.talent.desc },
    { key: 'class', label: 'อาชีพ', name: roll.klass.name, tier: roll.klass.tier, desc: roll.klass.desc },
  ];

  const awaken = () => {
    setRevealing(true);
    window.setTimeout(() => setRevealing(false), 900);
    if (step < 3) setStep(step + 1);
    else setStep(4);
    setReveal((n) => n + 1);
  };

  const confirm = () => {
    const finalName = name.trim() || 'อลิส';
    setPlayerName(finalName);
    finishGacha(roll);
  };

  return (
    <div className="screen gacha-screen">
      <header className="gacha-head">
        <div>
          <p className="eyebrow">REINCARNATION RITUAL · LIVING WORLD AETHERIA</p>
          <h2>พิธีจุติใหม่</h2>
          <p className="dim">
            ชีวิตที่แล้ว {lives} · กรรมสะสม {karma} · {rigid ? `ล็อกชะตา ${rigid.tier}` : 'ลิขิตอิสระ'}
          </p>
        </div>
        <div className="gacha-head-actions">
          <button className="btn small ghost" onClick={() => setShowOdds((v) => !v)}>
            อัตราจุติ {showOdds ? '▲' : '▼'}
          </button>
          <button className="btn small" onClick={doRoll}>
            สุ่มใหม่
          </button>
        </div>
      </header>

      {showOdds && (
        <div className="odds-panel glass">
          {odds.map((row) => (
            <div className="odds-row" key={row.tier}>
              <span style={{ color: row.meta.color }}>{row.tier}</span>
              <div className="odds-track">
                <i style={{ width: `${Math.min(100, Math.max(1.5, row.pct * 6))}%`, background: row.meta.color }} />
              </div>
              <span className="dim">{row.display}</span>
            </div>
          ))}
        </div>
      )}

      <div className="gacha-body">
        <section className={`fate-stage${revealing ? ' revealing' : ''}`}>
          <div className="fate-beams" aria-hidden="true">
            <i style={{ background: `linear-gradient(180deg, transparent, ${meta.color}, transparent)` }} />
            <i style={{ background: `linear-gradient(180deg, transparent, ${meta.color}, transparent)`, animationDelay: '.08s' }} />
            <i style={{ background: `linear-gradient(180deg, transparent, ${meta.color}, transparent)`, animationDelay: '.16s' }} />
          </div>
          <div className={`fate-card tier-${roll.tier}${revealing ? ' flip' : ''}`} key={reveal} style={{ borderColor: meta.color, boxShadow: `0 0 80px ${meta.glow}` }}>
            <div className="fate-aura" style={{ background: `radial-gradient(circle at 50% 30%, ${meta.glow}, transparent 65%)` }} />
            <div className="fate-tier" style={{ color: meta.color }}>{roll.tier}</div>
            <div className="fate-sigil">{step === 3 ? '✧' : step === 2 ? roll.klass.school.toUpperCase().slice(0, 2) : step === 1 ? '✦' : '◈'}</div>
            <h3>{step === 3 ? 'สกิลจากดวงดวงดาว' : step === 1 ? roll.talent.name : step === 2 ? roll.klass.name : roll.race.name}</h3>
            {step === 0 && (
              <p className="fate-desc">
                <span className="chip" style={{ borderColor: el.color, color: el.color }}>{el.icon} {el.name}</span>
                {roll.race.desc}
              </p>
            )}
            {step === 1 && <p className="fate-desc">{roll.talent.desc}</p>}
            {step === 2 && <p className="fate-desc">{roll.klass.desc}</p>}
            {step === 3 && (
              <div className="skill-reveal">
                {roll.actives.map((s) => (
                  <div className="skill-chip" key={s.id}>
                    <b>{s.glyph}</b>
                    <span>{s.name}</span>
                    <small style={{ color: TIER_META[s.tier].color }}>{s.tier}</small>
                  </div>
                ))}
                {roll.passives.map((s) => (
                  <div className="skill-chip passive" key={s.id}>
                    <b>{s.glyph}</b>
                    <span>{s.name}</span>
                    <small>PASSIVE</small>
                  </div>
                ))}
              </div>
            )}
            <div className="fate-foot">
              <span>{STEP_NAMES[step]}</span>
              <span>{meta.oneIn}</span>
            </div>
          </div>

          <div className="steps">
            {STEP_NAMES.map((label, i) => (
              <div className={`step-dot ${i < step ? 'done' : i === step ? 'active' : ''}`} key={label}>
                <i>{i + 1}</i>
                <span>{label}</span>
              </div>
            ))}
          </div>

          {step < 4 ? (
            <button className="btn primary block" onClick={awaken}>
              {step < 3 ? `เปิดชั้นที่ ${step + 2} · ${STEP_NAMES[step + 1]}` : 'ดูสรุปดวงชะตา'}
            </button>
          ) : (
            <div className="confirm-box glass">
              <label className="field compact">
                <span>ชื่อเกิดใหม่</span>
                <input value={name} maxLength={18} onChange={(e) => setName(e.target.value)} />
              </label>
              <button className="btn primary block" onClick={confirm}>
                เกิดใหม่ใน Centralia
              </button>
              <p className="tiny dim">เริ่มที่ Lv.1 พร้อมอุปกรณ์ F-rank และวิญญาณสำรอง 3 ครั้ง</p>
            </div>
          )}
        </section>

        <aside className="fate-side">
          <div className="layer-list">
            {layers.map((layer, i) => (
              <div className={`layer-row ${step >= i ? 'open' : 'locked'}`} key={layer.key} style={step >= i ? { borderColor: `${TIER_META[layer.tier].color}66` } : undefined}>
                <span className="layer-label">{layer.label}</span>
                {step >= i ? (
                  <>
                    <b>{layer.name}</b>
                    <span className="tier-tag" style={{ color: TIER_META[layer.tier].color }}>{layer.tier}</span>
                  </>
                ) : (
                  <span className="layer-lock">ยังไม่เปิดเผย</span>
                )}
              </div>
            ))}
          </div>

          <div className="side-card glass">
            <h4>ค่าตั้งต้นโดยประมาณ</h4>
            <div className="mirror-grid">
              <div><span>STR</span><b>{roll.race.mods.str ?? 0}</b></div>
              <div><span>AGI</span><b>{roll.race.mods.agi ?? 0}</b></div>
              <div><span>INT</span><b>{roll.race.mods.int ?? 0}</b></div>
              <div><span>VIT</span><b>{roll.race.mods.vit ?? 0}</b></div>
              <div><span>WIS</span><b>{roll.race.mods.wis ?? 0}</b></div>
              <div><span>LUK</span><b>{roll.race.mods.luk ?? 0}</b></div>
            </div>
            <p className="tiny dim">ตัวคูณระดับ {roll.tier}: ×{TIER_META[roll.tier].mult} · เพดาน Lv.{TIER_META[roll.tier].cap === Infinity ? '∞' : fmt(TIER_META[roll.tier].cap)}</p>
          </div>

          <div className="side-card glass">
            <h4>ทางเลือกเมื่อตาย</h4>
            <p className="tiny">
              วิญญาณสำรอง {lives} · ทุกการจุติใหม่เพิ่มกรรม ซึ่งดันอัตราธาตุและอาชีพหายากขึ้น
              การตายจะสลับบทบาทและเผ่าในรอบถัดไป
            </p>
            <div className="zone-mini">
              {Object.values(ZONES).map((z) => (
                <span key={z.id} style={{ color: z.accent }}>{z.name}</span>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
