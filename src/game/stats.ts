import { elementMultiplier, TIER_META } from './data';
import type { Attributes, Character, DerivedStats, Element, Equipped, Item, PassiveMods, Tier } from './types';

export const BASE_ATTRIBUTES: Attributes = { str: 10, agi: 10, int: 10, vit: 10, wis: 10, luk: 10 };

export const ATTR_META: { key: keyof Attributes; name: string; en: string; color: string; desc: string }[] = [
  { key: 'str', name: 'พละกำลัง', en: 'STR', color: '#f87171', desc: 'พลังโจมตีกายภาพ น้ำหนักที่แบกได้ แรงกระแทก' },
  { key: 'agi', name: 'ความคล่องแคล่ว', en: 'AGI', color: '#4ade80', desc: 'ความเร็วโจมตี เคลื่อนที่ หลบหลีก และคูลดาวน์พุ่งหลบ' },
  { key: 'int', name: 'สติปัญญา', en: 'INT', color: '#60a5fa', desc: 'พลังโจมตีเวท มานาสูงสุด และความเร็วร่ายเวท' },
  { key: 'vit', name: 'ความทนทาน', en: 'VIT', color: '#fbbf24', desc: 'พลังชีวิตสูงสุด พลังป้องกันกายภาพ และฟื้นฟู HP' },
  { key: 'wis', name: 'จิตวิญญาณ', en: 'WIS', color: '#a78bfa', desc: 'พลังป้องกันเวท ฟื้นฟูมานา และต้านทานสถานะ' },
  { key: 'luk', name: 'โชคชะตา', en: 'LUK', color: '#f472b6', desc: 'อัตราคริติคอล แรงคริติคอล และโชคในการดรอป' },
];

export const levelCap = (char: Character): number =>
  Math.min(999, (Number.isFinite(TIER_META[char.tier].cap) ? TIER_META[char.tier].cap : 999) + char.limitBreak * 25);

export const expToNext = (level: number): number => Math.floor(55 + level * 38 + Math.pow(level, 1.55) * 9);

export const sumItemStats = (equipped: Equipped) => {
  const sum = {
    atk: 0, matk: 0, def: 0, mdef: 0, hp: 0, mp: 0,
    critRate: 0, critDmg: 0, lifesteal: 0, moveSpeed: 0,
  };
  (Object.values(equipped) as (Item | undefined)[]).forEach((item) => {
    if (!item) return;
    sum.atk += item.stats.atk ?? 0;
    sum.matk += item.stats.matk ?? 0;
    sum.def += item.stats.def ?? 0;
    sum.mdef += item.stats.mdef ?? 0;
    sum.hp += item.stats.hp ?? 0;
    sum.mp += item.stats.mp ?? 0;
    sum.critRate += item.stats.critRate ?? 0;
    sum.critDmg += item.stats.critDmg ?? 0;
    sum.lifesteal += item.stats.lifesteal ?? 0;
    sum.moveSpeed += item.stats.moveSpeed ?? 0;
  });
  return sum;
};

const schoolElement: Record<string, Element> = {
  sword: 'physical', magic: 'fire', dagger: 'dark', axe: 'earth',
  holy: 'light', blood: 'dark', void: 'void', fist: 'physical',
};

export function deriveStats(char: Character, equipped: Equipped): DerivedStats {
  const item = sumItemStats(equipped);
  const passives = [
    char.talent.passive,
    ...char.skills.passives.map((p) => p.passive ?? {}),
  ];
  const pct = (key: keyof PassiveMods) =>
    passives.reduce((s, p) => s + ((p as Record<string, number | undefined>)[key] ?? 0), 0);

  const atkPct = pct('atkPct');
  const matkPct = pct('matkPct');
  const defPct = pct('defPct');
  const hpPct = pct('hpPct');
  const a = char.attributes;
  const lv = char.level;

  const baseHp = 100 + lv * 25 + a.vit * 18 + a.str * 4 + item.hp;
  const maxHp = Math.round(baseHp * (1 + hpPct / 100));
  const maxMp = Math.round(50 + lv * 12 + a.int * 15 + a.wis * 8 + item.mp);
  const maxStamina = Math.round(100 + a.vit * 2 + a.agi * 2);
  const patk = (item.atk + a.str * 2.5 + a.agi * 0.8) * (1 + atkPct / 100);
  const matk = (item.matk + a.int * 2.8 + a.wis * 0.6) * (1 + matkPct / 100);
  const pdef = (item.def + a.vit * 1.8 + a.str * 0.5) * (1 + defPct / 100);
  const mdef = (item.mdef + a.wis * 2.0 + a.int * 0.5) * (1 + defPct / 100);
  const crit = Math.min(100, 5 + a.agi * 0.15 + a.luk * 0.25 + item.critRate + pct('critRate'));
  const critDmg = 150 + a.str * 0.3 + a.luk * 0.4 + item.critDmg + pct('critDmg');
  const moveSpeed = 6.4 * (1 + (pct('moveSpeedPct') + item.moveSpeed) / 100);
  const weaponElement = equipped.weapon?.element;
  const element: Element = weaponElement ?? schoolElement[char.klass.school] ?? 'physical';

  return {
    maxHp,
    maxMp,
    maxStamina,
    patk: Math.round(patk),
    matk: Math.round(matk),
    pdef: Math.round(pdef),
    mdef: Math.round(mdef),
    crit: Math.round(crit * 10) / 10,
    critDmg: Math.round(critDmg),
    moveSpeed,
    lifesteal: pct('lifesteal') + item.lifesteal,
    dmgReduce: Math.min(60, pct('dmgReduce')),
    mpRegen: 2.5 + a.wis * 0.06 + lv * 0.05 + pct('mpRegen'),
    staminaRegen: 12 + a.agi * 0.08 + pct('staminaRegen'),
    atk: Math.round(Math.max(patk, matk)),
    element,
  };
}

export interface DamageResult {
  dmg: number;
  crit: boolean;
  elementMult: number;
  trueDamage: boolean;
}

const magicElements: Element[] = ['fire', 'ice', 'lightning', 'water', 'wind', 'earth', 'void', 'astral'];

export function attackPower(stats: DerivedStats, element: Element): number {
  return magicElements.includes(element) ? stats.matk : Math.max(stats.patk, stats.matk * 0.72);
}

export function calcDamage(
  attacker: { stats: DerivedStats; element: Element; crit?: number; critDmg?: number },
  defender: { def: number; element?: Element },
  power: number,
  opts: { trueDamage?: boolean; guaranteedCrit?: boolean; variance?: boolean } = {},
): DamageResult {
  const atk = attackPower(attacker.stats, attacker.element);
  const raw = atk * power;
  const defense = Math.max(0, defender.def);
  const mitigation = opts.trueDamage ? 1 : 100 / (100 + defense);
  const critChance = attacker.crit ?? attacker.stats.crit;
  const crit = opts.guaranteedCrit || Math.random() * 100 < critChance;
  const critMult = crit ? (attacker.critDmg ?? attacker.stats.critDmg) / 100 : 1;
  const elemMult = elementMultiplier(attacker.element, defender.element ?? 'physical');
  const rand = opts.variance === false ? 1 : 0.95 + Math.random() * 0.1;
  const dmg = Math.max(1, Math.round(raw * mitigation * critMult * elemMult * rand));
  return { dmg, crit, elementMult: elemMult, trueDamage: !!opts.trueDamage };
}

export function mitigate(raw: number, def: number): number {
  return Math.max(1, Math.round(raw * (100 / (100 + Math.max(0, def)))));
}

export function karmaGain(char: Character): number {
  return Math.floor(char.level * 12 + char.exp / 40 + char.limitBreak * 150);
}

export function deriveCreationAttributes(
  tier: Tier,
  raceMods: Partial<Attributes>,
  talentMods: Partial<Attributes>,
  classMods: Partial<Attributes>,
): Attributes {
  const mult = TIER_META[tier].mult;
  const get = (k: keyof Attributes) =>
    Math.max(1, Math.round((BASE_ATTRIBUTES[k] + (raceMods[k] ?? 0) + (talentMods[k] ?? 0) + (classMods[k] ?? 0)) * mult));
  return { str: get('str'), agi: get('agi'), int: get('int'), vit: get('vit'), wis: get('wis'), luk: get('luk') };
}

export const fmt = (n: number): string => {
  if (!Number.isFinite(n)) return '∞';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1) + 'M';
  if (n >= 10_000) return (n / 1_000).toFixed(1) + 'K';
  return Math.round(n).toLocaleString('en-US');
};
