import { useMemo, useState } from 'react';
import { TIER_META } from '../game/data';
import { skillIcon } from '../game/icons';
import { ELEMENT_LABEL, SLOT_LABEL, itemScore } from '../game/items';
import { ATTR_META, fmt } from '../game/stats';
import { useDerived, useGameStore } from '../game/store';
import type { Item, Slot } from '../game/types';

type Panel = 'character' | 'inventory' | 'skills' | 'settings';

const SLOTS: Slot[] = ['weapon', 'armor', 'ring', 'relic'];

function ItemLine({ item }: { item: Item }) {
  const parts: string[] = [];
  const s = item.stats;
  if (s.atk) parts.push(`ATK +${s.atk}`);
  if (s.matk) parts.push(`M.ATK +${s.matk}`);
  if (s.def) parts.push(`DEF +${s.def}`);
  if (s.mdef) parts.push(`M.DEF +${s.mdef}`);
  if (s.hp) parts.push(`HP +${s.hp}`);
  if (s.mp) parts.push(`MP +${s.mp}`);
  if (s.critRate) parts.push(`CRIT +${(s.critRate * 100).toFixed(1)}%`);
  if (s.critDmg) parts.push(`CDMG +${(s.critDmg * 100).toFixed(0)}%`);
  if (s.lifesteal) parts.push(`吸血 +${(s.lifesteal * 100).toFixed(0)}%`);
  if (s.moveSpeed) parts.push(`SPD +${(s.moveSpeed * 100).toFixed(0)}%`);
  return <span className="item-stats">{parts.join(' · ')}</span>;
}

export default function Windows({ view, onClose }: { view: Panel; onClose: () => void }) {
  const char = useGameStore((s) => s.char);
  const inventory = useGameStore((s) => s.inventory);
  const equipped = useGameStore((s) => s.equipped);
  const statPoints = char?.statPoints ?? 0;
  const addStat = useGameStore((s) => s.addStat);
  const equip = useGameStore((s) => s.equip);
  const unequip = useGameStore((s) => s.unequip);
  const limitBreak = useGameStore((s) => s.limitBreak);
  const derived = useDerived();
  const sfx = useGameStore((s) => s.sfx);
  const setSfx = useGameStore((s) => s.setSfx);
  const save = useGameStore((s) => s.save);
  const newGame = useGameStore((s) => s.newGame);
  const [filter, setFilter] = useState<Slot | 'all'>('all');
  const [picked, setPicked] = useState<Item | null>(null);

  const items = useMemo(
    () => [...inventory].sort((a, b) => itemScore(b) - itemScore(a)).filter((i) => filter === 'all' || i.slot === filter),
    [inventory, filter],
  );

  if (!char || !derived) return null;
  const meta = TIER_META[char.tier];
  const titles: Record<Panel, string> = {
    character: 'สถานะตัวละคร',
    inventory: 'กระเป๋าเดินทาง',
    skills: 'สกิลและพรสวรรค์',
    settings: 'ตั้งค่า',
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal glass" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div>
            <p className="eyebrow">{char.name} · {char.klass.name}</p>
            <h3>{titles[view]}</h3>
          </div>
          <button className="icon-btn close" aria-label="ปิด" onClick={onClose}>✕</button>
        </header>

        {view === 'character' && (
          <div className="char-view">
            <section className="panel-col">
              <div className="tier-line" style={{ borderColor: meta.color }}>
                <span className="big-tier" style={{ color: meta.color }}>{char.tier}</span>
                <div>
                  <b>{char.race.name}</b>
                  <p className="tiny dim">{char.talent.name} · {char.klass.name}</p>
                </div>
                <button className="btn small ghost" onClick={() => limitBreak()} disabled={char.limitBreak >= 5}>
                  LIMIT {char.limitBreak}/5
                </button>
              </div>
              <div className="stat-grid">
                {ATTR_META.map((a) => (
                  <div className="stat-cell" key={a.key}>
                    <span style={{ color: a.color }}>{a.en}</span>
                    <b>{char.attributes[a.key]}</b>
                    {statPoints > 0 && (
                      <button className="plus" onClick={() => addStat(a.key)}>+</button>
                    )}
                    <small>{a.name}</small>
                  </div>
                ))}
              </div>
              <p className="tiny dim">แต้มเหลือ {statPoints} · กด + เพื่ออัปค่าสถานะ</p>
            </section>
            <section className="panel-col">
              <h4>ค่าสถานะรวม</h4>
              <div className="derived-grid">
                <div><span>HP</span><b>{fmt(derived.maxHp)}</b></div>
                <div><span>MP</span><b>{fmt(derived.maxMp)}</b></div>
                <div><span>P.ATK</span><b>{fmt(derived.patk)}</b></div>
                <div><span>M.ATK</span><b>{fmt(derived.matk)}</b></div>
                <div><span>P.DEF</span><b>{fmt(derived.pdef)}</b></div>
                <div><span>M.DEF</span><b>{fmt(derived.mdef)}</b></div>
                <div><span>CRIT</span><b>{(derived.crit * 100).toFixed(1)}%</b></div>
                <div><span>CDMG</span><b>{(derived.critDmg * 100).toFixed(0)}%</b></div>
                <div><span>SPD</span><b>{derived.moveSpeed.toFixed(2)}</b></div>
                <div><span>吸血</span><b>{(derived.lifesteal * 100).toFixed(1)}%</b></div>
                <div><span>ลดดาเมจ</span><b>{(derived.dmgReduce * 100).toFixed(1)}%</b></div>
                <div><span>ธาตุ</span><b>{ELEMENT_LABEL[derived.element]}</b></div>
              </div>
            </section>
            <section className="panel-col">
              <h4>อุปกรณ์สวมใส่</h4>
              <div className="equip-list">
                {SLOTS.map((slot) => {
                  const item = equipped[slot];
                  return (
                    <div className={`equip-row ${item ? '' : 'empty'}`} key={slot} style={item ? { borderColor: `${TIER_META[item.tier].color}55` } : undefined}>
                      <span className="slot-label">{SLOT_LABEL[slot]}</span>
                      {item ? (
                        <>
                          <b style={{ color: TIER_META[item.tier].color }}>{item.name}</b>
                          <ItemLine item={item} />
                          <button className="btn tiny ghost" onClick={() => unequip(slot)}>ถอด</button>
                        </>
                      ) : (
                        <span className="dim">ว่าง</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {view === 'inventory' && (
          <div className="inv-view">
            <div className="filter-row">
              <button className={`chip btn-chip ${filter === 'all' ? 'on' : ''}`} onClick={() => setFilter('all')}>ทั้งหมด {inventory.length}</button>
              {SLOTS.map((s) => (
                <button key={s} className={`chip btn-chip ${filter === s ? 'on' : ''}`} onClick={() => setFilter(s)}>
                  {SLOT_LABEL[s]}
                </button>
              ))}
            </div>
            <div className="inv-grid">
              {items.map((item) => {
                const on = equipped[item.slot]?.uid === item.uid;
                return (
                  <button
                    key={item.uid}
                    className={`inv-card ${on ? 'equipped' : ''}`}
                    style={{ borderColor: `${TIER_META[item.tier].color}55` }}
                    onClick={() => setPicked(item)}
                  >
                    <span className="inv-tier" style={{ color: TIER_META[item.tier].color }}>{item.tier}</span>
                    <b>{item.name}</b>
                    <small>{SLOT_LABEL[item.slot]}</small>
                    <ItemLine item={item} />
                    {on && <span className="equipped-tag">สวมอยู่</span>}
                  </button>
                );
              })}
              {!items.length && <p className="dim empty-note">ยังไม่มีไอเทมในช่องนี้</p>}
            </div>
            {picked && (
              <div className="item-detail glass">
                <div>
                  <p className="eyebrow">{SLOT_LABEL[picked.slot]} · {picked.tier}</p>
                  <h4 style={{ color: TIER_META[picked.tier].color }}>{picked.name}</h4>
                  <p className="tiny">{picked.desc}</p>
                  <ItemLine item={picked} />
                </div>
                <div className="item-actions">
                  <button className="btn small primary" onClick={() => { equip(picked); setPicked(null); }}>
                    {equipped[picked.slot]?.uid === picked.uid ? 'สวมซ้ำ' : 'สวมใส่'}
                  </button>
                  {equipped[picked.slot]?.uid === picked.uid && (
                    <button className="btn small ghost" onClick={() => { unequip(picked.slot); setPicked(null); }}>ถอด</button>
                  )}
                  <button className="btn small ghost" onClick={() => setPicked(null)}>ปิด</button>
                </div>
              </div>
            )}
          </div>
        )}

        {view === 'skills' && (
          <div className="skills-view">
            <h4>สกิลใช้งาน</h4>
            <div className="skill-cards">
              {char.skills.actives.map((s) => (
                <div className="skill-card" key={s.id} style={{ borderColor: `${TIER_META[s.tier].color}55` }}>
                  <img className="skill-glyph-img" src={skillIcon(s.id, s.element ?? 'physical', 40)} alt="" width={22} height={22} draggable={false} />
                  <div>
                    <b>{s.name} <small style={{ color: TIER_META[s.tier].color }}>{s.tier}</small></b>
                    <p>{s.desc}</p>
                    <div className="tiny dim">
                      {s.effect && (
                        <>พลัง ×{s.effect.power} · รัศมี {s.effect.radius} · MP {s.effect.cost} · CD {s.effect.cd}s</>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <h4>พาสซีฟ</h4>
            <div className="skill-cards">
              {char.skills.passives.map((s) => (
                <div className="skill-card passive" key={s.id}>
                  <img className="skill-glyph-img" src={skillIcon(s.id, 'astral', 40)} alt="" width={22} height={22} draggable={false} />
                  <div>
                    <b>{s.name} <small>{s.tier}</small></b>
                    <p>{s.desc}</p>
                  </div>
                </div>
              ))}
              <div className="skill-card passive">
                <span className="skill-glyph">✦</span>
                <div>
                  <b>{char.talent.name}</b>
                  <p>{char.talent.desc}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {view === 'settings' && (
          <div className="settings-view">
            <label className="toggle-row">
              <span>เสียงเอฟเฟกต์</span>
              <button className={`toggle ${sfx ? 'on' : ''}`} onClick={() => setSfx(!sfx)}><i /></button>
            </label>
            <div className="settings-actions">
              <button className="btn small" onClick={() => { save(); }}>บันทึกทันที</button>
              <button className="btn small ghost" onClick={() => {
                if (window.confirm('ล้างเซฟทั้งหมดและกลับหน้าหลัก?')) { newGame(); onClose(); }
              }}>ล้างเซฟ</button>
            </div>
            <p className="tiny dim">
              คีย์บอร์ด: WASD เดิน · คลิกซ้ายโจมตี · 1–4 สกิล · Space หลบ · Q ป้องกัน · E โต้กลับ · G เปิด God Mode
            </p>
            <p className="tiny dim">บนมือถือ: จอยซ้ายเดิน · ปุ่มขวาโจมตี/สกิล/หลบ/ป้องกัน</p>
          </div>
        )}
      </div>
    </div>
  );
}
