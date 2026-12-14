import * as THREE from 'three';
import { TIER_META } from './data';
import type { RaceDef, Tier } from './types';
import { basicGlow, glowSprite, groundShadow, toonMat } from './visuals';

export interface PlayerRig {
  group: THREE.Group;
  host: THREE.Group;
  fallback: FallbackRig | null;
  materials: THREE.Material[];
  aura: THREE.Mesh;
  auraGlow: THREE.Sprite;
  tier: Tier;
  lastTime: number;
  look: RaceDef['look'];
  castStyle: number;
}

interface FallbackRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  cloak: THREE.Group;
}

const lerp = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;

/** Lathe profile helpers: no boxes anywhere in the character path. */
function limbProfile(rTop: number, rBot: number, len: number, capTop = true, capBot = true): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  const rings = 8;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const r = lerp(rTop, rBot, t) * (capTop ? Math.sin(Math.PI * (0.5 + t * 0.5)) ** 0.35 : 1);
    pts.push(new THREE.Vector2(Math.max(0.001, r), -t * len));
  }
  return pts;
}

function latheLimb(rTop: number, rBot: number, len: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.LatheGeometry(limbProfile(rTop, rBot, len), 12);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  g.add(m);
  return g;
}

function latheBody(profile: [number, number][], mat: THREE.Material): THREE.Mesh {
  const geo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 18);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

/** Extruded cape: a curved silhouette that reads as cloth, not as a slab. */
function extrudeCloak(color: string): THREE.Group {
  const shape = new THREE.Shape();
  shape.moveTo(-0.24, 0);
  shape.quadraticCurveTo(-0.34, -0.45, -0.2, -0.92);
  shape.quadraticCurveTo(0, -1.02, 0.2, -0.92);
  shape.quadraticCurveTo(0.34, -0.45, 0.24, 0);
  shape.quadraticCurveTo(0, 0.06, -0.24, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 2, curveSegments: 10 });
  geo.translate(0, 0, -0.025);
  const mat = toonMat(color, { rim: '#f6d7a0', rimPower: 2.4, rimStrength: 0.2, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

function buildFallback(look: RaceDef['look'], tier: Tier): FallbackRig {
  const skin = toonMat(look.skin, { rim: '#ffd9c0', rimPower: 3, rimStrength: 0.22 });
  const cloth = toonMat(look.cloth, { rim: look.accent, rimPower: 2.6, rimStrength: 0.24 });
  const accent = toonMat(look.accent, { rim: '#ffe6b0', rimPower: 2.8, rimStrength: 0.3 });
  const hair = toonMat(look.hair, { rim: '#ffe9c9', rimPower: 2.4, rimStrength: 0.22 });

  const root = new THREE.Group();
  const hips = new THREE.Group();
  root.add(hips);

  const torso = new THREE.Group();
  torso.position.y = 0.9;
  hips.add(torso);
  torso.add(latheBody([[0.16, 0], [0.2, 0.22], [0.24, 0.44], [0.22, 0.6], [0.14, 0.66], [0.001, 0.68]], cloth));

  const head = new THREE.Group();
  head.position.y = 0.7;
  torso.add(head);
  head.add(latheBody([[0.001, -0.03], [0.1, 0.01], [0.135, 0.1], [0.12, 0.21], [0.06, 0.27], [0.001, 0.28]], skin));
  head.add(latheBody([[0.001, 0.2], [0.115, 0.24], [0.12, 0.3], [0.05, 0.36], [0.001, 0.37]], hair));

  const armL = latheLimb(0.062, 0.042, 0.62, skin);
  armL.position.set(-0.24, 0.58, 0);
  torso.add(armL);
  const armR = latheLimb(0.062, 0.042, 0.62, skin);
  armR.position.set(0.24, 0.58, 0);
  torso.add(armR);

  const legL = latheLimb(0.082, 0.055, 0.9, cloth);
  legL.position.set(-0.11, 0, 0);
  hips.add(legL);
  const legR = latheLimb(0.082, 0.055, 0.9, cloth);
  legR.position.set(0.11, 0, 0);
  hips.add(legR);

  const cloak = extrudeCloak(look.cloth);
  cloak.position.set(0, 0.58, 0.16);
  torso.add(cloak);

  if (look.horns) {
    const horn = new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0], [0.05, 0.05], [0.035, 0.16], [0.001, 0.26]].map(([r, y]) => new THREE.Vector2(r, y)), 10), accent);
    horn.position.set(0.08, 0.28, 0);
    horn.rotation.z = -0.3;
    head.add(horn);
    const horn2 = horn.clone();
    horn2.position.x = -0.08;
    horn2.rotation.z = 0.3;
    head.add(horn2);
  }
  if (look.ears) {
    const earShape = new THREE.Shape();
    earShape.moveTo(0, 0);
    earShape.quadraticCurveTo(0.1, 0.02, look.ears === 'elf' ? 0.24 : 0.14, look.ears === 'elf' ? -0.04 : 0.1);
    earShape.quadraticCurveTo(0.09, 0.05, 0, 0.09);
    const earGeo = new THREE.ExtrudeGeometry(earShape, { depth: 0.02, bevelEnabled: false, curveSegments: 8 });
    const earMat = toonMat(look.skin, { rim: '#ffd9c0', rimPower: 3, rimStrength: 0.2 });
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, earMat);
      ear.scale.x = side;
      ear.position.set(side * 0.1, 0.12, -0.02);
      ear.rotation.y = side * -0.6;
      head.add(ear);
    }
  }
  if (look.tail) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.1, 0.24),
      new THREE.Vector3(0, 0.32, 0.4),
      new THREE.Vector3(0, 0.62, 0.44),
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 14, 0.05, 8, false);
    const tail = new THREE.Mesh(tubeGeo, toonMat(look.tail === 'fluffy' ? look.hair : look.accent, { rim: '#ffffff', rimPower: 2.6, rimStrength: 0.24 }));
    tail.castShadow = true;
    tail.position.set(0, 0.82, 0.14);
    tail.rotation.x = -0.5;
    torso.add(tail);
  }
  if (look.halo) {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 8, 32), basicGlow('#ffe9a8', 0.85));
    halo.position.y = 0.46;
    halo.rotation.x = Math.PI / 2;
    head.add(halo);
  }
  if (look.wings) {
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(0.34, 0.18, 0.62, -0.06);
    wingShape.quadraticCurveTo(0.4, -0.2, 0.24, -0.34);
    wingShape.quadraticCurveTo(0.1, -0.2, 0, 0);
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.02, bevelEnabled: false, curveSegments: 8 });
    const wingMat = toonMat(look.accent, { side: THREE.DoubleSide, rim: '#ffffff', rimPower: 2, rimStrength: 0.3 });
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(wingGeo, wingMat);
      w.scale.x = side;
      w.position.set(side * 0.14, 0.5, 0.08);
      w.rotation.y = side * 0.5;
      torso.add(w);
    }
  }

  const tierColor = TIER_META[tier].color;
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
  });
  void tierColor;
  return { root, hips, torso, head, armL, armR, legL, legR, cloak };
}

export function buildPlayerRig(look: RaceDef['look'], tier: Tier, school: string): PlayerRig {
  const group = new THREE.Group();
  const host = new THREE.Group();
  group.add(host);

  const tierColor = TIER_META[tier].color;
  const aura = new THREE.Mesh(
    new THREE.LatheGeometry([[0.001, 0], [0.55, 0.02], [0.62, 0.16], [0.001, 0.2]].map(([r, y]) => new THREE.Vector2(r, y)), 20),
    basicGlow(tierColor, 0.16),
  );
  aura.position.y = 0.02;
  const auraGlow = glowSprite(tierColor, 1.5, 0.2);
  auraGlow.position.y = 0.18;
  const shadow = groundShadow(0.62, 0.32);
  shadow.position.y = 0.02;
  group.add(shadow, aura, auraGlow);

  const rig: PlayerRig = {
    group,
    host,
    fallback: null,
    materials: [],
    aura,
    auraGlow,
    tier,
    lastTime: -1,
    look,
    castStyle: 0,
  };

  rig.fallback = buildFallback(look, tier);
  host.add(rig.fallback.root);
  rig.fallback.root.traverse((o) => {
    const mat = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (mat) rig.materials.push(mat as THREE.Material);
  });
  void school;
  return rig;
}

function animateFallback(rig: PlayerRig, fb: FallbackRig, time: number, moveRatio: number, attack: number, cast: number, dashing: boolean): void {
  const speed = clamp(moveRatio, 0, 1.4);
  const stride = time * lerp(7, 11, speed);
  const swing = Math.sin(stride) * lerp(0.15, 0.7, speed);
  const bob = Math.abs(Math.cos(stride)) * lerp(0.01, 0.07, speed);

  fb.hips.position.y = bob;
  fb.hips.rotation.z = Math.sin(stride) * 0.03 * speed;
  fb.torso.rotation.y = Math.sin(stride) * 0.12 * speed;
  fb.torso.rotation.x = speed * 0.12 + (dashing ? 0.25 : 0);
  fb.head.rotation.y = -fb.torso.rotation.y * 0.5;
  fb.legL.rotation.x = swing;
  fb.legR.rotation.x = -swing;
  fb.armL.rotation.x = -swing * 0.8 + Math.sin(time * 2.1) * 0.05;
  fb.armR.rotation.x = swing * 0.8 + Math.sin(time * 2.1 + 0.6) * 0.05;
  fb.cloak.rotation.x = -0.08 - speed * 0.35 - (dashing ? 0.3 : 0) + Math.sin(time * 3.4) * 0.05;

  if (attack > 0) {
    const a = 1 - clamp(attack, 0, 1);
    const strike = Math.sin(Math.PI * clamp(a * 1.35, 0, 1));
    fb.torso.rotation.y += -0.5 + strike * 1.5;
    fb.armR.rotation.x = -0.3 - strike * 1.9;
    fb.armR.rotation.z = -0.2 - strike * 0.6;
  }
  if (cast > 0) {
    const c = Math.sin(clamp((1 - cast) * 1.4, 0, 1) * Math.PI * 0.9);
    fb.armR.rotation.x = -1.4 * c;
    fb.armL.rotation.x = -1.2 * c;
    fb.torso.rotation.x -= c * 0.15;
  }
}

export function animatePlayer(
  rig: PlayerRig,
  time: number,
  moveRatio: number,
  attack: number,
  cast: number,
  dashing: boolean,
  _combo = 0,
  castStyle = 0,
): void {
  const dt = rig.lastTime < 0 ? 0 : clamp(time - rig.lastTime, 0, 0.1);
  rig.lastTime = time;
  rig.castStyle = castStyle;

  if (rig.fallback) {
    animateFallback(rig, rig.fallback, time, moveRatio, attack, cast, dashing);
  }

  const tierColor = TIER_META[rig.tier].color;
  const pulse = 0.85 + Math.sin(time * 2.2) * 0.15;
  (rig.aura.material as THREE.MeshBasicMaterial).opacity = 0.1 * pulse + attack * 0.1;
  rig.auraGlow.position.y = 0.18 + Math.sin(time * 1.6) * 0.02;
  (rig.auraGlow.material as THREE.SpriteMaterial).color.set(tierColor);
  rig.aura.visible = rig.tier !== 'F';
  rig.auraGlow.visible = rig.tier !== 'F';
}
