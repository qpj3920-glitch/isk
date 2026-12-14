import * as THREE from 'three';
import { ZONES } from './data';
import type { WorldEventKind, ZoneId } from './types';
import { basicGlow, glowSprite, seededRandom, toonMat } from './visuals';

export interface Collider { x: number; z: number; r: number }

export interface WorldData {
  group: THREE.Group;
  colliders: Collider[];
  getHeight: (x: number, z: number) => number;
  update: (time: number, zone: ZoneId, event: WorldEventKind, cameraPos: THREE.Vector3) => void;
}

export const WORLD = 320;
export const WORLD_PLAYABLE = 304;
const LOW_POWER = typeof window !== 'undefined' && window.matchMedia('(max-width: 820px)').matches;

/** Rolling hills that go flat around the plaza so the town reads clearly. */
export function terrainHeight(x: number, z: number): number {
  const d = Math.hypot(x, z);
  const rolling =
    Math.sin(x * 0.043) * Math.cos(z * 0.051) * 1.5 +
    Math.sin(x * 0.11 + z * 0.07) * 0.5 +
    Math.cos(z * 0.029 - x * 0.021) * 1.25;
  const flat = THREE.MathUtils.smoothstep(d, 17, 36);
  const basin = Math.max(0, d - 46) * 0.075;
  return rolling * flat * 0.85 + basin;
}

function canvasTexture(size: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  draw(ctx);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

function grassTexture(): THREE.CanvasTexture {
  const t = canvasTexture(512, (ctx) => {
    ctx.fillStyle = '#5f6b4a';
    ctx.fillRect(0, 0, 512, 512);
    const rand = seededRandom(7);
    for (let i = 0; i < 9000; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const g = 60 + rand() * 70;
      ctx.fillStyle = `rgba(${Math.round(g * 0.75)},${Math.round(g + 30)},${Math.round(g * 0.5)},${0.25 + rand() * 0.5})`;
      ctx.fillRect(x, y, 1 + rand() * 3, 2 + rand() * 5);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(48, 48);
  return t;
}

function cobbleTexture(): THREE.CanvasTexture {
  const t = canvasTexture(512, (ctx) => {
    ctx.fillStyle = '#6b6459';
    ctx.fillRect(0, 0, 512, 512);
    const rand = seededRandom(31);
    for (let gy = 0; gy < 16; gy++) {
      for (let gx = 0; gx < 16; gx++) {
        const w = 32;
        const x = gx * w + (gy % 2 ? 16 : 0);
        const y = gy * w;
        const shade = 88 + rand() * 46;
        ctx.fillStyle = `rgb(${shade},${Math.round(shade * 0.95)},${Math.round(shade * 0.85)})`;
        ctx.beginPath();
        ctx.roundRect(x + 2, y + 2, w - 4, w - 4, 6);
        ctx.fill();
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function woodTexture(): THREE.CanvasTexture {
  const t = canvasTexture(256, (ctx) => {
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(0, 0, 256, 256);
    const rand = seededRandom(11);
    for (let i = 0; i < 70; i++) {
      ctx.strokeStyle = `rgba(40,24,12,${0.15 + rand() * 0.3})`;
      ctx.lineWidth = 1 + rand() * 2;
      ctx.beginPath();
      const y = rand() * 256;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(80, y + rand() * 8 - 4, 170, y + rand() * 8 - 4, 256, y);
      ctx.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function gableRoof(w: number, d: number, h: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(0, h);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  return geo;
}

interface WindItem { obj: THREE.Object3D; phase: number; base: number; amp: number }

export function buildWorld(scene: THREE.Scene): WorldData {
  const group = new THREE.Group();
  scene.add(group);
  const colliders: Collider[] = [];
  const rand = seededRandom(90210);
  const wind: WindItem[] = [];
  const lamps: THREE.Sprite[] = [];

  const grassTex = grassTexture();
  const cobbleTex = cobbleTexture();
  const woodTex = woodTexture();

  // ── sky dome ──────────────────────────────────────────────────────────
  const skyUniforms = {
    uTop: { value: new THREE.Color(ZONES.centralia.skyTop) },
    uHorizon: { value: new THREE.Color(ZONES.centralia.skyHorizon) },
    uSunDir: { value: new THREE.Vector3(0.62, 0.24, -0.55).normalize() },
    uSunColor: { value: new THREE.Color('#ffca7a') },
    uTime: { value: 0 },
    uStars: { value: 0.15 },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(300, 32, 20),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSunDir; uniform vec3 uSunColor;
        uniform float uTime; uniform float uStars;
        varying vec3 vDir;
        float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(vec3(i, 0.0)), hash(vec3(i + vec2(1.0, 0.0), 0.0)), f.x),
                     mix(hash(vec3(i + vec2(0.0, 1.0), 0.0)), hash(vec3(i + vec2(1.0, 1.0), 0.0)), f.x), f.y);
        }
        void main() {
          vec3 dir = normalize(vDir);
          float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 col = mix(uHorizon, uTop, pow(h, 0.9));
          float sun = pow(max(dot(dir, normalize(uSunDir)), 0.0), 900.0);
          float halo = pow(max(dot(dir, normalize(uSunDir)), 0.0), 12.0);
          float band = pow(max(dot(dir, normalize(uSunDir)), 0.0), 3.0);
          col += uSunColor * sun * 2.2 + uSunColor * halo * 0.3;
          // golden haze hugging the horizon toward the sun
          col += uSunColor * band * smoothstep(0.28, 0.0, dir.y) * 0.4;
          float cl = noise(vec2(dir.xz / max(dir.y + 0.35, 0.25) * 1.6 + vec2(uTime * 0.006, uTime * 0.003)));
          cl = smoothstep(0.52, 0.86, cl) * smoothstep(0.02, 0.3, dir.y);
          col = mix(col, mix(vec3(0.98, 0.97, 0.95), uHorizon, 0.25), cl * 0.55);
          float star = step(0.9985, hash(floor(dir * 420.0))) * uStars * smoothstep(0.02, 0.4, dir.y);
          col += star * 0.9;
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  sky.frustumCulled = false;
  group.add(sky);

  // ── lighting: golden-hour key, cool fill, hard cinematic rim ──────────
  const sun = new THREE.DirectionalLight('#ffd9a0', 2.6);
  sun.position.set(52, 34, -44);
  sun.castShadow = true;
  sun.shadow.mapSize.set(LOW_POWER ? 1024 : 2048, LOW_POWER ? 1024 : 2048);
  const sc = sun.shadow.camera;
  sc.left = -46; sc.right = 46; sc.top = 46; sc.bottom = -46; sc.near = 1; sc.far = 190;
  sc.updateProjectionMatrix();
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.035;
  group.add(sun);
  group.add(sun.target);
  const hemi = new THREE.HemisphereLight('#cfe4ff', '#3d4a2e', 0.55);
  group.add(hemi);
  const rim = new THREE.DirectionalLight('#7ea8ff', 1.1);
  rim.position.set(-46, 20, 52);
  group.add(rim);

  // ── terrain ───────────────────────────────────────────────────────────
  const segments = LOW_POWER ? 110 : 170;
  const terrainGeo = new THREE.PlaneGeometry(WORLD, WORLD, segments, segments);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const zoneList = Object.values(ZONES);
  const cTmp = new THREE.Color();
  const zoneCols = zoneList.map((z) => [new THREE.Color(z.ground), new THREE.Color(z.ground2)]);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);
    // blend the ground colour of whichever zone is closest
    let best = 0;
    let bestD = Infinity;
    zoneList.forEach((zn, idx) => {
      const d = Math.hypot(x - zn.x, z - zn.z);
      const w = d - zn.radius;
      if (w < bestD) { bestD = w; best = idx; }
    });
    const [c0, c1] = zoneCols[best];
    const n = Math.sin(x * 0.31) * Math.cos(z * 0.27) * 0.5 + 0.5;
    cTmp.copy(c0).lerp(c1, n * 0.75);
    const dc = Math.hypot(x, z);
    if (zoneList[best].id === 'centralia') {
      // the town sits in a green valley: stone only under the plaza and streets
      cTmp.set('#5c8347').lerp(new THREE.Color('#7ba259'), n);
      if (dc < 26) cTmp.lerp(new THREE.Color('#a29a8d'), THREE.MathUtils.smoothstep(26 - dc, 0, 7) * 0.92);
    } else if (dc < 24) {
      cTmp.lerp(new THREE.Color('#a29a8d'), THREE.MathUtils.smoothstep(24 - dc, 0, 6) * 0.8);
    }
    // slope darkening
    const slope = Math.abs(terrainHeight(x + 2, z) - h) + Math.abs(terrainHeight(x, z + 2) - h);
    cTmp.multiplyScalar(1 - Math.min(0.35, slope * 0.12));
    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(
    terrainGeo,
    toonMat('#ffffff', { vertexColors: true, rim: '#ffe9c4', rimPower: 3.4, rimStrength: 0.1 }),
  );
  const tMat = terrain.material as THREE.MeshToonMaterial;
  tMat.map = grassTex;
  // detail overlay: break up the flat toon fill with a second UV scale
  tMat.onBeforeCompile = (shader) => {
    shader.uniforms.uDetail = { value: grassTex };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uDetail;\nvarying vec2 vTerrainUv;')
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        float detail = texture2D(uDetail, vTerrainUv * 42.0).g;
        gl_FragColor.rgb *= 0.86 + detail * 0.28;`,
      );
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vTerrainUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTerrainUv = uv;');
  };
  tMat.needsUpdate = true;
  terrain.receiveShadow = true;
  group.add(terrain);

  // ── cobbled plaza + roads out to every zone ───────────────────────────
  const plazaTex = cobbleTexture();
  plazaTex.repeat.set(7, 7);
  const plazaMat = toonMat('#b0a89c');
  plazaMat.map = plazaTex;
  plazaMat.needsUpdate = true;
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(23, 64), plazaMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = terrainHeight(0, 0) + 0.06;
  plaza.receiveShadow = true;
  group.add(plaza);

  const roadTex = cobbleTexture();
  roadTex.repeat.set(1, 6);
  const roadMat = toonMat('#9a9288');
  roadMat.map = roadTex;
  roadMat.needsUpdate = true;
  zoneList.forEach((zn) => {
    if (zn.id === 'centralia') return;
    const dir = new THREE.Vector2(zn.x, zn.z).normalize();
    const len = Math.hypot(zn.x, zn.z) + 16;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = (i / 14) * len;
      const wobble = Math.sin(t * 0.07 + zn.x) * 3.2;
      const x = dir.x * t - dir.y * wobble;
      const z = dir.y * t + dir.x * wobble;
      pts.push(new THREE.Vector3(x, terrainHeight(x, z) + 0.07, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const roadGeo = new THREE.TubeGeometry(curve, 48, 3.1, 6, false);
    // flatten the tube into a ribbon lying on the ground
    const rp = roadGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < rp.count; i++) {
      const x = rp.getX(i);
      const z = rp.getZ(i);
      rp.setY(i, terrainHeight(x, z) + 0.07);
    }
    roadGeo.computeVertexNormals();
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.receiveShadow = true;
    group.add(road);
  });

  // ── fountain at the heart of town ─────────────────────────────────────
  const fountain = new THREE.Group();
  fountain.position.set(0, terrainHeight(0, 0), 0);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.9, 0.75, 8), toonMat('#c6bdaf', { rim: '#ffffff', rimPower: 3, rimStrength: 0.16 }));
  basin.position.y = 0.38;
  basin.castShadow = true;
  basin.receiveShadow = true;
  fountain.add(basin);
  const water = new THREE.Mesh(new THREE.CircleGeometry(4.1, 32), new THREE.MeshBasicMaterial({ color: '#7fd3ff', transparent: true, opacity: 0.62 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.8;
  fountain.add(water);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.9, 3.1, 8), toonMat('#d6cec1'));
  pillar.position.y = 1.9;
  pillar.castShadow = true;
  fountain.add(pillar);
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), new THREE.MeshBasicMaterial({ color: '#a5dbff' }));
  orb.position.y = 3.7;
  fountain.add(orb);
  const orbGlow = glowSprite('#93c5fd', 4.2, 0.55);
  orbGlow.position.y = 3.7;
  fountain.add(orbGlow);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.08, 8, 30, Math.PI * 2), basicGlow('#bfe4ff', 0.55));
  arch.rotation.x = Math.PI / 2;
  arch.position.y = 3.7;
  fountain.add(arch);
  group.add(fountain);
  colliders.push({ x: 0, z: 0, r: 4.6 });

  // ── medieval town ─────────────────────────────────────────────────────
  const roofColours = ['#8c3b2f', '#3f5d7d', '#6f4a2c', '#4a3f63', '#8a5a2b'];
  const wallColours = ['#e6dccc', '#dcc9ae', '#cfc3b4', '#e8dfcb', '#d3c2a4'];
  const buildHouse = (x: number, z: number, yaw: number, scale: number) => {
    const house = new THREE.Group();
    const baseY = terrainHeight(x, z);
    house.position.set(x, baseY, z);
    house.rotation.y = yaw;
    const w = (4.6 + rand() * 1.8) * scale;
    const d = (4.2 + rand() * 1.4) * scale;
    const h = (3.2 + rand() * 1.6) * scale;
    const wallMat = toonMat(wallColours[Math.floor(rand() * wallColours.length)], { rim: '#ffffff', rimPower: 3.2, rimStrength: 0.14 });
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    walls.position.y = h / 2;
    walls.castShadow = true;
    walls.receiveShadow = true;
    house.add(walls);
    // timber framing
    const timberMat = toonMat('#5a3d26');
    timberMat.map = woodTex;
    timberMat.needsUpdate = true;
    [-1, 1].forEach((s) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, h, 0.22), timberMat);
      post.position.set(s * (w / 2 - 0.14), h / 2, -d / 2 + 0.1);
      house.add(post);
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.2, 0.24), timberMat);
    beam.position.set(0, h * 0.55, -d / 2 - 0.02);
    house.add(beam);
    // roof
    const roofMat = toonMat(roofColours[Math.floor(rand() * roofColours.length)], { rim: '#ffd9a0', rimPower: 3, rimStrength: 0.18 });
    const roof = new THREE.Mesh(gableRoof(w + 0.9, d + 0.9, 1.9 * scale), roofMat);
    roof.position.y = h;
    roof.castShadow = true;
    house.add(roof);
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, d + 1, 6), timberMat);
    ridge.rotation.x = Math.PI / 2;
    ridge.position.set(0, h + 1.9 * scale, 0);
    house.add(ridge);
    // windows: warm glow inside the frame
    const winMat = new THREE.MeshBasicMaterial({ color: '#ffd29a' });
    const frameMat = toonMat('#3b2a1c');
    [-1, 1].forEach((s) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.35, 0.12), frameMat);
      frame.position.set(s * (w * 0.26), h * 0.62, -d / 2 - 0.02);
      house.add(frame);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.1), winMat);
      pane.position.set(s * (w * 0.26), h * 0.62, -d / 2 - 0.09);
      pane.rotation.y = Math.PI;
      house.add(pane);
      const glow = glowSprite('#ffbb66', 1.5, 0.35);
      glow.position.set(s * (w * 0.26), h * 0.62, -d / 2 - 0.3);
      house.add(glow);
    });
    // door + steps
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.16), toonMat('#4a3222'));
    door.position.set(0, 0.95, -d / 2 - 0.02);
    house.add(door);
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.22, 0.6), toonMat('#b9b0a2'));
    step.position.set(0, 0.11, -d / 2 - 0.32);
    house.add(step);
    // hanging lantern by the door
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.1), timberMat);
    arm.position.set(w * 0.38, h * 0.78, -d / 2 - 0.5);
    house.add(arm);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffcf8a' }));
    lamp.position.set(w * 0.38, h * 0.78 - 0.34, -d / 2 - 1.02);
    house.add(lamp);
    const lampGlow = glowSprite('#ffb347', 3.0, 0.5);
    lampGlow.position.copy(lamp.position);
    lamps.push(lampGlow);
    house.add(lampGlow);
    // chimney
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.5, 0.6), toonMat('#8b6a55'));
    chimney.position.set(w * 0.28, h + 1.1 * scale, d * 0.2);
    chimney.castShadow = true;
    house.add(chimney);
    group.add(house);
    colliders.push({ x, z, r: Math.max(w, d) * 0.62 });
  };

  const houseCount = LOW_POWER ? 9 : 13;
  for (let i = 0; i < houseCount; i++) {
    const a = (i / houseCount) * Math.PI * 2 + 0.24;
    const radius = 26 + rand() * 13;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    buildHouse(x, z, -a + Math.PI / 2 + (rand() - 0.5) * 0.4, 0.9 + rand() * 0.5);
  }

  // town gate on the road to the woods
  const gate = new THREE.Group();
  gate.position.set(24, terrainHeight(24, -2), -2);
  gate.rotation.y = -Math.PI / 2;
  [-1, 1].forEach((s) => {
    const pillarM = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.4, 1.1), toonMat('#d9d0c1'));
    pillarM.position.set(s * 4.2, 2.7, 0);
    pillarM.castShadow = true;
    gate.add(pillarM);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.1, 4), toonMat('#4a3f63'));
    cap.position.set(s * 4.2, 5.9, 0);
    cap.rotation.y = Math.PI / 4;
    gate.add(cap);
  });
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.8, 1.3), toonMat('#c2b7a6'));
  lintel.position.y = 4.6;
  lintel.castShadow = true;
  gate.add(lintel);
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4), toonMat('#c0392b', { side: THREE.DoubleSide }));
  banner.position.set(0, 3.2, 0);
  gate.add(banner);
  group.add(gate);
  colliders.push({ x: 24, z: -7, r: 1.1 }, { x: 24, z: 3, r: 1.1 });

  // ── trees ─────────────────────────────────────────────────────────────
  const trunkMat = toonMat('#5b4030');
  const leafPalette = ['#2f6b3c', '#3d8148', '#265c37', '#4a8f4f'];
  const treeCount = LOW_POWER ? 54 : 92;
  for (let i = 0; i < treeCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = 30 + rand() * 118;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.hypot(x - 74, z + 6) > 58 && Math.hypot(x + 42, z - 76) > 50 && r < 60) continue;
    const y = terrainHeight(x, z);
    const tree = new THREE.Group();
    tree.position.set(x, y, z);
    tree.rotation.y = rand() * Math.PI;
    const scale = 0.85 + rand() * 0.9;
    const trunkH = 3.4 * scale;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.17 * scale, 0.34 * scale, trunkH, 7), trunkMat);
    trunk.position.y = trunkH / 2;
    trunk.castShadow = true;
    tree.add(trunk);
    [-1, 1].forEach((s) => {
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.13, 1.5 * scale, 5), trunkMat);
      branch.position.set(s * 0.45 * scale, trunkH * 0.72, 0);
      branch.rotation.z = s * 0.7;
      tree.add(branch);
    });
    const crown = new THREE.Group();
    crown.position.y = trunkH * 0.92;
    tree.add(crown);
    const leafMat = toonMat(leafPalette[Math.floor(rand() * leafPalette.length)], { rim: '#d8ffb0', rimPower: 2.4, rimStrength: 0.22 });
    const blobs = 3;
    for (let b = 0; b < blobs; b++) {
      const blob = new THREE.Mesh(new THREE.IcosahedronGeometry((1.5 + rand() * 0.7) * scale, 0), leafMat);
      blob.position.set((rand() - 0.5) * 1.5 * scale, b * 0.85 * scale, (rand() - 0.5) * 1.5 * scale);
      blob.scale.set(1, 0.86, 1);
      blob.castShadow = true;
      crown.add(blob);
    }
    group.add(tree);
    wind.push({ obj: crown, phase: rand() * Math.PI * 2, base: 0, amp: 0.03 + rand() * 0.03 });
    if (r < 44) colliders.push({ x, z, r: 0.7 * scale });
  }

  // ── grass tufts (instanced, wind in the vertex shader) ────────────────
  const bladeGeo = new THREE.PlaneGeometry(0.05, 0.42, 1, 3);
  bladeGeo.translate(0, 0.21, 0);
  const grassCount = LOW_POWER ? 2600 : 7200;
  const tuftGeo = new THREE.BufferGeometry();
  {
    const verts: number[] = [];
    const idx: number[] = [];
    const srcPos = bladeGeo.attributes.position as THREE.BufferAttribute;
    const srcIdx = bladeGeo.index!;
    for (let b = 0; b < 3; b++) {
      const rot = (b / 3) * Math.PI * 2;
      const off = verts.length / 3;
      for (let i = 0; i < srcPos.count; i++) {
        const x = srcPos.getX(i);
        const y = srcPos.getY(i);
        const z = srcPos.getZ(i);
        verts.push(x * Math.cos(rot) - z * Math.sin(rot), y, x * Math.sin(rot) + z * Math.cos(rot));
      }
      for (let i = 0; i < srcIdx.count; i++) idx.push(srcIdx.getX(i) + off);
    }
    tuftGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    tuftGeo.setIndex(idx);
    tuftGeo.computeVertexNormals();
  }
  const windUniform = { value: 0 };
  const grassMat = toonMat('#7ba04f', { side: THREE.DoubleSide, rim: '#d8ffb0', rimPower: 3, rimStrength: 0.14 });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = windUniform;
    shader.vertexShader = `uniform float uWind;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float swayAmt = smoothstep(0.0, 0.4, transformed.y);
      transformed.x += sin(uWind * 1.7 + instanceMatrix[3].x * 0.6 + instanceMatrix[3].z * 0.4) * 0.1 * swayAmt;
      transformed.z += cos(uWind * 1.3 + instanceMatrix[3].x * 0.5) * 0.07 * swayAmt;`,
    );
  };
  const grass = new THREE.InstancedMesh(tuftGeo, grassMat, grassCount);
  grass.receiveShadow = false;
  const dummy = new THREE.Object3D();
  const roadPts = zoneList
    .filter((zn) => zn.id !== 'centralia')
    .map((zn) => ({ dir: new THREE.Vector2(zn.x, zn.z).normalize(), len: Math.hypot(zn.x, zn.z) + 16, seed: zn.x }));
  const onRoad = (x: number, z: number) => {
    if (Math.hypot(x, z) < 23) return true;
    for (const r of roadPts) {
      const t = x * r.dir.x + z * r.dir.y;
      if (t < 0 || t > r.len) continue;
      const wobble = Math.sin(t * 0.07 + r.seed) * 3.2;
      const px = r.dir.x * t - r.dir.y * wobble;
      const pz = r.dir.y * t + r.dir.x * wobble;
      if (Math.hypot(x - px, z - pz) < 3.6) return true;
    }
    return false;
  };
  let placed = 0;
  let guard = 0;
  while (placed < grassCount && guard < grassCount * 8) {
    guard++;
    const a = rand() * Math.PI * 2;
    const r = 6 + Math.pow(rand(), 0.6) * 124;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (onRoad(x, z)) continue;
    dummy.position.set(x, terrainHeight(x, z) - 0.02, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const s = 0.55 + rand() * 0.75;
    dummy.scale.set(s, s * (0.7 + rand() * 0.7), s);
    dummy.updateMatrix();
    grass.setMatrixAt(placed, dummy.matrix);
    grass.setColorAt(placed, new THREE.Color().setHSL(0.25 + rand() * 0.07, 0.4, 0.22 + rand() * 0.14));
    placed++;
  }
  grass.count = placed;
  grass.instanceMatrix.needsUpdate = true;
  group.add(grass);

  // ── rocks ─────────────────────────────────────────────────────────────
  const rockMat = toonMat('#8c8578', { rim: '#ffffff', rimPower: 3, rimStrength: 0.16 });
  for (let i = 0; i < (LOW_POWER ? 22 : 46); i++) {
    const a = rand() * Math.PI * 2;
    const r = 18 + rand() * 130;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const s = 0.6 + rand() * 2.2;
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), rockMat);
    rock.position.set(x, terrainHeight(x, z) + s * 0.25, z);
    rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    rock.scale.y = 0.6 + rand() * 0.5;
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
    if (s > 1.4) colliders.push({ x, z, r: s * 0.85 });
  }

  // ── street lamps around the plaza ─────────────────────────────────────
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const x = Math.cos(a) * 21;
    const z = Math.sin(a) * 21;
    const y = terrainHeight(x, z);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 3.4, 6), toonMat('#3a3f4b'));
    post.position.set(x, y + 1.7, z);
    post.castShadow = true;
    group.add(post);
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.44), new THREE.MeshBasicMaterial({ color: '#ffd79a' }));
    lantern.position.set(x, y + 3.55, z);
    group.add(lantern);
    const halo = glowSprite('#ffbe66', 3.4, 0.55);
    halo.position.set(x, y + 3.55, z);
    lamps.push(halo);
    group.add(halo);
  }
  // a few real point lights, only where they read best
  const lampLights: THREE.PointLight[] = [];
  [0, 2, 4, 6].forEach((i) => {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const l = new THREE.PointLight('#ffb066', 9, 22, 2);
    l.position.set(Math.cos(a) * 21, terrainHeight(Math.cos(a) * 21, Math.sin(a) * 21) + 3.5, Math.sin(a) * 21);
    group.add(l);
    lampLights.push(l);
  });

  // ── floating motes + zone crystals ────────────────────────────────────
  const moteCount = LOW_POWER ? 260 : 600;
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = rand() * 90;
    motePos[i * 3] = Math.cos(a) * r;
    motePos[i * 3 + 1] = 0.6 + rand() * 12;
    motePos[i * 3 + 2] = Math.sin(a) * r;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteTexture = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,.5)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      size: 0.36, map: moteTexture, color: '#ffe8b0', transparent: true,
      opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending,
    }),
  );
  group.add(motes);

  const crystals: THREE.Mesh[] = [];
  for (let i = 0; i < 14; i++) {
    const a = rand() * Math.PI * 2;
    const r = 40 + rand() * 90;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.4 + rand() * 0.5, 0),
      basicGlow(['#7dd3fc', '#a78bfa', '#4ade80'][i % 3], 0.85),
    );
    crystal.position.set(x, terrainHeight(x, z) + 1.2 + rand() * 1.5, z);
    group.add(crystal);
    const halo = glowSprite(['#7dd3fc', '#a78bfa', '#4ade80'][i % 3], 2.4, 0.5);
    halo.position.copy(crystal.position);
    group.add(halo);
    crystals.push(crystal);
    wind.push({ obj: crystal, phase: rand() * 6, base: crystal.position.y, amp: 0.0 });
  }

  // ── fog ───────────────────────────────────────────────────────────────
  scene.fog = new THREE.FogExp2(new THREE.Color('#c9b79a').getHex(), 0.0075);
  const fogColor = new THREE.Color(ZONES.centralia.fog);
  const targetFog = new THREE.Color(ZONES.centralia.fog);
  const skyTop = new THREE.Color(ZONES.centralia.skyTop);
  const skyHorizon = new THREE.Color(ZONES.centralia.skyHorizon);
  const targetTop = new THREE.Color(ZONES.centralia.skyTop);
  const targetHorizon = new THREE.Color(ZONES.centralia.skyHorizon);

  let lastZone: ZoneId | null = null;
  let fogDensity = 0.0085;

  const update = (time: number, zone: ZoneId, event: WorldEventKind, cameraPos: THREE.Vector3) => {
    const zn = ZONES[zone];
    targetFog.set(zn.fog);
    targetTop.set(zn.skyTop);
    targetHorizon.set(zn.skyHorizon);
    if (event === 'blood_moon') {
      targetFog.lerp(new THREE.Color('#7f1d1d'), 0.6);
      targetTop.lerp(new THREE.Color('#2b0505'), 0.7);
      targetHorizon.lerp(new THREE.Color('#c2410c'), 0.5);
    } else if (event === 'drought') {
      targetFog.lerp(new THREE.Color('#a1895f'), 0.4);
    }
    if (zone !== lastZone) {
      lastZone = zone;
      fogDensity = 0.0075;
    }
    fogColor.lerp(targetFog, 0.02);
    skyTop.lerp(targetTop, 0.02);
    skyHorizon.lerp(targetHorizon, 0.02);
    const fog = scene.fog as THREE.FogExp2;
    fog.color.copy(fogColor);
    fog.density += (fogDensity - fog.density) * 0.05;
    skyUniforms.uTop.value.copy(skyTop);
    skyUniforms.uHorizon.value.copy(skyHorizon);
    skyUniforms.uTime.value = time;
    skyUniforms.uStars.value = event === 'blood_moon' ? 0.55 : 0.18;

    hemi.color.copy(skyHorizon).lerp(new THREE.Color('#ffffff'), 0.55);
    sun.color.set(event === 'blood_moon' ? '#ff8f6b' : '#fff2cf');

    // keep the shadow frustum tight around the action
    sun.position.set(cameraPos.x + 46, 62, cameraPos.z - 34);
    sun.target.position.set(cameraPos.x, 0, cameraPos.z);
    sun.target.updateMatrixWorld();

    windUniform.value = time;
    wind.forEach((w) => {
      if (w.amp > 0) w.obj.rotation.z = w.base + Math.sin(time * 1.35 + w.phase) * w.amp;
      else w.obj.position.y = w.base + Math.sin(time * 0.9 + w.phase) * 0.25;
      if (w.amp === 0) w.obj.rotation.y = time * 0.4 + w.phase;
    });
    lamps.forEach((l) => {
      (l.material as THREE.SpriteMaterial).opacity = 0.4 + Math.sin(time * 3.1 + l.position.x) * 0.08;
    });
    lampLights.forEach((l, i) => {
      l.intensity = 8 + Math.sin(time * 4 + i * 1.7) * 1.6;
    });
    motes.rotation.y = time * 0.02;
    (motes.material as THREE.PointsMaterial).color.copy(new THREE.Color(zn.accent)).lerp(new THREE.Color('#ffffff'), 0.55);
    water.material.opacity = 0.55 + Math.sin(time * 1.4) * 0.06;
    orb.rotation.y = time * 0.6;
    arch.rotation.z = time * 0.3;
  };

  return {
    group,
    colliders,
    getHeight: terrainHeight,
    update,
  };
}
