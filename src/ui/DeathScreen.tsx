import { engine } from '../game/runtime';
import { useGameStore } from '../game/store';

export default function DeathScreen() {
  const death = useGameStore((s) => s.death);
  const char = useGameStore((s) => s.char);
  const karma = useGameStore((s) => s.karma);
  const lives = useGameStore((s) => s.lives);
  const totalKills = useGameStore((s) => s.totalKills);
  const bossKills = useGameStore((s) => s.bossKills);
  const beginRoll = useGameStore((s) => s.beginRoll);
  if (!death || !char) return null;

  return (
    <div className="screen death-screen">
      <div className="death-veil" />
      <div className="death-card">
        <p className="eyebrow">YOU HAVE FALLEN</p>
        <h2 className="death-title">ดวงชะตาสิ้นสุดลง</h2>
        <p className="death-killer">สังหารโดย <b>{death.killer}</b></p>
        <p className="death-quote">“ความตายไม่ใช่จุดจบ แต่เป็นประตูสู่การจุติครั้งใหม่”</p>

        <div className="death-stats">
          <div><span>เลเวล</span><b>{death.level}</b></div>
          <div><span>กรรมที่ได้รับ</span><b className="gold">+{death.karma}</b></div>
          <div><span>กรรมสะสม</span><b>{karma}</b></div>
          <div><span>สังหารทั้งหมด</span><b>{totalKills}</b></div>
          <div><span>สังหารบอส</span><b>{bossKills}</b></div>
          <div><span>ชีวิตที่ผ่านมา</span><b>{lives}</b></div>
        </div>

        <div className="death-actions">
          <button className="btn primary lg" onClick={() => beginRoll()}>
            จุติใหม่ <small>สุ่ม 4 ชั้น</small>
          </button>
          <button className="btn ghost lg" onClick={() => engine.revivePlayer()}>
            ฟื้นคืนชีพ <small>กลับสู่ Centralia</small>
          </button>
        </div>
        <p className="tiny dim">
          การจุติใหม่จะสุ่มเผ่า พรสวรรค์ อาชีพ และสกิลใหม่ · กรรมที่สะสมช่วยดันอัตราของหายาก
        </p>
      </div>
    </div>
  );
}
