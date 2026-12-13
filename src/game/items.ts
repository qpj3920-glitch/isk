import { TIER_META, TIER_ORDER, tierRank } from './data';
import type { Element, Item, Slot, Tier } from './types';

let uidCounter = 0;
export const uid = (): string => `${Date.now().toString(36)}-${(uidCounter++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const TIER_SUFFIX: Record<Tier, string> = {
  F: 'ขึ้นสนิม', E: 'หยาบ', D: 'นักล่า', C: 'เวทมนตร์', B: 'ศักดิ์สิทธิ์',
  A: 'ตำนาน', S: 'เทพ', SR: 'ดวงดาว', SSR: 'ชะตากรรม', EX: 'เหนือมิติ',
};

const STEMS: Record<Slot, string[]> = {
  weapon: ['ดาบยาว', 'ดาบใหญ่', 'ดาบโค้ง', 'คทาเวท', 'ไม้เท้าดารา', 'มีดสั้น', 'กริชเงา', 'สนับมือเหล็ก', 'เคียวสังหาร'],
  armor: ['เสื้อเกราะ', 'ชุดคลุมนักเวท', 'เกราะหนัง', 'ชุดนักรบ', 'เกราะเกล็ดมังกร'],
  ring: ['แหวน', 'แหวนตรา', 'วงแหวนชะตา'],
  relic: ['อาร์ติแฟกต์', 'เรลิกโบราณ', 'ศิลาชะตา', 'ผลึกดวงดาว'],
};

const ELEMENT_POOL: Element[] = ['fire', 'ice', 'lightning', 'water', 'wind', 'earth', 'light', 'dark', 'void', 'astral'];
export const ELEMENT_LABEL: Record<Element, string> = {
  physical: 'กายภาพ', fire: 'ไฟ', ice: 'น้ำแข็ง', lightning: 'สายฟ้า', water: 'น้ำ',
  earth: 'ดิน', wind: 'ลม', light: 'แสง', dark: 'ความมืด', void: 'มิติ', astral: 'ดวงดาว',
};

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
const rand = (min: number, max: number): number => min + Math.random() * (max - min);

export const SLOT_LABEL: Record<Slot, string> = {
  weapon: 'อาวุธ', armor: 'เกราะ', ring: 'แหวน', relic: 'อาร์ติแฟกต์',
};

export function itemScore(item: Item | undefined | null): number {
  if (!item) return 0;
  const s = item.stats;
  return Math.round(
    (s.atk ?? 0) * 1.6 + (s.matk ?? 0) * 1.6 + (s.def ?? 0) * 1.3 + (s.mdef ?? 0) * 1.1 +
    (s.hp ?? 0) * 0.25 + (s.mp ?? 0) * 0.15 + (s.critRate ?? 0) * 4 + (s.critDmg ?? 0) * 0.7 +
    (s.lifesteal ?? 0) * 2.5 + (s.moveSpeed ?? 0) * 1.2,
  );
}

export function generateItem(tier: Tier, slot: Slot, level: number, forceElement?: Element): Item {
  const mult = TIER_META[tier].mult;
  const lv = Math.max(1, level);
  const stats: Item['stats'] = {};
  let element: Element | undefined;

  if (slot === 'weapon') {
    const power = (12 + lv * 2.35) * mult * rand(0.92, 1.12);
    const isMagic = Math.random() < 0.4;
    if (isMagic) stats.matk = Math.round(power);
    else stats.atk = Math.round(power);
    stats.critRate = Math.round(rand(1, 4) * mult * 10) / 10;
    element = forceElement ?? (Math.random() < 0.7 ? 'physical' : pick(ELEMENT_POOL));
  } else if (slot === 'armor') {
    stats.def = Math.round((5 + lv * 1.65) * mult * rand(0.92, 1.1));
    stats.mdef = Math.round((3 + lv * 0.9) * mult * rand(0.9, 1.1));
    stats.hp = Math.round((28 + lv * 8) * mult * rand(0.9, 1.1));
    if (Math.random() < 0.25) stats.mp = Math.round((8 + lv * 2) * mult);
  } else if (slot === 'ring') {
    stats.critRate = Math.round((2 + lv * 0.07) * mult * 10) / 10;
    stats.critDmg = Math.round((10 + lv * 0.65) * mult);
    if (Math.random() < 0.5) stats.lifesteal = Math.round(rand(1, 3) * mult * 10) / 10;
    else stats.moveSpeed = Math.round(rand(1, 4) * mult * 10) / 10;
    if (Math.random() < 0.2) stats.mp = Math.round((10 + lv * 2) * mult);
  } else {
    const roll = Math.random();
    if (roll < 0.35) {
      stats.atk = Math.round((7 + lv * 1.5) * mult);
      stats.matk = Math.round((7 + lv * 1.5) * mult);
    } else if (roll < 0.7) {
      stats.hp = Math.round((35 + lv * 9) * mult);
      stats.def = Math.round((3 + lv * 1.1) * mult);
    } else {
      stats.critRate = Math.round((2 + lv * 0.05) * mult * 10) / 10;
      stats.critDmg = Math.round((8 + lv * 0.5) * mult);
    }
    if (Math.random() < 0.4) stats.mp = Math.round((12 + lv * 2.5) * mult);
    if (Math.random() < 0.35) element = forceElement ?? pick(ELEMENT_POOL);
  }

  const name = `${pick(STEMS[slot])}${TIER_SUFFIX[tier]}`;
  return {
    uid: uid(),
    name,
    slot,
    tier,
    desc: `ของที่ถูกหล่อหลอมด้วยพลังระดับ ${tier} — ระดับไอเทม ${lv}`,
    stats,
    element,
  };
}

export function makeStartingGear(school: string, tier: Tier) {
  const map: Record<string, string[]> = {
    sword: ['ดาบยาวฝึกหัด'], magic: ['ไม้เท้าฝึกหัด'], dagger: ['มีดสั้นฝึกหัด'],
    axe: ['ขวานฝึกหัด'], holy: ['คทาศักดิ์สิทธิ์'], blood: ['ดาบโลหิตฝึกหัด'],
    void: ['คทามิติฝึกหัด'], fist: ['สนับมือฝึกหัด'],
  };
  const weapon: Item = {
    uid: uid(), name: `${map[school]?.[0] ?? 'อาวุธฝึกหัด'}`, slot: 'weapon', tier,
    desc: 'อาวุธคู่กายที่ได้รับตอนถือกำเนิด',
    stats: { atk: school === 'magic' || school === 'void' || school === 'holy' ? 8 : 12, matk: school === 'magic' || school === 'void' || school === 'holy' ? 12 : 0 },
    element: school === 'magic' ? 'fire' : school === 'void' ? 'void' : school === 'holy' ? 'light' : school === 'blood' || school === 'dagger' ? 'dark' : 'physical',
  };
  const armor: Item = {
    uid: uid(), name: 'เสื้อผ้านักเดินทาง', slot: 'armor', tier: 'F',
    desc: 'ผ้าที่ผ่านฝนและโคลนมาไม่รู้กี่ครั้ง',
    stats: { def: 5, mdef: 3, hp: 30 },
  };
  return { weapon, armor };
}

export function makeCustomItem(name: string, slot: Slot, tier: Tier, value: number, element?: Element): Item {
  const stats: Item['stats'] = {};
  if (slot === 'weapon') {
    stats.atk = value;
    stats.matk = value;
    stats.critRate = 10;
    stats.critDmg = 50;
  } else if (slot === 'armor') {
    stats.def = value;
    stats.mdef = value;
    stats.hp = value * 8;
  } else if (slot === 'ring') {
    stats.critRate = Math.min(100, value / 20);
    stats.critDmg = value;
    stats.lifesteal = 5;
  } else {
    stats.atk = Math.round(value * 0.6);
    stats.matk = Math.round(value * 0.6);
    stats.hp = value * 3;
    stats.critDmg = Math.round(value * 0.4);
  }
  return {
    uid: uid(),
    name,
    slot,
    tier,
    stats,
    element,
    custom: true,
    desc: 'ไอเทมที่ถูกสร้างขึ้นโดยตรงจาก ARCHITECT — เกินกฎของโลกใบนี้',
  };
}

export function lootTier(baseTier: Tier, luck = 0): Tier {
  let rank = tierRank(baseTier);
  const roll = Math.random() + luck * 0.002;
  if (roll > 0.985) rank += 3;
  else if (roll > 0.9) rank += 2;
  else if (roll > 0.66) rank += 1;
  else if (roll < 0.16) rank -= 1;
  rank = Math.max(0, Math.min(TIER_ORDER.length - 1, rank));
  return TIER_ORDER[rank];
}

export const tierColor = (tier: Tier): string => TIER_META[tier].color;
