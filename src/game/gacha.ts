import { CLASSES, RACES, SKILLS, TALENTS, TIER_META, TIER_ORDER, tierRank } from './data';
import { deriveCreationAttributes } from './stats';
import type { Character, ClassDef, PassiveMods, RaceDef, RiggedFate, SkillDef, TalentDef, Tier } from './types';

export interface FateRoll {
  tier: Tier;
  race: RaceDef;
  talent: TalentDef;
  klass: ClassDef;
  actives: SkillDef[];
  passives: SkillDef[];
  rigged: boolean;
}

export function adjustedWeights(karma: number, rateUp: number): Record<Tier, number> {
  const w = {} as Record<Tier, number>;
  TIER_ORDER.forEach((t) => { w[t] = TIER_META[t].weight; });
  const shift = Math.min(0.22, (karma / 100) * 0.005);
  const cutF = w.F * shift;
  const cutE = w.E * shift;
  w.F -= cutF;
  w.E -= cutE;
  w.B += cutF * 0.4 + cutE * 0.4;
  w.A += cutF * 0.3 + cutE * 0.3;
  w.S += cutF * 0.3 + cutE * 0.3;
  w.SSR *= rateUp;
  w.EX *= rateUp;
  return w;
}

export function rollTier(karma: number, rateUp: number, allowed?: Tier[]): Tier {
  const w = adjustedWeights(karma, rateUp);
  const entries = TIER_ORDER.filter((t) => (!allowed || allowed.includes(t)) && w[t] > 0);
  const total = entries.reduce((s, t) => s + w[t], 0);
  let roll = Math.random() * total;
  for (const t of entries) {
    roll -= w[t];
    if (roll <= 0) return t;
  }
  return entries[entries.length - 1] ?? 'F';
}

const intersects = (a: string[], b: string[]): number => a.filter((x) => b.includes(x)).length;

function weightedPick<T>(items: T[], weight: (item: T) => number): T {
  const total = items.reduce((s, i) => s + Math.max(0.0001, weight(i)), 0);
  let roll = Math.random() * total;
  for (const item of items) {
    roll -= Math.max(0.0001, weight(item));
    if (roll <= 0) return item;
  }
  return items[items.length - 1];
}

function nearest<T extends { tier: Tier }>(items: T[], tier: Tier, predicate?: (item: T) => boolean): T | undefined {
  const pool = predicate ? items.filter(predicate) : items;
  if (!pool.length) return undefined;
  const target = tierRank(tier);
  return weightedPick(pool, (item) => {
    const d = Math.abs(tierRank(item.tier) - target);
    const below = tierRank(item.tier) <= target ? 1 : 0.08;
    return (1 / (1 + d * d * 1.6)) * below + 0.001;
  });
}

export function rollFate(karma: number, rateUp: number, rigged: RiggedFate | null): FateRoll {
  const riggedTier = rigged?.tier;
  const tier = riggedTier ?? rollTier(karma, rateUp);

  const race =
    (rigged?.raceId ? RACES.find((r) => r.id === rigged.raceId) : undefined) ??
    nearest(RACES, tier) ??
    RACES[0];

  const talentPool = TALENTS.filter((t) => intersects(t.tags, race.tags) > 0);
  const talent =
    nearest(talentPool.length ? talentPool : TALENTS, tier) ?? TALENTS[0];

  const combinedTags = [...race.tags, ...talent.tags];
  const classMatch = CLASSES.filter((c) => intersects(c.tags, combinedTags) > 0);
  const klass =
    (rigged?.classId ? CLASSES.find((c) => c.id === rigged.classId) : undefined) ??
    nearest(classMatch.length ? classMatch : CLASSES, tier) ??
    CLASSES[0];

  const classTags = [...klass.tags, ...combinedTags];
  const preferredTierCeiling = Math.min(TIER_ORDER.length - 1, tierRank(tier) + 1);
  const activePool = SKILLS.filter((s) => s.type === 'active' && tierRank(s.tier) <= preferredTierCeiling);
  const passivePool = SKILLS.filter((s) => s.type === 'passive' && tierRank(s.tier) <= preferredTierCeiling);
  const near = (s: SkillDef) => 1 / (1 + Math.pow(tierRank(s.tier) - tierRank(tier), 2)) + 0.05;
  const pickActives = (pool: SkillDef[]): SkillDef[] => {
    const picked: SkillDef[] = [];
    const available = [...pool];
    while (picked.length < 2 && available.length) {
      const choice = weightedPick(available, (s) => near(s) * (1 + intersects(s.tags, classTags) * 2.2));
      picked.push(choice);
      available.splice(available.indexOf(choice), 1);
    }
    return picked;
  };
  const actives = pickActives(activePool.length >= 2 ? activePool : SKILLS.filter((s) => s.type === 'active'));
  const passives = [weightedPick(passivePool.length ? passivePool : SKILLS.filter((s) => s.type === 'passive'), (s) => near(s) * (1 + intersects(s.tags, classTags) * 2.2))];

  return { tier, race, talent, klass, actives, passives, rigged: !!riggedTier };
}

export function buildCharacter(name: string, roll: FateRoll): Character {
  const attributes = deriveCreationAttributes(roll.tier, roll.race.mods, roll.talent.mods ?? {}, roll.klass.mods);
  return {
    name: name.trim() || 'ไม่มีชื่อ',
    race: roll.race,
    talent: roll.talent,
    klass: roll.klass,
    tier: roll.tier,
    level: 1,
    exp: 0,
    statPoints: 0,
    attributes,
    skills: { actives: roll.actives, passives: roll.passives },
    limitBreak: 0,
    bornAt: Date.now(),
  };
}

export function oddsRows(karma: number, rateUp: number) {
  const w = adjustedWeights(karma, rateUp);
  const total = TIER_ORDER.reduce((s, t) => s + w[t], 0);
  return TIER_ORDER.map((t) => ({
    tier: t,
    pct: (w[t] / total) * 100,
    display: `${((w[t] / total) * 100).toFixed(4)}%`,
    meta: TIER_META[t],
  }));
}

export const TIERS: Tier[] = TIER_ORDER;
