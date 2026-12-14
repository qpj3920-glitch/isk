import type {
  ClassDef,
  Element,
  MonsterDef,
  RaceDef,
  SkillDef,
  TalentDef,
  Tier,
  ZoneId,
} from './types';

export const TIER_ORDER: Tier[] = ['F', 'E', 'D', 'C', 'B', 'A', 'S', 'SR', 'SSR', 'EX'];

export const TIER_META: Record<
  Tier,
  { weight: number; rate: string; mult: number; cap: number; color: string; glow: string; oneIn: string }
> = {
  F: { weight: 350000, rate: '35.0000%', mult: 1.0, cap: 30, color: '#94a3b8', glow: 'rgba(148,163,184,.55)', oneIn: '1 ใน 2.85' },
  E: { weight: 250000, rate: '25.0000%', mult: 1.1, cap: 40, color: '#86efac', glow: 'rgba(134,239,172,.55)', oneIn: '1 ใน 4' },
  D: { weight: 180000, rate: '18.0000%', mult: 1.25, cap: 50, color: '#67e8f9', glow: 'rgba(103,232,249,.55)', oneIn: '1 ใน 5.55' },
  C: { weight: 120000, rate: '12.0000%', mult: 1.4, cap: 65, color: '#60a5fa', glow: 'rgba(96,165,250,.6)', oneIn: '1 ใน 8.33' },
  B: { weight: 60000, rate: '6.0000%', mult: 1.6, cap: 80, color: '#a78bfa', glow: 'rgba(167,139,250,.65)', oneIn: '1 ใน 16.6' },
  A: { weight: 25000, rate: '2.5000%', mult: 1.85, cap: 100, color: '#f0abfc', glow: 'rgba(240,171,252,.7)', oneIn: '1 ใน 40' },
  S: { weight: 10000, rate: '1.0000%', mult: 2.2, cap: 120, color: '#fbbf24', glow: 'rgba(251,191,36,.75)', oneIn: '1 ใน 100' },
  SR: { weight: 4000, rate: '0.4000%', mult: 2.6, cap: 150, color: '#fb923c', glow: 'rgba(251,146,60,.8)', oneIn: '1 ใน 250' },
  SSR: { weight: 998, rate: '0.0998%', mult: 3.2, cap: 200, color: '#f43f5e', glow: 'rgba(244,63,94,.85)', oneIn: '1 ใน 1,002' },
  EX: { weight: 2, rate: '0.0002%', mult: 5.0, cap: Infinity, color: '#fde68a', glow: 'rgba(253,230,138,.9)', oneIn: '1 ใน 500,000' },
};

export const tierRank = (t: Tier): number => TIER_ORDER.indexOf(t);

export const ELEMENT_META: Record<Element, { name: string; color: string; icon: string }> = {  physical: { name: 'กายภาพ', color: '#e2e8f0', icon: '✦' },
  fire: { name: 'ไฟ', color: '#fb923c', icon: '△' },
  ice: { name: 'น้ำแข็ง', color: '#7dd3fc', icon: '❄' },
  lightning: { name: 'สายฟ้า', color: '#fde047', icon: 'ϟ' },
  water: { name: 'น้ำ', color: '#38bdf8', icon: '≈' },
  earth: { name: 'ดิน', color: '#a3a36b', icon: '⛰' },
  wind: { name: 'ลม', color: '#86efac', icon: '≋' },
  light: { name: 'แสง', color: '#fef3c7', icon: '☼' },
  dark: { name: 'ความมืด', color: '#a78bfa', icon: '◑' },
  void: { name: 'มิติว่างเปล่า', color: '#e879f9', icon: '◉' },
  astral: { name: 'ดวงดาว', color: '#93c5fd', icon: '✧' },
};

// element wheel: attacker -> defender that it beats
const BEATS: Record<string, string> = {
  fire: 'ice',
  ice: 'wind',
  wind: 'earth',
  earth: 'lightning',
  lightning: 'water',
  water: 'fire',
  light: 'dark',
  dark: 'void',
  void: 'light',
  astral: 'void',
};
export const elementMultiplier = (att: Element, def: Element): number => {
  if (!att || att === 'physical' || !def) return 1;
  if (BEATS[att] === def) return 1.25;
  if (BEATS[def] === att) return 0.82;
  return 1;
};

export const RACES: RaceDef[] = [
  {
    id: 'human', name: 'มนุษย์สามัญ', tier: 'F', tags: ['Human', 'Balanced'],
    mods: { str: 2, agi: 2, int: 2, vit: 2, wis: 2, luk: 2 },
    desc: 'เผ่าพันธุ์ที่อ่อนแอที่สุดในโลกนี้ แต่มีความเป็นไปได้ไม่จำกัด',
    look: { skin: '#f0c49b', hair: '#3b2a26', cloth: '#64748b', accent: '#cbd5e1' },
  },
  {
    id: 'blind_goblin', name: 'ก็อบลินตาบอด', tier: 'F', tags: ['Goblin', 'Frail', 'Night'],
    mods: { str: 1, agi: 4, int: 0, vit: 0, wis: 1, luk: 1 },
    desc: 'เกิดมาในโคลนตม ไม่มีใครจดจำชื่อของเจ้า',
    look: { skin: '#8fae5d', hair: '#4b3b1e', cloth: '#4d5a35', accent: '#a3b86c' },
  },
  {
    id: 'orc', name: 'ออร์คหัวทึบ', tier: 'E', tags: ['Orc', 'Strong', 'Frail'],
    mods: { str: 6, agi: 0, int: -2, vit: 4, wis: -1, luk: 1 },
    desc: 'พละกำลังมหาศาลแลกมาด้วยสติปัญญาอันน้อยนิด',
    look: { skin: '#7c9a63', hair: '#1f2937', cloth: '#6b4f32', accent: '#d9a066' },
  },
  {
    id: 'wood_elf', name: 'เอลฟ์ป่า', tier: 'E', tags: ['Elf', 'Nature', 'Agile'],
    mods: { str: 0, agi: 5, int: 2, vit: 0, wis: 3, luk: 2 },
    desc: 'สายเลือดแห่งป่าพฤกษา ได้ยินเสียงลมและรากไม้',
    look: { skin: '#f7d9b8', hair: '#c9b480', cloth: '#2f6f4e', accent: '#8ee6a5', ears: 'elf' },
  },
  {
    id: 'halfling', name: 'ฮาล์ฟลิง', tier: 'E', tags: ['Small', 'Agile', 'Human'],
    mods: { str: -1, agi: 6, int: 1, vit: 1, wis: 1, luk: 4 },
    desc: 'ตัวเล็ก แต่ฝีเท้าไวและโชคดีอย่างน่าหมั่นไส้',
    look: { skin: '#f3c9a2', hair: '#7c4a2d', cloth: '#8a6d3b', accent: '#facc15' },
  },
  {
    id: 'dwarf', name: 'คนแคระช่างตี', tier: 'D', tags: ['Dwarf', 'Forge', 'Strong'],
    mods: { str: 5, agi: -1, int: 2, vit: 6, wis: 2, luk: 1 },
    desc: 'มือที่ตีเหล็กได้ทั้งอาวุธและตำนาน',
    look: { skin: '#e8b48d', hair: '#a1582f', cloth: '#56412a', accent: '#f59e0b' },
  },
  {
    id: 'demonkin', name: 'เผ่าปิศาจ', tier: 'D', tags: ['Demon', 'Dark', 'Fire'],
    mods: { str: 4, agi: 3, int: 4, vit: 2, wis: -2, luk: 2 },
    desc: 'เขาปีศาจบนหัวคือคำสาปที่ไม่มีวันหาย',
    look: { skin: '#c98d8d', hair: '#1f1235', cloth: '#4c1d3d', accent: '#f43f5e', horns: true, tail: 'lizard' },
  },
  {
    id: 'shadow_human', name: 'มนุษย์เงา', tier: 'D', tags: ['Human', 'Shadow', 'Agile'],
    mods: { str: 2, agi: 5, int: 3, vit: 1, wis: 2, luk: 3 },
    desc: 'ไม่มีใครเห็นหน้าเจ้าอีกแล้วตั้งแต่คืนนั้น',
    look: { skin: '#d6b49a', hair: '#0f172a', cloth: '#1e293b', accent: '#38bdf8' },
  },
  {
    id: 'vampire', name: 'แวมไพร์เลือดผสม', tier: 'C', tags: ['Undead', 'Blood', 'Night', 'Agile', 'Demon'],
    mods: { str: 4, agi: 6, int: 5, vit: 3, wis: 2, luk: 4 },
    desc: 'เลือดครึ่งมนุษย์ครึ่งอมตะ กระหายตลอดกาล',
    look: { skin: '#e7d8dc', hair: '#2b0f1e', cloth: '#3b1026', accent: '#fb7185' },
  },
  {
    id: 'half_dragon', name: 'ฮาล์ฟดราก้อน', tier: 'C', tags: ['Dragon', 'Scale', 'Fire', 'Strong'],
    mods: { str: 7, agi: 3, int: 4, vit: 6, wis: 1, luk: 2 },
    desc: 'เกล็ดมังกรใต้ผิวหนัง และลมหายใจที่ร้อนจนอากาศสั่น',
    look: { skin: '#d9a27f', hair: '#7f1d1d', cloth: '#3f1d1d', accent: '#fb923c', tail: 'lizard', ears: 'elf' },
  },
  {
    id: 'fallen_angel', name: 'เทพทูตตกสวรรค์', tier: 'B', tags: ['Angel', 'Light', 'Wing', 'Divine'],
    mods: { str: 4, agi: 5, int: 7, vit: 4, wis: 8, luk: 4 },
    desc: 'ปีกที่ถูกฉีกยังคงเรืองแสง และคำภาวนายังไม่มีใครตอบ',
    look: { skin: '#f6e3cf', hair: '#e8d7a8', cloth: '#e2e8f0', accent: '#fde68a', wings: true },
  },
  {
    id: 'golem', name: 'โกเลมหินบรรพกาล', tier: 'B', tags: ['Golem', 'Earth', 'Strong'],
    mods: { str: 10, agi: -3, int: 1, vit: 10, wis: 3, luk: 0 },
    desc: 'หินที่ตื่นขึ้นจากคาถาของอารยธรรมที่สูญหาย',
    look: { skin: '#8c8b7a', hair: '#5b5b50', cloth: '#4a4a40', accent: '#a3e635' },
  },
  {
    id: 'water_spirit', name: 'ภูตน้ำ', tier: 'B', tags: ['Spirit', 'Water', 'Nature'],
    mods: { str: 2, agi: 6, int: 9, vit: 3, wis: 7, luk: 4 },
    desc: 'ร่างกายโปร่งแสงที่ไหลไปตามเสียงของแม่น้ำ',
    look: { skin: '#c7e9f7', hair: '#7dd3fc', cloth: '#0ea5e9', accent: '#bae6fd' },
  },
  {
    id: 'ancient_giant', name: 'ยักษ์บรรพกาล', tier: 'A', tags: ['Giant', 'Earth', 'Strong'],
    mods: { str: 14, agi: 2, int: 3, vit: 12, wis: 4, luk: 3 },
    desc: 'เมื่อยักษ์เดิน ภูเขาก็จดจำชื่อของมัน',
    look: { skin: '#c8a27a', hair: '#4a3222', cloth: '#6b5240', accent: '#fbbf24' },
  },
  {
    id: 'dragon_spirit', name: 'วิญญาณมังกร', tier: 'A', tags: ['Dragon', 'Spirit', 'Magic', 'Astral'],
    mods: { str: 8, agi: 6, int: 12, vit: 6, wis: 10, luk: 5 },
    desc: 'วิญญาณของมังกรที่ไม่มีใครกล้าฝัง',
    look: { skin: '#cbd5e1', hair: '#7dd3fc', cloth: '#155e75', accent: '#67e8f9', horns: true, wings: true },
  },
  {
    id: 'blood_deity', name: 'เทพโลหิต', tier: 'S', tags: ['Blood', 'Divine', 'Undead', 'Night'],
    mods: { str: 12, agi: 9, int: 12, vit: 9, wis: 8, luk: 7 },
    desc: 'ผู้ที่ดื่มเลือดของพระเจ้าและรอดชีวิต',
    look: { skin: '#f3d9d9', hair: '#4c0519', cloth: '#450a0a', accent: '#f43f5e', horns: true, tail: 'lizard' },
  },
  {
    id: 'starfolk', name: 'ชาวดวงดาว', tier: 'S', tags: ['Astral', 'Magic', 'Light', 'Divine'],
    mods: { str: 4, agi: 8, int: 14, vit: 5, wis: 12, luk: 8 },
    desc: 'ความทรงจำสุดท้ายของดวงดาวที่ดับไปแล้ว',
    look: { skin: '#e9e6ff', hair: '#93c5fd', cloth: '#1e1b4b', accent: '#a5b4fc', halo: true },
  },
  {
    id: 'dimensional_warden', name: 'ผู้พิทักษ์มิติ', tier: 'SR', tags: ['Void', 'Astral', 'Agile', 'Shadow'],
    mods: { str: 8, agi: 14, int: 12, vit: 8, wis: 10, luk: 10 },
    desc: 'ผู้เฝ้ารอยแยกที่ไม่มีใครกล้าเข้าใกล้',
    look: { skin: '#d8d2f0', hair: '#e879f9', cloth: '#1a1033', accent: '#e879f9', halo: true, ears: 'elf' },
  },
  {
    id: 'golden_sovereign', name: 'ราชันสีทอง', tier: 'SSR', tags: ['Divine', 'Light', 'Gold', 'Fate'],
    mods: { str: 16, agi: 14, int: 16, vit: 14, wis: 14, luk: 14 },
    desc: 'ราชาผู้ครองชะตากรรมของโลกทั้งใบ',
    look: { skin: '#f5d7b4', hair: '#fbbf24', cloth: '#78350f', accent: '#fde68a', halo: true },
  },
  {
    id: 'beyond_being', name: 'ตัวตนเหนือมิติ', tier: 'EX', tags: ['Void', 'Divine', 'Astral', 'Fate'],
    mods: { str: 24, agi: 24, int: 24, vit: 24, wis: 24, luk: 24 },
    desc: 'ผู้ที่หลุดออกจากกรอบของเรื่องราวทั้งหมด',
    look: { skin: '#f0eaff', hair: '#fde68a', cloth: '#111827', accent: '#fde68a', halo: true, wings: true },
  },
];

export const TALENTS: TalentDef[] = [
  { id: 'coward', name: 'ขี้ขลาด', tier: 'F', tags: ['Human', 'Frail'], passive: { moveSpeedPct: 4 }, desc: 'วิ่งหนีเก่งเป็นพิเศษ +4% ความเร็วเคลื่อนที่' },
  { id: 'beginner', name: 'มือใหม่หัดถือดาบ', tier: 'F', tags: ['Human', 'Warrior'], passive: { atkPct: 4 }, desc: 'ยังจับดาบไม่ถนัด แต่ใจสู้ +4% พลังโจมตี' },
  { id: 'thickhide', name: 'ผิวหนังเหนียว', tier: 'E', tags: ['Orc', 'Strong', 'Golem'], passive: { hpPct: 10, defPct: 4 }, desc: 'ทนทานกว่าที่หน้าตาบอก +10% HP' },
  { id: 'greenlung', name: 'ลมหายใจธรรมชาติ', tier: 'E', tags: ['Nature', 'Elf', 'Spirit'], passive: { mpRegen: 5, staminaRegen: 10 }, desc: 'ฟื้นฟูมานาและ stamina เร็วขึ้น' },
  { id: 'keeneye', name: 'ตาเหยี่ยว', tier: 'D', tags: ['Agile', 'Elf', 'Human', 'Shadow'], passive: { critRate: 8 }, desc: 'มองเห็นจุดตาย +8% อัตราคริติคอล' },
  { id: 'arcane', name: 'พรสวรรค์เวท', tier: 'D', tags: ['Magic', 'Elf', 'Demon', 'Spirit'], passive: { matkPct: 12, mpRegen: 4 }, desc: 'เวทไหลเวียนในสายเลือด +12% พลังเวท' },
  { id: 'battleheart', name: 'หัวใจนักสู้', tier: 'C', tags: ['Warrior', 'Strong', 'Dragon'], passive: { atkPct: 10, poisePct: 20 }, desc: 'ไม่ว่าจะล้มกี่ครั้งก็ลุกขึ้น +10% ATK' },
  { id: 'bloodthirst', name: 'กระหายโลหิต', tier: 'B', tags: ['Blood', 'Undead', 'Demon', 'Night'], passive: { lifesteal: 10 }, desc: 'ดูดเลือด 10% จากดาเมจกายภาพ' },
  { id: 'nightlord', name: 'นักล่าแห่งราตรี', tier: 'B', tags: ['Night', 'Shadow', 'Agile', 'Undead'], passive: { critDmg: 25, moveSpeedPct: 5 }, desc: 'ในความมืด เจ้าคือนักล่า +25% แรงคริติคอล' },
  { id: 'goldenbody', name: 'ร่างทองคำ', tier: 'A', tags: ['Divine', 'Gold', 'Angel', 'Light'], passive: { defPct: 15, dmgReduce: 6 }, desc: 'ร่างกายที่เทพเจ้าหลงไหล -6% ดาเมจที่รับ' },
  { id: 'limitlessmind', name: 'สติปัญญาไร้ขีด', tier: 'A', tags: ['Magic', 'Astral', 'Spirit'], passive: { matkPct: 20, mpRegen: 10 }, desc: 'ความคิดแล่นเร็วกว่าแสง +20% M.ATK' },
  { id: 'dragonheart', name: 'หัวใจมังกร', tier: 'S', tags: ['Dragon', 'Scale', 'Strong'], passive: { hpPct: 20, atkPct: 12 }, desc: 'หัวใจที่เต้นเป็นจังหวะของมังกร' },
  { id: 'starblessing', name: 'พรแห่งดวงดาว', tier: 'S', tags: ['Astral', 'Light', 'Divine'], passive: { atkPct: 10, matkPct: 10, critRate: 5 }, desc: 'ดวงดาว whispers คำแนะนำในหูเจ้า' },
  { id: 'fatesight', name: 'ผู้หยั่งรู้ชะตา', tier: 'SR', tags: ['Fate', 'Void', 'Astral'], passive: { critRate: 12, critDmg: 30, moveSpeedPct: 6 }, desc: 'เห็นเส้นชะตาก่อนที่มันจะเกิด' },
  { id: 'eternalsoul', name: 'วิญญาณอมตะ', tier: 'SSR', tags: ['Divine', 'Fate', 'Gold'], passive: { hpPct: 30, dmgReduce: 12 }, desc: 'ความตายเป็นเพียงคำแนะนำ ไม่ใช่คำสั่ง' },
  { id: 'origin', name: 'ผู้ถือกำเนิดใหม่', tier: 'EX', tags: ['Fate', 'Void', 'Divine'], passive: { atkPct: 25, matkPct: 25, hpPct: 20, critRate: 10 }, desc: 'ผู้ที่โลกทั้งใบจำเป็นต้องจำ' },
];

export const CLASSES: ClassDef[] = [
  { id: 'farmer', name: 'ชาวนา', tier: 'F', tags: ['Human', 'Nature', 'Combat', 'Fist'], school: 'fist', mods: { vit: 3, str: 2 }, desc: 'มือที่เคยจับจอบ อาจจับดาบได้ในชาติหน้า' },
  { id: 'street', name: 'นักเลงข้างถนน', tier: 'F', tags: ['Human', 'Shadow', 'Combat', 'Dagger'], school: 'dagger', mods: { agi: 3, luk: 2 }, desc: 'อยู่รอดกลางเมืองด้วยกำปั้นและสัญชาตญาณ' },
  { id: 'trainee', name: 'นักรบฝึกหัด', tier: 'E', tags: ['Warrior', 'Strong', 'Combat', 'Sword'], school: 'sword', mods: { str: 4, vit: 2 }, desc: 'ยังต้องฝึกอีกมาก แต่ดาบก็ไม่เคยหนักมือ' },
  { id: 'ranger', name: 'พรานป่า', tier: 'E', tags: ['Nature', 'Agile', 'Combat', 'Sword'], school: 'sword', mods: { agi: 4, wis: 2 }, desc: 'อ่านรอยเท้ามอนสเตอร์ได้ก่อนที่มันจะเห็นเจ้า' },
  { id: 'swordsman', name: 'นักดาบ', tier: 'D', tags: ['Sword', 'Agile', 'Combat', 'Warrior'], school: 'sword', mods: { str: 4, agi: 4 }, desc: 'ดาบเดียว ปณิธานเดียว' },
  { id: 'apprentice_mage', name: 'จอมเวทฝึกหัด', tier: 'D', tags: ['Magic', 'Combat'], school: 'magic', mods: { int: 6, wis: 3 }, desc: 'คาถาแรกยังจุดเทียนไม่ติด แต่ก็เริ่มแล้ว' },
  { id: 'knight', name: 'อัศวิน', tier: 'C', tags: ['Warrior', 'Divine', 'Light', 'Combat', 'Sword'], school: 'sword', mods: { str: 5, vit: 5, wis: 2 }, desc: 'เกราะไม่ใช่เพื่อป้องกันตัว แต่เพื่อปกป้องคนข้างหลัง' },
  { id: 'shadowblade', name: 'นักฆ่าเงา', tier: 'C', tags: ['Shadow', 'Agile', 'Combat', 'Dagger'], school: 'dagger', mods: { agi: 7, luk: 3 }, desc: 'ไม่มีเสียง ไม่มีร่องรอย มีเพียงผลลัพธ์' },
  { id: 'oracle', name: 'พยากรณ์', tier: 'C', tags: ['Magic', 'Light', 'Divine', 'Combat'], school: 'holy', mods: { int: 6, wis: 5 }, desc: 'เห็นอนาคตเป็นภาพเบลอที่ไม่มีใครเชื่อ' },
  { id: 'holyblade', name: 'นักดาบศักดิ์สิทธิ์', tier: 'B', tags: ['Sword', 'Divine', 'Light', 'Combat'], school: 'holy', mods: { str: 6, int: 4, wis: 5 }, desc: 'ดาบที่ได้รับพรจากวิหารร้าง' },
  { id: 'pyromancer', name: 'จอมเวทไฟ', tier: 'B', tags: ['Magic', 'Fire', 'Combat'], school: 'magic', mods: { int: 8, wis: 4 }, desc: 'ทุกปัญหามีทางแก้ ถ้าไฟแรงพอ' },
  { id: 'bloodknight', name: 'อัศวินโลหิต', tier: 'B', tags: ['Blood', 'Sword', 'Combat', 'Warrior'], school: 'blood', mods: { str: 7, vit: 4, int: 3 }, desc: 'เกราะที่เปื้อนเลือดของศัตรู ไม่ใช่ของตัวเอง' },
  { id: 'hero', name: 'ผู้กล้า', tier: 'A', tags: ['Warrior', 'Divine', 'Light', 'Combat', 'Sword'], school: 'sword', mods: { str: 8, vit: 6, wis: 4 }, desc: 'คำสาปที่ชื่อว่า "ผู้ถูกเลือก"' },
  { id: 'voidmage', name: 'จอมเวทมิติ', tier: 'A', tags: ['Magic', 'Void', 'Combat'], school: 'void', mods: { int: 10, wis: 6 }, desc: 'อ่านตำราที่ไม่ควรมีอยู่บนโลกนี้' },
  { id: 'martial', name: 'จอมยุทธ์หมัด', tier: 'A', tags: ['Fist', 'Strong', 'Combat', 'Warrior'], school: 'fist', mods: { str: 8, agi: 6, vit: 5 }, desc: 'ร่างกายคืออาวุธที่แท้จริง' },
  { id: 'dragonknight', name: 'อัศวินมังกรทมิฬ', tier: 'S', tags: ['Dragon', 'Blood', 'Sword', 'Combat', 'Warrior'], school: 'blood', mods: { str: 10, vit: 8, int: 5 }, desc: 'เกราะที่หล่อจากเกล็ดมังกรที่ถูกสังหาร' },
  { id: 'godslayer', name: 'ผู้สังหารเทพ', tier: 'S', tags: ['Divine', 'Shadow', 'Agile', 'Combat', 'Dagger'], school: 'dagger', mods: { agi: 12, luk: 8 }, desc: 'มีเทพองค์หนึ่งที่จำชื่อเจ้าได้ในวินาทีสุดท้าย' },
  { id: 'star_eater', name: 'ผู้กลืนดวงดาว', tier: 'SR', tags: ['Astral', 'Void', 'Magic', 'Combat'], school: 'void', mods: { int: 14, wis: 8, agi: 6 }, desc: 'ท้องฟ้าที่เจ้ามอง คือรายการอาหารมื้อเย็น' },
  { id: 'star_king', name: 'ราชันแห่งดวงดาว', tier: 'SSR', tags: ['Astral', 'Divine', 'Combat', 'Sword'], school: 'sword', mods: { str: 16, agi: 12, int: 12, vit: 12 }, desc: 'บัลลังก์ของเจ้าไม่ได้ตั้งอยู่บนโลกนี้' },
  { id: 'weaver', name: 'ผู้เขียนชะตากรรม', tier: 'EX', tags: ['Fate', 'Divine', 'Void', 'Combat'], school: 'void', mods: { str: 20, agi: 20, int: 20, vit: 20, wis: 20, luk: 20 }, desc: 'เจ้าไม่ได้อยู่ในเรื่องราว เจ้าคือคนเขียนมัน' },
];

const A = (
  id: string, name: string, tier: Tier, tags: string[], desc: string, glyph: string,
  element: Element, kind: 'strike' | 'nova' | 'beam' | 'dash' | 'heal' | 'buff' | 'drain' | 'execute',
  power: number, radius: number, cost: number, cd: number,
  extra: { status?: 'burn' | 'freeze' | 'bleed' | 'toxic' | 'slow' | 'silence'; dur?: number; healPct?: number; buff?: { atkPct?: number; defPct?: number; moveSpeedPct?: number; dur: number }; trueDamage?: boolean } = {},
): SkillDef => ({
  id, name, tier, tags, type: 'active', desc, glyph, element,
  effect: { kind, power, radius, element, cost, cd, ...extra },
});

const P = (id: string, name: string, tier: Tier, tags: string[], desc: string, glyph: string, passive: SkillDef['passive']): SkillDef => ({
  id, name, tier, tags, type: 'passive', desc, glyph, passive,
});

export const SKILLS: SkillDef[] = [
  A('slash', 'สับดาบ', 'F', ['Sword', 'Warrior', 'Combat'], 'ฟันตรงเบื้องหน้า สร้างดาเมจ 130% ของ P.ATK', '⚔', 'physical', 'strike', 1.3, 3.2, 0, 0.9),
  A('triple', 'ดาบพันเงา', 'D', ['Sword', 'Agile', 'Combat'], 'ฟันรัวสามครั้งซ้อน สร้างดาเมจ 190%', '⚔', 'physical', 'strike', 1.9, 3.4, 12, 5),
  A('iaido', 'อิไอโดะสวนกลับ', 'B', ['Sword', 'Warrior', 'Combat'], 'ชักดาบในเสี้ยววินาที ดาเมจ 260% คริติคอลการันตี', '⚔', 'physical', 'execute', 2.6, 4.2, 22, 9),
  A('bloodslash', 'ดาบโลหิตสังหาร', 'A', ['Blood', 'Sword', 'Combat'], 'คลื่นเลือดฟันเป็นแนวยาว 220% และทำให้เลือดไหล', '⚔', 'dark', 'strike', 2.2, 4.5, 20, 7, { status: 'bleed', dur: 6 }),
  A('miststep', 'ก้าวหมอกเลือด', 'B', ['Blood', 'Shadow', 'Combat'], 'กลายเป็นหมอกเลือดพุ่งทะลุศัตรู 160% พร้อมอมตะช่วงสั้น', '≈', 'dark', 'dash', 1.6, 6, 16, 6),
  A('fireball', 'ลูกไฟบรรพกาล', 'D', ['Magic', 'Fire', 'Combat'], 'ขว้างลูกไฟระเบิด 180% และติดสถานะเผาไหม้', '△', 'fire', 'strike', 1.8, 3.8, 18, 4, { status: 'burn', dur: 5 }),
  A('icelance', 'หอกน้ำแข็ง', 'C', ['Magic', 'Water', 'Ice', 'Combat'], 'หอกน้ำแข็งแทงทะลุ 170% และแช่แข็ง 2 วินาที', '❄', 'ice', 'strike', 1.7, 3.6, 18, 5, { status: 'freeze', dur: 2 }),
  A('thunder', 'สายฟ้าลงทัณฑ์', 'C', ['Magic', 'Lightning', 'Combat'], 'เรียกสายฟ้าฟาดรอบตัว 150% และทำให้ช้าลง', 'ϟ', 'lightning', 'nova', 1.5, 5, 20, 6, { status: 'slow', dur: 3 }),
  A('blackhole', 'หลุมดำกลืนกิน', 'A', ['Magic', 'Void', 'Combat'], 'เปิดหลุมดำดูดทุกสิ่ง 200% ดาเมจความมืด', '◉', 'void', 'nova', 2.0, 6, 32, 11),
  A('meteor', 'อุกกาบาตหายนะ', 'S', ['Magic', 'Fire', 'Combat'], 'เรียกอุกกาบาตตกลงมา 300% เป็นบริเวณกว้าง', '☄', 'fire', 'nova', 3.0, 7.5, 45, 16, { status: 'burn', dur: 5 }),
  A('holyheal', 'แสงศักดิ์สิทธิ์รักษา', 'C', ['Light', 'Divine', 'Magic', 'Combat'], 'ฟื้นฟู HP 35% ทันที และล้างสถานะผิดปกติ', '☼', 'light', 'heal', 0, 0, 24, 10, { healPct: 0.35 }),
  A('judgment', 'ลงทัณฑ์สวรรค์', 'A', ['Light', 'Divine', 'Combat'], 'ลำแสงจากฟ้าผ่าเป้าหมาย 240% ทะลุเกราะบางส่วน', '☼', 'light', 'beam', 2.4, 16, 30, 9),
  A('shadowstep', 'พริบตาเงา', 'D', ['Shadow', 'Agile', 'Combat'], 'วาร์ปไปด้านหลังศัตรูและฟัน 150%', '◑', 'dark', 'dash', 1.5, 7, 14, 5),
  A('assassinate', 'เงาชีวิตเดียว', 'S', ['Shadow', 'Agile', 'Dagger', 'Combat'], 'จู่โจมจุดตาย 320% คริติคอลการันตี', '◑', 'dark', 'execute', 3.2, 4, 34, 12),
  A('vines', 'เถาวัลย์พันธนาการ', 'E', ['Nature', 'Magic', 'Combat'], 'เถาวัลย์รัดศัตรู 110% และทำให้ช้าลง', '≋', 'earth', 'nova', 1.1, 5, 14, 5, { status: 'slow', dur: 3 }),
  A('dragonsbreath', 'ลมหายใจมังกร', 'S', ['Dragon', 'Fire', 'Combat'], 'พ่นเปลวไฟเป็นลำยาว 280% หลอมทุกอย่าง', '△', 'fire', 'beam', 2.8, 18, 42, 14, { status: 'burn', dur: 6 }),
  A('fatecut', 'ตัดเส้นชะตา', 'SR', ['Fate', 'Void', 'Combat'], 'ตัดเส้นชีวิตของเป้าหมาย 260% True Damage', '✧', 'void', 'strike', 2.6, 5, 38, 13, { trueDamage: true }),
  A('starlance', 'หอกดวงดาว', 'SSR', ['Astral', 'Divine', 'Combat'], 'ยิงหอกแสงจากดวงดาว 320% ทะลุทุกสิ่ง', '✧', 'astral', 'beam', 3.2, 22, 50, 16),
  A('fistcombo', 'หมัดคลั่งสุริยะ', 'B', ['Fist', 'Strong', 'Warrior', 'Combat'], 'ต่อยรัว 8 ครั้ง รวมดาเมจ 200%', '✦', 'physical', 'strike', 2.0, 3, 10, 4),
  A('shield', 'โล่แห่งปณิธาน', 'E', ['Warrior', 'Divine', 'Combat'], 'เพิ่ม DEF 40% เป็นเวลา 8 วินาที', '◇', 'light', 'buff', 0, 0, 15, 14, { buff: { defPct: 40, dur: 8 } }),
  A('warstomp', 'กระแทกแผ่นดิน', 'D', ['Warrior', 'Earth', 'Strong', 'Combat'], 'กระแทกพื้นสร้างคลื่นดิน 130% รอบตัว', '⛰', 'earth', 'nova', 1.3, 4.5, 12, 5, { status: 'slow', dur: 2 }),
  A('lifedrain', 'ดูดกลืนชีวิต', 'D', ['Blood', 'Dark', 'Undead', 'Combat'], 'ดูดเลือดเป้าหมาย 150% และฟื้นฟู HP ตามดาเมจ', '◑', 'dark', 'drain', 1.5, 8, 16, 6),
  A('bloodnova', 'ระเบิดโลหิต', 'A', ['Blood', 'Dark', 'Combat'], 'ระเบิดเลือดรอบตัว 200% ทำให้เลือดไหล', '◉', 'dark', 'nova', 2.0, 5.5, 28, 9, { status: 'bleed', dur: 6 }),
  A('voidrift', 'รอยแยกมิติ', 'A', ['Void', 'Magic', 'Combat'], 'ฉีกมิติเป็นแนวยาว 220% ดาเมจมิติ', '◉', 'void', 'beam', 2.2, 18, 30, 10),
  A('holynova', 'คลื่นแสงศักดิ์สิทธิ์', 'S', ['Divine', 'Light', 'Combat'], 'ปล่อยคลื่นแสง 180% และฟื้นฟู HP 15%', '☼', 'light', 'nova', 1.8, 6, 30, 11, { healPct: 0.15 }),
  A('galestorm', 'พายุเพลิง', 'A', ['Fire', 'Wind', 'Magic', 'Combat'], 'ลมพายุไฟดูดศัตรู 240% ติดเผาไหม้', '≋', 'fire', 'nova', 2.4, 6.5, 30, 12, { status: 'burn', dur: 5 }),
  A('frostnova', 'พายุน้ำแข็ง', 'B', ['Ice', 'Water', 'Magic', 'Combat'], 'ระเบิดน้ำแข็งรอบตัว 160% แช่แข็ง 2.5 วินาที', '❄', 'ice', 'nova', 1.6, 5, 22, 8, { status: 'freeze', dur: 2.5 }),
  A('thunderclap', 'สายฟ้าสะท้าน', 'B', ['Lightning', 'Magic', 'Combat'], 'สายฟ้ารอบตัว 140% อัมพาต 2 วินาที', 'ϟ', 'lightning', 'nova', 1.4, 5.5, 20, 7, { status: 'slow', dur: 2 }),

  P('ironbody', 'ผิวเหล็ก', 'E', ['Strong', 'Warrior', 'Golem'], '+15% P.DEF และ +5% HP', '◇', { defPct: 15, hpPct: 5 }),
  P('keeneye', 'ตาเหยี่ยว', 'D', ['Agile', 'Shadow', 'Elf', 'Human'], '+8% อัตราคริติคอล', '✧', { critRate: 8 }),
  P('arcane', 'แก่นเวทมนตร์', 'C', ['Magic', 'Elf', 'Demon', 'Spirit'], '+15% M.ATK และฟื้นฟูมานา', '✧', { matkPct: 15, mpRegen: 5 }),
  P('vampiric', 'กระหายโลหิต', 'B', ['Blood', 'Undead', 'Demon', 'Night'], 'ดูดเลือด 12% จากดาเมจที่ทำได้', '◑', { lifesteal: 12 }),
  P('nightlord', 'ขุนนางรัตติกาล', 'S', ['Night', 'Blood', 'Undead', 'Shadow'], '+20% ATK และ +10% ความเร็ว', '◑', { atkPct: 20, moveSpeedPct: 10 }),
  P('dragonheart', 'หัวใจมังกร', 'A', ['Dragon', 'Scale', 'Strong'], '+20% HP และ +10% ATK', '◇', { hpPct: 20, atkPct: 10 }),
  P('divinefavor', 'พรแห่งเทพ', 'A', ['Divine', 'Light', 'Angel'], 'ลดดาเมจที่ได้รับ 10%', '☼', { dmgReduce: 10 }),
  P('voidwalker', 'ผู้เดินมิติ', 'S', ['Void', 'Astral', 'Agile'], '+15% ความเร็ว และ +20% แรงคริติคอล', '◉', { moveSpeedPct: 15, critDmg: 20 }),
  P('starblessed', 'พรแห่งดวงดาว', 'SSR', ['Astral', 'Divine', 'Light'], '+25% ATK และ M.ATK', '✧', { atkPct: 25, matkPct: 25 }),
  P('fateweaver', 'ช่างทอชะตา', 'SR', ['Fate', 'Void', 'Astral'], '+15% คริติคอล และ +40% แรงคริติคอล', '✧', { critRate: 15, critDmg: 40 }),
  P('thickskin', 'หนังเหนียว', 'F', ['Frail', 'Goblin', 'Human'], '+8% HP', '◇', { hpPct: 8 }),
  P('manaflow', 'ธารมานา', 'D', ['Magic', 'Spirit', 'Elf'], 'ฟื้นฟูมานาเร็วขึ้น 10 หน่วย/วินาที', '≈', { mpRegen: 10 }),
  P('swiftfoot', 'เท้าไวลม', 'D', ['Agile', 'Elf', 'Small'], '+10% ความเร็วเคลื่อนที่', '≋', { moveSpeedPct: 10 }),
  P('battlefocus', 'สมาธินักสู้', 'C', ['Warrior', 'Sword', 'Fist'], '+12% ATK', '⚔', { atkPct: 12 }),
  P('eternalsoul', 'วิญญาณอมตะ', 'SSR', ['Divine', 'Fate', 'Gold'], '+30% HP และลดดาเมจ 15%', '☼', { hpPct: 30, dmgReduce: 15 }),
];

export const MONSTERS: MonsterDef[] = [
  { id: 'slime_verdant', name: 'สไลม์พฤกษา', tier: 'F', zone: 'woods', level: 1, danger: 1, hp: 90, atk: 11, def: 3, poise: 25, speed: 1.7, exp: 20, size: 0.8, range: 1.8, shape: 'slime', color: '#4ade80', accent: '#bbf7d0', lore: 'ก้อนเมือกสีเขียวที่กลิ้งไปมาตามทุ่งหญ้า' },
  { id: 'goblin_scout', name: 'ก็อบลินพราน', tier: 'F', zone: 'woods', level: 3, danger: 1.1, hp: 160, atk: 16, def: 7, poise: 40, speed: 3.4, exp: 34, size: 1, range: 2, shape: 'goblin', color: '#84a85c', accent: '#d97706', lore: 'ถือไม้ตะบองที่ดูเหมือนจะหนักกว่าตัวมันเอง' },
  { id: 'shadow_wolf', name: 'หมาป่าเงา', tier: 'E', zone: 'woods', level: 6, danger: 1.2, hp: 240, atk: 25, def: 10, poise: 45, speed: 4.6, exp: 52, size: 1.1, range: 2.4, shape: 'wolf', color: '#334155', accent: '#7dd3fc', lore: 'ขนสีนิลและดวงตาสีฟ้าที่มองเห็นในความมืด' },
  { id: 'treant_elder', name: 'จอมพฤกษาโบราณ', tier: 'B', zone: 'woods', level: 12, danger: 1.4, hp: 1000, atk: 40, def: 24, poise: 140, speed: 1.6, exp: 220, size: 1.5, range: 3, shape: 'treant', color: '#3f6212', accent: '#bef264', elite: true, lore: 'ต้นไม้ที่จำได้ทุกคนที่เคยหลงเข้ามาในป่า' },
  { id: 'lava_hound', name: 'หมาลาวา', tier: 'C', zone: 'caldera', level: 26, danger: 1.7, hp: 700, atk: 58, def: 30, poise: 80, speed: 4.2, exp: 130, size: 1.15, range: 2.5, shape: 'wolf', color: '#7c2d12', accent: '#fb923c', element: 'fire', lore: 'หมาป่าที่ลุกไหม้ตลอดเวลาโดยไม่เคยร้องเจ็บ' },
  { id: 'fire_imp', name: 'ปีศาจเพลิง', tier: 'C', zone: 'caldera', level: 30, danger: 1.8, hp: 560, atk: 68, def: 22, poise: 50, speed: 3.2, exp: 160, size: 0.95, range: 9, shape: 'imp', color: '#b91c1c', accent: '#fde047', element: 'fire', ranged: true, lore: 'ขว้างลูกไฟเล่นกับนักผจญภัยที่ไม่ระวัง' },
  { id: 'magma_golem', name: 'โกเลมลาวา', tier: 'A', zone: 'caldera', level: 38, danger: 2, hp: 2400, atk: 95, def: 70, poise: 220, speed: 1.8, exp: 480, size: 1.6, range: 3.4, shape: 'golem', color: '#292524', accent: '#f97316', element: 'fire', elite: true, lore: 'ร่างหินที่หลอมละลายจากข้างใน' },
  { id: 'toxic_slime', name: 'สไลม์พิษ', tier: 'B', zone: 'mire', level: 50, danger: 2.2, hp: 1900, atk: 115, def: 52, poise: 100, speed: 1.8, exp: 330, size: 1.15, range: 2.2, shape: 'slime', color: '#65a30d', accent: '#bef264', element: 'earth', lore: 'ทุกหยดที่มันทิ้งไว้ล้วนเป็นพิษ' },
  { id: 'mire_wraith', name: 'ผีบึงมรณะ', tier: 'A', zone: 'mire', level: 55, danger: 2.3, hp: 1700, atk: 140, def: 40, poise: 70, speed: 2.9, exp: 400, size: 1.1, range: 12, shape: 'wraith', color: '#3b0764', accent: '#c084fc', element: 'dark', ranged: true, lore: 'เสียงกระซิบที่ตามเจ้ามาจนถึงขอบบึง' },
  { id: 'bog_troll', name: 'โทรลล์ลุ่มน้ำ', tier: 'S', zone: 'mire', level: 62, danger: 2.6, hp: 5600, atk: 175, def: 95, poise: 260, speed: 2.2, exp: 950, size: 1.8, range: 3.8, shape: 'golem', color: '#365314', accent: '#a3e635', elite: true, lore: 'ร่างกายที่ปกคลุมด้วยตะไคร่และความแค้น' },
  { id: 'void_sentinel', name: 'ผู้เฝ้ามิติ', tier: 'SR', zone: 'scar', level: 90, danger: 3, hp: 6400, atk: 250, def: 130, poise: 200, speed: 3.4, exp: 1300, size: 1.3, range: 3.2, shape: 'sentinel', color: '#1e1b4b', accent: '#e879f9', element: 'void', lore: 'ยืนเฝ้ารอยแยกมาตั้งแต่ก่อนโลกจะถือกำเนิด' },
  { id: 'astral_beast', name: 'สัตว์อสูรดวงดาว', tier: 'SSR', zone: 'scar', level: 95, danger: 3.2, hp: 5800, atk: 290, def: 115, poise: 150, speed: 4.4, exp: 1500, size: 1.35, range: 11, shape: 'wolf', color: '#312e81', accent: '#93c5fd', element: 'astral', ranged: true, lore: 'ขนของมันคือเศษดวงดาวที่ตายแล้ว' },
  { id: 'ancient_dragon', name: 'มังกรบรรพกาล', tier: 'EX', zone: 'scar', level: 100, danger: 4.5, hp: 32000, atk: 340, def: 160, poise: 800, speed: 2.4, exp: 8000, size: 2.6, range: 5, shape: 'dragon', color: '#0f172a', accent: '#facc15', element: 'fire', boss: true, lore: 'มังกรที่เล่าขานกันว่าคือจุดจบของทุกเรื่องราว' },
];

export const ZONES: Record<
  ZoneId,
  {
    id: ZoneId; name: string; en: string; x: number; z: number; radius: number; danger: string; levels: string;
    ground: string; ground2: string; fog: string; skyTop: string; skyHorizon: string; accent: string; desc: string;
    safe?: boolean; monsters: string[];
  }
> = {
  centralia: {
    id: 'centralia', name: 'เมืองหลวงCentralia', en: 'CENTRALIA · SAFE ZONE', x: 0, z: 0, radius: 30,
    danger: 'ปลอดภัย', levels: 'Lv. 1+', ground: '#7c7468', ground2: '#a8a091', fog: '#8fa3bf',
    skyTop: '#1d4e89', skyHorizon: '#f4d7a1', accent: '#fbbf24', safe: true, monsters: [],
    desc: 'นครสีงาช้างและทองคำ วิหารฟื้นคืนชีพ และลานน้ำพุที่ไม่มีใครกล้าเริ่มการต่อสู้',
  },
  woods: {
    id: 'woods', name: 'ป่าพฤกษาโบราณ', en: 'WHISPERING WOODS', x: 74, z: -6, radius: 44,
    danger: 'อันตรายต่ำ', levels: 'Lv. 1–25', ground: '#234d32', ground2: '#3f7a4a', fog: '#6aa77e',
    skyTop: '#2b6c74', skyHorizon: '#d9e8a8', accent: '#4ade80', monsters: ['slime_verdant', 'goblin_scout', 'shadow_wolf', 'treant_elder'],
    desc: 'แสงแดดลอดผ่านยอดไม้ หมาป่าเงาซ่อนตัวอยู่ในพุ่มไม้',
  },
  caldera: {
    id: 'caldera', name: 'เทือกเขาเพลิงมังกร', en: 'IGNIS CALDERA', x: -42, z: 76, radius: 40,
    danger: 'อันตรายสูง', levels: 'Lv. 25–55', ground: '#2b211d', ground2: '#4a2e22', fog: '#b45309',
    skyTop: '#3b0a0a', skyHorizon: '#f97316', accent: '#fb923c', monsters: ['lava_hound', 'fire_imp', 'magma_golem'],
    desc: 'หินบะซอลต์ร้อนระอุ ลาวาไหลเป็นเส้นเลือดของภูเขา',
  },
  mire: {
    id: 'mire', name: 'บึงมรณะไร้แสง', en: 'ABYSSAL MIRE', x: -98, z: -4, radius: 44,
    danger: 'อันตรายสูงมาก', levels: 'Lv. 55–90', ground: '#2b1a3d', ground2: '#3f2a56', fog: '#6b4c8a',
    skyTop: '#1e1035', skyHorizon: '#6d28d9', accent: '#c084fc', monsters: ['toxic_slime', 'mire_wraith', 'bog_troll'],
    desc: 'หมอกพิษลอยต่ำ เหลือเพียงแสงเรืองของเห็ดและเสียงกระซิบ',
  },
  scar: {
    id: 'scar', name: 'รอยแยกแห่งพระเจ้า', en: "THE GOD'S SCAR", x: 0, z: -102, radius: 46,
    danger: 'อันตรายถึงชีวิต', levels: 'Lv. 90+', ground: '#0a0a16', ground2: '#171329', fog: '#4c1d95',
    skyTop: '#020617', skyHorizon: '#312e81', accent: '#e879f9', monsters: ['void_sentinel', 'astral_beast'],
    desc: 'รอยแยกที่พระเจ้ากรีดโลกไว้ เศษมิติลอยวนอยู่กลางอากาศ',
  },
};
