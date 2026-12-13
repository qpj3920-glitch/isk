import { useRef, useState } from 'react';
import { engine } from '../game/runtime';
import { useGameStore } from '../game/store';

export default function MobileControls() {
  const char = useGameStore((s) => s.char);
  const hud = useGameStore((s) => s.hud);
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activeRef = useRef(false);

  if (!char) return null;
  const actives = char.skills.actives.slice(0, 4);

  const move = (e: React.PointerEvent) => {
    const base = baseRef.current;
    if (!base || !activeRef.current) return;
    const r = base.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let dx = (e.clientX - cx) / (r.width * 0.36);
    let dy = (e.clientY - cy) / (r.height * 0.36);
    const mag = Math.hypot(dx, dy);
    if (mag > 1) { dx /= mag; dy /= mag; }
    setKnob({ x: dx, y: dy });
    engine.setStick(dx, -dy);
  };

  const start = (e: React.PointerEvent) => {
    activeRef.current = true;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    move(e);
  };

  const end = () => {
    activeRef.current = false;
    setKnob({ x: 0, y: 0 });
    engine.setStick(0, 0);
  };

  return (
    <div className="mobile-controls">
      <div
        className="joystick"
        ref={baseRef}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <span className="joy-knob" style={{ transform: `translate(${knob.x * 34}px, ${knob.y * 34}px)` }} />
      </div>
      <div className="touch-actions">
        <button className="touch attack" onPointerDown={(e) => { e.preventDefault(); engine.attackAction(); }}>⚔</button>
        <button className="touch dash" onPointerDown={(e) => { e.preventDefault(); engine.dashAction(); }}>➤</button>
        <button
          className="touch parry"
          onPointerDown={(e) => { e.preventDefault(); engine.parryAction(); }}
          onPointerUp={() => engine.parryAction()}
        >⛨</button>
        <div className="touch-skills">
          {actives.map((s, i) => {
            const cd = hud.cooldowns[i] ?? 0;
            return (
              <button key={s.id} className="touch skill" onPointerDown={(e) => { e.preventDefault(); engine.castSkill(i); }}>
                <b>{s.glyph}</b>
                {cd > 0 && <span className="touch-cd">{cd.toFixed(1)}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
