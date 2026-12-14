export type Tier = 'F' | 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SR' | 'SSR' | 'EX';

export type Element =
  | 'physical'
  | 'fire'
  | 'ice'
  | 'lightning'
  | 'water'
  | 'earth'
  | 'wind'
  | 'light'
  | 'dark'
  | 'void'
  | 'astral';

export type Attributes = {
  str: number;
  agi: number;
  int: number;
  vit: number;
  wis: number;
  luk: number;
};

export type AttributeKey = keyof Attributes;

export type ZoneId = 'centralia' | 'woods' | 'caldera' | 'mire' | 'scar';

export type WorldEventKind = 'none' | 'blood_moon' | 'meteor' | 'drought';

export type Slot = 'weapon' | 'armor' | 'ring' | 'relic';

export type Equipped = Partial<Record<Slot, Item>>;

export type StatusKind = 'burn' | 'freeze' | 'bleed' | 'toxic' | 'slow' | 'silence';

export interface PassiveMods {
  atkPct?: number;
  matkPct?: number;
  defPct?: number;
  hpPct?: number;
  critRate?: number;
  critDmg?: number;
  lifesteal?: number;
  moveSpeedPct?: number;
  dmgReduce?: number;
  mpRegen?: number;
  staminaRegen?: number;
  poisePct?: number;
}

export interface RaceDef {
  id: string;
  name: string;
  tier: Tier;
  tags: string[];
  mods: Partial<Attributes>;
  desc: string;
  look: { skin: string; hair: string; cloth: string; accent: string; horns?: boolean; wings?: boolean; halo?: boolean; ears?: 'elf' | 'beast'; tail?: 'fluffy' | 'lizard' };
}

export interface TalentDef {
  id: string;
  name: string;
  tier: Tier;
  tags: string[];
  mods?: Partial<Attributes>;
  passive: PassiveMods;
  desc: string;
}

export interface ClassDef {
  id: string;
  name: string;
  tier: Tier;
  tags: string[];
  mods: Partial<Attributes>;
  school: 'sword' | 'magic' | 'dagger' | 'axe' | 'holy' | 'blood' | 'void' | 'fist';
  desc: string;
}

export type SkillEffectKind = 'strike' | 'nova' | 'beam' | 'dash' | 'heal' | 'buff' | 'drain' | 'execute';

export interface SkillEffect {
  kind: SkillEffectKind;
  power: number;
  radius: number;
  element: Element;
  cost: number;
  cd: number;
  status?: StatusKind;
  statusDur?: number;
  healPct?: number;
  buff?: { atkPct?: number; defPct?: number; moveSpeedPct?: number; dur: number };
  trueDamage?: boolean;
}

export interface SkillDef {
  id: string;
  name: string;
  tier: Tier;
  tags: string[];
  type: 'active' | 'passive';
  desc: string;
  glyph: string;
  element?: Element;
  effect?: SkillEffect;
  passive?: PassiveMods;
}

export interface Item {
  uid: string;
  name: string;
  slot: Slot;
  tier: Tier;
  desc: string;
  stats: {
    atk?: number;
    matk?: number;
    def?: number;
    mdef?: number;
    hp?: number;
    mp?: number;
    critRate?: number;
    critDmg?: number;
    lifesteal?: number;
    moveSpeed?: number;
  };
  element?: Element;
  custom?: boolean;
}

export interface MonsterDef {
  id: string;
  name: string;
  tier: Tier;
  zone: ZoneId;
  level: number;
  danger: number;
  hp: number;
  atk: number;
  def: number;
  poise: number;
  speed: number;
  exp: number;
  size: number;
  range: number;
  shape: 'slime' | 'goblin' | 'wolf' | 'wraith' | 'golem' | 'imp' | 'sentinel' | 'dragon' | 'treant';
  color: string;
  accent: string;
  element?: Element;
  ranged?: boolean;
  elite?: boolean;
  boss?: boolean;
  lore: string;
}

export interface Character {
  name: string;
  race: RaceDef;
  talent: TalentDef;
  klass: ClassDef;
  tier: Tier;
  level: number;
  exp: number;
  statPoints: number;
  attributes: Attributes;
  skills: { actives: SkillDef[]; passives: SkillDef[] };
  limitBreak: number;
  bornAt: number;
}

export interface DerivedStats {
  maxHp: number;
  maxMp: number;
  maxStamina: number;
  patk: number;
  matk: number;
  pdef: number;
  mdef: number;
  crit: number;
  critDmg: number;
  moveSpeed: number;
  lifesteal: number;
  dmgReduce: number;
  mpRegen: number;
  staminaRegen: number;
  atk: number;
  element: Element;
}

export interface BossHud {
  name: string;
  tier: Tier;
  hp: number;
  max: number;
  level: number;
}

export interface HudState {
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  stamina: number;
  maxStamina: number;
  level: number;
  exp: number;
  expNext: number;
  zone: ZoneId;
  boss: BossHud | null;
  cooldowns: number[];
  buffs: { name: string; until: number; color: string }[];
  statuses: { kind: StatusKind; until: number }[];
  godmode: boolean;
  vanish: boolean;
  fps: number;
  enemies: number;
}

export interface Toast {
  id: number;
  text: string;
  sub?: string;
  kind: 'info' | 'gold' | 'danger' | 'success';
  tier?: Tier;
  ttl: number;
}

export interface AuditEntry {
  id: number;
  time: number;
  command: string;
  detail: string;
}

export interface RiggedFate {
  tier: Tier;
  raceId?: string;
  classId?: string;
}
