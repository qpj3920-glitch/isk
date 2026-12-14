import * as THREE from 'three';
import type { MonsterDef, RaceDef, Tier } from './types';
import { basicGlow, groundShadow, toonMat } from './visuals';

export interface RigParts {
  [name: string]: THREE.Object3D;
}

export interface PlayerRig {
  group: THREE.Group;
  parts: RigParts;
  materials: THREE.MeshStandardMaterial[];
  aura: THREE.Mesh;
  auraGlow: THREE.Sprite;
  tier: Tier;
}

export interface MonsterRig {
  group: THREE.Group;
  parts: RigParts;
  materials: THREE.MeshStandardMaterial[];
  kind: MonsterDef['shape'];
  height: number;
  barY: number;
  body: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group | null;
  legs: THREE.Object3D[];
  tail: THREE.Group | null;
  wings: THREE.Object3D[];
  lastTime: number;
}

const V = (r: number, y: number) => new THREE.Vector2(r, y);

function blob(r = 0.5, mat: THREE.Material): THREE.Mesh {
  const geo = new THREE.SphereGeometry(r, 20, 16);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return m;
}

function capsuleLimb(r: number, len: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.CapsuleGeometry(r, len, 6, 12);
  const m = new THREE.Mesh(geo, mat);
  m.position.y = -len / 2;
  m.castShadow = true;
  g.add(m);
  return g;
}

/** Slime: wobbling translucent dome with an inner core and two eye bubbles. */
function buildSlime(color: string, emissive: string, height: number): { body: THREE.Group; head: THREE.Group; legs: THREE.Object3D[] } {
  const shell = new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.55, roughness: 0.15, metalness: 0, emissive: new THREE.Color(emissive), emissiveIntensity: 0.35 });
  const core = toonMat(emissive, { rim: '#ffffff', rimPower: 3, rimStrength: 0.4 });
  const body = new THREE.Group();
  const dome = blob(0.5, shell);
  dome.scale.set(1, 0.78, 1);
  body.add(dome);
  const inner = blob(0.24, core);
  inner.position.y = 0.02;
  body.add(inner);
  for (const side of [-1, 1]) {
    const eye = blob(0.055, toonMat('#0b1220', { rim: '#000000', rimPower: 1, rimStrength: 0 }));
    eye.position.set(side * 0.14, 0.16, 0.4);
    body.add(eye);
  }
  body.scale.setScalar(height / 0.9);
  return { body, head: body, legs: [] };
}

/** Quadruped wolf: capsule spine, snouted head, four legs, tail, ear fins. */
function buildWolf(color: string, emissive: string, height: number): { body: THREE.Group; head: THREE.Group; jaw: THREE.Group; legs: THREE.Object3D[]; tail: THREE.Group } {
  const fur = toonMat(color, { rim: '#ffffff', rimPower: 2.6, rimStrength: 0.18 });
  const dark = toonMat(emissive, { rim: '#000000', rimPower: 2, rimStrength: 0.3 });
  const body = new THREE.Group();
  const spine = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.7, 6, 14), fur);
  spine.rotation.z = Math.PI / 2;
  spine.position.y = 0.62;
  spine.castShadow = true;
  body.add(spine);

  const head = new THREE.Group();
  head.position.set(0, 0.78, 0.52);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 12), fur);
  skull.scale.set(0.9, 0.85, 1.1);
  skull.castShadow = true;
  head.add(skull);
  const snout = new THREE.Mesh(new THREE.LatheGeometry([V(0.001, 0), V(0.09, -0.02), V(0.11, -0.12), V(0.05, -0.22), V(0.001, -0.26)], 12), dark);
  snout.position.set(0, -0.03, 0.14);
  head.add(snout);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.06, 0.1);
  const teeth = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 8), toonMat('#e2e8f0', { rim: '#ffffff', rimPower: 2, rimStrength: 0.2 }));
  teeth.rotation.x = Math.PI;
  teeth.position.z = 0.08;
  jaw.add(teeth);
  head.add(jaw);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 8), fur);
    ear.position.set(side * 0.12, 0.2, 0);
    head.add(ear);
    const eye = blob(0.035, basicGlow(emissive, 0.9));
    eye.material = new THREE.MeshBasicMaterial({ color: emissive });
    eye.position.set(side * 0.1, 0.06, 0.16);
    head.add(eye);
  }
  body.add(head);

  const legs: THREE.Object3D[] = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) {
    const leg = capsuleLimb(0.07, 0.4, fur);
    leg.position.set(sx * 0.2, 0.46, sz * 0.3);
    body.add(leg);
    legs.push(leg);
  }

  const tail = new THREE.Group();
  const tailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.34, 5, 10), fur);
  tailMesh.position.y = 0.2;
  tailMesh.rotation.x = 0.8;
  tail.add(tailMesh);
  tail.position.set(0, 0.7, -0.44);
  body.add(tail);

  const s = height / 1.05;
  body.scale.setScalar(s);
  return { body, head, jaw, legs, tail };
}

/** Dragon: long neck, membrane wings, and a jaw that opens to breathe fire. */
function buildDragon(color: string, emissive: string, height: number): { body: THREE.Group; head: THREE.Group; jaw: THREE.Group; legs: THREE.Object3D[]; wings: THREE.Object3D[]; tail: THREE.Group } {
  const scale = toonMat(color, { rim: '#ffd28a', rimPower: 2.4, rimStrength: 0.26 });
  const belly = toonMat('#f5d7a0', { rim: '#ffffff', rimPower: 2.4, rimStrength: 0.2 });
  const body = new THREE.Group();

  const chest = new THREE.Mesh(new THREE.LatheGeometry([V(0.001, -0.5), V(0.5, -0.3), V(0.62, 0.1), V(0.42, 0.5), V(0.001, 0.66)], 16), scale);
  chest.position.y = 1.15;
  chest.castShadow = true;
  body.add(chest);
  const unders = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), belly);
  unders.scale.set(0.85, 1.1, 0.7);
  unders.position.set(0, 1.0, 0.22);
  body.add(unders);

  const neck = new THREE.Group();
  neck.position.set(0, 1.6, 0.1);
  const neckSeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.9, 6, 12), scale);
  neckSeg.position.y = 0.45;
  neckSeg.rotation.x = -0.35;
  neck.add(neckSeg);
  const head = new THREE.Group();
  head.position.set(0, 1.0, 0.28);
  const skull = new THREE.Mesh(new THREE.LatheGeometry([V(0.001, 0.34), V(0.16, 0.28), V(0.22, 0.1), V(0.18, -0.06), V(0.001, -0.1)], 14), scale);
  skull.castShadow = true;
  head.add(skull);
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.LatheGeometry([V(0.001, 0), V(0.05, 0.1), V(0.03, 0.26), V(0.001, 0.4)], 8), belly);
    horn.position.set(side * 0.1, 0.3, -0.04);
    horn.rotation.x = -0.5;
    head.add(horn);
    const eye = blob(0.04, new THREE.MeshBasicMaterial({ color: emissive }));
    eye.position.set(side * 0.13, 0.16, 0.1);
    head.add(eye);
  }
  const jaw = new THREE.Group();
  jaw.position.set(0, 0.02, 0.1);
  const jawMesh = new THREE.Mesh(new THREE.LatheGeometry([V(0.001, 0), V(0.12, 0.02), V(0.14, -0.1), V(0.001, -0.2)], 10), belly);
  jawMesh.rotation.x = Math.PI / 2;
  jaw.add(jawMesh);
  head.add(jaw);
  neck.add(head);
  body.add(neck);

  const legs: THREE.Object3D[] = [];
  for (const [sx, front] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) {
    const leg = capsuleLimb(front ? 0.13 : 0.11, front ? 0.55 : 0.7, scale);
    leg.position.set(sx * 0.36, front ? 0.95 : 0.9, front ? 0.3 : -0.3);
    body.add(leg);
    legs.push(leg);
  }

  const wings: THREE.Object3D[] = [];
  const membrane = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0, side: THREE.DoubleSide, transparent: true, opacity: 0.88, emissive: new THREE.Color(emissive), emissiveIntensity: 0.25 });
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.9, 5, 8), scale);
    arm.rotation.z = Math.PI / 2.6;
    arm.position.x = side * 0.4;
    wing.add(arm);
    const skin = new THREE.Mesh(new THREE.ShapeGeometry((() => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.quadraticCurveTo(side * 0.7, 0.3, side * 1.3, 0.05);
      s.quadraticCurveTo(side * 0.9, -0.25, side * 0.55, -0.4);
      s.quadraticCurveTo(side * 0.25, -0.25, 0, 0);
      return s;
    })()), membrane);
    skin.position.x = side * 0.12;
    wing.add(skin);
    wing.position.set(0, 1.7, 0);
    wing.rotation.y = side * -0.25;
    body.add(wing);
    wings.push(wing);
  }

  const tail = new THREE.Group();
  let parent: THREE.Object3D = tail;
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11 - i * 0.015, 0.3, 5, 8), scale);
    seg.position.y = 0.24;
    seg.castShadow = true;
    const joint = new THREE.Group();
    joint.add(seg);
    joint.position.y = i === 0 ? 0 : 0.3;
    parent.add(joint);
    parent = joint;
  }
  tail.position.set(0, 1.0, -0.5);
  tail.rotation.x = 2.4;
  body.add(tail);

  body.scale.setScalar(height / 2.1);
  return { body, head, jaw, legs, wings, tail };
}

function buildSentinel(color: string, emissive: string, height: number): { body: THREE.Group; head: THREE.Group; legs: THREE.Object3D[] } {
  const plate = toonMat(color, { rim: '#dbeafe', rimPower: 2.2, rimStrength: 0.3 });
  const glow = new THREE.MeshBasicMaterial({ color: emissive });
  const body = new THREE.Group();

  const trunk = new THREE.Mesh(new THREE.LatheGeometry([V(0.3, 0), V(0.42, 0.3), V(0.36, 0.9), V(0.26, 1.3), V(0.001, 1.4)], 16), plate);
  trunk.castShadow = true;
  body.add(trunk);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 1), glow);
  core.position.set(0, 0.95, 0.3);
  body.add(core);

  const head = new THREE.Group();
  head.position.y = 1.5;
  const visor = new THREE.Mesh(new THREE.LatheGeometry([V(0.001, 0.18), V(0.2, 0.14), V(0.24, 0), V(0.001, -0.14)], 14), plate);
  head.add(visor);
  const eye = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 8, 24), glow);
  eye.position.z = 0.2;
  head.add(eye);
  body.add(head);

  const legs: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    const leg = capsuleLimb(0.12, 0.7, plate);
    leg.position.set(side * 0.2, 0.8, 0);
    body.add(leg);
    legs.push(leg);
    const arm = capsuleLimb(0.09, 0.6, plate);
    arm.position.set(side * 0.48, 1.25, 0);
    body.add(arm);
    legs.push(arm);
  }
  body.scale.setScalar(height / 1.6);
  return { body, head, legs };
}

interface Look {
  tint: string;
  height: number;
  barY: number;
  emissive?: string;
}

const LOOKS: Record<MonsterDef['shape'], Look> = {
  slime: { tint: '#5ecf7a', height: 0.85, barY: 1.25, emissive: '#a7f3d0' },
  goblin: { tint: '#79c26a', height: 1.5, barY: 1.95, emissive: '#fbbf24' },
  wolf: { tint: '#3f4756', height: 1.35, barY: 1.9, emissive: '#93c5fd' },
  wraith: { tint: '#a78bfa', height: 1.9, barY: 2.4, emissive: '#e9d5ff' },
  golem: { tint: '#8d8b86', height: 2.4, barY: 2.85, emissive: '#f59e0b' },
  imp: { tint: '#ef6a5c', height: 1.45, barY: 1.85, emissive: '#fca5a5' },
  sentinel: { tint: '#6b8bc4', height: 2.3, barY: 2.8, emissive: '#67e8f9' },
  dragon: { tint: '#b91c1c', height: 4.6, barY: 5.3, emissive: '#fb923c' },
  treant: { tint: '#5b7c3a', height: 2.7, barY: 3.15, emissive: '#fcd34d' },
};

export function buildMonsterRig(def: MonsterDef): MonsterRig {
  const look = LOOKS[def.shape] ?? LOOKS.goblin;
  const group = new THREE.Group();

  const shadow = groundShadow(Math.min(1.2, look.height * 0.42), 0.34);
  shadow.position.y = 0.02;
  group.add(shadow);

  let built: { body: THREE.Group; head: THREE.Group; jaw?: THREE.Group; legs?: THREE.Object3D[]; tail?: THREE.Group; wings?: THREE.Object3D[] };
  if (def.shape === 'slime') built = buildSlime(look.tint, look.emissive!, look.height);
  else if (def.shape === 'wolf' || def.shape === 'imp') built = buildWolf(look.tint, look.emissive!, look.height);
  else if (def.shape === 'dragon' || def.shape === 'wraith') built = buildDragon(look.tint, look.emissive!, look.height);
  else if (def.shape === 'sentinel' || def.shape === 'golem') built = buildSentinel(look.tint, look.emissive!, look.height);
  else built = buildWolf(look.tint, look.emissive ?? '#fcd34d', look.height); // goblin / treant: hunched biped read

  group.add(built.body);
  return {
    group,
    parts: { body: built.body, head: built.head },
    materials: [],
    kind: def.shape,
    height: look.height,
    barY: look.barY,
    body: built.body,
    head: built.head,
    jaw: built.jaw ?? null,
    legs: built.legs ?? [],
    tail: built.tail ?? null,
    wings: built.wings ?? [],
    lastTime: -1,
  };
}

export function animateMonster(rig: MonsterRig, time: number, moving: boolean, windup: number, attackAnim: number): void {
  const dt = rig.lastTime < 0 ? 0 : THREE.MathUtils.clamp(time - rig.lastTime, 0, 0.12);
  rig.lastTime = time;
  void dt;
  const breathe = Math.sin(time * 2.2) * 0.03;

  if (rig.kind === 'slime') {
    const squish = 1 + Math.sin(time * (moving ? 9 : 3)) * (moving ? 0.16 : 0.07);
    rig.body.scale.y = rig.body.scale.x * squish;
    rig.body.scale.x = rig.body.scale.z = rig.body.scale.x * (2 - squish) * 0.5 + rig.body.scale.x * 0.5;
    rig.body.position.y = Math.abs(Math.sin(time * (moving ? 9 : 3))) * (moving ? 0.12 : 0.03);
    return;
  }

  if (rig.tail) rig.tail.rotation.y = Math.sin(time * (moving ? 6 : 2)) * (moving ? 0.4 : 0.15);
  rig.wings.forEach((w, i) => {
    const side = i === 0 ? -1 : 1;
    w.rotation.z = side * (0.2 + Math.sin(time * (moving ? 7 : 2.4)) * (moving ? 0.55 : 0.2));
  });
  rig.legs.forEach((leg, i) => {
    const phase = (i % 2 === 0 ? 1 : -1) * (i < 2 ? 1 : -1);
    if (leg.children[0]) (leg.children[0] as THREE.Mesh).rotation.x = moving ? Math.sin(time * 8 + phase * Math.PI / 2) * 0.55 : 0;
  });

  // windup crouches, the strike snaps the jaw wide open
  rig.body.rotation.x = windup > 0 ? Math.sin(Math.PI * windup) * 0.2 : breathe * 0.4;
  if (rig.jaw) {
    const open = attackAnim > 0 ? Math.sin(Math.PI * (1 - attackAnim)) : Math.sin(time * 1.4) * 0.06 + 0.06;
    rig.jaw.rotation.x = THREE.MathUtils.clamp(open, 0, 0.7);
  }
  rig.head.rotation.y = moving ? Math.sin(time * 3) * 0.05 : Math.sin(time * 1.2) * 0.12;
}

export function monsterGlow(): void {
  /* unused */
}
