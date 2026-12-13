import * as THREE from 'three';
import { TIER_META } from './data';
import type { RaceDef, Tier } from './types';
import { addOutline, basicGlow, glowSprite, groundShadow, toonMat } from './visuals';

export interface PlayerRig {
  group: THREE.Group;
  parts: Record<string, THREE.Object3D>;
  materials: THREE.MeshToonMaterial[];
  aura: THREE.Mesh;
  auraGlow: THREE.Sprite;
  tier: Tier;
}

const SKIN = (c: string) => toonMat(c, { rim: '#ffd9c0', rimPower: 3, rimStrength: 0.22 });

function mesh(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, pos: [number, number, number], outline = 1.04): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  m.castShadow = true;
  if (outline > 0) addOutline(m, outline);
  parent.add(m);
  return m;
}

/** Tapered limb: wide at the top, narrow at the joint. Pivot sits at the top. */
function limb(parent: THREE.Object3D, len: number, rTop: number, rBot: number, mat: THREE.Material, drop = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.y = drop;
  parent.add(g);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 10, 1), mat);
  m.position.y = -len / 2;
  m.castShadow = true;
  addOutline(m, 1.09);
  g.add(m);
  return g;
}

function angularStrand(w: number, h: number, d: number, mat: THREE.Material): THREE.Mesh {
  const geo = new THREE.ConeGeometry(w, h, 4, 1);
  geo.rotateY(Math.PI / 4);
  geo.translate(0, -h / 2, 0);
  geo.scale(1, 1, d / w);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  addOutline(m, 1.06);
  return m;
}

function buildWeapon(school: string, accent: string): THREE.Group {
  const g = new THREE.Group();
  const steel = toonMat('#dbe4f0', { emissive: accent, emissiveIntensity: 0.18, rim: '#ffffff', rimPower: 2.6, rimStrength: 0.5 });
  const grip = toonMat('#4b3621');
  const gold = toonMat('#f0c46a', { emissive: '#f0c46a', emissiveIntensity: 0.16 });
  const glow = basicGlow(accent, 0.85);

  if (school === 'magic' || school === 'void' || school === 'holy') {
    const shaft = mesh(g, new THREE.CylinderGeometry(0.022, 0.028, 1.18, 8), grip, [0, -0.24, 0]);
    shaft.rotation.z = 0.02;
    const head = mesh(g, new THREE.TorusGeometry(0.16, 0.018, 8, 26), gold, [0, 0.34, 0]);
    head.rotation.y = Math.PI / 2;
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.105, 1), new THREE.MeshBasicMaterial({ color: accent }));
    orb.position.y = 0.34;
    g.add(orb);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.01, 6, 32), glow);
    halo.position.y = 0.34;
    halo.rotation.x = Math.PI / 2;
    g.add(halo);
    g.userData.spin = [halo];
    const orbLight = glowSprite(accent, 0.85, 0.75);
    orbLight.position.y = 0.34;
    g.add(orbLight);
    return g;
  }
  if (school === 'dagger') {
    mesh(g, new THREE.BoxGeometry(0.075, 0.4, 0.02), steel, [0, -0.44, 0], 1.1);
    mesh(g, new THREE.BoxGeometry(0.19, 0.035, 0.055), gold, [0, -0.23, 0]);
    mesh(g, new THREE.CylinderGeometry(0.026, 0.03, 0.16, 8), grip, [0, -0.14, 0]);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.38, 0.024), glow);
    edge.position.set(0.038, -0.44, 0);
    g.add(edge);
    return g;
  }
  if (school === 'fist') {
    mesh(g, new THREE.SphereGeometry(0.095, 10, 8), toonMat('#8b93a3', { emissive: accent, emissiveIntensity: 0.3 }), [0, -0.46, 0.01]);
    const knuckle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 6, 16), glow);
    knuckle.position.y = -0.46;
    knuckle.rotation.x = Math.PI / 2;
    g.add(knuckle);
    return g;
  }
  // sword
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.98, 0.022), steel);
  blade.position.y = -0.63;
  blade.castShadow = true;
  addOutline(blade, 1.14);
  g.add(blade);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 4), steel);
  tip.position.y = -1.2;
  tip.rotation.y = Math.PI / 4;
  tip.rotation.x = Math.PI;
  tip.scale.z = 0.25;
  g.add(tip);
  mesh(g, new THREE.BoxGeometry(0.3, 0.045, 0.06), gold, [0, -0.15, 0]);
  mesh(g, new THREE.CylinderGeometry(0.028, 0.032, 0.2, 8), grip, [0, -0.04, 0]);
  mesh(g, new THREE.SphereGeometry(0.045, 8, 8), gold, [0, 0.08, 0]);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.94, 0.026), glow);
  edge.position.set(0.048, -0.63, 0);
  g.add(edge);
  return g;
}

function buildHead(look: RaceDef['look'], skin: THREE.Material, hairMat: THREE.Material) {
  const head = new THREE.Group();
  head.position.y = 0.16;
  const skull = mesh(head, new THREE.SphereGeometry(0.158, 18, 16), skin, [0, 0, 0], 1.05);
  skull.scale.set(0.95, 1.03, 0.95);
  // tapered jaw for an anime face silhouette
  const jaw = mesh(head, new THREE.SphereGeometry(0.128, 14, 12), skin, [0, -0.075, -0.012], 1.04);
  jaw.scale.set(0.92, 0.78, 0.92);
  // hair cap
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.172, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat,
  );
  cap.position.y = 0.02;
  cap.scale.set(1.01, 1.06, 1.03);
  cap.castShadow = true;
  addOutline(cap, 1.05);
  head.add(cap);
  // fringe
  const fringe = new THREE.Group();
  fringe.position.set(0, 0.055, -0.1);
  head.add(fringe);
  for (let i = 0; i < 6; i++) {
    const strand = angularStrand(0.052, 0.17 + (i % 2) * 0.06, 0.05, hairMat);
    strand.position.set(-0.115 + i * 0.046, 0.02, -0.02 - Math.abs(i - 2.5) * 0.006);
    strand.rotation.z = (i - 2.5) * 0.16;
    strand.rotation.x = -0.16;
    fringe.add(strand);
  }
  // side locks + back hair sway rig
  const sway = new THREE.Group();
  sway.position.set(0, 0.08, 0.06);
  head.add(sway);
  [-1, 1].forEach((s) => {
    const lock = angularStrand(0.055, 0.42, 0.06, hairMat);
    lock.position.set(s * 0.145, 0.01, -0.02);
    lock.rotation.z = s * 0.12;
    sway.add(lock);
  });
  const back = angularStrand(0.15, 0.5, 0.14, hairMat);
  back.position.set(0, 0.03, 0.09);
  back.rotation.x = 0.1;
  sway.add(back);

  // anime eyes: tall dark lenses with a bright catchlight
  const eyeGeo = new THREE.SphereGeometry(0.033, 10, 10);
  const eyeMat = new THREE.MeshBasicMaterial({ color: look.accent });
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#0a0d18' });
  [-1, 1].forEach((s) => {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 10), new THREE.MeshBasicMaterial({ color: '#f8fafc' }));
    socket.position.set(s * 0.062, -0.005, -0.135);
    socket.scale.set(0.95, 1.15, 0.5);
    head.add(socket);
    const iris = new THREE.Mesh(eyeGeo, eyeMat);
    iris.position.set(s * 0.062, -0.005, -0.152);
    iris.scale.set(0.85, 1.1, 0.45);
    head.add(iris);
    const pupil = new THREE.Mesh(eyeGeo, pupilMat);
    pupil.position.set(s * 0.062, -0.008, -0.16);
    pupil.scale.set(0.42, 0.72, 0.3);
    head.add(pupil);
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    spark.position.set(s * 0.072, 0.012, -0.168);
    head.add(spark);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.012, 0.02), hairMat);
    brow.position.set(s * 0.064, 0.052, -0.15);
    brow.rotation.z = -s * 0.14;
    head.add(brow);
  });
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.008, 0.012), new THREE.MeshBasicMaterial({ color: '#b4535f' }));
  mouth.position.set(0, -0.098, -0.15);
  head.add(mouth);
  return { head, sway, fringe };
}

export function buildPlayerRig(look: RaceDef['look'], tier: Tier, school: string): PlayerRig {
  const group = new THREE.Group();
  const skinMat = SKIN(look.skin);
  const hairMat = toonMat(look.hair, { rim: '#ffffff', rimPower: 2.8, rimStrength: 0.3 });
  const clothMat = toonMat(look.cloth, { rim: look.accent, rimPower: 3.2, rimStrength: 0.35 });
  const clothDark = toonMat(new THREE.Color(look.cloth).multiplyScalar(0.62).getStyle(), { rim: look.accent, rimPower: 3.4, rimStrength: 0.22 });
  const accentMat = toonMat(look.accent, { emissive: look.accent, emissiveIntensity: 0.35, rim: look.accent, rimPower: 2, rimStrength: 0.7 });
  const leatherMat = toonMat('#3d2b1f');
  const metalMat = toonMat('#9aa7bd', { rim: '#ffffff', rimPower: 2.4, rimStrength: 0.55 });
  const materials = [skinMat, hairMat, clothMat, clothDark, accentMat, leatherMat, metalMat];
  const tierMeta = TIER_META[tier];

  const body = new THREE.Group();
  body.position.y = 0.02;
  group.add(body);

  const hips = mesh(body, new THREE.CylinderGeometry(0.145, 0.135, 0.17, 12), clothDark, [0, 0.92, 0], 1.05);
  hips.scale.z = 0.85;
  const belt = mesh(body, new THREE.CylinderGeometry(0.155, 0.155, 0.055, 12), leatherMat, [0, 1.0, 0], 1.06);
  belt.scale.z = 0.86;
  const buckle = mesh(body, new THREE.BoxGeometry(0.06, 0.055, 0.02), accentMat, [0, 1.0, -0.13], 0);

  const torso = new THREE.Group();
  torso.position.y = 1.02;
  body.add(torso);

  // waist → chest taper, reads as a slim anime silhouette
  const chest = mesh(torso, new THREE.CylinderGeometry(0.185, 0.135, 0.4, 14, 1), clothMat, [0, 0.2, 0], 1.05);
  chest.scale.z = 0.78;
  const collar = mesh(torso, new THREE.CylinderGeometry(0.115, 0.155, 0.1, 12, 1, true), accentMat, [0, 0.4, 0], 0);
  collar.scale.z = 0.8;
  const plate = mesh(torso, new THREE.BoxGeometry(0.24, 0.26, 0.05), accentMat, [0, 0.26, -0.13], 1.06);
  plate.rotation.x = -0.04;

  const neck = mesh(torso, new THREE.CylinderGeometry(0.048, 0.055, 0.1, 8), skinMat, [0, 0.44, 0], 0);

  const { head, sway, fringe } = buildHead(look, skinMat, hairMat);
  head.position.y = 0.56;
  torso.add(head);

  // pauldrons
  [-1, 1].forEach((s) => {
    const paul = mesh(torso, new THREE.SphereGeometry(0.105, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), metalMat, [s * 0.2, 0.375, 0], 1.1);
    paul.scale.set(1.05, 0.9, 1.1);
  });

  const shoulderL = new THREE.Group();
  shoulderL.position.set(-0.205, 0.36, 0);
  torso.add(shoulderL);
  const upperL = limb(shoulderL, 0.27, 0.058, 0.046, clothMat);
  const elbowL = new THREE.Group();
  elbowL.position.y = -0.27;
  upperL.add(elbowL);
  const foreL = limb(elbowL, 0.25, 0.046, 0.036, skinMat);
  mesh(foreL, new THREE.SphereGeometry(0.048, 10, 8), skinMat, [0, -0.27, 0], 0);
  mesh(foreL, new THREE.CylinderGeometry(0.05, 0.044, 0.07, 10), leatherMat, [0, -0.2, 0], 1.08);

  const shoulderR = new THREE.Group();
  shoulderR.position.set(0.205, 0.36, 0);
  torso.add(shoulderR);
  const upperR = limb(shoulderR, 0.27, 0.058, 0.046, clothMat);
  const elbowR = new THREE.Group();
  elbowR.position.y = -0.27;
  upperR.add(elbowR);
  const foreR = limb(elbowR, 0.25, 0.046, 0.036, skinMat);
  const hand = mesh(foreR, new THREE.SphereGeometry(0.05, 10, 8), skinMat, [0, -0.27, 0], 0);
  mesh(foreR, new THREE.CylinderGeometry(0.052, 0.046, 0.07, 10), leatherMat, [0, -0.2, 0], 1.08);

  const weapon = buildWeapon(school, look.accent);
  weapon.position.set(0, -0.29, -0.01);
  weapon.rotation.x = -0.15;
  foreR.add(weapon);

  // legs with knees
  const hipL = new THREE.Group();
  hipL.position.set(-0.105, 0.9, 0);
  body.add(hipL);
  const thighL = limb(hipL, 0.42, 0.085, 0.062, clothDark);
  const kneeL = new THREE.Group();
  kneeL.position.y = -0.42;
  thighL.add(kneeL);
  const shinL = limb(kneeL, 0.4, 0.06, 0.045, clothDark);
  mesh(shinL, new THREE.BoxGeometry(0.115, 0.1, 0.26), leatherMat, [0, -0.4, -0.04], 1.1);
  mesh(shinL, new THREE.BoxGeometry(0.12, 0.26, 0.12), leatherMat, [0, -0.2, 0], 1.09);

  const hipR = new THREE.Group();
  hipR.position.set(0.105, 0.9, 0);
  body.add(hipR);
  const thighR = limb(hipR, 0.42, 0.085, 0.062, clothDark);
  const kneeR = new THREE.Group();
  kneeR.position.y = -0.42;
  thighR.add(kneeR);
  const shinR = limb(kneeR, 0.4, 0.06, 0.045, clothDark);
  mesh(shinR, new THREE.BoxGeometry(0.115, 0.1, 0.26), leatherMat, [0, -0.4, -0.04], 1.1);
  mesh(shinR, new THREE.BoxGeometry(0.12, 0.26, 0.12), leatherMat, [0, -0.2, 0], 1.09);

  // segmented cloak: three chained planes so it can ripple
  const cloakRoot = new THREE.Group();
  cloakRoot.position.set(0, 0.34, 0.1);
  torso.add(cloakRoot);
  const cloakSegs: THREE.Group[] = [];
  const cloakMats = [toonMat(look.cloth, { side: THREE.DoubleSide }), toonMat(new THREE.Color(look.cloth).multiplyScalar(0.82).getStyle(), { side: THREE.DoubleSide }), toonMat(new THREE.Color(look.cloth).multiplyScalar(0.66).getStyle(), { side: THREE.DoubleSide })];
  cloakMats.forEach((m) => materials.push(m));
  let parentCloak: THREE.Group = cloakRoot;
  const cloakLens = [0.32, 0.28, 0.22];
  cloakLens.forEach((len, i) => {
    const seg = new THREE.Group();
    seg.position.y = i === 0 ? 0 : -cloakLens[i - 1];
    parentCloak.add(seg);
    const geo = new THREE.PlaneGeometry(0.3 + i * 0.08, len, 1, 1);
    geo.translate(0, -len / 2, 0);
    const m = new THREE.Mesh(geo, cloakMats[i]);
    m.castShadow = true;
    addOutline(m, 1.0);
    seg.add(m);
    cloakSegs.push(seg);
    parentCloak = seg;
  });

  if (look.horns) {
    [-1, 1].forEach((s) => {
      const horn = mesh(head, new THREE.ConeGeometry(0.045, 0.28, 6), toonMat('#e8edf5'), [s * 0.11, 0.18, 0.02], 1.06);
      horn.rotation.z = s * 0.42;
      horn.rotation.x = -0.2;
    });
  }
  if (look.halo) {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 6, 32), basicGlow(look.accent, 0.9));
    halo.position.set(0, 0.34, 0);
    halo.rotation.x = Math.PI / 2;
    head.add(halo);
  }
  if (look.wings) {
    [-1, 1].forEach((s) => {
      const wing = mesh(torso, new THREE.ConeGeometry(0.26, 0.9, 4), toonMat(look.accent, { emissive: look.accent, emissiveIntensity: 0.3, transparent: true, opacity: 0.82 }), [s * 0.2, 0.2, 0.16], 0);
      wing.rotation.z = s * 1.15;
      wing.rotation.x = 0.25;
      wing.scale.z = 0.14;
    });
  }

  const aura = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.022, 6, 48), basicGlow(tierMeta.color, 0.75));
  aura.rotation.x = Math.PI / 2;
  aura.position.y = 0.04;
  group.add(aura);
  const auraGlow = glowSprite(tierMeta.color, 1.7, 0.32);
  auraGlow.position.y = 0.1;
  group.add(auraGlow);
  group.add(groundShadow(0.58, 0.34));

  return {
    group,
    parts: {
      body, torso, hips, belt, buckle, chest, plate, head, sway, fringe, neck,
      shoulderL, elbowL, upperL, foreL,
      shoulderR, elbowR, upperR, foreR, hand, weapon,
      hipL, kneeL, thighL, shinL, hipR, kneeR, thighR, shinR,
      cloakRoot, cloak1: cloakSegs[0], cloak2: cloakSegs[1], cloak3: cloakSegs[2],
      aura,
    },
    materials,
    aura,
    auraGlow,
    tier,
  };
}

const clamp = THREE.MathUtils.clamp;
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * Procedural animation: no baked clips, every joint is driven by phase + intent.
 * attack/cast are countdowns in 0..1; moveRatio is current speed over run speed.
 */
export function animatePlayer(
  rig: PlayerRig,
  time: number,
  moveRatio: number,
  attack: number,
  cast: number,
  dashing: boolean,
  combo = 0,
  castStyle = 0,
): void {
  const p = rig.parts;
  const body = p.body;
  const torso = p.torso;
  const speed = clamp(moveRatio, 0, 1);
  const moving = speed > 0.04;
  const gait = 6.2 + speed * 3.4;
  const phase = time * gait;
  const sw = Math.sin(phase);
  const cw = Math.cos(phase);
  const runCycle = 0.34 + speed * 0.62;
  const dashLean = dashing ? 0.34 : 0;
  const breath = Math.sin(time * 1.7);
  const breathAmt = 1 - speed;

  // body: bob to the gait, breathe when standing
  body.position.y = 0.02 + Math.abs(sw) * 0.055 * speed + breath * 0.012 * breathAmt;
  body.position.x = cw * 0.018 * speed;
  body.rotation.x = speed * 0.11 + dashLean;
  body.rotation.z = sw * 0.02 * speed;
  body.rotation.y = 0;

  torso.rotation.y = -sw * 0.16 * speed;
  torso.rotation.z = -cw * 0.05 * speed;
  torso.scale.set(1 + breath * 0.012 * breathAmt, 1 + breath * 0.018 * breathAmt, 1 + breath * 0.014 * breathAmt);

  // head stays level and leads the body, with a subtle idle look-around
  const headTurn = Math.sin(time * 0.6) * 0.1 * breathAmt;
  p.head.rotation.y = -torso.rotation.y * 0.75 + headTurn;
  p.head.rotation.x = -body.rotation.x * 0.8 + Math.sin(time * 1.7 + 0.6) * 0.02;
  p.head.rotation.z = cw * 0.02 * speed;

  // legs
  const legSwing = sw * runCycle;
  p.hipL.rotation.x = legSwing;
  p.hipR.rotation.x = -legSwing;
  p.kneeL.rotation.x = Math.max(0, -sw) * (0.4 + speed * 0.7) + 0.05;
  p.kneeR.rotation.x = Math.max(0, sw) * (0.4 + speed * 0.7) + 0.05;
  p.hipL.rotation.z = -0.02;
  p.hipR.rotation.z = 0.02;
  p.kneeL.rotation.z = 0;
  p.kneeR.rotation.z = 0;

  // arms counter-swing the legs; right arm carries the weapon so it swings less
  const armSwing = sw * (0.28 + speed * 0.5);
  p.shoulderL.rotation.x = -armSwing;
  p.shoulderR.rotation.x = armSwing * 0.55 - 0.1;
  p.shoulderL.rotation.z = 0.16 + speed * 0.06 + breath * 0.02 * breathAmt;
  p.shoulderR.rotation.z = -0.16 - speed * 0.06 - breath * 0.02 * breathAmt;
  p.elbowL.rotation.x = -0.22 - Math.max(0, sw) * 0.5 * speed;
  p.elbowR.rotation.x = -0.35 - Math.max(0, -sw) * 0.25 * speed;

  // cloak: lags behind movement, ripples per segment
  const lift = speed * 0.62 + dashLean * 1.9;
  const segs = [p.cloak1, p.cloak2, p.cloak3];
  segs.forEach((seg, i) => {
    const ripple = Math.sin(time * (5.5 + i * 1.2) - i * 0.7) * (0.05 + speed * 0.09);
    seg.rotation.x = 0.16 + lift * (0.35 + i * 0.3) + ripple;
    seg.rotation.z = Math.sin(time * 3.6 + i * 0.9) * 0.05 * (1 + speed);
    seg.rotation.y = Math.sin(time * 2.2 + i) * 0.04;
  });

  // hair
  const hairSway = p.sway;
  hairSway.rotation.x = -0.05 - speed * 0.16 - (dashing ? 0.2 : 0) + Math.sin(time * 2.4) * 0.035;
  hairSway.rotation.z = Math.sin(time * 1.9) * 0.05 + cw * 0.05 * speed;

  // attack: windup + strike, four distinct silhouettes so combos read as combos
  if (attack > 0) {
    const a = 1 - clamp(attack, 0, 1);
    const wind = smoothstep(0, 0.22, a);
    const strike = smoothstep(0.18, 0.42, a) - smoothstep(0.55, 0.95, a);
    const step = ((combo % 4) + 4) % 4;
    if (step === 0) {
      // downward cut from high guard
      p.shoulderR.rotation.x = -0.2 - wind * 1.7 + strike * 2.6;
      p.shoulderR.rotation.z = -0.2 - strike * 0.45;
      p.elbowR.rotation.x = -0.5 - wind * 0.8 + strike * 0.6;
      torso.rotation.y = -wind * 0.6 + strike * 0.9;
      torso.rotation.x = -wind * 0.12 + strike * 0.2;
      body.rotation.x = 0.08 + strike * 0.18;
      body.position.z = -strike * 0.1;
    } else if (step === 1) {
      // horizontal sweep across the body
      p.shoulderR.rotation.x = -0.1 - wind * 0.45 + strike * 0.85;
      p.shoulderR.rotation.z = -0.35 - strike * 1.25;
      p.elbowR.rotation.x = -0.4 - wind * 1.1 + strike * 1.0;
      torso.rotation.y = wind * 0.7 - strike * 1.15;
      torso.rotation.z = -strike * 0.1;
      body.rotation.z = -strike * 0.12;
      body.position.z = -strike * 0.12;
    } else if (step === 2) {
      // rising backhand off the left shoulder
      p.shoulderR.rotation.x = -0.35 + wind * 0.55 - strike * 1.85;
      p.shoulderR.rotation.z = 0.25 + strike * 0.9;
      p.elbowR.rotation.x = -0.65 - wind * 0.5 + strike * 0.85;
      torso.rotation.y = -wind * 0.35 + strike * 1.05;
      torso.rotation.x = 0.1 - strike * 0.22;
      body.position.y += strike * 0.05;
      body.position.z = -strike * 0.13;
    } else {
      // finisher: full spin, both arms open, hips drop into the swipe
      const spin = smoothstep(0.1, 0.62, a) * (1 - smoothstep(0.72, 1, a));
      torso.rotation.y = -wind * 0.8 + spin * 2.4;
      p.shoulderR.rotation.x = -0.3 - wind * 1.2 + spin * 1.9;
      p.shoulderR.rotation.z = -0.4 - spin * 0.95;
      p.elbowR.rotation.x = -0.55 - wind * 0.9 + spin * 0.75;
      p.shoulderL.rotation.x = -0.4 + spin * 1.5;
      p.shoulderL.rotation.z = 0.5 + spin * 0.65;
      body.rotation.y = spin * 1.1;
      body.position.y -= spin * 0.09;
      body.position.z = -spin * 0.16;
      p.hipL.rotation.x = -0.45 - spin * 0.3;
      p.hipR.rotation.x = 0.35 + spin * 0.25;
    }
    p.shoulderL.rotation.x = p.shoulderL.rotation.x * 0.7 - 0.35 - wind * 0.45;
    p.shoulderL.rotation.z = 0.32 + strike * 0.25;
    p.head.rotation.y = torso.rotation.y * -0.5;
    p.hipL.rotation.x = legSwing * 0.4 - 0.16;
    p.hipR.rotation.x = -legSwing * 0.4 + 0.12;
    segs.forEach((seg, i) => { seg.rotation.x += strike * (0.2 + i * 0.12); });
  }

  // cast: both arms drawn up, chest opens, body rises
  if (cast > 0) {
    const c = 1 - clamp(cast, 0, 1);
    const liftC = Math.sin(clamp(c * 1.4, 0, 1) * Math.PI * 0.9);
    if (castStyle === 1) {
      // thrust: both hands punched forward, weight on the front foot
      p.shoulderR.rotation.x = -1.5 * liftC;
      p.shoulderL.rotation.x = -1.45 * liftC;
      p.shoulderR.rotation.z = -0.22;
      p.shoulderL.rotation.z = 0.2;
      p.elbowR.rotation.x = -0.15 - liftC * 0.1;
      p.elbowL.rotation.x = -0.18 - liftC * 0.12;
      torso.rotation.x = 0.12 * liftC;
      body.position.z = liftC * 0.06;
    } else if (castStyle === 2) {
      // ground slam: arms drop, knees bend
      p.shoulderR.rotation.x = 0.55 * liftC - 0.2;
      p.shoulderL.rotation.x = 0.5 * liftC - 0.2;
      p.elbowR.rotation.x = -0.3;
      p.elbowL.rotation.x = -0.35;
      torso.rotation.x = 0.34 * liftC;
      body.position.y -= liftC * 0.16;
      p.hipL.rotation.x = -0.35 * liftC;
      p.hipR.rotation.x = 0.3 * liftC;
    } else if (castStyle === 3) {
      // invocation: arms wide, chest open, floating rise
      p.shoulderR.rotation.x = -1.25 * liftC;
      p.shoulderR.rotation.z = -0.85 * liftC;
      p.shoulderL.rotation.x = -1.25 * liftC;
      p.shoulderL.rotation.z = 0.85 * liftC;
      p.elbowR.rotation.x = -0.35 * liftC;
      p.elbowL.rotation.x = -0.35 * liftC;
      torso.rotation.x = -0.24 * liftC;
      p.head.rotation.x = -0.2 * liftC;
      body.position.y += liftC * 0.2;
    } else {
      // channel: hands raised to the sky
      p.shoulderR.rotation.x = -1.5 * liftC;
      p.shoulderR.rotation.z = -0.42 * liftC - 0.12;
      p.elbowR.rotation.x = -1.05 * liftC;
      p.shoulderL.rotation.x = -1.15 * liftC;
      p.shoulderL.rotation.z = 0.5 * liftC + 0.1;
      p.elbowL.rotation.x = -1.2 * liftC;
      torso.rotation.x = -0.16 * liftC;
      body.position.y += liftC * 0.09;
      p.head.rotation.x = 0.12 * liftC;
    }
    segs.forEach((seg, i) => { seg.rotation.x += liftC * (0.25 + i * 0.18); });
  }

  if (dashing) {
    p.shoulderL.rotation.x = 1.05;
    p.shoulderR.rotation.x = 0.85;
    p.elbowL.rotation.x = -0.3;
    p.elbowR.rotation.x = -0.35;
    p.hipL.rotation.x = -0.5;
    p.hipR.rotation.x = 0.62;
    p.kneeL.rotation.x = 0.7;
    p.kneeR.rotation.x = 0.35;
    hairSway.rotation.x = -0.5;
  }

  // aura + weapon accents
  rig.aura.rotation.z = time * 0.9;
  (rig.aura.material as THREE.MeshBasicMaterial).opacity = 0.5 + Math.sin(time * 3) * 0.18;
  rig.auraGlow.material.opacity = 0.2 + Math.sin(time * 2.4) * 0.08;
  const spin = (p.weapon as THREE.Group).userData?.spin as THREE.Object3D[] | undefined;
  if (spin) spin.forEach((o, i) => { o.rotation.z = time * (1.4 + i * 0.6); });
  const fringeSway = p.fringe;
  fringeSway.rotation.z = Math.sin(time * 3.1) * 0.03 + sw * 0.02 * speed;
}
