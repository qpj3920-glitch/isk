import { TIER_META } from '../game/data';
import { useGameStore } from '../game/store';

export default function Toasts() {
  const toasts = useGameStore((s) => s.toasts);
  const dismiss = useGameStore((s) => s.dismissToast);
  return (
    <div className="toasts">
      {toasts.map((t) => (
        <button
          key={t.id}
          className={`toast ${t.kind}`}
          style={t.tier ? { borderColor: TIER_META[t.tier].color } : undefined}
          onClick={() => dismiss(t.id)}
        >
          <span className="toast-text">{t.text}</span>
          {t.sub && <span className="toast-sub">{t.sub}</span>}
        </button>
      ))}
    </div>
  );
}
