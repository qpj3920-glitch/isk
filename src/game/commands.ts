import { CLASSES, MONSTERS, RACES, SKILLS, TIER_META, TIER_ORDER, ZONES } from './data';
import { generateItem } from './items';
import { engine } from './runtime';
import { useGameStore } from './store';
import type { Element, Slot, Tier, WorldEventKind, ZoneId } from './types';

export interface CommandResult {
  ok: boolean;
  message: string;
}

const TIERS = TIER_ORDER as readonly Tier[];
const SLOTS: Slot[] = ['weapon', 'armor', 'ring', 'relic'];
const ZONE_ALIAS: Record<string, ZoneId> = {
  centralia: 'centralia', town: 'centralia', เมือง: 'centralia',
  woods: 'woods', forest: 'woods', ป่า: 'woods',
  caldera: 'caldera', volcano: 'caldera', ภูเขาไฟ: 'caldera',
  mire: 'mire', swamp: 'mire', บึง: 'mire',
  scar: 'scar', rift: 'scar', รอยแยก: 'scar',
};
const EVENT_ALIAS: Record<string, WorldEventKind> = {
  blood_moon: 'blood_moon', bloodmoon: 'blood_moon', moon: 'blood_moon', จันทร์โลหิต: 'blood_moon',
  meteor: 'meteor', meteors: 'meteor', อุกกาบาต: 'meteor',
  drought: 'drought', แล้ง: 'drought',
  none: 'none', clear: 'none', ปกติ: 'none',
};

const fail = (message: string): CommandResult => ({ ok: false, message });

const HELP = [
  '/level <n> · /attr <str|agi|int|vit|wis|luk> <n>',
  '/item <tier> <slot> [lv] · /skill <id>',
  '/spawn <id|horde|boss> [n] · /kill',
  '/tp <centralia|woods|caldera|mire|scar> · /time <blood_moon|meteor|drought|none>',
  '/karma <n> · /rateup <0-5> · /rig <tier> [raceId] [classId]',
  '/god <on|off> · /name <ชื่อ> · /heal · /revive · /smite',
].join('\n');

export function runCommand(raw: string): CommandResult {
  const text = raw.trim();
  const st = useGameStore.getState();
  if (!st.char) return fail('ยังไม่มีตัวละคร — จุติก่อนใช้คำสั่ง');
  if (!text.startsWith('/')) return fail('คำสั่งต้องขึ้นต้นด้วย /');
  const parts = text.slice(1).split(/\s+/);
  const cmd = (parts.shift() || '').toLowerCase();
  const args = parts;

  let result: CommandResult;
  switch (cmd) {
    case 'help': {
      result = { ok: true, message: HELP };
      break;
    }
    case 'god': {
      const on = args[0] !== 'off';
      st.setGodmode(on);
      result = { ok: true, message: on ? 'God Mode เปิดใช้งาน — มอนสเตอร์ไม่สนใจคุณ' : 'God Mode ปิดใช้งาน' };
      break;
    }
    case 'level': {
      const n = Number(args[0]);
      if (!Number.isFinite(n)) { result = fail('ใช้ /level <ตัวเลข>'); break; }
      engine.setLevel(n);
      result = { ok: true, message: `ตั้งเลเวลเป็น ${useGameStore.getState().hud.level}` };
      break;
    }
    case 'attr': {
      const key = (args[0] || '').toLowerCase();
      const n = Number(args[1]);
      if (!['str', 'agi', 'int', 'vit', 'wis', 'luk'].includes(key) || !Number.isFinite(n)) {
        result = fail('ใช้ /attr <str|agi|int|vit|wis|luk> <ตัวเลข>');
        break;
      }
      engine.setAttributes({ [key]: n });
      result = { ok: true, message: `ตั้ง ${key.toUpperCase()} = ${Math.round(n)}` };
      break;
    }
    case 'item': {
      const tier = (args[0] || '').toUpperCase() as Tier;
      const slot = (args[1] || '').toLowerCase() as Slot;
      if (!TIERS.includes(tier) || !SLOTS.includes(slot)) {
        result = fail('ใช้ /item <tier> <weapon|armor|ring|relic> [lv] [element]');
        break;
      }
      const level = Math.max(1, Math.round(Number(args[2]) || st.char.level));
      const item = generateItem(tier, slot, level, args[3] as Element | undefined);
      st.addItem(item, true);
      st.pushToast({ text: `ได้ ${item.name}`, sub: `${tier} · ${slot} · Lv.${level}`, kind: 'gold', tier });
      result = { ok: true, message: `สร้าง ${item.name} (${tier}) ระดับ ${level}` };
      break;
    }
    case 'skill': {
      const id = (args[0] || '').toLowerCase();
      if (!SKILLS.some((s) => s.id === id)) {
        result = fail(`ไม่พบสกิล ${id} — มี ${SKILLS.length} สกิลในระบบ`);
        break;
      }
      st.addSkill(id);
      result = { ok: true, message: `มอบสกิล ${id}` };
      break;
    }
    case 'spawn': {
      const what = (args[0] || '').toLowerCase();
      if (what === 'horde') {
        const n = Math.max(1, Math.round(Number(args[1]) || 6));
        engine.spawnHorde(n);
        result = { ok: true, message: `เรียกฝูงมอนสเตอร์ ${n} ตัว` };
      } else if (what === 'boss') {
        engine.spawnBoss(Number(args[1]) || undefined);
        result = { ok: true, message: 'เรียก World Boss: Ancient Dragon' };
      } else {
        const def = MONSTERS.find((m) => m.id === what || m.name === args[0]);
        if (!def) { result = fail('ใช้ /spawn <id|horde|boss> [n] — ดู id ได้จากแผง God Mode'); break; }
        const lv = Math.max(1, Math.round(Number(args[1]) || st.char.level + 1));
        engine.spawnMonsterAt(def.id, lv);
        result = { ok: true, message: `เรียก ${def.name} Lv.${lv}` };
      }
      break;
    }
    case 'kill':
    case 'clear': {
      engine.clearEnemiesAction();
      result = { ok: true, message: 'กวาดล้างมอนสเตอร์ทั้งหมด' };
      break;
    }
    case 'tp':
    case 'teleport': {
      const zone = ZONE_ALIAS[(args[0] || '').toLowerCase()];
      if (!zone) { result = fail('ใช้ /tp <centralia|woods|caldera|mire|scar>'); break; }
      engine.teleport(zone);
      result = { ok: true, message: `เคลื่อนย้ายไป ${ZONES[zone].name}` };
      break;
    }
    case 'time':
    case 'event': {
      const kind = EVENT_ALIAS[(args[0] || '').toLowerCase()];
      if (!kind) { result = fail('ใช้ /time <blood_moon|meteor|drought|none>'); break; }
      engine.triggerEvent(kind);
      result = { ok: true, message: `ตั้งเหตุการณ์โลก: ${kind}` };
      break;
    }
    case 'karma': {
      const n = Number(args[0]);
      if (!Number.isFinite(n)) { result = fail('ใช้ /karma <ตัวเลข>'); break; }
      st.grantKarma(Math.round(n) - st.karma);
      result = { ok: true, message: `ตั้งกรรมเป็น ${Math.round(n)}` };
      break;
    }
    case 'rateup': {
      const n = Number(args[0]);
      if (!Number.isFinite(n)) { result = fail('ใช้ /rateup <0-5>'); break; }
      st.setRateUp(Math.max(0, Math.min(5, n)));
      result = { ok: true, message: `ตั้ง Rate Up เป็น ${Math.max(0, Math.min(5, n))}` };
      break;
    }
    case 'rig': {
      const tier = (args[0] || '').toUpperCase() as Tier;
      if (!TIERS.includes(tier)) { result = fail(`ระดับต้องเป็น ${TIERS.join(' / ')}`); break; }
      const raceId = args[1];
      const classId = args[2];
      if (raceId && !RACES.some((r) => r.id === raceId)) { result = fail(`ไม่พบเผ่า ${raceId}`); break; }
      if (classId && !CLASSES.some((c) => c.id === classId)) { result = fail(`ไม่พบอาชีพ ${classId}`); break; }
      st.setRigged({ tier, raceId, classId });
      result = { ok: true, message: `ล็อกชะตารอบถัดไป: ${tier}${raceId ? ` · ${raceId}` : ''}${classId ? ` · ${classId}` : ''}` };
      break;
    }
    case 'name': {
      const name = args.join(' ').trim();
      if (!name) { result = fail('ใช้ /name <ชื่อใหม่>'); break; }
      st.setPlayerName(name.slice(0, 18));
      result = { ok: true, message: `เปลี่ยนชื่อเป็น ${name.slice(0, 18)}` };
      break;
    }
    case 'heal': {
      engine.healPlayer();
      result = { ok: true, message: 'ฟื้นฟู HP/MP/STA เต็ม' };
      break;
    }
    case 'revive': {
      engine.revivePlayer();
      result = { ok: true, message: 'ชุบชีวิตแล้ว' };
      break;
    }
    case 'smite': {
      engine.smitePlayer();
      result = { ok: true, message: 'คำพิพากษาแห่งสถาปนิกลงมาแล้ว' };
      break;
    }
    default:
      result = fail(`ไม่รู้จักคำสั่ง /${cmd} — พิมพ์ /help`);
  }

  st.addAudit(`/${cmd}${args.length ? ` ${args.join(' ')}` : ''}`, result.message);
  if (!result.ok) st.pushToast({ text: result.message, kind: 'danger' });
  return result;
}
