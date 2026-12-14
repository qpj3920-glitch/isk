import { useEffect, useRef } from 'react';
import { ELEMENT_META, TIER_META, ZONES } from '../game/data';
import { skillIcon } from '../game/icons';
import { engine } from '../game/runtime';
import { useGameStore } from '../game/store';
import { fmt } from '../game/stats';

type Panel = 'character' | 'inventory' | 'skills' | 'settings';

interface Props {
  onOpen: (p: Panel) => void;
  onGod: () => void;
}

function Minimap() {
  const ref = useRef<HTMLCanvasElement>(null);
  const zone = useGameStore((s) => s.hud.zone);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let alive = true;
    let raf = 0;
    const extent = 148;
    const size = canvas.width;
    const scale = size / (extent * 2);
    const draw = () => {
      if (!alive) return;
      const p = engine.getPlayerWorldPosition();
      ctx.clearRect(0, 0, size, size);
      const bg = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size * 0.72);
      bg.addColorStop(0, 'rgba(20,30,54,.92)');
      bg.addColorStop(1, 'rgba(5,9,18,.95)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = 'rgba(245,201,106,.09)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 6; i += 1) {
        const t = (i / 6) * size;
        ctx.beginPath(); ctx.moveTo(t, 0); ctx.lineTo(t, size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, t); ctx.lineTo(size, t); ctx.stroke();
      }
      const toX = (x: number) => size / 2 + x * scale;
      const toY = (z: number) => size / 2 + z * scale;
      Object.values(ZONES).forEach((zn) => {
        const active = zn.id === zone;
        ctx.beginPath();
        ctx.arc(toX(zn.x), toY(zn.z), Math.max(7, zn.radius * scale), 0, Math.PI * 2);
        ctx.fillStyle = active ? `${zn.accent}33` : 'rgba(255,255,255,.045)';
        ctx.fill();
        ctx.strokeStyle = active ? `${zn.accent}cc` : `${zn.accent}44`;
        ctx.lineWidth = active ? 2 : 1;
        ctx.stroke();
        ctx.fillStyle = active ? zn.accent : 'rgba(200,214,240,.55)';
        ctx.font = '600 9px Kanit, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(zn.name.replace('เมืองหลวง', '').replace('Ancient ', ''), toX(zn.x), toY(zn.z) + 3);
      });
      ctx.beginPath();
      ctx.arc(toX(0), toY(0), 3, 0, Math.PI * 2);
      ctx.fillStyle = '#f5c96a';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(toX(p.x), toY(p.z), 5, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 2;
      ctx.stroke();
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [zone]);

  return (
    <div className="minimap-wrap">
      <canvas ref={ref} width={168} height={168} className="minimap" />
      <span className="minimap-label">{ZONES[zone].en}</span>
    </div>
  );
}

export default function Hud({ onOpen, onGod }: Props) {
  const char = useGameStore((s) => s.char);
  const hud = useGameStore((s) => s.hud);
  const karma = useGameStore((s) => s.karma);
  const world = useGameStore((s) => s.world);
  const sfx = useGameStore((s) => s.sfx);
  const setSfx = useGameStore((s) => s.setSfx);
  if (!char) return null;
  const meta = TIER_META[char.tier];
  const el = ELEMENT_META[char.race.tags.includes('Fire') ? 'fire' : 'physical'];
  const hpPct = Math.max(0, Math.min(1, hud.hp / Math.max(1, hud.maxHp)));
  const mpPct = Math.max(0, Math.min(1, hud.mp / Math.max(1, hud.maxMp)));
  const spPct = Math.max(0, Math.min(1, hud.stamina / Math.max(1, hud.maxStamina)));
  const expPct = Math.max(0, Math.min(1, hud.exp / Math.max(1, hud.expNext)));
  const actives = char.skills.actives.slice(0, 4);
  const now = Date.now();
  const eventLeft = world.event !== 'none' && world.eventUntil > now ? Math.ceil((world.eventUntil - now) / 1000) : 0;

  return (
    <div className="hud">
      <div className="hud-top-left">
        <div className="char-plate glass">
          <div className={`tier-orb tier-${char.tier}`} style={{ borderColor: meta.color, boxShadow: `0 0 22px ${meta.glow}` }}>
            <span>{char.tier}</span>
          </div>
          <div className="char-meta">
            <div className="char-name">
              <span className="n">{char.name}</span>
              <span className="level">Lv.{hud.level}</span>
            </div>
            <div className="char-sub">
              <span style={{ color: meta.color }}>{char.race.name}</span>
              <span>{char.klass.name}</span>
              <span style={{ color: el.color }}>{el.icon} {el.name}</span>
            </div>
            <div className="char-zone">{ZONES[hud.zone].name}</div>
          </div>
        </div>
        <div className="vitals glass">
          <div className="bar hp"><i style={{ width: `${hpPct * 100}%` }} /><span>{fmt(Math.ceil(hud.hp))} / {fmt(hud.maxHp)}</span></div>
          <div className="bar mp"><i style={{ width: `${mpPct * 100}%` }} /><span>{fmt(Math.ceil(hud.mp))} / {fmt(hud.maxMp)}</span></div>
          <div className="bar sp"><i style={{ width: `${spPct * 100}%` }} /><span>STA {fmt(Math.ceil(hud.stamina))}</span></div>
          <div className="bar exp"><i style={{ width: `${expPct * 100}%` }} /><span>{expPct >= 1 ? 'พร้อมเลเวลอัป' : `${fmt(Math.floor(hud.exp))} / ${fmt(hud.expNext)} EXP`}</span></div>
        </div>
      </div>

      <div className="hud-top-right">
        <Minimap />
        <div className="hud-chips">
          <span className="chip karma">☯ กรรม {karma}</span>
          <span className="chip"> foes {hud.enemies}</span>
          <span className="chip">{hud.fps} FPS</span>
          <button className={`chip btn-chip ${sfx ? 'on' : ''}`} aria-label="เปิดปิดเสียง" onClick={() => setSfx(!sfx)}>{sfx ? '🔊' : '🔇'}</button>
        </div>
        <div className="menu-row">
          <button className="icon-btn" title="ตัวละคร" aria-label="ตัวละคร" onClick={() => onOpen('character')}>◉</button>
          <button className="icon-btn" title="กระเป๋า" aria-label="กระเป๋า" onClick={() => onOpen('inventory')}>▤</button>
          <button className="icon-btn" title="สกิล" aria-label="สกิล" onClick={() => onOpen('skills')}>✦</button>
          <button className="icon-btn" title="ตั้งค่า" aria-label="ตั้งค่า" onClick={() => onOpen('settings')}>⚙</button>
        </div>
      </div>

      {hud.boss && (
        <div className="boss-bar glass" style={{ borderColor: `${TIER_META[hud.boss.tier].color}66` }}>
          <div className="boss-head">
            <span className="boss-tier" style={{ color: TIER_META[hud.boss.tier].color }}>{hud.boss.tier}</span>
            <b>{hud.boss.name}</b>
            <span className="dim">Lv.{hud.boss.level}</span>
            <span className="boss-hp">{fmt(Math.ceil(hud.boss.hp))} / {fmt(hud.boss.max)}</span>
          </div>
          <div className="bar boss"><i style={{ width: `${Math.max(0, (hud.boss.hp / Math.max(1, hud.boss.max)) * 100)}%` }} /></div>
        </div>
      )}

      {world.event !== 'none' && (
        <div className={`world-event ${world.event}`}>
          {world.event === 'blood_moon' ? '🌒 คืนจันทร์โลหิต' : world.event === 'meteor' ? '☄ ฝนอุกกาบาต' : '🔥 ภัยแล้ง'}
          {eventLeft > 0 && <small>{eventLeft}s</small>}
        </div>
      )}

      <div className="buff-row">
        {hud.statuses.map((s) => <span className={`status ${s.kind}`} key={s.kind}>{s.kind} {Math.ceil(s.until)}s</span>)}
        {hud.buffs.map((b) => <span className="status buff" key={b.name} style={{ borderColor: b.color }}>{b.name} {Math.ceil(b.until)}s</span>)}
      </div>

      <div className="hotbar">
        {actives.map((s, i) => {
          const cd = hud.cooldowns[i] ?? 0;
          const total = s.effect?.cd || 1;
          const el = ELEMENT_META[s.effect?.element ?? 'physical'];
          return (
            <button
              className={`skill-btn${cd > 0 ? ' cooling' : ''}`}
              key={s.id}
              onClick={() => engine.castSkill(i)}
              title={`${s.name} · ${s.desc}`}
              style={{
                borderColor: cd > 0 ? 'rgba(245,201,106,0.16)' : `${el.color}66`,
                boxShadow: cd > 0 ? 'none' : `inset 0 0 14px ${el.color}22, 0 0 10px ${el.color}22`,
              }}
            >
              <span className="key">{i + 1}</span>
              <img className="glyph-img" src={skillIcon(s.id, s.effect?.element ?? 'physical', 48)} alt="" width={26} height={26} draggable={false} />
              <span className="skill-name">{s.name}</span>
              <span className="mp-cost">{s.effect?.cost ?? 0}</span>
              {cd > 0 && <span className="cd" style={{ height: `${Math.min(100, (cd / total) * 100)}%` }}><b>{cd.toFixed(1)}</b></span>}
            </button>
          );
        })}
        <div className="hud-hints">
          <span>คลิกซ้าย = คอมโบ</span>
          <span>Space = หลบ</span>
          <span>Q/E = ป้องกัน/โต้กลับ</span>
        </div>
      </div>

      <button className="god-fab" onClick={onGod} title="God Mode (G)">
        <span>◈</span>
        <small>GOD</small>
      </button>
    </div>
  );
}
