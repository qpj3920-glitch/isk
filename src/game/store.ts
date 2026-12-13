import { create } from 'zustand';
import { SKILLS } from './data';
import { deriveStats, expToNext, karmaGain, levelCap } from './stats';
import { makeStartingGear, itemScore } from './items';
import type {
  AuditEntry, BossHud, Character, Equipped, HudState, Item, RiggedFate, Slot, Toast, WorldEventKind, ZoneId,
} from './types';
import type { FateRoll } from './gacha';
import { buildCharacter } from './gacha';
import { useMemo } from 'react';

export type Phase = 'title' | 'gacha' | 'playing' | 'dead';

export interface DeathInfo {
  killer: string;
  karma: number;
  level: number;
}

interface SaveData {
  v: 1;
  name: string;
  char: Character | null;
  inventory: Item[];
  equipped: Equipped;
  karma: number;
  bossKills: number;
  totalKills: number;
  lives: number;
  audit: AuditEntry[];
}

const SAVE_KEY = 'aetheria.save.v1';

const defaultHud: HudState = {
  hp: 1, maxHp: 1, mp: 0, maxMp: 1, stamina: 100, maxStamina: 100,
  level: 1, exp: 0, expNext: 100, zone: 'centralia', boss: null,
  cooldowns: [], buffs: [], statuses: [], godmode: false, vanish: false, fps: 60, enemies: 0,
};

function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    if (data.v !== 1 || !data.char) return null;
    return data;
  } catch {
    return null;
  }
}

const initialSave = loadSave();

let toastSeq = 1;
let auditSeq = 1;
const toastTimers = new Map<number, ReturnType<typeof setTimeout>>();

interface GameStore {
  phase: Phase;
  hasSave: boolean;
  playerName: string;
  char: Character | null;
  inventory: Item[];
  equipped: Equipped;
  karma: number;
  bossKills: number;
  totalKills: number;
  lives: number;
  rigid: RiggedFate | null;
  rateUp: number;
  lastRoll: FateRoll | null;
  rollSeq: number;
  godmode: boolean;
  vanish: boolean;
  hud: HudState;
  world: { zone: ZoneId; event: WorldEventKind; eventUntil: number; boss: BossHud | null };
  toasts: Toast[];
  audit: AuditEntry[];
  death: DeathInfo | null;
  sfx: boolean;
  startedAt: number;
  setPhase: (p: Phase) => void;
  setPlayerName: (n: string) => void;
  setLastRoll: (r: FateRoll | null) => void;
  beginRoll: () => void;
  finishGacha: (roll: FateRoll) => void;
  continueSave: () => void;
  die: (killer: string) => void;
  revive: () => void;
  newGame: () => void;
  pushToast: (t: Omit<Toast, 'id' | 'ttl'>) => void;
  dismissToast: (id: number) => void;
  addAudit: (command: string, detail: string) => void;
  setRigged: (r: RiggedFate | null) => void;
  setRateUp: (n: number) => void;
  setHud: (h: Partial<HudState>) => void;
  setWorld: (w: Partial<GameStore['world']>) => void;
  addItem: (item: Item, silent?: boolean) => void;
  equip: (item: Item) => void;
  unequip: (slot: Slot) => void;
  addStat: (key: keyof Character['attributes']) => void;
  addSkill: (skillId: string) => void;
  limitBreak: () => boolean;
  addKills: (n: number, boss?: boolean) => void;
  grantKarma: (n: number) => void;
  setGodmode: (b: boolean) => void;
  setVanish: (b: boolean) => void;
  toggleSfx: () => void;
  save: () => void;
  resetSave: () => void;
  setSfx: (b: boolean) => void;
}

export const useGameStore = create<GameStore>((set, get) => ({
  phase: 'title',
  hasSave: !!initialSave,
  playerName: initialSave?.name ?? 'คาเอโตะ',
  char: initialSave?.char ?? null,
  inventory: initialSave?.inventory ?? [],
  equipped: initialSave?.equipped ?? {},
  karma: initialSave?.karma ?? 0,
  bossKills: initialSave?.bossKills ?? 0,
  totalKills: initialSave?.totalKills ?? 0,
  lives: initialSave?.lives ?? 0,
  rigid: null,
  rateUp: 1,
  lastRoll: null,
  rollSeq: 0,
  godmode: false,
  vanish: false,
  hud: { ...defaultHud },
  world: { zone: 'centralia', event: 'none', eventUntil: 0, boss: null },
  toasts: [],
  audit: initialSave?.audit?.slice(-80) ?? [],
  death: null,
  sfx: true,
  startedAt: Date.now(),

  setPhase: (phase) => set({ phase }),
  setPlayerName: (playerName) => { set({ playerName }); get().save(); },
  setLastRoll: (lastRoll) => set({ lastRoll }),
  beginRoll: () => set((s) => ({ phase: 'gacha', rollSeq: s.rollSeq + 1 })),

  finishGacha: (roll) => {
    const name = get().playerName;
    const newChar = buildCharacter(name, roll);
    const gear = makeStartingGear(newChar.klass.school, 'F');
    const inventory = [...get().inventory];
    inventory.push(gear.weapon, gear.armor);
    const equipped: Equipped = { ...get().equipped };
    (['weapon', 'armor', 'ring', 'relic'] as Slot[]).forEach((slot) => {
      const best = inventory.filter((i) => i.slot === slot).sort((a, b) => itemScore(b) - itemScore(a))[0];
      if (best) equipped[slot] = best;
    });
    const stats = deriveStats(newChar, equipped);
    const karma = get().karma;
    set((s) => ({
      char: newChar,
      inventory,
      equipped,
      phase: 'playing',
      hasSave: true,
      lives: s.lives + 1,
      death: null,
      rigid: null,
      lastRoll: roll,
      startedAt: Date.now(),
      hud: {
        ...s.hud,
        hp: stats.maxHp,
        maxHp: stats.maxHp,
        mp: stats.maxMp,
        maxMp: stats.maxMp,
        stamina: stats.maxStamina,
        maxStamina: stats.maxStamina,
        level: newChar.level,
        exp: 0,
        expNext: expToNext(newChar.level),
        boss: null,
        cooldowns: [],
        statuses: [],
        buffs: [],
      },
      world: { ...s.world, zone: 'centralia', event: 'none', eventUntil: 0, boss: null },
    }));
    get().pushToast({
      text: `จุติใหม่สำเร็จ — ${newChar.race.name}`,
      sub: `ระดับ ${newChar.tier} · ${newChar.klass.name}`,
      kind: 'gold',
      tier: newChar.tier,
    });
    get().addAudit('REINCARNATE', `${name} เกิดใหม่เป็น ${newChar.race.name} [${newChar.tier}] · ${newChar.klass.name} (กรรม ${karma})`);
    get().save();
  },

  continueSave: () => {
    const { char, equipped } = get();
    if (!char) return;
    const stats = deriveStats(char, equipped);
    set((s) => ({
      phase: 'playing',
      startedAt: Date.now(),
      hud: {
        ...s.hud,
        maxHp: stats.maxHp,
        hp: stats.maxHp,
        maxMp: stats.maxMp,
        mp: stats.maxMp,
        maxStamina: stats.maxStamina,
        stamina: stats.maxStamina,
        level: char.level,
        exp: char.exp,
        expNext: expToNext(char.level),
      },
    }));
    get().pushToast({ text: 'ยินดีต้อนรับกลับสู่ Aetheria', sub: `${char.race.name} · Lv.${char.level}`, kind: 'info' });
  },

  die: (killer) => {
    const { char } = get();
    if (!char || get().phase !== 'playing') return;
    const gain = karmaGain(char);
    set({
      phase: 'dead',
      death: { killer, karma: gain, level: char.level },
      hud: { ...get().hud, hp: 0 },
    });
    get().addAudit('DEATH', `ชีวิตที่ ${get().lives} สิ้นสุดลงด้วยมือของ ${killer} · ได้รับกรรม ${gain}`);
    get().save();
  },

  revive: () => {
    const { char, equipped } = get();
    if (!char) return;
    const stats = deriveStats(char, equipped);
    set({
      phase: 'playing',
      death: null,
      hud: { ...get().hud, hp: stats.maxHp, mp: stats.maxMp, stamina: stats.maxStamina },
    });
  },

  newGame: () => {
    try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
    set({
      phase: 'title',
      hasSave: false,
      char: null,
      inventory: [],
      equipped: {},
      karma: 0,
      bossKills: 0,
      totalKills: 0,
      lives: 0,
      rigid: null,
      rateUp: 1,
      lastRoll: null,
      death: null,
      hud: { ...defaultHud },
      world: { zone: 'centralia', event: 'none', eventUntil: 0, boss: null },
      audit: [],
    });
    get().pushToast({ text: 'ล้างบันทึกวิญญาณแล้ว', sub: 'เริ่มต้นใหม่จากความว่างเปล่า', kind: 'danger' });
  },

  pushToast: (t) => {
    const id = toastSeq++;
    const toast: Toast = { ...t, id, ttl: 4200 };
    set((s) => ({ toasts: [...s.toasts.slice(-3), toast] }));
    const timer = setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) }));
      toastTimers.delete(id);
    }, toast.ttl);
    toastTimers.set(id, timer);
  },
  dismissToast: (id) => {
    const timer = toastTimers.get(id);
    if (timer) clearTimeout(timer);
    toastTimers.delete(id);
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },

  addAudit: (command, detail) => {
    const entry: AuditEntry = { id: auditSeq++, time: Date.now(), command, detail };
    set((s) => ({ audit: [...s.audit.slice(-99), entry] }));
  },

  setRigged: (rigid) => {
    set({ rigid });
    if (rigid) get().addAudit('FATE.LOCK', `ล็อกชะตาครั้งต่อไป: ระดับ ${rigid.tier}${rigid.raceId ? ` · เผ่า ${rigid.raceId}` : ''}${rigid.classId ? ` · อาชีพ ${rigid.classId}` : ''}`);
    else get().addAudit('FATE.UNLOCK', 'ปลดล็อกชะตากรรม');
  },
  setRateUp: (rateUp) => {
    set({ rateUp });
    get().addAudit('FATE.RATEUP', `ตั้งตัวคูณอัตรา SSR/EX เป็น x${rateUp}`);
  },

  setHud: (h) => set((s) => ({ hud: { ...s.hud, ...h } })),
  setWorld: (w) => set((s) => ({ world: { ...s.world, ...w } })),

  addItem: (item, silent) => {
    set((s) => ({ inventory: [...s.inventory, item] }));
    if (!silent) {
      get().pushToast({ text: `ได้รับ ${item.name}`, sub: `${item.tier} · ${item.slot}`, kind: 'gold', tier: item.tier });
    }
    get().save();
  },

  equip: (item) => {
    const equipped = { ...get().equipped, [item.slot]: item };
    set({ equipped });
    get().addAudit('EQUIP', `สวมใส่ ${item.name} [${item.tier}]`);
    get().save();
  },
  unequip: (slot) => {
    const equipped = { ...get().equipped };
    delete equipped[slot];
    set({ equipped });
    get().save();
  },

  addStat: (key) => {
    const char = get().char;
    if (!char || char.statPoints <= 0) return;
    const updated: Character = {
      ...char,
      statPoints: char.statPoints - 1,
      attributes: { ...char.attributes, [key]: char.attributes[key] + 1 },
    };
    set({ char: updated });
    get().save();
  },

  addSkill: (skillId: string) => {
    const char = get().char;
    const def = SKILLS.find((s) => s.id === skillId);
    if (!char || !def) return;
    if (char.skills.actives.some((s) => s.id === def.id)) {
      get().pushToast({ text: 'มีสกิลนี้อยู่แล้ว', kind: 'info' });
      return;
    }
    const actives = [...char.skills.actives, def].slice(0, 4);
    set({ char: { ...char, skills: { ...char.skills, actives } } });
    get().addAudit('SOUL.GRANT', `มอบสกิลต้องห้าม: ${def.name} [${def.tier}]`);
    get().pushToast({ text: `ได้รับสกิล ${def.name}`, sub: `${def.tier} · ${def.desc}`, kind: 'gold', tier: def.tier });
    get().save();
  },

  limitBreak: () => {
    const char = get().char;
    if (!char) return false;
    if (get().bossKills <= 0) return false;
    if (char.level < levelCap(char)) return false;
    const cap = levelCap(char);
    const next = {
      ...char,
      level: 1,
      exp: 0,
      limitBreak: char.limitBreak + 1,
      statPoints: char.statPoints + 10,
      attributes: {
        str: Math.round(char.attributes.str * 1.15),
        agi: Math.round(char.attributes.agi * 1.15),
        int: Math.round(char.attributes.int * 1.15),
        vit: Math.round(char.attributes.vit * 1.15),
        wis: Math.round(char.attributes.wis * 1.15),
        luk: Math.round(char.attributes.luk * 1.15),
      },
    };
    set({ char: next, bossKills: get().bossKills - 1, hud: { ...get().hud, level: 1, exp: 0, expNext: expToNext(1) } });
    get().addAudit('SOUL.LIMITBREAK', `ข้ามขีดจำกัดครั้งที่ ${next.limitBreak} — เพดานเลเวล ${cap + 25}`);
    get().pushToast({ text: 'ข้ามขีดจำกัดสำเร็จ', sub: `เพดานเลเวลใหม่ ${cap + 25} · ปลดล็อกศักยภาพ`, kind: 'gold' });
    return true;
  },

  addKills: (n, boss) => {
    set((s) => ({
      totalKills: s.totalKills + n,
      bossKills: s.bossKills + (boss ? 1 : 0),
    }));
  },

  grantKarma: (n) => set((s) => ({ karma: s.karma + n })),

  setGodmode: (godmode) => {
    set({ godmode, hud: { ...get().hud, godmode } });
    get().addAudit('GOD.MODE', godmode ? 'เปิดโหมดพระเจ้า — อมตะ · มานาไม่จำกัด' : 'ปิดโหมดพระเจ้า');
  },
  setVanish: (vanish) => {
    set({ vanish, hud: { ...get().hud, vanish } });
    get().addAudit('GOD.VANISH', vanish ? 'มอนสเตอร์ไม่สนใจผู้เล่น' : 'มอนสเตอร์มองเห็นผู้เล่นอีกครั้ง');
  },

  toggleSfx: () => { set({ sfx: !get().sfx }); get().save(); },
  setSfx: (sfx) => { set({ sfx }); get().save(); },

  save: () => {
    const s = get();
    if (!s.char) return;
    const data: SaveData = {
      v: 1,
      name: s.playerName,
      char: s.char,
      inventory: s.inventory,
      equipped: s.equipped,
      karma: s.karma,
      bossKills: s.bossKills,
      totalKills: s.totalKills,
      lives: s.lives,
      audit: s.audit.slice(-80),
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      set({ hasSave: true });
    } catch { /* ignore */ }
  },

  resetSave: () => {
    try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
    set({ hasSave: false, char: null, inventory: [], equipped: {}, karma: 0, phase: 'title', audit: [], bossKills: 0, totalKills: 0, lives: 0, lastRoll: null });
    get().pushToast({ text: 'ลบข้อมูลวิญญาณแล้ว', kind: 'danger' });
  },
}));

export const useDerived = () => {
  const char = useGameStore((s) => s.char);
  const equipped = useGameStore((s) => s.equipped);
  return useMemo(() => (char ? deriveStats(char, equipped) : null), [char, equipped]);
};

export const getDerived = () => {
  const { char, equipped } = useGameStore.getState();
  return char ? deriveStats(char, equipped) : null;
};
