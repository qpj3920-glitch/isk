import * as THREE from 'three';
import { TIER_META } from './data';
import type { MonsterDef, RaceDef, Tier } from './types';
import { addOutline, basicGlow, groundShadow, toonMat } from './visuals';

export interface RigParts {
  [name: string]: THREE.Object3D;
}

export interface PlayerRig {
  group: THREE.Group;
  parts: RigParts;
  materials: THREE.MeshToonMaterial[];
  aura: THREE.Mesh;
  auraGlow: THREE.Sprite;
  tier: Tier;
}

export interface MonsterRig {
  group: THREE.Group;
  parts: RigParts;
  materials: THREE.MeshToonMaterial[];
  kind: MonsterDef['shape'];
  height: number;
  barY: number;
}

const addMesh = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, pos: [number, number, number], outline = true): THREE.Mesh => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  if (outline) addOutline(m);
  parent.add(m);
  return m;
};

const capsule = (radius: number, length: number) => new THREE.CapsuleGeometry(radius, length, 6, 12);

const eyes = (parent: THREE.Object3D, y: number, z: number, spacing: number, color: string, size = 0.035) => {
  const geo = new THREE.SphereGeometry(size, 8, 8);
  const mat = new THREE.MeshBasicMaterial({ color });
  [-1, 1].forEach((side) => {
    const e = new THREE.Mesh(geo, mat);
    e.position.set(side * spacing, y, z);
    parent.add(e);
  });
};

function buildWeapon(school: string, accent: string): THREE.Group {
  const g = new THREE.Group();
  const metal = toonMat('#cbd5e1', { emissive: accent, emissiveIntensity: 0.25 });
  const glow = basicGlow(accent, 0.55);
  switch (school) {
    case 'magic':
    case 'void':
    case 'holy': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, 1.15, 6), toonMat('#5b4636'));
      shaft.position.y = -0.3;
      g.add(shaft);
      const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), new THREE.MeshBasicMaterial({ color: accent }));
      orb.position.y = 0.33;
      g.add(orb);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 6, 20), glow);
      halo.position.y = 0.33;
      halo.rotation.x = Math.PI / 2;
      g.add(halo);
      break;
    }
    case 'dagger': {
      addMesh(g, new THREE.BoxGeometry(0.05, 0.46, 0.014), metal, [0, -0.5, 0]);
      addMesh(g, new THREE.BoxGeometry(0.14, 0.035, 0.05), toonMat('#7c5b38'), [0, -0.25, 0]);
      break;
    }
    case 'fist': {
      addMesh(g, new THREE.BoxGeometry(0.18, 0.18, 0.2), toonMat('#6b7280', { emissive: accent, emissiveIntensity: 0.2 }), [0, -0.46, 0]);
      break;
    }
    default: {
      addMesh(g, new THREE.BoxGeometry(0.065, 0.92, 0.018), metal, [0, -0.62, 0]);
      addMesh(g, new THREE.BoxGeometry(0.15, 0.28, 0.04), toonMat('#7c5b38'), [0, -0.22, 0]);
      addMesh(g, new THREE.BoxGeometry(0.22, 0.035, 0.05), toonMat('#a16207'), [0, -0.38, 0]);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.9, 0.022), glow);
      edge.position.set(0.04, -0.62, 0);
      g.add(edge);
    }
  }
  return g;
}

export function buildPlayerRig(look: RaceDef['look'], tier: Tier, school: string): PlayerRig {
  const group = new THREE.Group();
  const skinMat = toonMat(look.skin);
  const hairMat = toonMat(look.hair);
  const clothMat = toonMat(look.cloth);
  const accentMat = toonMat(look.accent, { emissive: look.accent, emissiveIntensity: 0.12 });
  const tierMeta = TIER_META[tier];
  const materials: THREE.MeshToonMaterial[] = [skinMat, hairMat, clothMat, accentMat];

  const body = new THREE.Group();
  group.add(body);

  const hips = addMesh(body, new THREE.BoxGeometry(0.34, 0.2, 0.24), clothMat, [0, 0.82, 0]);
  const torso = addMesh(body, capsule(0.2, 0.42), clothMat, [0, 1.16, 0]);
  torso.scale.set(1, 1, 0.82);
  const belt = addMesh(body, new THREE.BoxGeometry(0.38, 0.07, 0.28), accentMat, [0, 0.92, 0]);
  const chest = addMesh(body, new THREE.BoxGeometry(0.26, 0.3, 0.06), accentMat, [0, 1.22, 0.16]);
  chest.rotation.x = -0.06;

  const head = new THREE.Group();
  head.position.set(0, 1.62, 0);
  body.add(head);
  const skull = addMesh(head, new THREE.SphereGeometry(0.2, 16, 14), skinMat, [0, 0, 0]);
  skull.scale.set(0.94, 1.02, 0.9);
  const hair = addMesh(head, new THREE.SphereGeometry(0.21, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat, [0, 0.035, -0.01]);
  hair.scale.set(1.02, 1.05, 1.02);
  const fringe = addMesh(head, new THREE.BoxGeometry(0.3, 0.09, 0.1), hairMat, [0, 0.13, 0.15]);
  fringe.rotation.x = -0.15;
  eyes(head, 0.02, 0.176, 0.072, '#0b1020', 0.034);
  const mouth = addMesh(head, new THREE.BoxGeometry(0.06, 0.012, 0.01), new THREE.MeshBasicMaterial({ color: '#7f1d1d' }), [0, -0.075, 0.185], false);
  mouth.visible = false;

  const armL = new THREE.Group();
  armL.position.set(-0.27, 1.36, 0);
  body.add(armL);
  addMesh(armL, capsule(0.062, 0.42), clothMat, [0, -0.24, 0]);
  addMesh(armL, new THREE.SphereGeometry(0.062, 8, 8), skinMat, [0, -0.5, 0]);

  const armR = new THREE.Group();
  armR.position.set(0.27, 1.36, 0);
  body.add(armR);
  addMesh(armR, capsule(0.062, 0.42), clothMat, [0, -0.24, 0]);
  addMesh(armR, new THREE.SphereGeometry(0.062, 8, 8), skinMat, [0, -0.5, 0]);
  const weapon = buildWeapon(school, look.accent);
  weapon.position.set(0, -0.52, 0.02);
  armR.add(weapon);

  const legL = new THREE.Group();
  legL.position.set(-0.12, 0.82, 0);
  body.add(legL);
  addMesh(legL, capsule(0.08, 0.5), toonMat('#2f3542'), [0, -0.34, 0]);
  addMesh(legL, new THREE.BoxGeometry(0.15, 0.09, 0.28), toonMat('#1f2430'), [0, -0.62, 0.05]);

  const legR = new THREE.Group();
  legR.position.set(0.12, 0.82, 0);
  body.add(legR);
  addMesh(legR, capsule(0.08, 0.5), toonMat('#2f3542'), [0, -0.34, 0]);
  addMesh(legR, new THREE.BoxGeometry(0.15, 0.09, 0.28), toonMat('#1f2430'), [0, -0.62, 0.05]);

  const capeGeo = new THREE.PlaneGeometry(0.52, 0.92, 4, 6);
  const cape = new THREE.Mesh(capeGeo, toonMat(look.cloth, { side: THREE.DoubleSide }));
  cape.position.set(0, 1.12, -0.2);
  cape.rotation.x = 0.18;
  addOutline(cape, 1.03);
  body.add(cape);
  materials.push(cape.material as THREE.MeshToonMaterial);

  if (look.horns) {
    [-1, 1].forEach((s) => {
      const horn = addMesh(head, new THREE.ConeGeometry(0.05, 0.3, 5), toonMat('#e5e7eb'), [s * 0.13, 0.24, -0.02]);
      horn.rotation.z = -s * 0.4;
      horn.rotation.x = -0.15;
    });
  }
  if (look.halo) {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.015, 6, 32), basicGlow(look.accent, 0.9));
    halo.position.set(0, 0.42, 0);
    halo.rotation.x = Math.PI / 2;
    head.add(halo);
  }
  if (look.wings) {
    [-1, 1].forEach((s) => {
      const wing = addMesh(body, new THREE.ConeGeometry(0.3, 0.95, 4), toonMat(look.accent, { emissive: look.accent, emissiveIntensity: 0.25 }), [s * 0.24, 1.15, -0.16]);
      wing.rotation.z = s * 1.2;
      wing.rotation.x = 0.3;
      wing.scale.z = 0.18;
    });
  }

  const aura = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.024, 6, 48), basicGlow(tierMeta.color, 0.75));
  aura.rotation.x = Math.PI / 2;
  aura.position.y = 0.035;
  group.add(aura);
  const auraGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: (await0()), color: tierMeta.color, transparent: true, opacity: 0.32,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  auraGlow.scale.set(1.6, 0.5, 1);
  auraGlow.position.y = 0.08;
  group.add(auraGlow);

  const shadow = groundShadow(0.55, 0.32);
  group.add(shadow);

  group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh && !(c as THREE.Mesh).material) return;
  });

  return {
    group,
    parts: { body, torso, head, skull, hair, armL, armR, legL, legR, cape, weapon, hips, aura },
    materials,
    aura,
    auraGlow,
    tier,
  };
}

// small helper to keep sprite material typing happy without extra texture import cycles
function await0(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,.9)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function animatePlayer(
  rig: PlayerRig,
  time: number,
  moveRatio: number,
  attack: number,
  cast: number,
  dashing: boolean,
): void {
  const p = rig.parts;
  const body = p.body;
  const phase = time * 9;
  const swing = Math.sin(phase) * 0.6 * Math.min(1, moveRatio);
  const baseY = 0.05 + Math.abs(Math.sin(phase)) * 0.045 * Math.min(1, moveRatio);
  body.position.y = baseY;
  body.rotation.y = dashing ? -0.25 : 0;

  p.legL.rotation.x = swing;
  p.legR.rotation.x = -swing;
  p.armL.rotation.x = -swing * 0.8;
  p.armR.rotation.x = swing * 0.35;

  const idle = Math.sin(time * 2) * 0.05;
  p.armL.rotation.z = -0.08 + idle;
  p.armR.rotation.z = 0.08 - idle;

  if (attack > 0) {
    const t = 1 - attack;
    const arc = Math.sin(Math.min(1, t * 1.5) * Math.PI);
    p.armR.rotation.x = -0.4 - arc * 2.1;
    p.armR.rotation.z = 0.35 * arc;
    body.rotation.y = Math.sin(t * Math.PI) * -0.45;
    p.armL.rotation.x = -0.4;
  }
  if (cast > 0) {
    const t = 1 - cast;
    const lift = Math.sin(Math.min(1, t * 2) * Math.PI);
    p.armL.rotation.x = -2.3 * lift;
    p.armR.rotation.x = -1.4 * lift;
    p.armL.rotation.z = -0.4 * lift;
    body.position.y = baseY + lift * 0.16;
  }
  p.cape.rotation.x = 0.15 + Math.min(0.9, moveRatio) * 0.5 + Math.sin(time * 6) * 0.04;
  p.cape.rotation.z = Math.sin(time * 4) * 0.03 * Math.min(1, moveRatio);
  p.head.rotation.y = Math.sin(time * 1.2) * 0.06;
  rig.aura.rotation.z = time * 0.8;
  (rig.aura.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(time * 3) * 0.18;
  rig.auraGlow.material.opacity = 0.22 + Math.sin(time * 2.4) * 0.08;
}

export function buildMonsterRig(def: MonsterDef): MonsterRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const main = toonMat(def.color);
  const accent = toonMat(def.accent, { emissive: def.accent, emissiveIntensity: def.elite || def.boss ? 0.55 : 0.12 });
  const dark = toonMat('#141420');
  const materials = [main, accent];
  const parts: RigParts = { body };
  let height = 1.8;
  let barY = 2.2;

  switch (def.shape) {
    case 'slime': {
      const blob = addMesh(body, new THREE.SphereGeometry(0.6, 18, 14), main, [0, 0.55, 0]);
      blob.scale.set(1, 0.82, 0.95);
      parts.blob = blob;
      eyes(body, 0.62, 0.5, 0.18, '#0b1020', 0.055);
      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4 }));
      shine.position.set(-0.18, 0.82, 0.42);
      body.add(shine);
      height = 1.15;
      barY = 1.55;
      break;
    }
    case 'goblin':
    case 'imp': {
      const scale = def.shape === 'imp' ? 0.85 : 1;
      const torso = addMesh(body, capsule(0.22, 0.3), main, [0, 1.0 * scale, 0]);
      parts.torso = torso;
      const head = new THREE.Group();
      head.position.set(0, 1.45 * scale, 0);
      body.add(head);
      addMesh(head, new THREE.SphereGeometry(0.24, 12, 10), main, [0, 0, 0]);
      eyes(head, 0.03, 0.2, 0.09, '#f87171', 0.045);
      [-1, 1].forEach((s) => {
        const ear = addMesh(head, new THREE.ConeGeometry(0.07, 0.28, 4), main, [s * 0.24, 0.06, 0]);
        ear.rotation.z = -s * 1.2;
      });
      if (def.shape === 'imp') {
        [-1, 1].forEach((s) => {
          const horn = addMesh(head, new THREE.ConeGeometry(0.04, 0.22, 4), dark, [s * 0.1, 0.22, 0]);
          horn.rotation.z = -s * 0.35;
        });
        [-1, 1].forEach((s) => {
          const wing = addMesh(body, new THREE.ConeGeometry(0.24, 0.6, 4), accent, [s * 0.22, 1.25 * scale, -0.2]);
          wing.rotation.z = s * 1.25;
          wing.scale.z = 0.15;
          parts['wing' + s] = wing;
        });
      }
      const armL = new THREE.Group(); armL.position.set(-0.25, 1.2 * scale, 0); body.add(armL);
      addMesh(armL, capsule(0.07, 0.36), main, [0, -0.2, 0]);
      const armR = new THREE.Group(); armR.position.set(0.25, 1.2 * scale, 0); body.add(armR);
      addMesh(armR, capsule(0.07, 0.36), main, [0, -0.2, 0]);
      if (def.shape === 'goblin') {
        const club = addMesh(armR, new THREE.CylinderGeometry(0.05, 0.08, 0.55, 6), toonMat('#7c5b38'), [0, -0.55, 0.12]);
        club.rotation.x = -0.5;
      }
      parts.armL = armL;
      parts.armR = armR;
      const legL = new THREE.Group(); legL.position.set(-0.12, 0.85 * scale, 0); body.add(legL);
      addMesh(legL, capsule(0.07, 0.4), dark, [0, -0.24, 0]);
      const legR = new THREE.Group(); legR.position.set(0.12, 0.85 * scale, 0); body.add(legR);
      addMesh(legR, capsule(0.07, 0.4), dark, [0, -0.24, 0]);
      parts.legL = legL;
      parts.legR = legR;
      height = def.shape === 'imp' ? 1.6 : 1.85;
      barY = height + 0.35;
      break;
    }
    case 'wolf': {
      const torso = addMesh(body, capsule(0.3, 0.75), main, [0, 0.9, 0]);
      torso.rotation.x = Math.PI / 2;
      parts.torso = torso;
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.05, -0.62);
      body.add(headGroup);
      addMesh(headGroup, new THREE.BoxGeometry(0.38, 0.32, 0.42), main, [0, 0, 0]);
      addMesh(headGroup, new THREE.ConeGeometry(0.12, 0.28, 5), main, [0, -0.05, -0.3]);
      eyes(headGroup, 0.06, -0.2, 0.1, def.accent, 0.04);
      [-1, 1].forEach((s) => {
        const ear = addMesh(headGroup, new THREE.ConeGeometry(0.08, 0.2, 4), main, [s * 0.13, 0.22, 0.02]);
        ear.rotation.z = -s * 0.2;
      });
      parts.head = headGroup;
      const legs: THREE.Object3D[] = [];
      [[-0.18, -0.32], [0.18, -0.32], [-0.18, 0.34], [0.18, 0.34]].forEach(([x, z], i) => {
        const leg = new THREE.Group();
        leg.position.set(x, 0.72, z);
        body.add(leg);
        addMesh(leg, capsule(0.07, 0.45), main, [0, -0.26, 0]);
        legs.push(leg);
        parts['leg' + i] = leg;
      });
      const tail = addMesh(body, new THREE.ConeGeometry(0.09, 0.7, 5), main, [0, 1.02, 0.55]);
      tail.rotation.x = 1.15;
      parts.tail = tail;
      height = 1.55;
      barY = 2.05;
      break;
    }
    case 'wraith': {
      const robe = addMesh(body, new THREE.ConeGeometry(0.5, 1.35, 8, 1, true), main, [0, 0.95, 0]);
      robe.material = toonMat(def.color, { transparent: true, opacity: 0.88 });
      parts.robe = robe;
      const hood = addMesh(body, new THREE.SphereGeometry(0.26, 12, 10), dark, [0, 1.62, 0]);
      hood.scale.set(1, 1.1, 1);
      eyes(body, 1.63, 0.21, 0.09, def.accent, 0.05);
      const armL = addMesh(body, capsule(0.06, 0.5), main, [-0.42, 1.2, 0]);
      armL.rotation.z = 0.55;
      const armR = addMesh(body, capsule(0.06, 0.5), main, [0.42, 1.2, 0]);
      armR.rotation.z = -0.55;
      parts.armL = armL;
      parts.armR = armR;
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: await0(), color: def.accent, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.scale.setScalar(1.7);
      glow.position.y = 1.1;
      body.add(glow);
      height = 1.9;
      barY = 2.4;
      break;
    }
    case 'golem':
    case 'treant': {
      const isTree = def.shape === 'treant';
      const torso = addMesh(body, new THREE.BoxGeometry(0.95, 1.1, 0.7), main, [0, 1.25, 0]);
      parts.torso = torso;
      const head = addMesh(body, isTree ? new THREE.SphereGeometry(0.42, 10, 8) : new THREE.BoxGeometry(0.42, 0.36, 0.4), isTree ? accent : main, [0, 2.0, 0]);
      parts.head = head;
      eyes(body, isTree ? 2.0 : 2.06, 0.24, 0.13, isTree ? '#a3e635' : def.accent, 0.045);
      const armL = new THREE.Group(); armL.position.set(-0.65, 1.65, 0); body.add(armL);
      addMesh(armL, new THREE.BoxGeometry(0.3, 0.95, 0.3), main, [0, -0.4, 0]);
      const armR = new THREE.Group(); armR.position.set(0.65, 1.65, 0); body.add(armR);
      addMesh(armR, new THREE.BoxGeometry(0.3, 0.95, 0.3), main, [0, -0.4, 0]);
      parts.armL = armL;
      parts.armR = armR;
      const legL = addMesh(body, new THREE.BoxGeometry(0.32, 0.8, 0.36), main, [-0.25, 0.4, 0]);
      const legR = addMesh(body, new THREE.BoxGeometry(0.32, 0.8, 0.36), main, [0.25, 0.4, 0]);
      parts.legL = legL;
      parts.legR = legR;
      const crackMat = basicGlow(isTree ? '#a3e635' : def.accent, 0.8);
      [[0, 1.3, 0.36], [0.2, 1.0, 0.35], [-0.2, 1.55, 0.35]].forEach(([x, y, z]) => {
        const crack = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.03, 0.02), crackMat);
        crack.position.set(x, y, z);
        body.add(crack);
      });
      if (isTree) {
        [-1, 1].forEach((s) => {
          const branch = addMesh(body, new THREE.ConeGeometry(0.2, 1.0, 5), accent, [s * 0.45, 2.4, -0.1]);
          branch.rotation.z = s * 0.5;
        });
      }
      height = isTree ? 2.6 : 2.2;
      barY = height + 0.45;
      break;
    }
    case 'sentinel': {
      const torso = addMesh(body, new THREE.BoxGeometry(0.6, 0.9, 0.4), main, [0, 1.3, 0]);
      parts.torso = torso;
      const head = addMesh(body, new THREE.BoxGeometry(0.32, 0.34, 0.32), dark, [0, 1.95, 0]);
      eyes(body, 1.96, 0.18, 0.09, def.accent, 0.04);
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), basicGlow(def.accent, 0.9));
      core.position.set(0, 1.32, 0.22);
      body.add(core);
      parts.core = core;
      const armL = addMesh(body, new THREE.BoxGeometry(0.18, 0.8, 0.18), main, [-0.42, 1.25, 0]);
      const armR = addMesh(body, new THREE.BoxGeometry(0.18, 0.8, 0.18), main, [0.42, 1.25, 0]);
      parts.armL = armL;
      parts.armR = armR;
      const spear = addMesh(body, new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), toonMat('#94a3b8'), [0.55, 1.05, 0.1]);
      spear.rotation.z = 0.08;
      const tip = addMesh(body, new THREE.ConeGeometry(0.1, 0.35, 4), basicGlow(def.accent, 0.9) as unknown as THREE.Material, [0.55, 2.2, 0.1]);
      parts.tip = tip;
      height = 2.5;
      barY = 2.95;
      break;
    }
    case 'dragon': {
      const scale = def.boss ? 1.65 : 1;
      const torso = addMesh(body, capsule(0.55, 1.1), main, [0, 1.35 * scale, 0.2]);
      torso.rotation.x = 0.35;
      parts.torso = torso;
      const neck = addMesh(body, capsule(0.25, 0.8), main, [0, 2.1 * scale, -0.6]);
      neck.rotation.x = -0.5;
      const head = new THREE.Group();
      head.position.set(0, 2.55 * scale, -1.15);
      body.add(head);
      addMesh(head, new THREE.BoxGeometry(0.55, 0.42, 0.75), main, [0, 0, 0]);
      addMesh(head, new THREE.ConeGeometry(0.1, 0.5, 5), accent, [0, -0.1, -0.45]);
      eyes(head, 0.08, -0.28, 0.17, def.accent, 0.06);
      [-1, 1].forEach((s) => {
        const horn = addMesh(head, new THREE.ConeGeometry(0.07, 0.5, 5), accent, [s * 0.18, 0.3, 0.1]);
        horn.rotation.z = -s * 0.25;
      });
      parts.head = head;
      [-1, 1].forEach((s) => {
        const wing = new THREE.Group();
        wing.position.set(s * 0.42, 2.0 * scale, 0.1);
        body.add(wing);
        const membrane = addMesh(wing, new THREE.ConeGeometry(0.85, 1.9, 3), toonMat('#1e293b', { side: THREE.DoubleSide }), [s * 0.7, 0.2, 0]);
        membrane.rotation.z = -s * 1.1;
        membrane.scale.z = 0.08;
        parts['wing' + s] = wing;
      });
      const tail = addMesh(body, new THREE.ConeGeometry(0.35, 2.2, 6), main, [0, 1.0, 1.6]);
      tail.rotation.x = -1.0;
      parts.tail = tail;
      const legL = addMesh(body, new THREE.BoxGeometry(0.34, 0.9, 0.36), main, [-0.4, 0.45 * scale, 0.15]);
      const legR = addMesh(body, new THREE.BoxGeometry(0.34, 0.9, 0.36), main, [0.4, 0.45 * scale, 0.15]);
      parts.legL = legL;
      parts.legR = legR;
      if (def.boss) {
        const aura = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.05, 6, 48), basicGlow(def.accent, 0.5));
        aura.rotation.x = Math.PI / 2;
        aura.position.y = 0.06;
        body.add(aura);
        parts.aura = aura;
      }
      height = 3.6 * scale;
      barY = height + 0.6;
      break;
    }
  }

  const shadow = groundShadow(def.boss ? 2.6 : def.elite ? 1.5 : 1.0, 0.36);
  body.add(shadow);
  group.scale.setScalar(def.size);

  return { group, parts, materials, kind: def.shape, height, barY };
}

export function animateMonster(rig: MonsterRig, time: number, moving: boolean, windup: number, attackAnim: number): void {
  const p = rig.parts;
  const speed = moving ? 1 : 0.35;
  switch (rig.kind) {
    case 'slime': {
      const squash = 1 + Math.sin(time * 5 * speed) * 0.12;
      p.blob.scale.set(1 / squash, 0.82 * squash, 1 / squash);
      p.blob.position.y = 0.5 + Math.abs(Math.sin(time * 5 * speed)) * 0.12;
      break;
    }
    case 'goblin':
    case 'imp': {
      const swing = Math.sin(time * 8 * speed) * (moving ? 0.7 : 0.12);
      p.legL.rotation.x = swing;
      p.legR.rotation.x = -swing;
      p.armL.rotation.x = -swing * 0.8;
      p.armR.rotation.x = windup > 0 ? -2.2 : swing * 0.5 + attackAnim * -1.6;
      p.body.position.y = Math.abs(Math.sin(time * 8 * speed)) * 0.06 * (moving ? 1 : 0.2);
      if (p.wing1) p.wing1.rotation.z = 1.25 + Math.sin(time * 9) * 0.3;
      if (p['wing-1']) p['wing-1'].rotation.z = -1.25 - Math.sin(time * 9) * 0.3;
      break;
    }
    case 'wolf': {
      const swing = Math.sin(time * 11 * speed) * (moving ? 0.8 : 0.08);
      ['leg0', 'leg1', 'leg2', 'leg3'].forEach((k, i) => {
        if (p[k]) p[k].rotation.x = (i % 2 === 0 ? swing : -swing);
      });
      p.head.rotation.x = windup > 0 ? -0.35 : Math.sin(time * 2) * 0.06;
      p.tail.rotation.z = Math.sin(time * 6) * 0.35;
      p.torso.position.y = 0.9 + Math.abs(Math.sin(time * 11 * speed)) * 0.03;
      break;
    }
    case 'wraith': {
      p.body.position.y = 0.22 + Math.sin(time * 2) * 0.1;
      p.armL.rotation.z = 0.55 + Math.sin(time * 2.4) * 0.15;
      p.armR.rotation.z = -0.55 - Math.sin(time * 2.4) * 0.15;
      p.robe.rotation.y = Math.sin(time) * 0.12;
      break;
    }
    case 'golem':
    case 'treant': {
      const swing = Math.sin(time * 4 * speed) * (moving ? 0.45 : 0.05);
      p.armL.rotation.x = windup > 0 ? -2.0 : swing;
      p.armR.rotation.x = windup > 0 ? -2.0 : -swing;
      p.torso.rotation.z = Math.sin(time * 4 * speed) * 0.04;
      if (p.core) p.core.rotation.y = time * 1.5;
      break;
    }
    case 'sentinel': {
      p.body.position.y = 0.1 + Math.sin(time * 2.2) * 0.07;
      p.core.rotation.y = time * 1.8;
      p.core.scale.setScalar(1 + Math.sin(time * 3) * 0.12);
      p.armL.rotation.x = Math.sin(time * 2) * 0.1;
      break;
    }
    case 'dragon': {
      const flap = Math.sin(time * 2.2) * 0.35;
      if (p['wing-1']) p['wing-1'].rotation.z = flap;
      if (p['wing1']) p['wing1'].rotation.z = -flap;
      p.head.rotation.y = Math.sin(time * 0.8) * 0.15;
      p.head.rotation.x = windup > 0 ? -0.35 : 0;
      p.tail.rotation.z = Math.sin(time * 1.4) * 0.18;
      if (p.aura) p.aura.rotation.z = time * 0.6;
      break;
    }
  }
}
