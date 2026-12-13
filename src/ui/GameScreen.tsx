import { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../game/store';
import { runCommand } from '../game/commands';
import { engine } from '../game/runtime';
import Hud from './Hud';
import Windows from './Windows';
import GodPanel from './GodPanel';
import MobileControls from './MobileControls';

type Panel = 'character' | 'inventory' | 'skills' | 'settings';

export default function GameScreen() {
  const [view, setView] = useState<Panel | null>(null);
  const [god, setGod] = useState(false);
  const [input, setInput] = useState('');
  const [log, setLog] = useState<string[]>([]);
  const [showLog, setShowLog] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    engine.setSuspended(!!view || god);
  }, [view, god]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyG' && !e.repeat) setGod((v) => !v);
      if (e.code === 'Escape') { setView(null); setGod(false); }
      if (e.code === 'Slash' && !e.repeat && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    setInput('');
    if (!text) return;
    const res = runCommand(text);
    setLog((ls) => [`${res.ok ? '✓' : '✕'} ${text} → ${res.message.split('\n')[0]}`, ...ls].slice(0, 12));
    setShowLog(true);
  };

  return (
    <div className="game-ui">
      <Hud onOpen={setView} onGod={() => setGod(true)} />
      <MobileControls />

      <form className="command-bar" onSubmit={submit}>
        <span className="prompt">/</span>
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="/help · /level 50 · /spawn boss · /tp woods"
          spellCheck={false}
        />
        <button type="submit" className="btn tiny">RUN</button>
        <button type="button" className="btn tiny ghost" onClick={() => setShowLog((v) => !v)}>LOG</button>
      </form>

      {showLog && log.length > 0 && (
        <div className="cmd-log glass">
          {log.map((line, i) => <p key={i}>{line}</p>)}
          <button className="icon-btn close" onClick={() => setShowLog(false)}>✕</button>
        </div>
      )}

      {view && <Windows view={view} onClose={() => setView(null)} />}
      {god && <GodPanel onClose={() => setGod(false)} />}
    </div>
  );
}
