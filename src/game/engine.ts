import * as THREE from 'three';
import { MONSTERS, TIER_META, ZONES } from './data';
import { useGameStore } from './store';
import { calcDamage, deriveStats, expToNext, levelCap, mitigate } from './stats';
import { generateItem, lootTier } from './items';
import { buildWorld, type WorldData } from './world';
import { buildMonsterRig, animateMonster, type MonsterRig } from './rigs';
import { buildPlayerRig, animatePlayer, type PlayerRig } from './hero';
import { buildViewmodel, animateViewmodel, type ViewmodelRig } from './viewmodel';
import { createPostFx, type PostFx } from './postfx';
import { WORLD_PLAYABLE } from './world';
import { basicGlow, disposeObject, glowSprite, makeTextSprite, magicCircleTexture, slashTexture } from './visuals';
import { audio } from './audio';
import type { DerivedStats, Element, Item, MonsterDef, SkillDef, SkillEffectKind, StatusKind, Tier, WorldEventKind, ZoneId } from './types';

const notify = (type: string, detail: Record<string, unknown> = {}) => {
  window.dispatchEvent(new CustomEvent('aetheria:event', { detail: { type, ...detail } }));
};
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerpAngle = (a: number, b: number, t: number) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};
const MAGIC: Element[] = ['fire', 'ice', 'lightning', 'water', 'light', 'dark', 'void', 'astral'];

interface EnemyStatus { kind: StatusKind; until: number; nextTick: number }
interface Meter { name: string; until: number; color: string; atkPct?: number; defPct?: number; moveSpeedPct?: number }
interface Enemy {
  id: number; def: MonsterDef; level: number; group: THREE.Group; rig: MonsterRig; baseScale: number;
  hp: number; maxHp: number; atk: number; defv: number; poise: number; maxPoise: number; exp: number;
  speed: number; range: number; radius: number; state: 'idle' | 'chase' | 'windup' | 'recover' | 'stagger' | 'dead';
  t: number; cd: number; spawnT: number; flash: number; yaw: number; bar: THREE.Group; fill: THREE.Mesh;
  boss: boolean; ranged: boolean; statuses: EnemyStatus[]; deathT: number; elite: boolean;
}
interface Projectile { mesh: THREE.Mesh; vel: THREE.Vector3; dmg: number; element: Element; life: number }
interface Pickup { item: Item; mesh: THREE.Group; t: number }
interface Fx { obj: THREE.Object3D; t: number; ttl: number; update?: (obj: THREE.Object3D, k: number, dt: number) => void }
interface Popup { sprite: THREE.Sprite; t: number; ttl: number; rise: number }
interface PendingMeteor { mesh: THREE.Mesh; start: THREE.Vector3; target: THREE.Vector3; t: number; dur: number }

const ELEMENT_COLORS: Record<string, string> = {
  fire: '#fb923c', ice: '#7dd3fc', lightning: '#fde047', water: '#38bdf8', earth: '#a3a36b',
  wind: '#86efac', light: '#fde68a', dark: '#a78bfa', void: '#e879f9', astral: '#93c5fd', physical: '#e2e8f0',
};
function elementColor(el: string): string {
  return ELEMENT_COLORS[el] ?? '#e2e8f0';
}

export class GameEngine {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(72, 1, 0.1, 2000);
  private clock = new THREE.Clock();
  private world: WorldData | null = null;
  private container: HTMLElement | null = null;
  private raf = 0;
  private ready = false;

  private player: PlayerRig | null = null;
  private playerPos = new THREE.Vector3(0, 0, 14);
  private playerYaw = Math.PI;
  private playerMoving = 0;
  private charKey = 0;
  private stats: DerivedStats | null = null;
  private vit = { hp: 100, mp: 50, stamina: 100 };
  private lastCombat = -99;

  private enemies: Enemy[] = [];
  private enemySeq = 1;
  private projectiles: Projectile[] = [];
  private pickups: Pickup[] = [];
  private fx: Fx[] = [];
  private popups: Popup[] = [];
  private meteors: PendingMeteor[] = [];

  private keys = new Set<string>();
  private stick = { x: 0, z: 0 };
  private sprintStick = false;
  private cameraYaw = 0;
  private cameraPitch = 0.05;
  private cameraDist = 7.6;
  private camFocus = new THREE.Vector3();
  private shake = 0;
  private dragging = false;
  private dragMoved = 0;
  private lastPointer = { x: 0, y: 0 };
  private rmbDown = false;
  private crosshair: HTMLDivElement | null = null;
  private vm: ViewmodelRig | null = null;
  private vmScene = new THREE.Scene();
  private vmCamera = new THREE.PerspectiveCamera(60, 1, 0.01, 8);
  private vmYawPrev = 0;
  private vmPitchPrev = 0;
  private vmLight = new THREE.HemisphereLight('#eaf2ff', '#2a2c38', 1.15);
  private pointerLocked = false;
  private post: PostFx | null = null;
  private hitStop = 0;
  private mobile = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  private softGL = false;
  private softFrame = 0;

  private attackElapsed = -1;
  private attackDur = 0.32;
  private attackCombo = 0;
  private comboUntil = 0;
  private attackDidHit = false;
  private nextAttack = 0;
  private pendingCast: { skill: SkillDef; t: number } | null = null;
  private castAnim = 0;
  private castStyle = 0;
  private dashUntil = 0;
  private dashReady = 0;
  private invulnUntil = 0;
  private parryUntil = 0;
  private castEndAt = 0;
  private parryReady = 0;
  private cooldowns: Record<string, number> = {};
  private buffs: Meter[] = [];
  private statuses: EnemyStatus[] = [];

  private time = 0;
  private running = false;
  private suspended = false;
  private mode: 'title' | 'follow' = 'title';
  private spawnTimer = 1;
  private autoSaveTimer = 0;
  private zone: ZoneId = 'centralia';
  private lastHud = 0;
  private lastZone = '';
  private lastBegin = 0;
  private eventUntil = 0;
  private meteorTimer = 0;
  private bossRespawnAt = 0;
  private fps = 60;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private resizeObserver: ResizeObserver | null = null;
  private unsub: (() => void) | null = null;

  private onKeyDown = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (e.code === 'Space') e.preventDefault();
    this.keys.add(e.code);
    this.unlockAudio();
    if (useGameStore.getState().phase !== 'playing' || this.suspended) return;
    if (e.code === 'Space') this.dash();
    else if (e.code === 'Digit1') this.useSkill(0);
    else if (e.code === 'Digit2') this.useSkill(1);
    else if (e.code === 'Digit3') this.useSkill(2);
    else if (e.code === 'Digit4') this.useSkill(3);
    else if (e.code === 'KeyF' || e.code === 'KeyJ') this.attack();
    else if (e.code === 'KeyQ' || e.code === 'KeyE' || e.code === 'RightMouse') this.parry();
  };
  private onKeyUp = (e: KeyboardEvent) => { this.keys.delete(e.code); };
  private onBlur = () => { this.keys.clear(); this.dragging = false; this.rmbDown = false; this.stick = { x: 0, z: 0 }; };
  private onPointerLockChange = () => {
    const canvas = this.renderer?.domElement;
    this.pointerLocked = !!canvas && document.pointerLockElement === canvas;
    document.body.classList.toggle('locked', this.pointerLocked);
  };
  private onPointerDown = (e: PointerEvent) => {
    if (e.button === 2) { this.parry(); this.rmbDown = true; return; }
    if (e.button !== 0) return;
    if (e.pointerType === 'mouse') {
      this.dragging = true;
      this.dragMoved = 0;
      this.lastPointer = { x: e.clientX, y: e.clientY };
    }
  };
  private onPointerMove = (e: PointerEvent) => {
    if (this.pointerLocked) {
      this.cameraYaw -= e.movementX * 0.0032;
      this.cameraPitch = clamp(this.cameraPitch + e.movementY * 0.0032, -1.1, 1.1);
      return;
    }
    if (this.rmbDown) {
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.cameraYaw -= dx * 0.006;
      this.cameraPitch = clamp(this.cameraPitch + dy * 0.004, -1.1, 1.1);
      return;
    }
    if (!this.dragging) return;
    const dx = e.clientX - this.lastPointer.x;
    const dy = e.clientY - this.lastPointer.y;
    this.lastPointer = { x: e.clientX, y: e.clientY };
    this.dragMoved += Math.abs(dx) + Math.abs(dy);
    this.cameraYaw -= dx * 0.006;
    this.cameraPitch = clamp(this.cameraPitch + dy * 0.004, -1.1, 1.1);
  };
  private onPointerUp = () => { this.dragging = false; this.rmbDown = false; };
  private onWheel = (e: WheelEvent) => {
    if (this.suspended) return;
    e.preventDefault();
    this.cameraDist = clamp(this.cameraDist + e.deltaY * 0.006, 5.2, 15);
  };
  private onContextMenu = (e: Event) => e.preventDefault();
  private onClick = (e: PointerEvent) => {
    if (e.button !== 0 || this.suspended || this.dragMoved > 8) return;
    if (useGameStore.getState().phase !== 'playing') return;
    this.unlockAudio();
    if (!this.mobile && !this.pointerLocked) this.renderer?.domElement.requestPointerLock?.();
    this.attack();
  };

  private updateLockHint() {
    const playing = useGameStore.getState().phase === 'playing';
    this.crosshair?.classList.toggle('hidden', !playing || this.mobile);
  }

  init(container: HTMLElement): void {
    if (this.renderer) return;
    this.container = container;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    const gl = renderer.getContext();
    const dbgInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const gpuName = String(dbgInfo ? gl.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    this.softGL = /swiftshader|llvmpipe|softwarerasterizer|basic render/i.test(gpuName);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.softGL ? 1 : 1.8));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = !this.mobile && !this.softGL;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(Math.round(container.clientWidth * (this.softGL ? 0.55 : 1)), Math.round(container.clientHeight * (this.softGL ? 0.55 : 1)), !this.softGL);
    renderer.domElement.className = 'game-canvas';
    container.appendChild(renderer.domElement);
    this.renderer = renderer;
    this.world = buildWorld(this.scene);
    this.post = this.softGL ? null : createPostFx(renderer, this.scene, this.camera, this.mobile);
    this.camera.position.set(0, 30, 70);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.1));
    this.vmScene.add(this.vmLight);
    const vmKey = new THREE.DirectionalLight('#ffe2b8', 1.4);
    vmKey.position.set(0.6, 1, 0.5);
    this.vmScene.add(vmKey);
    const vmRim = new THREE.DirectionalLight('#9fc4ff', 0.6);
    vmRim.position.set(-0.8, 0.35, 0.25);
    this.vmScene.add(vmRim);

    const aimLayer = document.createElement('div');
    aimLayer.className = 'aim-layer';
    this.crosshair = document.createElement('div');
    this.crosshair.className = 'reticle hidden';
    aimLayer.append(this.crosshair);
    container.appendChild(aimLayer);

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    const canvas = renderer.domElement;
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointercancel', this.onPointerUp);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('contextmenu', this.onContextMenu);
    canvas.addEventListener('click', this.onClick);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    const gesture = () => this.unlockAudio();
    window.addEventListener('pointerdown', gesture);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();

    this.unsub = useGameStore.subscribe((s, p) => {
      if (s.char !== p.char || s.equipped !== p.equipped) this.refreshStats(false);
      if (s.phase !== p.phase) this.updateLockHint();
      if (s.char && s.char.bornAt !== this.charKey) this.ensurePlayer(true);
    });

    if (useGameStore.getState().char) this.ensurePlayer(true);
    this.clock.start();
    this.running = true;
    this.ready = true;
    const loop = () => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      const raw = Math.min(this.clock.getDelta(), 0.06);
      const dt = this.hitStop > 0 ? raw * 0.16 : raw;
      this.hitStop = Math.max(0, this.hitStop - raw);
      this.tick(dt);
      if (this.softGL && ++this.softFrame % 2) return;
      if (this.post) this.post.render(raw);
      else this.renderer?.render(this.scene, this.camera);
      this.renderViewmodel();
    };
    this.raf = requestAnimationFrame(loop);
  }

  dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.unsub?.();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    if (this.renderer) {
      const canvas = this.renderer.domElement;
      canvas.removeEventListener('pointerdown', this.onPointerDown);
      canvas.removeEventListener('pointermove', this.onPointerMove);
      canvas.removeEventListener('pointerup', this.onPointerUp);
      canvas.removeEventListener('pointercancel', this.onPointerUp);
      canvas.removeEventListener('wheel', this.onWheel);
      canvas.removeEventListener('contextmenu', this.onContextMenu);
      canvas.removeEventListener('click', this.onClick);
      this.renderer.dispose();
      canvas.remove();
    }
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.body.classList.remove('locked');
    this.pointerLocked = false;
    if (this.vm) {
      this.vmScene.remove(this.vm.group);
      disposeObject(this.vm.group);
      this.vm = null;
    }
    this.resizeObserver?.disconnect();
    this.post?.dispose();
    this.post = null;
    this.crosshair = null;
    this.clearEnemies();
    this.clearTransient();
    if (this.world) disposeObject(this.world.group);
    this.renderer = null;
    this.ready = false;
  }

  get isReady(): boolean { return this.ready; }

  private unlockAudio() { audio.unlock(); audio.startAmbient(); }

  private resize() {
    if (!this.renderer || !this.container) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const scale = this.softGL ? 0.55 : 1;
    this.renderer.setSize(Math.round(w * scale), Math.round(h * scale), !this.softGL);
    this.post?.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.vmCamera.aspect = w / h;
    this.vmCamera.updateProjectionMatrix();
  }

  private tick(dtRaw: number) {
    this.time += dtRaw;
    this.updateLockHint();
    this.fpsAccum += dtRaw;
    this.fpsFrames++;
    if (this.fpsAccum > 0.6) {
      this.fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }
    const st = useGameStore.getState();
    const playing = st.phase === 'playing' && !this.suspended;
    const dt = playing ? dtRaw : dtRaw * 0.35;
    this.zone = this.zoneAt(this.playerPos.x, this.playerPos.z);
    if (playing) {
      this.autoSaveTimer += dtRaw;
      this.updateCombat(dt);
      this.updatePlayer(dt);
    } else {
      this.playerMoving = 0;
      if (this.player) animatePlayer(this.player, this.time, 0.04, 0, 0, false);
    }
    this.updateEnemies(dt, playing);
    this.updateProjectiles(dt, playing);
    this.updatePickups(dt, playing);
    this.updateFx(dt);
    this.updatePopups(dt);
    this.updateMeteors(dt, playing);
    this.updateSpawner(dt, playing);
    this.updateWorld(dt, playing);
    this.updateCamera(dt);
    if (this.vm) {
      const yawDelta = this.cameraYaw - this.vmYawPrev;
      const pitchDelta = this.cameraPitch - this.vmPitchPrev;
      this.vmYawPrev = this.cameraYaw;
      this.vmPitchPrev = this.cameraPitch;
      const attackProg = this.attackElapsed >= 0 ? this.attackElapsed / Math.max(0.0001, this.attackDur) : -1;
      const castProg = this.pendingCast
        ? 1 - this.pendingCast.t / 0.35
        : Math.max(0, Math.min(1, (this.time - this.castEndAt) * 3));
      animateViewmodel(this.vm, {
        time: this.time,
        dt,
        move: this.playerMoving,
        sprint: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.sprintStick,
        yawDelta,
        pitchDelta,
        attack: attackProg,
        combo: this.attackCombo,
        parry: this.time < this.parryUntil ? Math.min(1, (this.parryUntil - this.time) * 4) : 0,
        cast: Math.max(0, Math.min(1, castProg)),
        dash: this.dashUntil > this.time ? 1 : 0,
      });
      this.crosshair?.classList.toggle('active', this.attackElapsed >= 0 || !!this.pendingCast || this.castEndAt > this.time);
    }
    this.world?.update(this.time, this.zone, st.world.event, this.camera.position);
    if (st.char) this.syncHud();
    if (playing && this.autoSaveTimer > 22) {
      this.autoSaveTimer = 0;
      useGameStore.getState().save();
    }
  }

  private zoneAt(x: number, z: number): ZoneId {
    let best: ZoneId = 'centralia';
    let bestRatio = Infinity;
    (Object.keys(ZONES) as ZoneId[]).forEach((id) => {
      const zn = ZONES[id];
      const ratio = Math.hypot(x - zn.x, z - zn.z) / zn.radius;
      if (ratio < bestRatio) { bestRatio = ratio; best = id; }
    });
    return best;
  }

  beginRun(): void {
    const st = useGameStore.getState();
    if (!st.char) return;
    if (this.time - this.lastBegin < 0.2) return;
    this.lastBegin = this.time;
    this.charKey = st.char.bornAt;
    this.clearEnemies();
    this.clearTransient();
    this.ensurePlayer(true);
    this.refreshStats(true);
    if (!this.stats) return;
    this.vit = { hp: this.stats.maxHp, mp: this.stats.maxMp, stamina: this.stats.maxStamina };
    this.playerPos.set(0, 0, 14);
    this.playerYaw = Math.PI;
    this.cameraYaw = 0;
    this.cameraPitch = 0.0;
    this.cameraDist = 9.2;
    this.attackElapsed = -1;
    this.pendingCast = null;
    this.buffs = [];
    this.statuses = [];
    this.cooldowns = {};
    this.dashUntil = 0;
    this.invulnUntil = this.time + 2;
    this.parryUntil = 0;
    this.castEndAt = 0;
    this.zone = 'centralia';
    this.lastZone = '';
    this.mode = 'follow';
    this.suspended = false;
    this.spawnTimer = 2;
    this.bossRespawnAt = 0;
    this.eventUntil = 0;
    this.meteors = [];
    this.snapCamera();
    this.spawnScarBoss();
    useGameStore.getState().setWorld({ zone: 'centralia', event: 'none', eventUntil: 0 });
    notify('run-start');
    this.syncHud();
  }

  setSuspended(v: boolean) {
    this.suspended = v;
    if (v) {
      this.keys.clear();
      this.stick = { x: 0, z: 0 };
      this.sprintStick = false;
      this.dragging = false;
      this.rmbDown = false;
    }
    this.updateLockHint();
  }

  setStick(x: number, z: number) { this.stick = { x, z }; }
  setSprint(v: boolean) { this.sprintStick = v; }

  getPlayerWorldPosition(): THREE.Vector3 { return this.playerPos.clone(); }
  getStats(): DerivedStats | null { return this.stats; }

  attackAction(): void { this.attack(); }
  dashAction(): void { this.dash(); }
  parryAction(): void { this.parry(); }
  castSkill(index: number): void { this.useSkill(index); }

  private ensurePlayer(rebuild = false) {
    const char = useGameStore.getState().char;
    if (!char) return;
    if (this.player && !rebuild) return;
    if (this.player) {
      this.scene.remove(this.player.group);
      disposeObject(this.player.group);
      this.player = null;
    }
    const rig = buildPlayerRig(char.race.look, char.tier, char.klass.school);
    rig.group.position.copy(this.playerPos);
    // first-person lens: the hero's own body stays out of frame
    rig.group.visible = false;
    this.scene.add(rig.group);
    this.player = rig;

    if (this.vm) {
      this.vmScene.remove(this.vm.group);
      disposeObject(this.vm.group);
      this.vm = null;
    }
    const element = char.skills?.actives?.[0]?.effect?.element ?? 'physical';
    this.vm = buildViewmodel(char.race.look, char.tier, elementColor(element));
    this.vmScene.add(this.vm.group);
    this.vmYawPrev = this.cameraYaw;
    this.vmPitchPrev = this.cameraPitch;
  }

  private renderViewmodel() {
    if (!this.renderer || !this.vm) return;
    if (this.mode === 'title' || useGameStore.getState().phase !== 'playing') return;
    this.vmCamera.position.copy(this.camera.position);
    this.vmCamera.quaternion.copy(this.camera.quaternion);
    // the rig lives in camera space, so it must ride along with the lens
    this.vm.group.position.copy(this.camera.position);
    this.vm.group.quaternion.copy(this.camera.quaternion);
    // portrait screens narrow the horizontal FOV, so pull the arms toward the centre
    const fit = THREE.MathUtils.clamp(this.camera.aspect / 1.3, 0.55, 1);
    this.vm.group.scale.set(fit, fit, 1);
    this.vm.group.updateMatrixWorld(true);
    const prev = this.renderer.autoClear;
    this.renderer.autoClear = false;
    this.renderer.clearDepth();
    this.renderer.render(this.vmScene, this.vmCamera);
    this.renderer.autoClear = prev;
  }

  private clearEnemies() {
    this.enemies.forEach((e) => {
      this.scene.remove(e.group);
      this.scene.remove(e.bar);
      disposeObject(e.group);
      disposeObject(e.bar);
    });
    this.enemies = [];
  }

  private clearTransient() {
    this.projectiles.forEach((p) => { this.scene.remove(p.mesh); disposeObject(p.mesh); });
    this.projectiles = [];
    this.pickups.forEach((p) => { this.scene.remove(p.mesh); disposeObject(p.mesh); });
    this.pickups = [];
    this.fx.forEach((f) => { this.scene.remove(f.obj); disposeObject(f.obj); });
    this.fx = [];
    this.popups.forEach((p) => { this.scene.remove(p.sprite); disposeObject(p.sprite); });
    this.popups = [];
    this.meteors.forEach((m) => { this.scene.remove(m.mesh); disposeObject(m.mesh); });
    this.meteors = [];
  }

  private refreshStats(heal = false) {
    const { char, equipped } = useGameStore.getState();
    if (!char) { this.stats = null; return; }
    const prev = this.stats;
    const next = deriveStats(char, equipped);
    this.stats = next;
    if (!prev || heal) {
      this.vit.hp = next.maxHp;
      this.vit.mp = next.maxMp;
      this.vit.stamina = next.maxStamina;
    } else {
      this.vit.hp = clamp(this.vit.hp + Math.max(0, next.maxHp - prev.maxHp), 0, next.maxHp);
      this.vit.mp = clamp(this.vit.mp + Math.max(0, next.maxMp - prev.maxMp), 0, next.maxMp);
      this.vit.stamina = clamp(this.vit.stamina, 0, next.maxStamina);
    }
    if (this.player && char.tier !== this.player.tier) this.ensurePlayer(true);
  }

  private effectiveStats(): DerivedStats {
    if (!this.stats) this.refreshStats();
    const st = this.stats as DerivedStats;
    let atkPct = 0; let defPct = 0; let speedPct = 0;
    this.buffs.forEach((b) => { atkPct += b.atkPct ?? 0; defPct += b.defPct ?? 0; speedPct += b.moveSpeedPct ?? 0; });
    return {
      ...st,
      patk: Math.round(st.patk * (1 + atkPct / 100)),
      matk: Math.round(st.matk * (1 + atkPct / 100)),
      pdef: Math.round(st.pdef * (1 + defPct / 100)),
      mdef: Math.round(st.mdef * (1 + defPct / 100)),
      moveSpeed: st.moveSpeed * (1 + speedPct / 100),
    };
  }

  private playerLevel(): number { return useGameStore.getState().char?.level ?? 1; }

  private statusTimer(kind: StatusKind): number {
    const s = this.statuses.find((x) => x.kind === kind);
    return s ? Math.max(0, s.until - this.time) : 0;
  }

  // ---- implemented in sections below ----
  private updateCombat(dt: number): void {
    const st = useGameStore.getState();
    const stats = this.effectiveStats();
    this.buffs = this.buffs.filter((b) => b.until > this.time);
    this.statuses = this.statuses.filter((s) => s.until > this.time);
    this.statuses.forEach((s) => {
      if ((s.kind === 'burn' || s.kind === 'bleed' || s.kind === 'toxic') && this.time >= s.nextTick) {
        s.nextTick = this.time + 1;
        const dmg = Math.max(1, Math.round(stats.maxHp * 0.012));
        this.vit.hp -= dmg;
        this.spawnText(this.playerPos.clone().setY(1.95), `-${dmg}`,
          s.kind === 'burn' ? '#fb923c' : s.kind === 'toxic' ? '#a3e635' : '#f43f5e');
        this.shake = Math.min(1.1, this.shake + 0.1);
        if (this.vit.hp <= 0) this.die('พิษในร่างกาย');
      }
    });

    if (this.attackElapsed >= 0) {
      this.attackElapsed += dt;
      if (!this.attackDidHit && this.attackElapsed >= 0.1) {
        this.attackDidHit = true;
        this.hitArc(2.9 + this.attackCombo * 0.28, [1, 1.12, 1.35, 1.9][this.attackCombo], stats.element);
      }
      if (this.attackElapsed >= this.attackDur) this.attackElapsed = -1;
    }
    if (this.pendingCast) {
      this.pendingCast.t -= dt;
      if (this.pendingCast.t <= 0) {
        const skill = this.pendingCast.skill;
        this.pendingCast = null;
        this.castEndAt = this.time + 0.45;
        this.resolveSkill(skill);
      }
    }
    this.castAnim = Math.max(0, this.castAnim - dt);

    const inCombat = this.time - this.lastCombat < 5;
    if (st.world.event !== 'drought') {
      this.vit.mp = Math.min(stats.maxMp, this.vit.mp + stats.mpRegen * dt);
    }
    if (!inCombat) {
      this.vit.hp = Math.min(stats.maxHp, this.vit.hp + stats.maxHp * 0.02 * dt);
    }
    if (this.zone === 'centralia') {
      this.vit.hp = Math.min(stats.maxHp, this.vit.hp + stats.maxHp * 0.03 * dt);
      this.vit.mp = Math.min(stats.maxMp, this.vit.mp + stats.mpRegen * 1.5 * dt);
    }
  }

  private updatePlayer(dt: number): void {
    if (!this.player) this.ensurePlayer(true);
    const stats = this.effectiveStats();
    let ix = 0;
    let iz = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    ix += this.stick.x;
    iz += this.stick.z;
    const mag = Math.hypot(ix, iz);
    if (mag > 1) { ix /= mag; iz /= mag; }
    const frozen = this.statusTimer('freeze') > 0;
    const slowed = this.statusTimer('slow') > 0 ? 0.55 : 1;
    const busy = this.pendingCast !== null;
    const sprinting = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.sprintStick) && this.vit.stamina > 1 && !frozen;

    if (Math.hypot(ix, iz) > 0.06 && !frozen) {
      const fx = -Math.sin(this.cameraYaw);
      const fz = -Math.cos(this.cameraYaw);
      const rx = -fz;
      const rz = fx;
      let dx = fx * iz + rx * ix;
      let dz = fz * iz + rz * ix;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      const attackSlow = this.attackElapsed >= 0 ? 0.45 : busy ? 0.3 : 1;
      const speed = stats.moveSpeed * (sprinting ? 1.62 : 1) * slowed * attackSlow;
      if (sprinting) this.vit.stamina = Math.max(0, this.vit.stamina - 16 * dt);
      else this.vit.stamina = Math.min(stats.maxStamina, this.vit.stamina + stats.staminaRegen * dt);
      let nx = this.playerPos.x + dx * speed * dt;
      let nz = this.playerPos.z + dz * speed * dt;
      const radial = Math.hypot(nx, nz);
      if (radial > WORLD_PLAYABLE) { nx *= WORLD_PLAYABLE / radial; nz *= WORLD_PLAYABLE / radial; }
      const colliders = this.world?.colliders ?? [];
      for (const c of colliders) {
        const dist = Math.hypot(nx - c.x, nz - c.z);
        if (dist < c.r + 0.5 && dist > 0.001) {
          const push = c.r + 0.5 - dist;
          nx += ((nx - c.x) / dist) * push;
          nz += ((nz - c.z) / dist) * push;
        }
      }
      this.playerPos.x = nx;
      this.playerPos.z = nz;
      this.playerMoving = Math.min(1, Math.hypot(ix, iz));
      if (this.attackElapsed < 0 && !busy) {
        this.playerYaw = lerpAngle(this.playerYaw, Math.atan2(-dx, -dz), 1 - Math.exp(-14 * dt));
      }
    } else {
      this.playerMoving *= Math.max(0, 1 - dt * 8);
      this.vit.stamina = Math.min(stats.maxStamina, this.vit.stamina + stats.staminaRegen * dt);
    }

    // each swing drags the hero a step forward; the finisher lunges furthest
    if (this.attackElapsed >= 0.03 && this.attackElapsed <= 0.2) {
      const lunge = (this.attackCombo === 3 ? 5.4 : 3.6) * dt;
      const nx = this.playerPos.x - Math.sin(this.playerYaw) * lunge;
      const nz = this.playerPos.z - Math.cos(this.playerYaw) * lunge;
      const blocked = (this.world?.colliders ?? []).some((c) => Math.hypot(nx - c.x, nz - c.z) < c.r + 0.45);
      if (!blocked && Math.hypot(nx, nz) < WORLD_PLAYABLE) {
        this.playerPos.x = nx;
        this.playerPos.z = nz;
      }
    }

    const attackVal = this.attackElapsed >= 0 ? 1 - this.attackElapsed / this.attackDur : 0;
    const castVal = this.castAnim > 0 ? this.castAnim / 0.42 : 0;
    this.playerPos.y = this.groundAt(this.playerPos.x, this.playerPos.z);
    if (this.player) {
      this.player.group.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
      this.player.group.rotation.y = this.playerYaw;
      animatePlayer(this.player, this.time, this.playerMoving, attackVal, castVal, this.dashUntil > this.time, this.attackCombo, this.castStyle);
    }
  }
  private updateEnemies(dt: number, playing: boolean): void {
    const st = useGameStore.getState();
    const camQ = this.camera.quaternion;
    const eventBoost = st.world.event === 'blood_moon' ? 1.32 : 1;

    this.enemies.forEach((e) => {
      if (e.state === 'dead') {
        e.deathT += dt;
        e.group.scale.setScalar(e.baseScale * Math.max(0.001, 1 - e.deathT / 0.55));
        return;
      }
      e.spawnT = Math.min(1, e.spawnT + dt / 0.45);
      e.group.scale.setScalar(e.baseScale * (0.25 + 0.75 * e.spawnT));
      if (e.flash > 0) {
        e.flash = Math.max(0, e.flash - dt);
        const m = e.rig.materials[0];
        if (m) { m.emissive.setRGB(1, 1, 1); m.emissiveIntensity = e.flash * 4; }
      } else {
        const m = e.rig.materials[0];
        if (m) m.emissiveIntensity = 0;
      }

      e.statuses = e.statuses.filter((s) => s.until > this.time);
      for (const s of e.statuses) {
        if ((s.kind === 'burn' || s.kind === 'bleed' || s.kind === 'toxic') && this.time >= s.nextTick) {
          s.nextTick = this.time + 1;
          this.damageEnemy(e, Math.max(1, Math.round(e.maxHp * 0.018)), false, 'physical', true);
        }
      }
      if ((e.state as string) === 'dead') return;

      const gx = e.group.position.x;
      const gz = e.group.position.z;
      const dx = this.playerPos.x - gx;
      const dz = this.playerPos.z - gz;
      const dist = Math.hypot(dx, dz);
      const targetYaw = Math.atan2(-dx, -dz);
      e.group.rotation.y = lerpAngle(e.group.rotation.y, targetYaw, 1 - Math.exp(-8 * dt));
      const slowMul = e.statuses.some((s) => s.kind === 'freeze') ? 0 : e.statuses.some((s) => s.kind === 'slow') ? 0.5 : 1;
      let moving = false;

      if (playing && !st.vanish && e.spawnT >= 1) {
        const aggro = e.boss ? 26 : e.ranged ? 17 : 14;
        switch (e.state) {
          case 'idle':
            if (dist < aggro) e.state = 'chase';
            break;
          case 'chase':
            if (dist > aggro * 2) { e.state = 'idle'; break; }
            if (dist <= e.range * 0.85 && this.time >= e.cd) {
              e.state = 'windup';
              e.t = e.boss ? 0.85 : 0.52;
              break;
            }
            {
              let dirX = dx / (dist || 1);
              let dirZ = dz / (dist || 1);
              const retreat = e.ranged && dist < e.range * 0.55;
              if (retreat) { dirX *= -1; dirZ *= -1; }
              const step = e.speed * slowMul * dt * (retreat ? 0.6 : 1);
              const nx = gx + dirX * step;
              const nz = gz + dirZ * step;
              if (Math.hypot(nx, nz) > 33 || e.boss) {
                e.group.position.x = nx;
                e.group.position.z = nz;
                moving = true;
              }
            }
            break;
          case 'windup':
            e.t -= dt;
            if (e.t <= 0) {
              if (e.ranged) this.spawnEnemyProjectile(e);
              else if (dist <= e.range + 1.6) this.takeDamage(e.atk * eventBoost, e.def.element ?? 'physical', e.def.name, e);
              if (e.boss) {
                this.spawnRing(new THREE.Vector3(gx, 0.12, gz), e.def.accent, 5.5);
                this.shake = Math.min(1.3, this.shake + 0.5);
                if (dist <= 5.5) this.takeDamage(e.atk * eventBoost * 1.1, e.def.element ?? 'physical', e.def.name, e);
                audio.play('hit', 1.5);
              }
              e.state = 'recover';
              e.t = 0.55;
              e.cd = this.time + (e.boss ? 2.6 : 2.1);
            }
            break;
          case 'recover':
          case 'stagger':
            e.t -= dt;
            if (e.t <= 0) e.state = 'chase';
            break;
        }
      }
      animateMonster(e.rig, this.time + e.id * 0.13, moving, e.state === 'windup' ? 1 : 0, 0);

      e.bar.position.set(gx, 1.05 + e.rig.barY * e.baseScale * 0.85, gz);
      e.bar.quaternion.copy(camQ);
      e.fill.scale.x = Math.max(0.001, clamp(e.hp / e.maxHp, 0, 1));
      const fillMat = e.fill.material as THREE.MeshBasicMaterial;
      fillMat.color.set(e.hp / e.maxHp > 0.3 ? TIER_META[e.def.tier].color : '#f43f5e');
    });

    this.enemies = this.enemies.filter((e) => {
      const remove = (e.state === 'dead' && e.deathT > 0.6) ||
        (!e.boss && Math.hypot(e.group.position.x - this.playerPos.x, e.group.position.z - this.playerPos.z) > 90);
      if (remove) {
        this.scene.remove(e.group);
        this.scene.remove(e.bar);
        disposeObject(e.group);
        disposeObject(e.bar);
      }
      return !remove;
    });
  }
  private spawnEnemyProjectile(e: Enemy): void {
    const color = e.def.accent;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), basicGlow(color, 0.95));
    const glow = glowSprite(color, 1.4, 0.6);
    mesh.add(glow);
    mesh.position.set(e.group.position.x, 1.2, e.group.position.z);
    const aim = new THREE.Vector3(this.playerPos.x, 1.0, this.playerPos.z).sub(mesh.position).normalize();
    this.scene.add(mesh);
    this.projectiles.push({
      mesh,
      vel: aim.multiplyScalar(13),
      dmg: e.atk * 0.95,
      element: e.def.element ?? 'physical',
      life: 2.6,
    });
    audio.play('magic', 0.6);
  }

  private updateProjectiles(dt: number, playing: boolean): void {
    this.projectiles = this.projectiles.filter((p) => {
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.y += dt * 8;
      if (playing && Math.hypot(p.mesh.position.x - this.playerPos.x, p.mesh.position.z - this.playerPos.z) < 1.15) {
        this.takeDamage(p.dmg, p.element, 'เวทมนตร์');
        this.scene.remove(p.mesh);
        disposeObject(p.mesh);
        return false;
      }
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        disposeObject(p.mesh);
        return false;
      }
      return true;
    });
  }

  private updatePickups(dt: number, playing: boolean): void {
    this.pickups = this.pickups.filter((p) => {
      p.t += dt;
      p.mesh.position.y = 0.55 + Math.sin(p.t * 2.4) * 0.12;
      p.mesh.rotation.y += dt * 1.6;
      const d = Math.hypot(p.mesh.position.x - this.playerPos.x, p.mesh.position.z - this.playerPos.z);
      if (playing && d < 6 && d > 0.01) {
        const toward = new THREE.Vector3(this.playerPos.x - p.mesh.position.x, 0, this.playerPos.z - p.mesh.position.z).normalize();
        p.mesh.position.addScaledVector(toward, Math.min(d, 7 * dt));
      }
      if (playing && d < 1.6) {
        const st = useGameStore.getState();
        st.addItem(p.item);
        if (!st.equipped[p.item.slot]) st.equip(p.item);
        audio.play('pickup');
        this.spawnParticles(p.mesh.position.clone(), TIER_META[p.item.tier].color, 10, 3);
        this.scene.remove(p.mesh);
        disposeObject(p.mesh);
        return false;
      }
      return true;
    });
  }
  private updateFx(dt: number): void {
    this.fx = this.fx.filter((f) => {
      f.t += dt;
      const k = Math.min(1, f.t / f.ttl);
      f.update?.(f.obj, k, dt);
      if (k >= 1) { this.scene.remove(f.obj); disposeObject(f.obj); return false; }
      return true;
    });
  }
  private updatePopups(dt: number): void {
    this.popups = this.popups.filter((p) => {
      p.t += dt;
      const k = p.t / p.ttl;
      p.sprite.position.y += p.rise * dt;
      (p.sprite.material as THREE.SpriteMaterial).opacity = 1 - k;
      if (k >= 1) { this.scene.remove(p.sprite); disposeObject(p.sprite); return false; }
      return true;
    });
  }
  private updateMeteors(dt: number, playing: boolean): void {
    this.meteors = this.meteors.filter((m) => {
      m.t += dt;
      const k = Math.min(1, m.t / m.dur);
      m.mesh.position.lerpVectors(m.start, m.target, k);
      m.mesh.position.y = m.start.y + (m.target.y - m.start.y) * (k * k);
      m.mesh.rotation.y += dt * 4;
      m.mesh.rotation.x += dt * 3;
      if (k >= 1) {
        if (playing) this.impactMeteor(m.target);
        this.scene.remove(m.mesh);
        disposeObject(m.mesh);
        return false;
      }
      return true;
    });
  }

  private updateSpawner(dt: number, playing: boolean): void {
    if (!playing) return;
    if (this.zone === 'centralia') { this.spawnTimer = 0.8; return; }
    this.spawnTimer -= dt;
    const alive = this.enemies.filter((e) => e.state !== 'dead').length;
    const max = window.innerWidth < 820 ? 9 : 13;
    if (alive >= max || this.spawnTimer > 0) return;
    this.spawnEnemyInZone(this.zone);
    this.spawnTimer = rand(1.4, 2.6);
  }
  private updateWorld(dt: number, playing: boolean): void {
    const st = useGameStore.getState();
    if (playing && this.zone !== this.lastZone) {
      const first = !this.lastZone;
      this.lastZone = this.zone;
      st.setWorld({ zone: this.zone });
      if (!first) {
        const z = ZONES[this.zone];
        st.pushToast({ text: z.name, sub: `${z.en} · ${z.danger}`, kind: z.safe ? 'success' : 'info' });
        notify('zone', { zone: this.zone });
        this.spawnTimer = 1.4;
      }
    }
    const ev = st.world.event;
    if (ev !== 'none' && this.eventUntil > 0 && this.time > this.eventUntil) {
      this.eventUntil = 0;
      st.setWorld({ event: 'none', eventUntil: 0 });
      st.pushToast({ text: 'เหตุการณ์โลกจบลง', sub: 'Aetheria กลับสู่สภาวะปกติ', kind: 'info' });
      notify('world-event', { event: 'none' });
    }
    if (ev === 'meteor' && playing) {
      this.meteorTimer -= dt;
      if (this.meteorTimer <= 0) { this.meteorTimer = 0.42; this.spawnMeteor(); }
    }
    if (this.bossRespawnAt > 0 && this.time > this.bossRespawnAt) {
      this.bossRespawnAt = 0;
      this.spawnScarBoss();
    }
  }

  private updateCamera(dt: number): void {
    if (this.mode === 'title') {
      const a = this.time * 0.05;
      this.camera.position.set(Math.cos(a) * 58, 32, Math.sin(a) * 58);
      this.camera.lookAt(0, 5, 0);
      return;
    }
    // first person: the lens sits in the hero's eyes and the look direction drives the aim
    this.playerYaw = this.cameraYaw;
    const cp = Math.cos(this.cameraPitch);
    const sp = Math.sin(this.cameraPitch);
    const bob = this.playerMoving > 0.05 ? Math.abs(Math.sin(this.time * 9.2)) * 0.05 * this.playerMoving : 0;
    const eyeY = this.playerPos.y + 1.62 + bob;
    this.camera.position.set(this.playerPos.x, eyeY, this.playerPos.z);
    if (this.shake > 0.002) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake * 0.16;
      this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.12;
      this.camera.position.z += (Math.random() - 0.5) * this.shake * 0.16;
      this.shake *= Math.exp(-6 * dt);
    }
    this.camFocus.set(
      this.playerPos.x - Math.sin(this.cameraYaw) * cp * 10,
      eyeY - sp * 10,
      this.playerPos.z - Math.cos(this.cameraYaw) * cp * 10,
    );
    this.camera.lookAt(this.camFocus);
    this.crosshair?.classList.toggle('hot', !!this.aimTarget(16, 0.32));
  }

  private snapCamera(): void {
    const cp = Math.cos(this.cameraPitch);
    const sp = Math.sin(this.cameraPitch);
    const eyeY = this.playerPos.y + 1.62;
    this.camera.position.set(this.playerPos.x, eyeY, this.playerPos.z);
    this.camFocus.set(
      this.playerPos.x - Math.sin(this.cameraYaw) * cp * 10,
      eyeY - sp * 10,
      this.playerPos.z - Math.cos(this.cameraYaw) * cp * 10,
    );
    this.camera.lookAt(this.camFocus);
  }
  /** The skills aim wherever the camera looks — no auto-lock, the player leads the shot. */
  private aimTarget(range: number, cone = 0.55): Enemy | null {
    const fx = -Math.sin(this.playerYaw);
    const fz = -Math.cos(this.playerYaw);
    let best: Enemy | null = null;
    let bestScore = Infinity;
    this.enemies.forEach((e) => {
      if (e.state === 'dead') return;
      const dx = e.group.position.x - this.playerPos.x;
      const dz = e.group.position.z - this.playerPos.z;
      const d = Math.hypot(dx, dz);
      if (d > range) return;
      const dot = (dx * fx + dz * fz) / (d || 1);
      if (dot < cone) return;
      const score = d * (1.6 - dot);
      if (score < bestScore) { bestScore = score; best = e; }
    });
    return best as Enemy | null;
  }

  private attack(): void {
    if (useGameStore.getState().phase !== 'playing' || this.suspended) return;
    if (this.time < this.nextAttack || this.attackElapsed >= 0 || this.pendingCast) return;
    this.attackCombo = this.time < this.comboUntil ? (this.attackCombo + 1) % 4 : 0;
    this.comboUntil = this.time + 0.95;
    this.attackDur = [0.3, 0.28, 0.32, 0.52][this.attackCombo];
    this.attackElapsed = 0;
    this.attackDidHit = false;
    this.nextAttack = this.time + 0.22;
    this.playerYaw = this.cameraYaw;
    const color = this.player ? TIER_META[this.player.tier].color : '#e2e8f0';
    this.spawnSlash(color, 2.4 + this.attackCombo * 0.45);
    audio.play('swing');
  }

  private hitArc(range: number, power: number, element: Element): void {
    const stats = this.effectiveStats();
    const fx = -Math.sin(this.playerYaw);
    const fz = -Math.cos(this.playerYaw);
    let hits = 0;
    let critHit = false;
    this.enemies.forEach((e) => {
      if (e.state === 'dead') return;
      const dx = e.group.position.x - this.playerPos.x;
      const dz = e.group.position.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range + e.radius) return;
      const dot = (dx * fx + dz * fz) / (dist || 1);
      if (dot < 0.2) return;
      const result = calcDamage(
        { stats, element, crit: stats.crit, critDmg: stats.critDmg },
        { def: e.defv, element: e.def.element },
        power,
      );
      this.damageEnemy(e, result.dmg, result.crit, element, result.trueDamage);
      hits++;
      if (result.crit) critHit = true;
      e.poise -= 16 + this.attackCombo * 10;
      if (e.poise <= 0 && !e.boss) {
        e.poise = e.maxPoise;
        e.state = 'stagger';
        e.t = 0.8;
      }
      if (this.attackCombo === 2) {
        const push = 1.1;
        e.group.position.x += (dx / (dist || 1)) * push;
        e.group.position.z += (dz / (dist || 1)) * push;
      }
    });
    if (hits > 0) {
      this.lastCombat = this.time;
      this.shake = Math.min(1, this.shake + (critHit ? 0.3 : 0.14));
      this.hitStop = Math.max(this.hitStop, critHit ? 0.09 : 0.05);
      this.post?.flash(elementColor(element), critHit ? 0.16 : 0.08);
      audio.play(critHit ? 'crit' : 'hit', 1);
    }
  }

  private useSkill(index: number): void {
    const st = useGameStore.getState();
    const char = st.char;
    if (!char || this.suspended) return;
    const skill = char.skills.actives[index];
    if (!skill || !skill.effect) return;
    if (this.pendingCast || this.attackElapsed >= 0) return;
    if (this.time < (this.cooldowns[skill.id] ?? 0)) { audio.play('error'); return; }
    const cost = skill.effect.cost;
    if (!st.godmode && this.vit.mp < cost) {
      st.pushToast({ text: 'มานาไม่เพียงพอ', sub: `${skill.name} ต้องใช้ ${cost} MP`, kind: 'danger' });
      audio.play('error');
      return;
    }
    if (!st.godmode) {
      this.vit.mp -= cost;
      this.cooldowns[skill.id] = this.time + skill.effect.cd;
    } else {
      this.cooldowns[skill.id] = this.time + 0.25;
    }
    this.pendingCast = { skill, t: 0.13 };
    this.castAnim = 0.42;
    this.castStyle = skill.effect.kind === 'strike' || skill.effect.kind === 'execute' ? 1
      : skill.effect.kind === 'nova' || skill.effect.kind === 'dash' ? 2
      : skill.effect.kind === 'buff' || skill.effect.kind === 'drain' ? 3
      : 0;
    this.playerYaw = this.cameraYaw;
    const castColor = elementColor(skill.effect.element);
    this.spawnCastTelegraph(skill.effect.kind, castColor);
    this.spawnCastLight(skill.effect.element);
    audio.play(skill.effect.kind === 'heal' ? 'heal' : 'magic');
  }

  private resolveSkill(skill: SkillDef): void {
    const effect = skill.effect;
    if (!effect || !this.stats) return;
    const stats = this.effectiveStats();
    const el = effect.element;
    const color = elementColor(el);
    const alive = () => this.enemies.filter((e) => e.state !== 'dead');
    const nearest = (max: number): Enemy | null => this.aimTarget(max, 0.32);
    const applyStatus = (e: Enemy, kind: StatusKind, dur: number) => {
      e.statuses.push({ kind, until: this.time + dur, nextTick: this.time + 0.4 });
    };
    const hit = (e: Enemy, power: number, guaranteed = false) => {
      const result = calcDamage(
        { stats, element: el, crit: stats.crit, critDmg: stats.critDmg },
        { def: e.defv, element: e.def.element },
        power,
        { trueDamage: effect.trueDamage, guaranteedCrit: guaranteed },
      );
      this.damageEnemy(e, result.dmg, result.crit, el, result.trueDamage);
      if (effect.status) applyStatus(e, effect.status, effect.statusDur ?? 3);
      return result.dmg;
    };

    switch (effect.kind) {
      case 'strike':
      case 'execute': {
        const target = nearest(effect.radius + 12);
        if (target) {
          const dmg = hit(target, effect.power, effect.kind === 'execute');
          this.spawnSlash(color, 3.4);
          this.spawnParticles(target.group.position.clone().setY(1.2), color, 18, 5);
          if (effect.kind === 'execute') this.spawnText(target.group.position.clone().setY(2.4), 'EXECUTE', color, true);
          this.vit.hp = Math.min(stats.maxHp, this.vit.hp + dmg * 0.05);
        } else {
          this.spawnBeam(color, this.playerYaw, 6);
        }
        break;
      }
      case 'nova': {
        const targets = alive().filter((e) => Math.hypot(e.group.position.x - this.playerPos.x, e.group.position.z - this.playerPos.z) <= effect.radius + e.radius);
        targets.forEach((e) => hit(e, effect.power));
        this.spawnRing(this.playerPos.clone(), color, effect.radius);
        this.spawnParticles(this.playerPos.clone().setY(1), color, 26, 7);
        this.shake = Math.min(1.2, this.shake + 0.3);
        break;
      }
      case 'beam': {
        const yaw = this.playerYaw;
        const fx = -Math.sin(yaw);
        const fz = -Math.cos(yaw);
        const len = effect.radius + 8;
        alive().forEach((e) => {
          const dx = e.group.position.x - this.playerPos.x;
          const dz = e.group.position.z - this.playerPos.z;
          const proj = dx * fx + dz * fz;
          if (proj < 0 || proj > len) return;
          const perp = Math.abs(dx * fz - dz * fx);
          if (perp < 2.6) hit(e, effect.power);
        });
        this.spawnBeam(color, yaw, len);
        this.shake = Math.min(1.2, this.shake + 0.25);
        break;
      }
      case 'dash': {
        const fx = -Math.sin(this.playerYaw);
        const fz = -Math.cos(this.playerYaw);
        const from = this.playerPos.clone();
        const distance = Math.min(8, effect.radius + 2);
        const nx = clamp(this.playerPos.x + fx * distance, -132, 132);
        const nz = clamp(this.playerPos.z + fz * distance, -132, 132);
        this.playerPos.set(nx, this.groundAt(nx, nz), nz);
        this.invulnUntil = this.time + 0.4;
        this.dashUntil = this.time + 0.3;
        alive().forEach((e) => {
          const t = clamp(((e.group.position.x - from.x) * fx + (e.group.position.z - from.z) * fz) / distance, 0, 1);
          const px = from.x + fx * distance * t;
          const pz = from.z + fz * distance * t;
          if (Math.hypot(e.group.position.x - px, e.group.position.z - pz) < 2.6) hit(e, effect.power);
        });
        for (let i = 0; i < 5; i++) {
          const p = from.clone().lerp(this.playerPos, i / 4);
          this.spawnParticles(p.clone().setY(1), color, 5, 2.5);
        }
        this.spawnText(this.playerPos.clone().setY(2.1), skill.name, color);
        audio.play('dash');
        this.snapCamera();
        break;
      }
      case 'heal': {
        const amount = Math.round(stats.maxHp * (effect.healPct ?? 0.3));
        this.vit.hp = Math.min(stats.maxHp, this.vit.hp + amount);
        this.statuses = [];
        this.spawnText(this.playerPos.clone().setY(2.3), `+${amount}`, '#86efac', true);
        this.spawnRing(this.playerPos.clone(), color, 2.4);
        this.spawnParticles(this.playerPos.clone().setY(0.6), color, 24, 2.5);
        break;
      }
      case 'buff': {
        if (effect.buff) {
          const until = this.time + effect.buff.dur;
          this.buffs.push({
            name: skill.name,
            until,
            color,
            atkPct: effect.buff.atkPct,
            defPct: effect.buff.defPct,
            moveSpeedPct: effect.buff.moveSpeedPct,
          });
          this.spawnRing(this.playerPos.clone(), color, 2.2);
          this.spawnText(this.playerPos.clone().setY(2.3), skill.name, color);
          audio.play('heal');
        }
        break;
      }
      case 'drain': {
        const target = nearest(effect.radius + 8);
        if (target) {
          const dmg = hit(target, effect.power);
          const heal = Math.round(dmg * 0.6);
          this.vit.hp = Math.min(stats.maxHp, this.vit.hp + heal);
          const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 5), basicGlow(color, 0.8));
          const from = this.playerPos.clone().setY(1.2);
          const to = target.group.position.clone().setY(1.2);
          const mid = from.clone().add(to).multiplyScalar(0.5);
          beam.position.copy(mid);
          beam.scale.y = from.distanceTo(to);
          beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
          this.addFx(beam, 0.25, (obj, k) => {
            obj.scale.x = 1 - k;
            obj.scale.z = 1 - k;
          });
          this.spawnText(this.playerPos.clone().setY(2.3), `+${heal}`, '#86efac');
        }
        break;
      }
    }
    this.lastCombat = this.time;
  }

  private dash(): void {
    if (useGameStore.getState().phase !== 'playing' || this.suspended) return;
    if (this.time < this.dashReady || this.vit.stamina < 18) return;
    this.dashReady = this.time + 0.8;
    this.dashUntil = this.time + 0.28;
    this.invulnUntil = this.time + 0.36;
    this.vit.stamina -= 18;
    this.playerYaw = this.cameraYaw;
    const fx = -Math.sin(this.playerYaw);
    const fz = -Math.cos(this.playerYaw);
    const from = this.playerPos.clone();
    const nx = clamp(this.playerPos.x + fx * 6.4, -132, 132);
    const nz = clamp(this.playerPos.z + fz * 6.4, -132, 132);
    this.playerPos.set(nx, this.groundAt(nx, nz), nz);
    this.spawnAfterimage(from, 0.55);
    for (let i = 0; i < 4; i++) {
      const p = from.clone().lerp(this.playerPos, i / 3);
      this.spawnParticles(p.clone().setY(p.y + 0.8), '#7dd3fc', 4, 1.6);
    }
    this.spawnRing(from.clone().setY(from.y), '#7dd3fc', 2);
    this.shake = Math.min(1, this.shake + 0.16);
    this.snapCamera();
    audio.play('dash');
  }

  /** Trails a translucent copy of the rig behind a dash. */
  private spawnAfterimage(at: THREE.Vector3, yaw: number): void {
    if (!this.player) return;
    const mat = new THREE.MeshBasicMaterial({
      color: '#a5f3fc',
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ghost = this.player.group.clone(true);
    ghost.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.material = mat;
        m.castShadow = false;
      }
    });
    ghost.position.copy(at);
    ghost.rotation.y = yaw;
    this.addFx(ghost, 0.36, (obj, k) => {
      mat.opacity = 0.4 * (1 - k) ** 1.5;
    });
  }

  private groundAt(x: number, z: number): number {
    return this.world ? this.world.getHeight(x, z) : 0;
  }

  private parry(): void {
    if (useGameStore.getState().phase !== 'playing' || this.suspended) return;
    if (this.time < this.parryReady) return;
    this.parryReady = this.time + 1.05;
    this.parryUntil = this.time + 0.48;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.05, 5, 32), basicGlow('#5ee6ff', 0.9));
    ring.position.copy(this.playerPos).setY(1.1);
    ring.rotation.x = Math.PI / 2;
    this.addFx(ring, 0.3, (obj, k) => {
      obj.scale.setScalar(0.6 + k * 1.2);
      (obj as THREE.Mesh).material = basicGlow('#5ee6ff', 0.9 * (1 - k));
    });
    audio.play('ui');
  }

  private takeDamage(raw: number, element: Element, source: string, enemy?: Enemy): void {
    if (useGameStore.getState().phase !== 'playing') return;
    if (this.zone === 'centralia') return;
    if (this.time < this.invulnUntil || this.time < this.dashUntil) {
      this.spawnText(this.playerPos.clone().setY(2.1), 'MISS', '#94a3b8');
      return;
    }
    const st = useGameStore.getState();
    if (st.godmode) {
      this.spawnText(this.playerPos.clone().setY(2.1), 'IMMUNE', '#fde68a');
      return;
    }
    if (this.time < this.parryUntil) {
      this.parryUntil = 0;
      this.vit.mp = Math.min(this.stats?.maxMp ?? 0, this.vit.mp + (this.stats?.maxMp ?? 0) * 0.15);
      this.spawnRing(this.playerPos.clone(), '#5ee6ff', 2.6);
      this.spawnText(this.playerPos.clone().setY(2.2), 'PARRY!', '#5ee6ff', true);
      audio.play('parry');
      this.shake = Math.min(1, this.shake + 0.25);
      if (enemy) {
        enemy.state = 'stagger';
        enemy.t = 1.1;
        enemy.poise = enemy.maxPoise;
      }
      notify('parry');
      return;
    }
    const stats = this.effectiveStats();
    const def = MAGIC.includes(element) ? stats.mdef : stats.pdef;
    const dmg = Math.max(1, Math.round(mitigate(raw, def) * (1 - stats.dmgReduce / 100)));
    this.vit.hp -= dmg;
    this.lastCombat = this.time;
    this.shake = Math.min(1.4, this.shake + 0.38);
    this.spawnText(this.playerPos.clone().setY(2.05), `-${dmg}`, '#f43f5e', dmg > stats.maxHp * 0.15);
    notify('hurt', { amount: dmg });
    audio.play('hit', 1.1);
    if (element === 'fire' && Math.random() < 0.3) this.applyPlayerStatus('burn', 4);
    else if (element === 'dark' && Math.random() < 0.22) this.applyPlayerStatus('bleed', 4);
    else if (element === 'earth' && Math.random() < 0.22) this.applyPlayerStatus('toxic', 4);
    else if (element === 'ice' && Math.random() < 0.25) this.applyPlayerStatus('freeze', 1.2);
    if (this.vit.hp <= 0) this.die(source);
  }

  private die(source: string): void {
    if (useGameStore.getState().phase !== 'playing') return;
    this.vit.hp = 0;
    this.spawnParticles(this.playerPos.clone().setY(1), '#f43f5e', 32, 6);
    this.spawnRing(this.playerPos.clone(), '#f43f5e', 4.5);
    audio.play('death');
    this.shake = 1.4;
    useGameStore.getState().die(source);
    notify('death', { source });
  }
  private elementColor(element: Element): string {
    const map: Record<string, string> = {
      fire: '#fb923c', ice: '#7dd3fc', lightning: '#fde047', water: '#38bdf8', earth: '#a3a36b',
      wind: '#86efac', light: '#fde68a', dark: '#a78bfa', void: '#e879f9', astral: '#93c5fd', physical: '#e2e8f0',
    };
    return map[element] ?? '#e2e8f0';
  }

  private createEnemy(def: MonsterDef, level: number, x: number, z: number): Enemy {
    const delta = level - def.level;
    const hpScale = Math.pow(1.11, delta);
    const atkScale = Math.pow(1.085, delta);
    const defScale = Math.pow(1.05, delta);
    const rig = buildMonsterRig(def);
    rig.group.position.set(x, this.groundAt(x, z), z);
    this.scene.add(rig.group);

    const bar = new THREE.Group();
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 0.16),
      new THREE.MeshBasicMaterial({ color: 0x0b1220, transparent: true, opacity: 0.78, depthWrite: false }),
    );
    const fillGeo = new THREE.PlaneGeometry(1.3, 0.09);
    fillGeo.translate(0.65, 0, 0);
    const fill = new THREE.Mesh(fillGeo, new THREE.MeshBasicMaterial({ color: TIER_META[def.tier].color, depthWrite: false }));
    fill.position.set(-0.65, 0, 0.01);
    bar.add(bg, fill);
    const label = makeTextSprite(`${def.name} · Lv.${level}`, {
      size: 0.22,
      color: def.boss ? '#fde68a' : def.elite ? '#f0abfc' : '#e2e8f0',
      font: '500',
    });
    label.position.y = 0.27;
    bar.add(label);
    bar.scale.setScalar(def.boss ? 2.3 : def.elite ? 1.4 : 1);
    this.scene.add(bar);

    const enemy: Enemy = {
      id: this.enemySeq++,
      def,
      level,
      group: rig.group,
      rig,
      baseScale: def.size,
      hp: Math.round(def.hp * hpScale),
      maxHp: Math.round(def.hp * hpScale),
      atk: def.atk * atkScale,
      defv: def.def * defScale,
      poise: def.poise,
      maxPoise: def.poise,
      exp: Math.round(def.exp * (1 + Math.max(0, delta) * 0.12)),
      speed: def.speed,
      range: def.range,
      radius: def.size * 0.85 + (def.boss ? 1.4 : 0),
      state: 'idle',
      t: 0,
      cd: this.time + 1.2,
      spawnT: 0,
      flash: 0,
      yaw: 0,
      bar,
      fill,
      boss: !!def.boss,
      ranged: !!def.ranged,
      statuses: [],
      deathT: 0,
      elite: !!def.elite,
    };
    rig.group.scale.setScalar(enemy.baseScale * 0.25);
    this.enemies.push(enemy);
    if (enemy.boss) {
      useGameStore.getState().pushToast({
        text: `${def.name} ตื่นขึ้น!`,
        sub: `World Boss Lv.${level} · ${def.lore}`,
        kind: 'danger',
        tier: def.tier,
      });
      audio.play('boss');
    }
    return enemy;
  }

  private spawnScarBoss(): void {
    if (this.enemies.some((e) => e.boss && e.state !== 'dead')) return;
    const def = MONSTERS.find((m) => m.id === 'ancient_dragon');
    if (!def) return;
    this.createEnemy(def, Math.max(100, this.playerLevel() + 10), ZONES.scar.x, ZONES.scar.z - 6);
  }

  private spawnEnemyInZone(zone: ZoneId): void {
    if (zone === 'centralia') return;
    const defs = ZONES[zone].monsters
      .map((id) => MONSTERS.find((m) => m.id === id))
      .filter((m): m is MonsterDef => !!m && !m.boss);
    if (!defs.length) return;
    let def = pick(defs);
    const normals = defs.filter((d) => !d.elite);
    if (def.elite && normals.length && Math.random() < 0.82) def = pick(normals);
    if (def.elite && Math.random() < 0.6) def = pick(normals.length ? normals : defs);

    let level: number;
    if (def.zone === 'woods' && !def.elite) level = Math.max(1, this.playerLevel() + Math.round(rand(-1, 1)));
    else {
      const offset = def.zone === 'caldera' ? 2 : def.zone === 'mire' ? 4 : 6;
      level = Math.max(def.level, this.playerLevel() + offset);
    }
    let x = 0;
    let z = 0;
    for (let tries = 0; tries < 12; tries++) {
      const a = rand(0, Math.PI * 2);
      const dist = rand(17, 33);
      x = this.playerPos.x + Math.cos(a) * dist;
      z = this.playerPos.z + Math.sin(a) * dist;
      if (Math.hypot(x, z) < 38) continue;
      if (Math.hypot(x, z) > 128) continue;
      if ((this.world?.colliders ?? []).some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 1.5)) continue;
      break;
    }
    this.createEnemy(def, level, x, z);
  }

  private damageEnemy(e: Enemy, dmg: number, crit: boolean, element: Element, _trueDamage = false): void {
    if (e.state === 'dead') return;
    e.hp -= dmg;
    e.flash = 0.2;
    if (e.state === 'idle') e.state = 'chase';
    const y = 1.05 + e.rig.barY * e.baseScale * 0.8;
    this.spawnText(
      new THREE.Vector3(e.group.position.x + rand(-0.2, 0.2), y, e.group.position.z + rand(-0.2, 0.2)),
      `${crit ? '✦ ' : ''}${Math.round(dmg)}`,
      crit ? '#fbbf24' : this.elementColor(element),
      crit,
    );
    if (this.stats && this.stats.lifesteal > 0 && dmg > 0) {
      this.vit.hp = Math.min(this.stats.maxHp, this.vit.hp + (dmg * this.stats.lifesteal) / 100);
    }
    if (e.hp <= 0) this.killEnemy(e);
  }

  private killEnemy(e: Enemy, reward = true): void {
    if (e.state === 'dead') return;
    e.state = 'dead';
    e.deathT = 0;
    e.bar.visible = false;
    this.spawnParticles(e.group.position.clone().setY(1), e.def.accent, e.boss ? 48 : 20, e.boss ? 9 : 5);
    this.spawnRing(new THREE.Vector3(e.group.position.x, 0.1, e.group.position.z), e.def.accent, e.boss ? 7 : 2.8);
    audio.play(e.boss ? 'boss' : 'hit', 1.3);
    if (e.boss) {
      this.shake = 1.3;
      this.bossRespawnAt = this.time + 240;
    }
    if (!reward) return;
    const st = useGameStore.getState();
    st.addKills(1, e.boss);
    if (e.boss) {
      st.pushToast({
        text: `สังหาร ${e.def.name} สำเร็จ`,
        sub: `World Boss Lv.${e.level} · รับ EXP ${e.exp.toLocaleString('en-US')}`,
        kind: 'gold',
        tier: e.def.tier,
      });
      notify('boss-kill', { name: e.def.name });
    }
    this.gainExp(e.exp);
    this.dropLoot(e);
  }

  private gainExp(n: number): void {
    const st = useGameStore.getState();
    const char = st.char;
    if (!char) return;
    const cap = levelCap(char);
    let level = char.level;
    let exp = char.exp + n;
    let points = char.statPoints;
    let leveled = false;
    while (level < cap && exp >= expToNext(level)) {
      exp -= expToNext(level);
      level += 1;
      points += 4;
      leveled = true;
    }
    if (level >= cap) exp = Math.min(exp, Math.max(0, expToNext(level) - 1));
    useGameStore.setState({ char: { ...char, level, exp, statPoints: points } });
    if (leveled) {
      this.refreshStats(true);
      if (this.stats) this.vit = { hp: this.stats.maxHp, mp: this.stats.maxMp, stamina: this.stats.maxStamina };
      this.spawnRing(this.playerPos.clone(), '#fbbf24', 3.6);
      this.spawnParticles(this.playerPos.clone().setY(0.8), '#fde68a', 32, 4);
      this.spawnText(this.playerPos.clone().setY(2.6), 'LEVEL UP', '#fbbf24', true);
      audio.play('levelup');
      useGameStore.getState().pushToast({
        text: `เลเวลอัป! Lv.${level}`,
        sub: `ได้รับ ${points - char.statPoints} แต้มสถานะ`,
        kind: 'gold',
      });
      notify('levelup', { level });
      useGameStore.getState().save();
    }
    this.syncHud();
  }

  private dropLoot(e: Enemy): void {
    const st = useGameStore.getState();
    const char = st.char;
    if (!char) return;
    const luck = char.attributes.luk;
    const chance = e.boss ? 1 : e.elite ? 0.9 : 0.4 + Math.min(0.25, luck * 0.0025);
    if (Math.random() > chance) return;
    const count = e.boss ? 3 : 1;
    for (let i = 0; i < count; i++) {
      const tier = lootTier(e.def.tier, luck + (i > 0 ? -1 : 0));
      const slot = pick(['weapon', 'armor', 'ring', 'relic'] as const);
      const item = generateItem(tier, slot, Math.max(1, e.level));
      const group = new THREE.Group();
      const geo = new THREE.OctahedronGeometry(0.24, 0);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: TIER_META[tier].color }));
      group.add(mesh);
      const glow = glowSprite(TIER_META[tier].color, 1.4, 0.5);
      group.add(glow);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 5), basicGlow(TIER_META[tier].color, 0.2));
      beam.position.y = 1.1;
      group.add(beam);
      group.position.set(
        e.group.position.x + rand(-0.9, 0.9) + i * 0.7,
        0.55,
        e.group.position.z + rand(-0.9, 0.9),
      );
      this.scene.add(group);
      this.pickups.push({ item, mesh: group, t: rand(0, 3) });
    }
  }

  private syncHud(): void {
    const now = performance.now();
    if (now - this.lastHud < 85) return;
    this.lastHud = now;
    const st = useGameStore.getState();
    const char = st.char;
    if (!char || !this.stats) return;
    const actives = char.skills.actives.slice(0, 4);
    const cooldowns = actives.map((s) => Math.max(0, (this.cooldowns[s.id] ?? 0) - this.time));
    let boss: { name: string; tier: Tier; hp: number; max: number; level: number } | null = null;
    let bossDist = Infinity;
    this.enemies.forEach((e) => {
      if (!e.boss || e.state === 'dead') return;
      const d = Math.hypot(e.group.position.x - this.playerPos.x, e.group.position.z - this.playerPos.z);
      if (d < 90 && d < bossDist) {
        bossDist = d;
        boss = { name: e.def.name, tier: e.def.tier, hp: Math.max(0, Math.round(e.hp)), max: e.maxHp, level: e.level };
      }
    });
    st.setHud({
      hp: Math.max(0, Math.ceil(this.vit.hp)),
      maxHp: this.stats.maxHp,
      mp: Math.max(0, Math.ceil(this.vit.mp)),
      maxMp: this.stats.maxMp,
      stamina: Math.max(0, Math.ceil(this.vit.stamina)),
      maxStamina: this.stats.maxStamina,
      level: char.level,
      exp: char.exp,
      expNext: expToNext(char.level),
      zone: this.zone,
      boss,
      cooldowns,
      buffs: this.buffs.map((b) => ({ name: b.name, until: Math.max(0, b.until - this.time), color: b.color })),
      statuses: this.statuses.map((s) => ({ kind: s.kind, until: Math.max(0, s.until - this.time) })),
      godmode: st.godmode,
      vanish: st.vanish,
      fps: this.fps,
      enemies: this.enemies.filter((e) => e.state !== 'dead').length,
    });
  }
  private applyPlayerStatus(kind: StatusKind, dur: number): void {
    const existing = this.statuses.find((s) => s.kind === kind);
    if (existing) existing.until = Math.max(existing.until, this.time + dur);
    else this.statuses.push({ kind, until: this.time + dur, nextTick: this.time + 1 });
  }
  private addFx(obj: THREE.Object3D, ttl: number, update?: Fx['update']): void {
    this.scene.add(obj);
    this.fx.push({ obj, t: 0, ttl, update });
  }
  private spawnText(pos: THREE.Vector3, text: string, color: string, big = false): void {
    const sprite = makeTextSprite(text, { size: big ? 0.62 : 0.42, color, font: big ? '700' : '600' });
    sprite.position.copy(pos);
    this.scene.add(sprite);
    this.popups.push({ sprite, t: 0, ttl: 0.95, rise: big ? 1.5 : 1.05 });
  }

  private spawnParticles(pos: THREE.Vector3, color: string, count: number, speed: number): void {
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = rand(-0.15, 0.15);
      positions[i * 3 + 1] = rand(-0.15, 0.25);
      positions[i * 3 + 2] = rand(-0.15, 0.15);
      const a = rand(0, Math.PI * 2);
      const up = rand(0.4, 1.4);
      velocities[i * 3] = Math.cos(a) * rand(0.4, 1) * speed;
      velocities[i * 3 + 1] = up * speed * 0.6;
      velocities[i * 3 + 2] = Math.sin(a) * rand(0.4, 1) * speed;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color, size: 0.18, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    points.position.copy(pos);
    this.addFx(points, 0.6, (obj, k, dt) => {
      const attr = geo.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < count; i++) {
        arr[i * 3] += velocities[i * 3] * dt;
        arr[i * 3 + 1] += velocities[i * 3 + 1] * dt;
        arr[i * 3 + 2] += velocities[i * 3 + 2] * dt;
        velocities[i * 3 + 1] -= 7 * dt;
      }
      attr.needsUpdate = true;
      mat.opacity = 1 - k;
      obj.scale.setScalar(1 + k * 0.3);
    });
  }

  private spawnRing(pos: THREE.Vector3, color: string, maxR: number): void {
    const geo = new THREE.RingGeometry(0.86, 1, 48);
    geo.rotateX(-Math.PI / 2);
    const mat = basicGlow(color, 0.9);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos.x, Math.max(0.07, pos.y), pos.z);
    this.addFx(mesh, 0.48, (obj, k) => {
      obj.scale.setScalar(0.4 + k * maxR);
      mat.opacity = 0.9 * (1 - k);
    });
  }

  private spawnSlash(color: string, range: number): void {
    const pivot = new THREE.Group();
    pivot.position.set(this.playerPos.x, this.playerPos.y + 0.95, this.playerPos.z);
    pivot.rotation.y = this.playerYaw + Math.PI / 2;
    // each beat of the combo sweeps the blade through a different plane
    const tilts = [0.12, -0.45, -1.15, 0.55];
    const spans = [1.9, 2.3, 1.7, 2.9];
    const step = this.attackCombo % 4;
    pivot.rotation.z = tilts[step];
    this.scene.add(pivot);

    const span = spans[step];
    const base = range / 2.4;
    const segs = 30;
    // tapered ribbon: thin at the tail, fat at the leading edge, lifted in a shallow arc
    const ribbon = (rIn: number, rOut: number) => {
      const pos: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const ang = -span / 2 + span * t;
        const taper = Math.sin(Math.PI * t) ** 0.65;
        const inner = rIn + (rOut - rIn) * 0.62 * taper;
        const lift = Math.sin(Math.PI * t) * 0.16;
        pos.push(Math.cos(ang) * inner, lift, Math.sin(ang) * inner);
        pos.push(Math.cos(ang) * rOut, lift, Math.sin(ang) * rOut);
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      return g;
    };

    const innerMat = basicGlow('#ffffff', 0.95);
    const inner = new THREE.Mesh(ribbon(0.52, 0.98), innerMat);
    const outerMat = basicGlow(color, 0.9);
    const outer = new THREE.Mesh(ribbon(0.86, 1.5), outerMat);
    for (const m of [inner, outer]) {
      m.material.side = THREE.DoubleSide;
      m.material.depthWrite = false;
      m.scale.setScalar(base);
    }
    pivot.add(inner, outer);

    const tip = new THREE.Vector3(
      this.playerPos.x - Math.sin(this.playerYaw) * range * 0.55,
      this.playerPos.y + 0.95,
      this.playerPos.z - Math.cos(this.playerYaw) * range * 0.55,
    );
    this.spawnParticles(tip, color, 10, 3.2);
    this.addFx(pivot, 0.24, (obj, k) => {
      const s = base * (1 + k * 0.4);
      inner.scale.setScalar(s);
      outer.scale.setScalar(s);
      obj.rotation.y += 0.34 * (1 - k);
      innerMat.opacity = 0.95 * (1 - k) ** 0.55;
      outerMat.opacity = 0.9 * (1 - k) ** 1.2;
    });
  }

  /** Every skill family gets its own channelling tell instead of one shared sigil. */
  private spawnCastTelegraph(kind: SkillEffectKind, color: string): void {
    const at = this.playerPos.clone();
    const fx = -Math.sin(this.playerYaw);
    const fz = -Math.cos(this.playerYaw);
    const front = new THREE.Vector3(at.x + fx * 1.5, at.y + 1.15, at.z + fz * 1.5);
    if (kind === 'strike' || kind === 'execute') {
      this.spawnParticles(front, color, 16, 4.4);
      this.spawnParticles(front, '#ffffff', 6, 2.2);
      return;
    }
    if (kind === 'nova') {
      this.spawnMagicCircle(at.clone(), color, 3.4);
      this.spawnRing(at.clone().setY(this.groundAt(at.x, at.z) + 0.06), color, 3.4);
      this.spawnParticles(at.clone().setY(at.y + 0.6), color, 22, 3.2);
      return;
    }
    if (kind === 'beam') {
      const orb = glowSprite(color, 5.2, 0.9);
      orb.position.copy(front);
      this.addFx(orb, 0.42, (obj, k) => {
        obj.scale.setScalar(0.35 + k * 0.9);
        (obj as THREE.Sprite).material.opacity = 0.9 * (1 - k * 0.6);
      });
      this.spawnParticles(front, '#ffffff', 10, 1.6);
      return;
    }
    if (kind === 'dash') {
      const back = new THREE.Vector3(at.x - fx * 1.1, at.y + 0.9, at.z - fz * 1.1);
      this.spawnParticles(back, color, 20, 5.5);
      this.spawnRing(at.clone().setY(this.groundAt(at.x, at.z) + 0.05), color, 1.8);
      return;
    }
    if (kind === 'heal') {
      this.spawnRing(at.clone().setY(this.groundAt(at.x, at.z) + 0.05), '#86efac', 2.6);
      const bloom = glowSprite('#86efac', 4.4, 0.55);
      bloom.position.set(at.x, at.y + 1.1, at.z);
      this.addFx(bloom, 0.6, (obj, k) => {
        obj.scale.setScalar(0.5 + k * 0.7);
        (obj as THREE.Sprite).material.opacity = 0.55 * (1 - k);
      });
      this.spawnParticles(at.clone().setY(at.y + 0.4), '#bbf7d0', 18, 2.6);
      return;
    }
    if (kind === 'drain') {
      this.spawnMagicCircle(at.clone(), color, 2.4);
      this.spawnParticles(front, color, 14, 2.4);
      return;
    }
    // buff + fallback: rune column rising around the caster
    this.spawnMagicCircle(at.clone(), color, 2.2);
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.5, 3.4, 18, 1, true),
      basicGlow(color, 0.22),
    );
    pillar.position.set(at.x, at.y + 1.7, at.z);
    this.addFx(pillar, 0.55, (obj, k) => {
      obj.rotation.y += 0.1;
      obj.scale.setScalar(1 + k * 0.25);
      (obj as THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>).material.opacity = 0.22 * (1 - k);
    });
    this.spawnParticles(at.clone().setY(at.y + 0.3), color, 16, 2.2);
  }

  /** Rune circle under the caster: spins up, flares, collapses. */
  private spawnMagicCircle(at: THREE.Vector3, color: string, radius: number): void {
    const tex = magicCircleTexture();
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(at.x, this.groundAt(at.x, at.z) + 0.08, at.z);
    this.scene.add(disc);
    const light = new THREE.PointLight(color, 30, radius * 3.4, 2);
    light.position.set(at.x, 1.6, at.z);
    this.scene.add(light);
    this.addFx(disc, 0.75, (obj, k) => {
      const s = 0.55 + k * 0.65;
      obj.scale.set(s, s, 1);
      obj.rotation.z -= 0.06 + k * 0.12;
      mat.opacity = 0.9 * (1 - k) ** 0.8;
      light.intensity = 30 * (1 - k) ** 2;
    });
    this.addFx(light, 0.75);
  }

  /** A brief coloured light on the caster so the spell tints the ground. */
  private spawnCastLight(element: Element): void {
    const color = elementColor(element);
    const light = new THREE.PointLight(color, 26, 20, 2);
    light.position.set(this.playerPos.x, this.playerPos.y + 1.7, this.playerPos.z);
    this.scene.add(light);
    this.spawnParticles(new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.2, this.playerPos.z), color, 16, 3.4);
    this.addFx(light, 0.6, (obj, k) => {
      (obj as THREE.PointLight).intensity = 26 * (1 - k) ** 2;
    });
  }

  private spawnBeam(color: string, yaw: number, len: number): void {
    const dir = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const origin = this.playerPos.clone().setY(this.playerPos.y + 1.2);
    const group = new THREE.Group();
    group.position.copy(origin).addScaledVector(dir, len / 2);
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

    // bright white core inside a coloured shell: reads as a real energy beam
    const coreMat = basicGlow('#ffffff', 1);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, len, 8, 1, true), coreMat);
    const shellMat = basicGlow(color, 0.55);
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, len, 12, 1, true), shellMat);
    const haloMat = basicGlow(color, 0.22);
    const halo = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, len, 12, 1, true), haloMat);
    group.add(core, shell, halo);
    const muzzle = glowSprite(color, 3.6, 0.9);
    muzzle.position.y = -len / 2;
    group.add(muzzle);
    this.scene.add(group);

    const light = new THREE.PointLight(color, 60, 24, 2);
    light.position.copy(origin).addScaledVector(dir, 3);
    this.scene.add(light);
    this.spawnParticles(origin.clone().addScaledVector(dir, 1.2), color, 18, 5);
    const tip = origin.clone().addScaledVector(dir, len);
    this.spawnParticles(tip, '#ffffff', 20, 6);
    this.spawnRing(tip.clone().setY(this.groundAt(tip.x, tip.z) + 0.05), color, 2.6);
    this.shake = Math.min(1, this.shake + 0.4);
    this.post?.flash(color, 0.22);

    this.addFx(group, 0.4, (_obj, k) => {
      const w = 1 + k * 1.4;
      shell.scale.set(w, 1, w);
      halo.scale.set(w * 1.3, 1, w * 1.3);
      coreMat.opacity = 1 - k;
      shellMat.opacity = 0.55 * (1 - k);
      haloMat.opacity = 0.22 * (1 - k);
      muzzle.material.opacity = 0.9 * (1 - k);
      light.intensity = 60 * (1 - k) ** 2;
    });
    this.addFx(light, 0.4);
  }

  private spawnMeteor(): void {
    const target = new THREE.Vector3(
      clamp(this.playerPos.x + rand(-17, 17), -128, 128),
      0.15,
      clamp(this.playerPos.z + rand(-17, 17), -128, 128),
    );
    const start = target.clone().add(new THREE.Vector3(rand(-7, 7), 42, rand(-7, 7)));
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), new THREE.MeshBasicMaterial({ color: '#fb923c' }));
    mesh.add(glowSprite('#fb923c', 4, 0.85));
    mesh.position.copy(start);
    this.scene.add(mesh);
    this.meteors.push({ mesh, start, target, t: 0, dur: rand(0.7, 1.05) });
  }

  private impactMeteor(target: THREE.Vector3): void {
    const stats = this.effectiveStats();
    this.spawnRing(target.clone(), '#fb923c', 6);
    this.spawnParticles(target.clone().setY(0.6), '#fb923c', 36, 9);
    this.spawnParticles(target.clone().setY(0.6), '#fde047', 18, 5);
    this.shake = Math.min(1.6, this.shake + 0.75);
    audio.play('meteor');
    this.enemies.forEach((e) => {
      if (e.state === 'dead') return;
      if (Math.hypot(e.group.position.x - target.x, e.group.position.z - target.z) > 5.5) return;
      const result = calcDamage(
        { stats, element: 'fire', crit: stats.crit, critDmg: stats.critDmg },
        { def: e.defv, element: e.def.element },
        2.4,
      );
      this.damageEnemy(e, result.dmg, result.crit, 'fire');
      e.poise -= 90;
      if (e.poise <= 0 && !e.boss) { e.poise = e.maxPoise; e.state = 'stagger'; e.t = 1.1; }
    });
    const pd = Math.hypot(target.x - this.playerPos.x, target.z - this.playerPos.z);
    if (pd < 3.8 && !useGameStore.getState().godmode && useGameStore.getState().phase === 'playing') {
      const dmg = Math.max(1, Math.round(this.vit.hp * 0.06));
      this.vit.hp -= dmg;
      this.spawnText(this.playerPos.clone().setY(2.1), `-${dmg}`, '#fb923c');
      notify('hurt', { amount: dmg });
      if (this.vit.hp <= 0) this.die('ฝนอุกกาบาต');
    }
  }
  healPlayer(): void {
    const stats = this.stats;
    if (!stats) return;
    this.vit.hp = stats.maxHp;
    this.vit.mp = stats.maxMp;
    this.vit.stamina = stats.maxStamina;
    this.statuses = [];
    this.spawnRing(this.playerPos.clone(), '#4ade80', 3.4);
    this.spawnParticles(this.playerPos.clone().setY(0.9), '#bbf7d0', 30, 5);
    this.spawnText(this.playerPos.clone().setY(2.2), 'ฟื้นฟูเต็มกำลัง', '#4ade80', true);
    audio.play('heal');
    this.syncHud();
    notify('heal');
  }

  revivePlayer(): void {
    const st = useGameStore.getState();
    if (st.phase !== 'dead') return;
    st.revive();
    this.refreshStats(true);
    if (this.stats) this.vit = { hp: this.stats.maxHp, mp: this.stats.maxMp, stamina: this.stats.maxStamina };
    this.statuses = [];
    this.buffs = [];
    this.invulnUntil = this.time + 2.5;
    this.spawnRing(this.playerPos.clone(), '#fde68a', 4.6);
    this.spawnParticles(this.playerPos.clone().setY(1), '#fef3c7', 40, 6);
    audio.play('levelup');
    st.addAudit('GOD.REVIVE', 'ชุบชีวิตผู้เล่นกลางสนามรบ');
    this.syncHud();
    notify('revive');
  }

  smitePlayer(): void {
    const st = useGameStore.getState();
    if (st.phase !== 'playing') return;
    const beamMat = basicGlow('#fde68a', 0.85);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 46, 24, 1, true), beamMat);
    beam.position.set(this.playerPos.x, 22, this.playerPos.z);
    this.addFx(beam, 1.2, (obj, k) => {
      beamMat.opacity = 0.9 * (1 - k);
      obj.scale.x = 1 + k * 0.9;
      obj.scale.z = 1 + k * 0.9;
    });
    this.spawnParticles(this.playerPos.clone().setY(0.8), '#fde68a', 48, 10);
    this.spawnRing(this.playerPos.clone(), '#fde68a', 6);
    this.spawnText(this.playerPos.clone().setY(2.4), 'คำพิพากษาแห่งสถาปนิก', '#fde68a', true);
    this.shake = 1.6;
    audio.play('smite');
    this.vit.hp = 0;
    this.die('THE ARCHITECT');
  }

  clearEnemiesAction(): void {
    let n = 0;
    this.enemies.forEach((e) => {
      if (e.state === 'dead') return;
      n += 1;
      this.spawnParticles(e.group.position.clone().setY(1), '#e879f9', 12, 4);
    });
    this.clearEnemies();
    const st = useGameStore.getState();
    st.pushToast({ text: 'กวาดล้างสนามรบ', sub: `กำจัดมอนสเตอร์ ${n} ตัว`, kind: 'danger' });
    st.addAudit('ENEMY.CLEAR', `ลบมอนสเตอร์ทั้งหมด ${n} ตัว`);
    audio.play('magic');
    this.syncHud();
  }

  spawnBoss(level?: number): void {
    const def = MONSTERS.find((m) => m.id === 'ancient_dragon');
    const st = useGameStore.getState();
    if (!def || !st.char) return;
    const lv = clamp(Math.round(level ?? Math.max(100, this.playerLevel() + 10)), 1, 999);
    const dir = new THREE.Vector3(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    const pos = this.playerPos.clone().addScaledVector(dir, 11);
    this.createEnemy(def, lv, pos.x, pos.z);
    st.addAudit('MONSTER.SPAWN', `เรียก ${def.name} Lv.${lv} ที่ (${Math.round(pos.x)}, ${Math.round(pos.z)})`);
    this.syncHud();
  }

  spawnMonsterAt(id: string, level?: number): void {
    const def = MONSTERS.find((m) => m.id === id);
    if (!def) return;
    const lv = clamp(Math.round(level ?? this.playerLevel()), 1, 999);
    this.createEnemy(def, lv, this.playerPos.x + rand(-5, 5), this.playerPos.z + rand(-5, 5));
    this.syncHud();
  }

  spawnHorde(count = 6): void {
    const st = useGameStore.getState();
    if (!st.char) return;
    const n = clamp(Math.round(count), 1, 40);
    const zoneId: ZoneId = this.zone === 'centralia' ? 'woods' : this.zone;
    const defs = ZONES[zoneId].monsters
      .map((id) => MONSTERS.find((m) => m.id === id))
      .filter((m): m is MonsterDef => !!m && !m.boss);
    if (!defs.length) return;
    const lv = Math.max(1, this.playerLevel() + 2);
    for (let i = 0; i < n; i += 1) {
      const def = pick(defs);
      const a = rand(0, Math.PI * 2);
      const d = rand(6, 12);
      this.createEnemy(def, lv, this.playerPos.x + Math.cos(a) * d, this.playerPos.z + Math.sin(a) * d);
    }
    st.addAudit('MONSTER.HORDE', `เรียกฝูงมอนสเตอร์ ${n} ตัวที่ ${zoneId} Lv.${lv}`);
    this.syncHud();
  }

  teleport(zone: ZoneId): void {
    const zn = ZONES[zone];
    let x = zn.x;
    let z = zn.z;
    if (zone === 'centralia') {
      x = 0;
      z = 14;
    } else {
      const a = Math.atan2(-zn.z, -zn.x);
      x = zn.x + Math.cos(a) * zn.radius * 0.55;
      z = zn.z + Math.sin(a) * zn.radius * 0.55;
    }
    this.playerPos.set(x, this.groundAt(x, z), z);
    this.playerYaw = zone === 'centralia' ? Math.PI : Math.atan2(x, z);
    this.zone = zone;
    this.lastZone = '';
    this.snapCamera();
    this.spawnRing(this.playerPos.clone(), zn.accent, 5);
    this.spawnParticles(this.playerPos.clone().setY(1), zn.accent, 32, 6);
    const st = useGameStore.getState();
    st.pushToast({ text: `เคลื่อนย้ายไป ${zn.name}`, sub: zn.en, kind: 'info' });
    st.addAudit('TP', `เคลื่อนย้ายไป ${zn.name} (${zone})`);
    audio.play('magic');
    notify('teleport', { zone });
    this.syncHud();
  }

  setLevel(level: number): void {
    const st = useGameStore.getState();
    const char = st.char;
    if (!char) return;
    const lv = clamp(Math.round(level), 1, 999);
    useGameStore.setState({ char: { ...char, level: lv, exp: 0 } });
    st.setHud({ level: lv, exp: 0, expNext: expToNext(lv) });
    this.refreshStats(true);
    st.pushToast({ text: `ตั้งเลเวลเป็น ${lv}`, sub: `เพดานปกติ Lv.${levelCap(char)} · God Mode ตั้งได้ถึง 999`, kind: 'gold' });
    st.addAudit('STAT.LEVEL', `ตั้งเลเวล ${char.level} → ${lv}`);
    this.syncHud();
  }

  setAttributes(attrs: Record<string, number>): void {
    const st = useGameStore.getState();
    const char = st.char;
    if (!char) return;
    const next = { ...char.attributes };
    (Object.keys(next) as (keyof typeof next)[]).forEach((key) => {
      const v = attrs[key];
      if (typeof v === 'number' && Number.isFinite(v)) next[key] = clamp(Math.round(v), 1, 999999);
    });
    useGameStore.setState({ char: { ...char, attributes: next } });
    this.refreshStats(false);
    st.pushToast({ text: 'แก้ไขค่าสถานะแล้ว', kind: 'info' });
    st.addAudit('STAT.OVERWRITE', `STR ${next.str} · AGI ${next.agi} · INT ${next.int} · VIT ${next.vit} · WIS ${next.wis} · LUK ${next.luk}`);
    this.syncHud();
  }

  setGodmode(v: boolean): void { useGameStore.getState().setGodmode(v); }
  setVanish(v: boolean): void { useGameStore.getState().setVanish(v); }

  triggerEvent(kind: WorldEventKind): void {
    const dur = kind === 'blood_moon' ? 90 : kind === 'meteor' ? 16 : kind === 'drought' ? 60 : 0;
    this.eventUntil = dur > 0 ? this.time + dur : 0;
    this.meteorTimer = 0.2;
    const st = useGameStore.getState();
    st.setWorld({ event: kind, eventUntil: dur > 0 ? Date.now() + dur * 1000 : 0 });
    if (kind === 'blood_moon') {
      st.pushToast({ text: 'คืนจันทร์โลหิต', sub: 'มอนสเตอร์แข็งแกร่งขึ้น · 90 วินาที', kind: 'danger' });
      audio.play('boss');
    } else if (kind === 'meteor') {
      st.pushToast({ text: 'ฝนอุกกาบาต', sub: 'หลบวงแหวนสีส้ม · 16 วินาที', kind: 'danger' });
      audio.play('meteor');
    } else if (kind === 'drought') {
      st.pushToast({ text: 'ภัยแล้งจัด', sub: 'พื้นดินแตกร้อนระอุ · 60 วินาที', kind: 'danger' });
      audio.play('smite');
    } else {
      st.pushToast({ text: 'เหตุการณ์โลกจบลง', sub: 'Aetheria กลับสู่สภาวะปกติ', kind: 'info' });
    }
    st.addAudit('WORLD.EVENT', `ตั้งเหตุการณ์โลก: ${kind}${dur > 0 ? ` (${dur} วิ)` : ''}`);
    notify('world-event', { event: kind });
  }
}
