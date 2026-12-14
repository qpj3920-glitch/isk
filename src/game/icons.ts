/**
 * Procedural icon painter: draws skill and element glyphs on a canvas with
 * gradients, glow and shading — no font glyphs, no images, no emoji.
 */

export type IconShape =
  | 'sword' | 'twin' | 'burst' | 'shield' | 'drop' | 'flame' | 'snow'
  | 'bolt' | 'wave' | 'gale' | 'sun' | 'moon' | 'portal' | 'star'
  | 'heart' | 'fang' | 'eye' | 'wing' | 'leaf' | 'fist';

const PALETTE: Record<string, [string, string]> = {
  physical: ['#f8fafc', '#94a3b8'],
  fire: ['#fdba74', '#c2410c'],
  ice: ['#bae6fd', '#0369a1'],
  lightning: ['#fef08a', '#b45309'],
  water: ['#7dd3fc', '#1d4ed8'],
  earth: ['#d6c9a8', '#6b5b3e'],
  wind: ['#bbf7d0', '#15803d'],
  light: ['#fef9c3', '#ca8a04'],
  dark: ['#c4b5fd', '#4c1d95'],
  void: ['#f0abfc', '#86198f'],
  astral: ['#bfdbfe', '#4338ca'],
  heal: ['#bbf7d0', '#15803d'],
  blood: ['#fca5a5', '#7f1d1d'],
};

function drawShape(ctx: CanvasRenderingContext2D, shape: IconShape, s: number): void {
  const c = s / 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  switch (shape) {
    case 'sword':
    case 'twin': {
      const draw = (angle: number, len: number, w: number) => {
        ctx.save();
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(0, c * 0.9);
        ctx.lineTo(-w, c * 0.9 - w * 1.2);
        ctx.lineTo(0, c * 0.9 - len);
        ctx.lineTo(w, c * 0.9 - w * 1.2);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(-w * 1.8, c * 0.5, w * 3.6, w * 0.9);
        ctx.restore();
      };
      draw(0, s * 0.78, s * 0.055);
      if (shape === 'twin') draw(Math.PI, s * 0.6, s * 0.045);
      break;
    }
    case 'burst': {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r0 = s * 0.14;
        const r1 = i % 2 === 0 ? s * 0.44 : s * 0.3;
        ctx.beginPath();
        ctx.moveTo(c + Math.cos(a - 0.09) * r0, c + Math.sin(a - 0.09) * r0);
        ctx.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
        ctx.lineTo(c + Math.cos(a + 0.09) * r0, c + Math.sin(a + 0.09) * r0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(c, c, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'shield': {
      ctx.beginPath();
      ctx.moveTo(c, s * 0.1);
      ctx.quadraticCurveTo(c + s * 0.32, s * 0.12, c + s * 0.3, s * 0.3);
      ctx.quadraticCurveTo(c + s * 0.28, s * 0.62, c, s * 0.88);
      ctx.quadraticCurveTo(c - s * 0.28, s * 0.62, c - s * 0.3, s * 0.3);
      ctx.quadraticCurveTo(c - s * 0.32, s * 0.12, c, s * 0.1);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'flame': {
      ctx.beginPath();
      ctx.moveTo(c, s * 0.1);
      ctx.quadraticCurveTo(c + s * 0.34, s * 0.42, c + s * 0.2, s * 0.66);
      ctx.quadraticCurveTo(c + s * 0.16, s * 0.82, c, s * 0.88);
      ctx.quadraticCurveTo(c - s * 0.16, s * 0.82, c - s * 0.2, s * 0.66);
      ctx.quadraticCurveTo(c - s * 0.34, s * 0.42, c, s * 0.1);
      ctx.fill();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.moveTo(c, s * 0.5);
      ctx.quadraticCurveTo(c + s * 0.12, s * 0.64, c, s * 0.76);
      ctx.quadraticCurveTo(c - s * 0.12, s * 0.64, c, s * 0.5);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      break;
    }
    case 'snow': {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(c, c);
        ctx.lineTo(c + Math.cos(a) * s * 0.4, c + Math.sin(a) * s * 0.4);
        ctx.stroke();
        for (const t of [0.24, 0.34]) {
          const px = c + Math.cos(a) * s * t;
          const py = c + Math.sin(a) * s * t;
          for (const d of [-0.5, 0.5]) {
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px + Math.cos(a + d) * s * 0.08, py + Math.sin(a + d) * s * 0.08);
            ctx.stroke();
          }
        }
      }
      break;
    }
    case 'bolt': {
      ctx.beginPath();
      ctx.moveTo(c + s * 0.1, s * 0.08);
      ctx.lineTo(c - s * 0.18, s * 0.52);
      ctx.lineTo(c + s * 0.02, s * 0.52);
      ctx.lineTo(c - s * 0.1, s * 0.9);
      ctx.lineTo(c + s * 0.22, s * 0.42);
      ctx.lineTo(c + s * 0.02, s * 0.42);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'wave':
    case 'gale': {
      const rows = shape === 'wave' ? 3 : 2;
      for (let r = 0; r < rows; r++) {
        ctx.beginPath();
        for (let x = 0; x <= 20; x++) {
          const px = s * 0.12 + (x / 20) * s * 0.76;
          const py = s * (0.3 + r * 0.22) + Math.sin((x / 20) * Math.PI * 2) * s * 0.07;
          if (x === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      break;
    }
    case 'sun':
    case 'moon': {
      if (shape === 'sun') {
        ctx.beginPath();
        ctx.arc(c, c, s * 0.24, 0, Math.PI * 2);
        ctx.fill();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(c + Math.cos(a) * s * 0.3, c + Math.sin(a) * s * 0.3);
          ctx.lineTo(c + Math.cos(a) * s * 0.44, c + Math.sin(a) * s * 0.44);
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.arc(c, c, s * 0.36, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(c + s * 0.18, c - s * 0.1, s * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      break;
    }
    case 'portal': {
      for (let i = 3; i >= 1; i--) {
        ctx.globalAlpha = i === 1 ? 1 : 0.35;
        ctx.beginPath();
        ctx.ellipse(c, c, s * 0.08 * i, s * 0.4 * (i / 3) + s * 0.05, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'star': {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
        const r = i % 2 === 0 ? s * 0.42 : s * 0.18;
        const x = c + Math.cos(a) * r;
        const y = c + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'heart': {
      ctx.beginPath();
      ctx.moveTo(c, s * 0.82);
      ctx.quadraticCurveTo(c - s * 0.42, s * 0.5, c - s * 0.24, s * 0.26);
      ctx.quadraticCurveTo(c - s * 0.08, s * 0.12, c, s * 0.3);
      ctx.quadraticCurveTo(c + s * 0.08, s * 0.12, c + s * 0.24, s * 0.26);
      ctx.quadraticCurveTo(c + s * 0.42, s * 0.5, c, s * 0.82);
      ctx.fill();
      break;
    }
    case 'fang': {
      ctx.beginPath();
      ctx.moveTo(c - s * 0.2, s * 0.14);
      ctx.quadraticCurveTo(c + s * 0.06, s * 0.3, c - s * 0.04, s * 0.86);
      ctx.quadraticCurveTo(c - s * 0.26, s * 0.5, c - s * 0.2, s * 0.14);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(c + s * 0.24, s * 0.14);
      ctx.quadraticCurveTo(c + s * 0.5, s * 0.3, c + s * 0.4, s * 0.86);
      ctx.quadraticCurveTo(c + s * 0.18, s * 0.5, c + s * 0.24, s * 0.14);
      ctx.fill();
      break;
    }
    case 'eye': {
      ctx.beginPath();
      ctx.moveTo(c - s * 0.4, c);
      ctx.quadraticCurveTo(c, s * 0.12, c + s * 0.4, c);
      ctx.quadraticCurveTo(c, s * 0.88, c - s * 0.4, c);
      ctx.fill();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(c, c, s * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      break;
    }
    case 'wing': {
      ctx.beginPath();
      ctx.moveTo(c - s * 0.3, s * 0.7);
      ctx.quadraticCurveTo(c - s * 0.1, s * 0.1, c + s * 0.42, s * 0.18);
      ctx.quadraticCurveTo(c + s * 0.1, s * 0.3, c + s * 0.3, s * 0.5);
      ctx.quadraticCurveTo(c, s * 0.5, c + s * 0.16, s * 0.72);
      ctx.quadraticCurveTo(c - s * 0.1, s * 0.74, c - s * 0.3, s * 0.7);
      ctx.fill();
      break;
    }
    case 'leaf': {
      ctx.beginPath();
      ctx.moveTo(c, s * 0.12);
      ctx.quadraticCurveTo(c + s * 0.36, s * 0.4, c, s * 0.88);
      ctx.quadraticCurveTo(c - s * 0.36, s * 0.4, c, s * 0.12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.35)';
      ctx.beginPath();
      ctx.moveTo(c, s * 0.2);
      ctx.lineTo(c, s * 0.8);
      ctx.stroke();
      break;
    }
    case 'fist': {
      ctx.beginPath();
      ctx.roundRect(c - s * 0.26, s * 0.3, s * 0.52, s * 0.42, s * 0.12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.3)';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(c - s * 0.16 + i * s * 0.16, s * 0.32);
        ctx.lineTo(c - s * 0.16 + i * s * 0.16, s * 0.5);
        ctx.stroke();
      }
      break;
    }
    case 'drop':
    default: {
      ctx.beginPath();
      ctx.moveTo(c, s * 0.1);
      ctx.quadraticCurveTo(c + s * 0.3, s * 0.55, c, s * 0.86);
      ctx.quadraticCurveTo(c - s * 0.3, s * 0.55, c, s * 0.1);
      ctx.fill();
      break;
    }
  }
}

/** Data-URL cache keyed by shape+palette. */
const cache = new Map<string, string>();

export function paintIcon(shape: IconShape, palette: keyof typeof PALETTE | string, size = 64): string {
  const key = `${shape}|${palette}|${size}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [hi, lo] = PALETTE[palette] ?? PALETTE.physical;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, size * 0.1, 0, size * 0.9);
  grad.addColorStop(0, hi);
  grad.addColorStop(1, lo);
  ctx.fillStyle = grad;
  ctx.strokeStyle = grad;
  ctx.lineWidth = size * 0.06;
  ctx.translate(size / 2, 0);
  ctx.save();
  ctx.shadowColor = hi;
  ctx.shadowBlur = size * 0.12;
  drawShape(ctx, shape, size);
  ctx.restore();
  const url = canvas.toDataURL('image/png');
  cache.set(key, url);
  return url;
}

/** Map a skill id to an icon shape. */
export function skillShape(id: string): IconShape {
  const table: Record<string, IconShape> = {
    slash: 'sword', triple: 'twin', iaido: 'sword', bloodslash: 'fang', miststep: 'wing',
    fireball: 'flame', icelance: 'snow', thunder: 'bolt', blackhole: 'portal',
    meteor: 'burst', holyheal: 'heart', judgment: 'sun', shadowstep: 'moon',
    assassinate: 'fang', vines: 'leaf', dragonsbreath: 'flame', fatecut: 'sword',
    starlance: 'star', fistcombo: 'fist', shield: 'shield', warstomp: 'burst',
    lifedrain: 'eye', bloodnova: 'fang', voidrift: 'portal', holynova: 'sun',
    galestorm: 'gale', frostnova: 'snow', thunderclap: 'bolt',
  };
  return table[id] ?? 'burst';
}

export function skillIcon(id: string, element: string, size = 64): string {
  return paintIcon(skillShape(id), element, size);
}
