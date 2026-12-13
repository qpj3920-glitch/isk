import { useEffect, useRef, useState } from 'react';
import { engine } from './game/runtime';
import { useGameStore } from './game/store';
import TitleScreen from './ui/TitleScreen';
import GachaScreen from './ui/GachaScreen';
import GameScreen from './ui/GameScreen';
import DeathScreen from './ui/DeathScreen';
import Toasts from './ui/Toasts';

type Flash = '' | 'hurt' | 'gold' | 'danger';

export default function App() {
  const stageRef = useRef<HTMLDivElement>(null);
  const phase = useGameStore((s) => s.phase);
  const char = useGameStore((s) => s.char);
  const [flash, setFlash] = useState<Flash>('');
  const flashTimer = useRef<number>(0);
  const bornRef = useRef<number>(0);

  useEffect(() => {
    if (!stageRef.current) return;
    engine.init(stageRef.current);
    return () => engine.dispose();
  }, []);

  useEffect(() => {
    const onEvent = (raw: Event) => {
      const detail = (raw as CustomEvent<{ type: string }>).detail;
      if (!detail) return;
      let next: Flash = '';
      if (detail.type === 'hurt') next = 'hurt';
      else if (detail.type === 'death' || detail.type === 'boss') next = 'danger';
      else if (detail.type === 'levelup' || detail.type === 'reveal') next = 'gold';
      if (!next) return;
      setFlash(next);
      window.clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setFlash(''), 420);
    };
    window.addEventListener('aetheria:event', onEvent);
    return () => window.removeEventListener('aetheria:event', onEvent);
  }, []);

  useEffect(() => {
    if (phase !== 'playing' || !char) return;
    if (bornRef.current === char.bornAt) return;
    bornRef.current = char.bornAt;
    engine.beginRun();
  }, [phase, char]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => useGameStore.getState().save(), 30000);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => () => window.clearTimeout(flashTimer.current), []);

  return (
    <div className="app">
      <div className="stage" ref={stageRef} />
      <div className={`vignette ${flash}`} />
      {phase === 'title' && <TitleScreen />}
      {phase === 'gacha' && <GachaScreen />}
      {(phase === 'playing' || phase === 'dead') && <GameScreen />}
      {phase === 'dead' && <DeathScreen />}
      <Toasts />
    </div>
  );
}
