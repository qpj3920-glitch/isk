import * as THREE from 'three';
import { TIER_META } from './data';
import type { RaceDef, Tier } from './types';
import { basicGlow, glowSprite, toonMat } from './visuals';

/**
 * First-person viewmodel: both arms, gauntlets, five-fingered hands, a detailed
 * sword in the right hand and a live spell focus in the left. It renders in its
 * own overlay scene so the weapon can never sink into walls.
 */
export interface ViewmodelRig {
  group: THREE.Group;
  right: THREE.Group;
  left: THREE.Group;
  magic: THREE.Group;
  rings: THREE.Mesh[];
  motes: THREE.Points;
  palmGlow: THREE.Sprite;
  gem: THREE.Mesh;
  bladeMat: THREE.MeshToonMaterial;
  ringMat: THREE.MeshBasicMaterial;
  moteMat: THREE.PointsMaterial;
  eyeLight: THREE.PointLight;
  sway: { x: number; y: number; vx: number; vy: number };
  tier: Tier;
  look: RaceDef['look'];
}

export interface ViewmodelDrive {
  time: number;
  dt: number;
  move: number;
  sprint: boolean;
  yawDelta: number;
  pitchDelta: number;
  attack: number;
  combo: number;
  parry: number;
  cast: number;
  dash: number;
}

const lerp = THREE.MathUtils.lerp;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

function latheMesh(profile: [number, number][], mat: THREE.Material, seg = 16): THREE.Mesh {
  const geo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0006, r), y)), seg);
  const mesh = new THREE.Mesh(geo, mat);
  return mesh;
}

/** Tapered limb segment running from y=0 to y=-len, then turned to point along -Z. */
function forearmLimb(rTop: number, rBot: number, len: number, mat: THREE.Material): THREE.Mesh {
  const rings = 9;
  const pts: [number, number][] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const r = lerp(rTop, rBot, t) * (1 - Math.pow(t, 6) * 0.25);
    pts.push([r, -t * len]);
  }
  const mesh = latheMesh(pts, mat, 18);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

/** Gauntlet plate bands: stacked lathe rings around the forearm. */
function bracer(radius: number, len: number, mat: THREE.Material, accent: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const base = latheMesh(
    [
      [radius * 0.86, -len],
      [radius * 1.02, -len * 0.78],
      [radius * 1.08, -len * 0.2],
      [radius * 1.0, 0],
    ],
    mat,
    20,
  );
  base.rotation.x = Math.PI / 2;
  g.add(base);
  for (let i = 0; i < 3; i++) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(radius * (1.06 - i * 0.02), radius * 0.09, 6, 18), accent);
    band.rotation.x = Math.PI / 2;
    band.position.z = -len * (0.24 + i * 0.22);
    g.add(band);
  }
  const stud = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.12, 8, 6), accent);
  stud.position.set(0, radius * 0.95, -len * 0.45);
  g.add(stud);
  return g;
}

function fingerCurl(radius: number, tube: number, arc: number, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 7, 14, arc), mat);
  m.rotation.x = Math.PI / 2;
  return m;
}

/** Right hand: palm, knuckles, four curled fingers and a thumb closed on the grip. */
function grippingHand(skin: THREE.Material, glove: THREE.Material): THREE.Group {
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), skin);
  palm.scale.set(0.052, 0.062, 0.03);
  palm.position.set(0, 0, 0.036);
  hand.add(palm);
  for (let i = 0; i < 4; i++) {
    const y = 0.062 - i * 0.037;
    const f = fingerCurl(0.0255 + i * 0.0015, 0.0092, Math.PI * 1.18, skin);
    f.position.set(-0.004, y, 0.012);
    f.rotation.z = -0.12 + i * 0.03;
    hand.add(f);
    const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 8, 6), glove);
    knuckle.position.set(0.03, y, 0.028);
    hand.add(knuckle);
  }
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0105, 0.036, 4, 8), skin);
  thumb.position.set(-0.03, 0.035, 0.014);
  thumb.rotation.set(0.3, 0.2, 1.05);
  hand.add(thumb);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.03, 14), glove);
  cuff.position.set(0, 0, 0.058);
  cuff.rotation.x = Math.PI / 2;
  hand.add(cuff);
  return hand;
}

/** Left hand: open palm rising from the wrist, fingers spread upward toward the lens. */
function openHand(skin: THREE.Material, glove: THREE.Material): THREE.Group {
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), skin);
  palm.scale.set(0.048, 0.056, 0.022);
  palm.position.set(0, 0.02, 0);
  hand.add(palm);
  const spread = [-0.045, -0.015, 0.015, 0.043];
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.0092, 0.052, 4, 8), skin);
    f.position.set(spread[i], 0.088 + Math.abs(spread[i]) * 0.22, -0.004);
    f.rotation.set(-0.14, 0, spread[i] * 2.6);
    hand.add(f);
    const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 8, 6), glove);
    knuckle.position.set(spread[i], 0.058, -0.002);
    hand.add(knuckle);
  }
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0105, 0.042, 4, 8), skin);
  thumb.position.set(-0.056, 0.038, -0.008);
  thumb.rotation.set(-0.1, 0, 0.95);
  hand.add(thumb);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.055, 14), glove);
  cuff.position.set(0, -0.035, 0);
  hand.add(cuff);
  return hand;
}

/** Knight sword: bladed profile with fuller, guard, wrapped grip, pommel and gem. */
function buildSword(tierColor: string): { group: THREE.Group; bladeMat: THREE.MeshToonMaterial; gem: THREE.Mesh } {
  const group = new THREE.Group();
  const steel = toonMat('#dfe8f4', { rim: '#ffffff', rimPower: 3.4, rimStrength: 0.55 });
  const darkSteel = toonMat('#8c97a8', { rim: tierColor, rimPower: 2.4, rimStrength: 0.3 });
  const gold = toonMat('#e8c27a', { rim: '#fff2cc', rimPower: 3, rimStrength: 0.4 });
  const leather = toonMat('#4a3226', { rim: tierColor, rimPower: 2.2, rimStrength: 0.22 });

  const bladeMat = toonMat('#f2f7ff', {
    rim: tierColor,
    rimPower: 2.6,
    rimStrength: 0.55,
    emissive: new THREE.Color(tierColor),
    emissiveIntensity: 0.22,
  }) as THREE.MeshToonMaterial;

  const shape = new THREE.Shape();
  shape.moveTo(-0.036, 0);
  shape.lineTo(-0.03, 0.58);
  shape.lineTo(-0.014, 0.86);
  shape.lineTo(0, 1.0);
  shape.lineTo(0.014, 0.86);
  shape.lineTo(0.03, 0.58);
  shape.lineTo(0.036, 0);
  shape.lineTo(0, -0.024);
  shape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelSize: 0.004,
    bevelThickness: 0.006,
    bevelSegments: 1,
    curveSegments: 4,
  });
  bladeGeo.translate(0, 0, -0.008);
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.position.y = 0.2;
  group.add(blade);

  // fuller groove: two recessed dark strips down the centre of each flat
  for (const side of [1, -1]) {
    const fuller = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.5, 2, 6), darkSteel);
    fuller.position.set(0, 0.6, side * 0.0105);
    fuller.scale.x = 1.9;
    group.add(fuller);
  }

  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.012, 7, 16, Math.PI), gold);
  guard.position.y = 0.198;
  guard.rotation.z = Math.PI;
  group.add(guard);
  for (const side of [1, -1]) {
    const quillon = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.05, 3, 7), gold);
    quillon.position.set(side * 0.058, 0.196, 0);
    quillon.rotation.z = Math.PI / 2 + side * 0.25;
    group.add(quillon);
  }

  const gem = new THREE.Mesh(new THREE.IcosahedronGeometry(0.019, 0), basicGlow(tierColor, 0.95));
  gem.position.set(0, 0.2, 0);
  group.add(gem);
  const gemHalo = glowSprite(tierColor, 0.16, 0.5);
  gemHalo.position.set(0, 0.2, 0);
  group.add(gemHalo);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.18, 12), leather);
  grip.position.y = 0.098;
  group.add(grip);
  for (let i = 0; i < 6; i++) {
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0032, 5, 12), darkSteel);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.y = 0.022 + i * 0.029;
    group.add(wrap);
  }
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 8), gold);
  pommel.position.y = 0.004;
  group.add(pommel);

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = false;
  });
  return { group, bladeMat, gem };
}

/** Three counter-rotating spell rings with an orbiting mote cloud. */
function buildMagic(elementColor: string): { magic: THREE.Group; rings: THREE.Mesh[]; motes: THREE.Points; glow: THREE.Sprite; ringMat: THREE.MeshBasicMaterial; moteMat: THREE.PointsMaterial; light: THREE.PointLight } {
  const magic = new THREE.Group();
  const ringMat = basicGlow(elementColor, 0.72);
  const rings: THREE.Mesh[] = [];
  const configs = [
    { r: 0.1, tube: 0.0042, tilt: [0.5, 0, 0.2] },
    { r: 0.078, tube: 0.0034, tilt: [1.2, 0.4, -0.3] },
    { r: 0.056, tube: 0.003, tilt: [0.2, 1.1, 0.6] },
  ];
  for (const c of configs) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(c.r, c.tube, 5, 42), ringMat);
    ring.rotation.set(c.tilt[0], c.tilt[1], c.tilt[2]);
    magic.add(ring);
    rings.push(ring);
  }
  const sigil = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0045, 5, 6), basicGlow(elementColor, 0.8));
  magic.add(sigil);

  const count = 42;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 0.03 + Math.random() * 0.09;
    positions[i * 3] = Math.cos(a) * r;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 0.14;
    positions[i * 3 + 2] = Math.sin(a) * r;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: elementColor,
    size: 0.011,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  magic.add(motes);

  const glow = glowSprite(elementColor, 0.26, 0.55);
  magic.add(glow);

  const light = new THREE.PointLight(elementColor, 0.7, 0.9, 2);
  magic.add(light);

  return { magic, rings, motes, glow, ringMat, moteMat, light };
}

export function buildViewmodel(look: RaceDef['look'], tier: Tier, elementColor: string): ViewmodelRig {
  const tierColor = TIER_META[tier].color;
  const group = new THREE.Group();
  group.matrixAutoUpdate = true;

  const skin = toonMat(look.skin, { rim: '#ffd9c0', rimPower: 3, rimStrength: 0.26 });
  const glove = toonMat(look.cloth, { rim: look.accent, rimPower: 2.6, rimStrength: 0.3 });
  const accent = toonMat(look.accent, { rim: '#ffe6b0', rimPower: 2.8, rimStrength: 0.32 });
  const plate = toonMat('#6d7789', { rim: tierColor, rimPower: 3.2, rimStrength: 0.42 });

  // ── right arm + sword ────────────────────────────────────────────────
  const right = new THREE.Group();
  right.position.set(0.3, -0.42, -0.52);
  right.rotation.set(0.12, -0.3, -0.08);
  right.scale.setScalar(0.82);
  const upperR = forearmLimb(0.072, 0.05, 0.16, glove);
  upperR.position.z = 0.14;
  right.add(upperR);
  const foreR = forearmLimb(0.05, 0.036, 0.24, skin);
  foreR.position.z = -0.02;
  right.add(foreR);
  const bracerR = bracer(0.05, 0.14, plate, accent);
  bracerR.position.z = -0.1;
  right.add(bracerR);

  const sword = buildSword(tierColor);
  sword.group.position.set(0, 0.0, -0.3);
  sword.group.rotation.set(-0.5, 0, 0.24);
  sword.group.scale.setScalar(0.62);
  right.add(sword.group);

  const swordGrip = grippingHand(skin, glove);
  swordGrip.position.set(0, 0.075, -0.27);
  swordGrip.rotation.set(-0.5, 0, 0.24);
  swordGrip.scale.setScalar(0.92);
  right.add(swordGrip);
  group.add(right);

  // ── left arm + spell focus ───────────────────────────────────────────
  const left = new THREE.Group();
  left.position.set(-0.48, -0.44, -0.55);
  left.rotation.set(0.18, -0.75, 0.1);
  left.scale.setScalar(0.8);
  const upperL = forearmLimb(0.07, 0.05, 0.15, glove);
  upperL.position.z = 0.13;
  left.add(upperL);
  const foreL = forearmLimb(0.05, 0.036, 0.23, skin);
  foreL.position.z = -0.02;
  left.add(foreL);
  const bracerL = bracer(0.05, 0.13, plate, accent);
  bracerL.position.z = -0.09;
  left.add(bracerL);

  const leftHand = openHand(skin, glove);
  leftHand.position.set(0, 0.01, -0.3);
  leftHand.rotation.set(-0.05, 0.5, 0.12);
  left.add(leftHand);

  const focus = buildMagic(elementColor);
  focus.magic.position.set(0, 0.09, -0.4);
  focus.magic.scale.setScalar(0.9);
  left.add(focus.magic);
  group.add(left);

  // soft fill so the steel reads even in shade
  const fill = new THREE.PointLight('#ffd9a8', 0.42, 1.2, 2);
  fill.position.set(0.1, 0.1, -0.2);
  group.add(fill);
  const cool = new THREE.PointLight('#8fb6ff', 0.3, 1.2, 2);
  cool.position.set(-0.2, -0.05, -0.3);
  group.add(cool);

  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh || (o as THREE.Sprite).isSprite || (o as THREE.Points).isPoints) {
      m.renderOrder = 999;
      m.frustumCulled = false;
    }
  });

  return {
    group,
    right,
    left,
    magic: focus.magic,
    rings: focus.rings,
    motes: focus.motes,
    palmGlow: focus.glow,
    gem: sword.gem,
    bladeMat: sword.bladeMat,
    ringMat: focus.ringMat,
    moteMat: focus.moteMat,
    eyeLight: focus.light,
    sway: { x: 0, y: 0, vx: 0, vy: 0 },
    tier,
    look,
  };
}

export function animateViewmodel(vm: ViewmodelRig, d: ViewmodelDrive): void {
  const dt = Math.min(0.05, Math.max(0.0005, d.dt));
  const breathe = Math.sin(d.time * 1.6) * 0.006;
  const move = Math.min(1.4, d.move);
  const stride = d.time * (d.sprint ? 12.6 : 8.2);
  const figX = Math.sin(stride) * 0.016 * move;
  const figY = Math.sin(stride * 2) * 0.011 * move;

  // spring-damped sway: the hands lag behind the turn, then settle
  const targetX = THREE.MathUtils.clamp(-d.yawDelta * 0.055, -0.55, 0.55);
  const targetY = THREE.MathUtils.clamp(d.pitchDelta * 0.05, -0.45, 0.45);
  vm.sway.vx += (targetX - vm.sway.x) * 132 * dt - vm.sway.vx * 17 * dt;
  vm.sway.x += vm.sway.vx * dt;
  vm.sway.vy += (targetY - vm.sway.y) * 132 * dt - vm.sway.vy * 17 * dt;
  vm.sway.y += vm.sway.vy * dt;

  const R = vm.right;
  R.position.set(
    0.3 + figX - vm.sway.x * 0.24 + (d.dash > 0 ? -0.03 * d.dash : 0),
    -0.42 + breathe + figY - vm.sway.y * 0.18 - (d.dash > 0 ? 0.04 * d.dash : 0),
    -0.52 + (d.dash > 0 ? -0.05 * d.dash : 0),
  );
  R.rotation.set(0.12 + breathe * 0.5 - vm.sway.y * 0.3, -0.3 - vm.sway.x * 0.32, -0.08 + vm.sway.y * 0.22);

  if (d.attack >= 0) {
    const e = clamp01(d.attack);
    const swing = Math.sin(Math.PI * Math.min(1, e * 1.04));
    if (d.combo === 0) {
      // diagonal cut from high right to low left
      R.rotation.z -= swing * 1.5;
      R.rotation.x += swing * 0.55;
      R.rotation.y += swing * 0.28;
      R.position.x += swing * 0.13;
      R.position.y += swing * 0.16;
    } else if (d.combo === 1) {
      // upswing back across
      R.rotation.z += swing * 1.42;
      R.rotation.x -= swing * 0.42;
      R.rotation.y -= swing * 0.24;
      R.position.x -= swing * 0.11;
      R.position.y -= swing * 0.02;
    } else if (d.combo === 2) {
      // overhead chop
      R.rotation.x -= swing * 0.95;
      R.rotation.z -= swing * 0.3;
      R.position.y += swing * 0.12;
      R.position.z -= swing * 0.14;
    } else {
      // spinning thrust through the centre
      R.rotation.y += swing * 2.3;
      R.rotation.x -= swing * 0.55;
      R.position.z -= swing * 0.34;
      R.position.x -= swing * 0.06;
    }
  }

  if (d.parry > 0) {
    const p = ease(d.parry);
    R.position.x = lerp(R.position.x, 0.1, p);
    R.position.y = lerp(R.position.y, -0.2, p);
    R.position.z = lerp(R.position.z, -0.26, p);
    R.rotation.z = lerp(R.rotation.z, 1.32, p);
    R.rotation.x = lerp(R.rotation.x, -0.08, p);
    R.rotation.y = lerp(R.rotation.y, 0.12, p);
  }

  const L = vm.left;
  const cast = clamp01(d.cast);
  L.position.set(-0.48 - figX * 0.7, -0.44 + breathe * 1.3 - figY, -0.55);
  L.rotation.set(0.18 + breathe * 0.4, -0.75 + vm.sway.x * 0.2, 0.1);
  if (cast > 0) {
    const up = ease(cast);
    L.position.x += up * 0.17;
    L.position.y += up * 0.15;
    L.position.z -= up * 0.1;
    L.rotation.x -= up * 0.52;
    L.rotation.y += up * 0.16;
    L.rotation.z += up * 0.2;
  }
  if (d.attack >= 0) {
    const swing = Math.sin(Math.PI * clamp01(d.attack));
    L.position.y -= swing * 0.03;
  }

  // spell focus: rings spin, motes orbit, palm charge tracks the cast
  vm.magic.rotation.z += dt * (1.05 + cast * 7.5);
  vm.magic.rotation.y = Math.sin(d.time * 1.15) * 0.22;
  vm.rings.forEach((ring, i) => {
    ring.rotation.x += dt * ((i % 2 ? -1 : 1) * (0.85 + i * 0.35) + cast * 4.2);
    ring.rotation.y += dt * (0.5 + i * 0.22 + cast * 3);
    ring.scale.setScalar(1 + Math.sin(d.time * 3.4 + i) * 0.05 + cast * 0.35);
  });
  vm.motes.rotation.y += dt * (0.7 + cast * 4.5);
  vm.motes.rotation.x = Math.sin(d.time * 0.9) * 0.2;
  vm.motes.scale.setScalar(1 + cast * 0.4);
  vm.moteMat.opacity = 0.55 + 0.3 * Math.sin(d.time * 5.2) + cast * 0.3;
  vm.ringMat.opacity = 0.42 + 0.14 * Math.sin(d.time * 4.1) + cast * 0.42;
  vm.palmGlow.scale.setScalar(0.16 + cast * 0.42 + Math.sin(d.time * 3.1) * 0.015);
  (vm.palmGlow.material as THREE.SpriteMaterial).opacity = 0.26 + cast * 0.4;
  vm.eyeLight.intensity = 0.6 + cast * 2.3 + Math.sin(d.time * 6.4) * 0.1;

  vm.gem.rotation.y += dt * 1.6;
  vm.gem.rotation.x += dt * 0.7;
  (vm.gem.material as THREE.MeshBasicMaterial).opacity = 0.75 + 0.25 * Math.sin(d.time * 3.6);
  vm.bladeMat.emissiveIntensity = 0.18 + 0.1 * Math.sin(d.time * 2.4) + cast * 0.35;
}
