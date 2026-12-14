import * as THREE from 'three';

let gradient: THREE.DataTexture | null = null;

export function toonGradient(): THREE.DataTexture {
  if (gradient) return gradient;
  const data = new Uint8Array([46, 92, 150, 205, 246]);
  const tex = new THREE.DataTexture(data, 5, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  gradient = tex;
  return tex;
}

interface ToonOpts {
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  rim?: THREE.ColorRepresentation;
  rimPower?: number;
  rimStrength?: number;
  vertexColors?: boolean;
}

export function toonMat(color: THREE.ColorRepresentation, opts: ToonOpts = {}) {
  const mat = new THREE.MeshToonMaterial({
    color,
    gradientMap: toonGradient(),
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    vertexColors: opts.vertexColors ?? false,
  });
  if (opts.rim) {
    const rimColor = new THREE.Color(opts.rim);
    const power = opts.rimPower ?? 2.6;
    const strength = opts.rimStrength ?? 0.35;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = { value: rimColor };
      shader.uniforms.uRimPower = { value: power };
      shader.uniforms.uRimStrength = { value: strength };
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform vec3 uRimColor;\nuniform float uRimPower;\nuniform float uRimStrength;',
        )
        .replace(
          '#include <dithering_fragment>',
          `#include <dithering_fragment>
          vec3 rN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
          float rimF = pow(1.0 - abs(dot(rN, normalize(vViewPosition))), uRimPower);
          gl_FragColor.rgb += uRimColor * rimF * uRimStrength;`,
        );
    };
    mat.customProgramCacheKey = () => `rim|${rimColor.getHexString()}|${power.toFixed(2)}|${strength.toFixed(2)}`;
  }
  return mat;
}

export function basicGlow(color: THREE.ColorRepresentation, opacity = 1) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export function addOutline(mesh: THREE.Mesh, scale = 1.055, color = 0x08080f): void {
  const outline = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color, side: THREE.BackSide }));
  outline.scale.setScalar(scale);
  outline.renderOrder = -1;
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);
}

let circleTexture: THREE.Texture | null = null;
/** Rune ring used for cast circles: three concentric rings, ticks and glyph blocks. */
export function magicCircleTexture(): THREE.Texture {
  if (circleTexture) return circleTexture;
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  ctx.translate(cx, cx);
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 12;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 236, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 205, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 150, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r0 = i % 4 === 0 ? 205 : 220;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * 236, Math.sin(a) * 236);
    ctx.stroke();
  }
  // hexagram
  ctx.lineWidth = 3;
  for (const off of [0, Math.PI / 3]) {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = off + (i / 3) * Math.PI * 2;
      const x = Math.cos(a) * 150;
      const y = Math.sin(a) * 150;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  // glyph blocks between the rings
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2 + 0.06;
    ctx.save();
    ctx.rotate(a + Math.PI / 2);
    ctx.translate(0, -178);
    ctx.fillRect(-4, -7, 8, 14);
    ctx.restore();
  }
  circleTexture = new THREE.CanvasTexture(c);
  circleTexture.needsUpdate = true;
  return circleTexture;
}

let slashTex: THREE.Texture | null = null;
/** Crescent blade trail texture: bright inner edge fading to nothing. */
export function slashTexture(): THREE.Texture {
  if (slashTex) return slashTex;
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.35, 'rgba(255,255,255,.55)');
  g.addColorStop(0.62, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.62);
  ctx.quadraticCurveTo(w * 0.5, -h * 0.25, w, h * 0.52);
  ctx.quadraticCurveTo(w * 0.5, h * 0.95, 0, h * 0.62);
  ctx.fill();
  slashTex = new THREE.CanvasTexture(c);
  slashTex.needsUpdate = true;
  return slashTex;
}

let radialTexture: THREE.Texture | null = null;
export function radialGlowTexture(): THREE.Texture {
  if (radialTexture) return radialTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,.65)');
  g.addColorStop(0.7, 'rgba(255,255,255,.14)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  radialTexture = tex;
  return tex;
}

export function glowSprite(color: THREE.ColorRepresentation, size = 1, opacity = 0.9): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: radialGlowTexture(),
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.setScalar(size);
  return sprite;
}

export function groundShadow(radius = 0.7, opacity = 0.3): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: radialGlowTexture(),
    color: 0x000000,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.02;
  return mesh;
}

export function makeTextSprite(text: string, opts: { color?: string; size?: number; font?: string; bg?: string; border?: string } = {}) {
  const canvas = document.createElement('canvas');
  const pad = 16;
  const fontSize = 44;
  const ctx0 = canvas.getContext('2d')!;
  ctx0.font = `${opts.font ?? '600'} ${fontSize}px "Noto Sans Thai", "Kanit", sans-serif`;
  const metrics = ctx0.measureText(text);
  canvas.width = Math.ceil(metrics.width) + pad * 2;
  canvas.height = fontSize + pad * 2 + 8;
  const ctx = canvas.getContext('2d')!;
  if (opts.bg) {
    ctx.fillStyle = opts.bg;
    roundRect(ctx, 2, 2, canvas.width - 4, canvas.height - 4, 12);
    ctx.fill();
  }
  if (opts.border) {
    ctx.strokeStyle = opts.border;
    ctx.lineWidth = 3;
    roundRect(ctx, 2, 2, canvas.width - 4, canvas.height - 4, 12);
    ctx.stroke();
  }
  ctx.font = `${opts.font ?? '600'} ${fontSize}px "Noto Sans Thai", "Kanit", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = opts.color ?? '#f8fafc';
  ctx.shadowColor = 'rgba(0,0,0,.85)';
  ctx.shadowBlur = 8;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  const worldHeight = opts.size ?? 0.42;
  sprite.scale.set((canvas.width / canvas.height) * worldHeight, worldHeight, 1);
  return sprite;
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function disposeObject(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    // GLB instances share geometry with the model cache; only their materials are per-instance
    if (mesh.geometry && !child.userData.sharedGeometry) mesh.geometry.dispose();
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
    else if (mat) mat.dispose();
  });
}

export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
