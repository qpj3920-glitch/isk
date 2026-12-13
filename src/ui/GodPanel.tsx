import { useEffect, useMemo, useState } from 'react';
import { CLASSES, ELEMENT_META, MONSTERS, RACES, TIER_META, TIER_ORDER, ZONES } from '../game/data';
import { generateItem, SLOT_LABEL } from '../game/items';
import { engine } from '../game/runtime';
import { useGameStore } from '../game/store';
import { runCommand } from '../game/commands';
import { ATTR_META, fmt } from '../game/stats';
import type { Slot, Tier, ZoneId } from '../game/types';

type Tab = 'character' | 'stats' | 'items' | 'monsters' | 'world' | 'gacha' | 'shortcuts' | 'audit';

const TABS: { id: Tab; label: string; glyph: string }[] = [
  { id: 'character', label: 'ตัวละคร', glyph: '◉' },
  { id: 'stats', label: 'ค่าสถานะ', glyph: '⚖' },
  { id: 'items', label: 'ไอเทม', glyph: '▤' },
  { id: 'monsters', label: 'มอนสเตอร์', glyph: '☠' },
  { id: 'world', label: 'โลก/อากาศ', glyph: '◈' },
  { id: 'gacha', label: 'ล็อกกาชา', glyph: '✧' },
  { id: 'shortcuts', label: 'คำสั่งลัด', glyph: '⚡' },
  { id: 'audit', label: 'Audit Log', glyph: '≡' },
];

const TIERS = TIER_ORDER as readonly Tier[];
const SLOTS: Slot[] = ['weapon', 'armor', 'ring', 'relic'];

export default function GodPanel({ onClose }: { onClose: () => void }) {
  const char = useGameStore((s) => s.char);
  const hud = useGameStore((s) => s.hud);
  const godmode = useGameStore((s) => s.godmode);
  const vanish = useGameStore((s) => s.vanish);
  const setGodmode = useGameStore((s) => s.setGodmode);
  const setVanish = useGameStore((s) => s.setVanish);
  const setPlayerName = useGameStore((s) => s.setPlayerName);
  const pushToast = useGameStore((s) => s.pushToast);
  const addItem = useGameStore((s) => s.addItem);
  const inventory = useGameStore((s) => s.inventory);
  const rigid = useGameStore((s) => s.rigid);
  const setRigged = useGameStore((s) => s.setRigged);
  const rateUp = useGameStore((s) => s.rateUp);
  const setRateUp = useGameStore((s) => s.setRateUp);
  const karma = useGameStore((s) => s.karma);
  const grantKarma = useGameStore((s) => s.grantKarma);
  const world = useGameStore((s) => s.world);
  const audit = useGameStore((s) => s.audit);
  const [tab, setTab] = useState<Tab>('character');
  const [name, setName] = useState(char?.name || '');
  const [level, setLevel] = useState(hud.level);
  const [attrs, setAttrs] = useState({ ...(char?.attributes || { str: 10, agi: 10, int: 10, vit: 10, wis: 10, luk: 10 }) });
  const [itemTier, setItemTier] = useState<Tier>('S');
  const [itemSlot, setItemSlot] = useState<Slot>('weapon');
  const [itemLevel, setItemLevel] = useState(50);
  const [monsterId, setMonsterId] = useState(MONSTERS[0].id);
  const [monsterLevel, setMonsterLevel] = useState(50);
  const [hordeN, setHordeN] = useState(6);
  const [rigTier, setRigTier] = useState<Tier>(rigid?.tier ?? 'SSR');
  const [rigRace, setRigRace] = useState(rigid?.raceId ?? '');
  const [rigClass, setRigClass] = useState(rigid?.classId ?? '');
  const [rate, setRate] = useState(rateUp);
  const [karmaInput, setKarmaInput] = useState(karma);
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const meta = char ? TIER_META[char.tier] : null;
  const eventLeft = world.event !== 'none' && world.eventUntil > Date.now()
    ? Math.ceil((world.eventUntil - Date.now()) / 1000) : 0;
  const auditList = useMemo(() => [...audit].reverse().slice(0, 60), [audit]);

  if (!char) return null;

  const applyLevel = () => engine.setLevel(Math.max(1, Math.min(999, Math.round(level))));
  const applyAttrs = () => engine.setAttributes(attrs);
  const doubleAttrs = () => {
    const next = { ...attrs };
    (Object.keys(next) as (keyof typeof next)[]).forEach((k) => { next[k] = Math.min(999999, next[k] * 2); });
    setAttrs(next);
    engine.setAttributes(next);
  };
  const spawnItems = () => {
    addItem(generateItem(itemTier, itemSlot, itemLevel), true);
    pushToast({ text: `สร้าง ${SLOT_LABEL[itemSlot]} ระดับ ${itemTier}`, sub: `Lv.${itemLevel}`, kind: 'gold', tier: itemTier });
  };
  const spawnSet = () => {
    SLOTS.forEach((slot) => addItem(generateItem(itemTier, slot, itemLevel), true));
    pushToast({ text: `สร้างชุด ${itemTier} ครบ 4 ชิ้น`, sub: `Lv.${itemLevel}`, kind: 'gold', tier: itemTier });
  };
  const applyRig = () => {
    setRigged({
      tier: rigTier,
      raceId: rigRace || undefined,
      classId: rigClass || undefined,
    });
    pushToast({ text: `ล็อกชะตา ${rigTier}`, sub: 'จะมีผลกับการจุติครั้งถัดไป', kind: 'gold', tier: rigTier });
  };
  const quick = (cmd: string) => {
    const res = runCommand(cmd);
    pushToast({ text: res.message.split('\n')[0], kind: res.ok ? 'success' : 'danger' });
  };

  return (
    <div className="modal-backdrop god-backdrop">
      <div className="god-panel glass">
        <header className="god-head">
          <div>
            <p className="eyebrow">ADMIN · GOD MODE · THE ARCHITECT</p>
            <h3>แผงควบคุมพระเจ้า</h3>
          </div>
          <div className="god-head-right">
            <span className="chip" style={{ color: meta?.color, borderColor: `${meta?.color}66` }}>{char.tier} · Lv.{hud.level}</span>
            <span className="chip">กรรม {karma}</span>
            <button className="icon-btn close" aria-label="ปิด" onClick={onClose}>✕</button>
          </div>
        </header>

        <div className="god-body">
          <nav className="god-tabs">
            {TABS.map((t) => (
              <button key={t.id} className={`god-tab ${tab === t.id ? 'on' : ''}`} onClick={() => setTab(t.id)}>
                <span>{t.glyph}</span>
                {t.label}
              </button>
            ))}
          </nav>

          <div className="god-content">
            {tab === 'character' && (
              <div className="god-section">
                <div className="god-row">
                  <label className="field compact">
                    <span>ชื่อตัวละคร</span>
                    <input value={name} maxLength={18} onChange={(e) => setName(e.target.value)} />
                  </label>
                  <button className="btn small" onClick={() => { setPlayerName(name); pushToast({ text: 'เปลี่ยนชื่อแล้ว', kind: 'success' }); }}>บันทึกชื่อ</button>
                </div>
                <div className="god-row">
                  <label className="field compact">
                    <span>เลเวล ({hud.level})</span>
                    <input type="number" min={1} max={999} value={level} onChange={(e) => setLevel(Number(e.target.value))} />
                  </label>
                  <button className="btn small" onClick={applyLevel}>ตั้งเลเวล</button>
                  <button className="btn small ghost" onClick={() => { setLevel(999); engine.setLevel(999); }}>Lv.999</button>
                </div>
                <div className="god-toggles">
                  <label className="toggle-row">
                    <span>God Mode (อมตะ)</span>
                    <button className={`toggle ${godmode ? 'on' : ''}`} onClick={() => setGodmode(!godmode)}><i /></button>
                  </label>
                  <label className="toggle-row">
                    <span>Vanish (มอนสเตอร์ไม่สนใจ)</span>
                    <button className={`toggle ${vanish ? 'on' : ''}`} onClick={() => setVanish(!vanish)}><i /></button>
                  </label>
                </div>
                <div className="god-btns">
                  <button className="btn small" onClick={() => engine.healPlayer()}>ฟื้นฟูเต็ม</button>
                  <button className="btn small" onClick={() => engine.revivePlayer()}>ชุบชีวิต</button>
                  <button className="btn small danger" onClick={() => engine.smitePlayer()}>☄ คำพิพากษา</button>
                </div>
                <div className="god-info">
                  <div><span>HP</span><b>{fmt(hud.hp)} / {fmt(hud.maxHp)}</b></div>
                  <div><span>MP</span><b>{fmt(hud.mp)} / {fmt(hud.maxMp)}</b></div>
                  <div><span>เผ่า</span><b>{char.race.name}</b></div>
                  <div><span>พรสวรรค์</span><b>{char.talent.name}</b></div>
                  <div><span>อาชีพ</span><b>{char.klass.name}</b></div>
                  <div><span>ธาตุ</span><b style={{ color: ELEMENT_META[char.race.tags.includes('Fire') ? 'fire' : 'physical'].color }}>{ELEMENT_META[char.race.tags.includes('Fire') ? 'fire' : 'physical'].name}</b></div>
                </div>
              </div>
            )}

            {tab === 'stats' && (
              <div className="god-section">
                <p className="tiny dim">แก้ค่าดิบได้ 1–999,999 · ค่าสถานะรวมคำนวณใหม่อัตโนมัติ</p>
                <div className="attr-editor">
                  {ATTR_META.map((a) => (
                    <label className="field compact" key={a.key}>
                      <span style={{ color: a.color }}>{a.en} · {a.name}</span>
                      <input
                        type="number"
                        min={1}
                        max={999999}
                        value={attrs[a.key]}
                        onChange={(e) => setAttrs({ ...attrs, [a.key]: Number(e.target.value) })}
                      />
                    </label>
                  ))}
                </div>
                <div className="god-btns">
                  <button className="btn small primary" onClick={applyAttrs}>ใช้ค่าทั้งหมด</button>
                  <button className="btn small ghost" onClick={doubleAttrs}>×2 ทุกค่า</button>
                  <button className="btn small ghost" onClick={() => { setAttrs({ str: 10, agi: 10, int: 10, vit: 10, wis: 10, luk: 10 }); engine.setAttributes({ str: 10, agi: 10, int: 10, vit: 10, wis: 10, luk: 10 }); }}>รีเซ็ตพื้นฐาน</button>
                </div>
              </div>
            )}

            {tab === 'items' && (
              <div className="god-section">
                <div className="god-row wrap">
                  {TIERS.map((t) => (
                    <button key={t} className={`chip btn-chip ${itemTier === t ? 'on' : ''}`} style={itemTier === t ? { color: TIER_META[t].color, borderColor: TIER_META[t].color } : undefined} onClick={() => setItemTier(t)}>{t}</button>
                  ))}
                </div>
                <div className="god-row wrap">
                  {SLOTS.map((s) => (
                    <button key={s} className={`chip btn-chip ${itemSlot === s ? 'on' : ''}`} onClick={() => setItemSlot(s)}>{SLOT_LABEL[s]}</button>
                  ))}
                  <label className="field compact inline">
                    <span>Lv.</span>
                    <input type="number" min={1} max={999} value={itemLevel} onChange={(e) => setItemLevel(Number(e.target.value))} />
                  </label>
                </div>
                <div className="god-btns">
                  <button className="btn small primary" onClick={spawnItems}>สร้างชิ้นเดียว</button>
                  <button className="btn small" onClick={spawnSet}>สร้างครบชุด 4 ชิ้น</button>
                </div>
                <p className="tiny dim">กระเป๋าปัจจุบัน {inventory.length} ชิ้น · ไอเทมจะถูกเพิ่มแบบไม่แจ้งเตือนทีละชิ้น</p>
              </div>
            )}

            {tab === 'monsters' && (
              <div className="god-section">
                <label className="field compact">
                  <span>เลือกมอนสเตอร์ ({MONSTERS.length} ชนิด)</span>
                  <select value={monsterId} onChange={(e) => setMonsterId(e.target.value)}>
                    {MONSTERS.map((m) => (
                      <option key={m.id} value={m.id}>{m.name} · {m.tier} · {m.boss ? 'BOSS' : m.zone}</option>
                    ))}
                  </select>
                </label>
                <div className="god-row">
                  <label className="field compact inline">
                    <span>Lv.</span>
                    <input type="number" min={1} max={999} value={monsterLevel} onChange={(e) => setMonsterLevel(Number(e.target.value))} />
                  </label>
                  <button className="btn small primary" onClick={() => { engine.spawnMonsterAt(monsterId, monsterLevel); pushToast({ text: 'เรียกมอนสเตอร์แล้ว', kind: 'danger' }); }}>เสกมอนสเตอร์</button>
                </div>
                <div className="god-row">
                  <label className="field compact inline">
                    <span>ฝูง ×</span>
                    <input type="number" min={1} max={40} value={hordeN} onChange={(e) => setHordeN(Number(e.target.value))} />
                  </label>
                  <button className="btn small" onClick={() => engine.spawnHorde(hordeN)}>เสกฝูง</button>
                  <button className="btn small danger" onClick={() => engine.spawnBoss()}>เสกวorld boss</button>
                </div>
                <div className="god-btns">
                  <button className="btn small ghost" onClick={() => engine.clearEnemiesAction()}>กวาดล้างทั้งหมด</button>
                </div>
                <p className="tiny dim">World Boss: Ancient Dragon Lv.100+ · สุ่มเกิดใหม่ที่รอยแยกทุก 4 นาที</p>
              </div>
            )}

            {tab === 'world' && (
              <div className="god-section">
                <h4>เคลื่อนย้าย</h4>
                <div className="god-row wrap">
                  {(Object.keys(ZONES) as ZoneId[]).map((z) => (
                    <button key={z} className="btn small ghost" style={{ borderColor: `${ZONES[z].accent}66`, color: ZONES[z].accent }} onClick={() => engine.teleport(z)}>
                      {ZONES[z].name}
                    </button>
                  ))}
                </div>
                <h4>สภาพอากาศ / เหตุการณ์</h4>
                <div className="god-row wrap">
                  <button className="btn small" onClick={() => engine.triggerEvent('blood_moon')}>🌒 Blood Moon</button>
                  <button className="btn small" onClick={() => engine.triggerEvent('meteor')}>☄ Meteor</button>
                  <button className="btn small" onClick={() => engine.triggerEvent('drought')}>🔥 Drought</button>
                  <button className="btn small ghost" onClick={() => engine.triggerEvent('none')}>☀ ปกติ</button>
                </div>
                <p className="tiny dim">
                  เหตุการณ์ปัจจุบัน: <b>{world.event}</b>{eventLeft > 0 ? ` · เหลือ ${eventLeft}s` : ''} · โซน {ZONES[world.zone].name}
                </p>
                <h4>กรรม</h4>
                <div className="god-row">
                  <label className="field compact inline">
                    <span>ตั้งกรรม</span>
                    <input type="number" value={karmaInput} onChange={(e) => setKarmaInput(Number(e.target.value))} />
                  </label>
                  <button className="btn small" onClick={() => { grantKarma(Math.round(karmaInput) - karma); pushToast({ text: `กรรม = ${Math.round(karmaInput)}`, kind: 'gold' }); }}>ใช้ค่า</button>
                </div>
              </div>
            )}

            {tab === 'gacha' && (
              <div className="god-section">
                <p className="tiny dim">ล็อกผลลัพธ์การจุติครั้งถัดไป · ยกเลิกได้ตลอด</p>
                <div className="god-row wrap">
                  {TIERS.map((t) => (
                    <button key={t} className={`chip btn-chip ${rigTier === t ? 'on' : ''}`} style={rigTier === t ? { color: TIER_META[t].color, borderColor: TIER_META[t].color } : undefined} onClick={() => setRigTier(t)}>{t}</button>
                  ))}
                </div>
                <label className="field compact">
                  <span>เผ่า (ไม่บังคับ)</span>
                  <select value={rigRace} onChange={(e) => setRigRace(e.target.value)}>
                    <option value="">สุ่มตามธรรมชาติ</option>
                    {RACES.map((r) => <option key={r.id} value={r.id}>{r.tier} · {r.name}</option>)}
                  </select>
                </label>
                <label className="field compact">
                  <span>อาชีพ (ไม่บังคับ)</span>
                  <select value={rigClass} onChange={(e) => setRigClass(e.target.value)}>
                    <option value="">สุ่มตามธรรมชาติ</option>
                    {CLASSES.map((c) => <option key={c.id} value={c.id}>{c.tier} · {c.name}</option>)}
                  </select>
                </label>
                <div className="god-row">
                  <button className="btn small primary" onClick={applyRig}>ล็อกชะตา</button>
                  <button className="btn small ghost" onClick={() => { setRigged(null); setRigRace(''); setRigClass(''); pushToast({ text: 'ปลดล็อกชะตาแล้ว', kind: 'info' }); }}>ปลดล็อก</button>
                </div>
                <h4>Rate Up (ตัวคูณระดับหายาก)</h4>
                <div className="god-row">
                  <input type="range" min={0} max={5} step={0.5} value={rate} onChange={(e) => setRate(Number(e.target.value))} />
                  <b className="gold">×{rate.toFixed(1)}</b>
                  <button className="btn small" onClick={() => { setRateUp(rate); pushToast({ text: `Rate Up ×${rate.toFixed(1)}`, kind: 'gold' }); }}>ใช้ค่า</button>
                </div>
                <p className="tiny dim">
                  สถานะ: {rigid ? `ล็อก ${rigid.tier}${rigid.raceId ? ` · ${rigid.raceId}` : ''}${rigid.classId ? ` · ${rigid.classId}` : ''}` : 'ลิขิตอิสระ'} · Rate Up ×{rateUp.toFixed(1)}
                </p>
              </div>
            )}

            {tab === 'shortcuts' && (
              <div className="god-section">
                <div className="shortcut-grid">
                  <button className="btn small" onClick={() => quick('/heal')}>ฟื้นฟูเต็ม</button>
                  <button className="btn small" onClick={() => quick('/revive')}>ชุบชีวิต</button>
                  <button className="btn small danger" onClick={() => quick('/smite')}>คำพิพากษา</button>
                  <button className="btn small" onClick={() => quick('/level 100')}>Lv.100</button>
                  <button className="btn small" onClick={() => quick('/spawn boss')}>World Boss</button>
                  <button className="btn small" onClick={() => quick('/spawn horde 10')}>ฝูง 10 ตัว</button>
                  <button className="btn small" onClick={() => quick('/kill')}>กวาดล้าง</button>
                  <button className="btn small" onClick={() => quick('/tp centralia')}>กลับเมือง</button>
                  <button className="btn small" onClick={() => quick('/item SSR weapon 100')}>SSR Weapon</button>
                  <button className="btn small" onClick={() => quick('/time blood_moon')}>Blood Moon</button>
                  <button className="btn small" onClick={() => quick('/time meteor')}>Meteor</button>
                  <button className="btn small" onClick={() => quick('/god on')}>God On</button>
                </div>
                <h4>คำสั่งทั้งหมด</h4>
                <pre className="cmd-help">{`/level <n>            ตั้งเลเวล
/attr <key> <n>        แก้ค่าดิบ
/item <tier> <slot> [lv] [element]
/skill <id>            มอบสกิล
/spawn <id|horde|boss> [n]
/kill                  กวาดล้างมอนสเตอร์
/tp <zone>             วาร์ป
/time <blood_moon|meteor|drought|none>
/karma <n>             ตั้งกรรม
/rateup <0-5>          ปรับ Rate Up
/rig <tier> [raceId] [classId]
/god <on|off> · /name <ชื่อ>
/heal · /revive · /smite · /help`}</pre>
              </div>
            )}

            {tab === 'audit' && (
              <div className="god-section">
                <p className="tiny dim">ทุกคำสั่งและเหตุการณ์สำคัญจะถูกบันทึก · เก็บย้อนหลัง 100 รายการ</p>
                <div className="audit-list">
                  {auditList.map((e) => (
                    <div className="audit-row" key={e.id}>
                      <span className="audit-time">{new Date(e.time).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                      <b>{e.command}</b>
                      <span className="dim">{e.detail}</span>
                    </div>
                  ))}
                  {!auditList.length && <p className="dim">ยังไม่มีบันทึก</p>}
                </div>
              </div>
            )}
          </div>
        </div>
        <footer className="god-foot">
          <span>THE ARCHITECT CONSOLE · v1.0</span>
          <span className="dim">กด G เพื่อเปิด/ปิด · ESC ออก</span>
        </footer>
      </div>
    </div>
  );
}
