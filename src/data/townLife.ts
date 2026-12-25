import type {ProfessionId} from './professions';

export interface TownMeal {
  id: string;
  town: string;
  name: string;
  price: number;
  summary: string;
  attackPct?: number;
  hpPct?: number;
  critPct?: number;
  cdrPct?: number;
  speedPct?: number;
  lootBoost?: boolean;
}

export const TOWN_MEALS: readonly TownMeal[] = [
  {id: 'hearth_stew', town: 'sanctuary', name: '炭窑炖麦粥', price: 90, summary: '生命上限 +12%，气力更耐耗（返城后消散）。', hpPct: 0.12},
  {id: 'ember_skewer', town: 'sanctuary', name: '余火炙肉串', price: 110, summary: '攻击 +10%（返城后消散）。', attackPct: 0.10},
  {id: 'harbor_chowder', town: 'greyharbor', name: '灰港盐鱼羹', price: 110, summary: '移速 +8%，冷却缩减 +6%（返城后消散）。', speedPct: 0.08, cdrPct: 0.06},
  {id: 'bell_loot_tea', town: 'greyharbor', name: '钟楼寻宝麦茶', price: 130, summary: '史诗/神话遗物掉率 +25%，暴击 +4%（返城后消散）。', lootBoost: true, critPct: 0.04},
  {id: 'moon_kelp', town: 'moonquay', name: '沉月昆布清汤', price: 120, summary: '冷却缩减 +10%，星辉回复更顺（返城后消散）。', cdrPct: 0.10},
  {id: 'tide_loot_wine', town: 'moonquay', name: '退潮琥珀露', price: 140, summary: '史诗/神话掉率 +25%，攻击 +6%（返城后消散）。', lootBoost: true, attackPct: 0.06},
  {id: 'frost_broth', town: 'frostwatch', name: '北线烈骨浓汤', price: 130, summary: '攻击 +8%，生命上限 +10%（返城后消散）。', attackPct: 0.08, hpPct: 0.10},
  {id: 'snow_pepper', town: 'frostwatch', name: '霜椒炙鹿排', price: 140, summary: '暴击率 +8%，攻击 +6%（返城后消散）。', critPct: 0.08, attackPct: 0.06},
];

export const findTownMeal = (id?: string | null) => (id ? TOWN_MEALS.find(m => m.id === id) : undefined);

export interface RegionalPack {
  id: string;
  town: string;
  name: string;
  detail: string;
  price: number;
  kind: 'iron' | 'dust' | 'cores' | 'item';
  amount: number;
  itemId?: string;
}

export const REGIONAL_PACKS: readonly RegionalPack[] = [
  {id: 'san_iron', town: 'sanctuary', name: '守火炉铁束 ×6', detail: '强化与继承用炉铁', price: 180, kind: 'iron', amount: 6},
  {id: 'san_dust', town: 'sanctuary', name: '温锻铭尘袋 ×3', detail: '强化与洗练副词条用', price: 240, kind: 'dust', amount: 3},
  {id: 'san_vial', town: 'sanctuary', name: '窗灯急救包（伤药 ×2）', detail: '特供余火伤药', price: 120, kind: 'item', itemId: 'ember_vial', amount: 2},
  {id: 'gh_iron', town: 'greyharbor', name: '港炉精铁箱 ×10', detail: '适合补甲强化', price: 280, kind: 'iron', amount: 10},
  {id: 'gh_dust', town: 'greyharbor', name: '钟铜铭尘 ×4', detail: '高纯度铭尘', price: 310, kind: 'dust', amount: 4},
  {id: 'gh_leaf', town: 'greyharbor', name: '船工绿叶包（×3）', detail: '回满气力', price: 140, kind: 'item', itemId: 'stamina_leaf', amount: 3},
  {id: 'mq_dust', town: 'moonquay', name: '星潮铭尘罐 ×6', detail: '月港洗练必备', price: 420, kind: 'dust', amount: 6},
  {id: 'mq_core', town: 'moonquay', name: '沉月余烬核心 ×1', detail: '高阶 +7 以上核心', price: 320, kind: 'cores', amount: 1},
  {id: 'mq_vial', town: 'moonquay', name: '淡水浓缩药包（×3）', detail: '余火伤药 ×3', price: 170, kind: 'item', itemId: 'ember_vial', amount: 3},
  {id: 'fw_core', town: 'frostwatch', name: '霜炉双核心 ×2', detail: '北线军需核心', price: 600, kind: 'cores', amount: 2},
  {id: 'fw_iron', town: 'frostwatch', name: '寒铁补给箱 ×14', detail: '大份炉铁', price: 360, kind: 'iron', amount: 14},
  {id: 'fw_vial', town: 'frostwatch', name: '军医绷带箱（×4）', detail: '余火伤药 ×4', price: 210, kind: 'item', itemId: 'ember_vial', amount: 4},
];

export interface DailyBounty {
  id: 'kill_any' | 'kill_elite' | 'clear_run';
  title: string;
  goal: number;
  runes: number;
  xp: number;
  iron: number;
  dust: number;
  cores: number;
}

export const DAILY_BOUNTIES: readonly DailyBounty[] = [
  {id: 'kill_any', title: '清扫前路：击败 8 名敌人', goal: 8, runes: 320, xp: 200, iron: 4, dust: 0, cores: 0},
  {id: 'kill_elite', title: '折锋讨伐：击败 2 名精英或首领', goal: 2, runes: 480, xp: 340, iron: 2, dust: 2, cores: 1},
  {id: 'clear_run', title: '凯旋归港：通关 1 次远征或地窟', goal: 1, runes: 420, xp: 400, iron: 3, dust: 1, cores: 0},
];

export function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export const AFFINITY_GIFTS: readonly {itemId: string; label: string; points: number}[] = [
  {itemId: 'ember_vial', label: '余火伤药', points: 2},
  {itemId: 'stamina_leaf', label: '绿叶', points: 2},
  {itemId: 'forge_shard', label: '余铁碎片', points: 5},
];

export const AFFINITY_THRESHOLDS = [0, 3, 7, 12, 18] as const;
export function affinityLevel(points = 0): number {
  let lv = 1;
  for (let i = 1; i < AFFINITY_THRESHOLDS.length; i++) if (points >= AFFINITY_THRESHOLDS[i]) lv = i + 1;
  return lv;
}

export const NPC_PROXIMITY_LINES: Readonly<Record<string, string>> = {
  keeper: '窗灯还亮着，慢慢说。',
  smith: '刃口钝了就放案上来。',
  merchant: '刚卸下来的货，瞧瞧？',
  mentor: '步伐稳了，招才狠。',
  wanderer: '我又想起一个名字……',
  scribe: '原页的墨还没干透。',
  pilot: '退潮前，船都为你留着。',
  standard: '旗在，归路就在。',
  ivra: '需要我替你划粉笔路吗？',
  xiaohe: '谢谢你带我回家！',
};

export const PROFESSION_GREETINGS: Record<'keeper' | 'mentor', Record<ProfessionId, string>> = {
  keeper: {
    paladin: '你背着誓印巨刃进门时，七盏窗灯同时亮了一瞬。',
    assassin: '连脚步声都没惊动炉灰——夜路辛苦你了，无烛行者。',
    guardian: '山门重盾落地的声音，让人终于敢在夜里闭眼。',
    priest: '狱钟链锤沾着灼灰，别让愤怒比灯芯先烧尽。',
    elementalist: '星象法杖牵动着窗外的潮风，你已能同时呼唤三元素。',
  },
  mentor: {
    paladin: '巨刃不靠花哨，靠每一次砸地时的骨肉重心！',
    assassin: '影梭与背刺连成一线，敌人甚至来不及转身。',
    guardian: '举盾不是退缩，是把整面城墙拍进敌阵！',
    priest: '链锤转起来就别停——让血怒压过疼痛！',
    elementalist: '别总躲在远处放冷箭，把星杖舞起来连贯压制！',
  },
};

export function stanceTally(flags: Record<string, boolean | string>): {mercy: number; sever: number; label: string; hpPct: number; atkPct: number} {
  let mercy = 0;
  let sever = 0;
  const mercySet = new Set(['oil','copies','return','share','signal','open','keep','remember','rekindle','shelter','warm']);
  for (const [k, v] of Object.entries(flags)) {
    if (!k.startsWith('chronicle_') || typeof v !== 'string') continue;
    if (mercySet.has(v)) mercy++;
    else if(['cloth','publish','copy','inspect','watch','stand'].includes(v))sever++;
  }
  if (mercy === 0 && sever === 0) return {mercy, sever, label: '未定 · 仍待见证', hpPct: 0, atkPct: 0};
  if (mercy >= sever) return {mercy, sever, label: '守火之仁（生命 +8%）', hpPct: 0.08, atkPct: 0};
  return {mercy, sever, label: '断环之决（攻击 +8%）', hpPct: 0, atkPct: 0.08};
}

/** A visual reading of the existing save, not a parallel quest variable. An
 * unfinished errand cannot hang a trophy; a previously written save
 * reports the same town without a migration write or prerequisite reward. */
export type SanctuaryStance='unsettled'|'mercy'|'sever';
export interface SanctuaryWeather{stance:SanctuaryStance;forge:0|1|2;banner:boolean;axles:boolean}
export function sanctuaryWeather(s:{flags:Record<string,boolean|string>;quests:Record<string,string>}):SanctuaryWeather{
 const t=stanceTally(s.flags);
 const late=s.flags.chronicle_thirty_hinges==='share'||s.flags.chronicle_thirty_hinges==='watch'||s.quests.gate_axle==='complete';
 return {stance:!t.mercy&&!t.sever?'unsettled':t.mercy>=t.sever?'mercy':'sever',
   forge:late?2:s.quests.q1==='complete'||s.flags.seventhLampHome===true?1:0,
   banner:s.quests.banner_hem==='complete'||s.flags.chronicle_return_order==='signal',
   axles:s.quests.gate_axle==='complete'||s.flags.chronicle_return_order==='inspect'};
}
const asides:Record<Exclude<SanctuaryStance,'unsettled'>,Record<string,string>>={
 mercy:{keeper:'灯芯给晚归的人留半寸。',smith:'这把小剪子，我给小禾磨圆了。',mentor:'今天先教他们把同伴扶起来。',
   merchant:'多蒸了一屉。等收摊的人来。',wanderer:'今晚借灯的人，都记得来还。',ivra:'我在每个转角都留了一盏。'},
 sever:{keeper:'今晚门闩插在里面，谁也不能替我锁。',smith:'这一副门轴，从两边都推得开。',mentor:'想学走的人，我不拦着。',
   merchant:'价签我自己写，不盖王的印。',wanderer:'名单上的最后一笔，我擦掉了。',ivra:'路口没有禁牌了。粉笔省了一截。'}
};
export function sanctuaryAside(s:{town:string;flags:Record<string,boolean|string>;quests:Record<string,string>},id:string){
 if(s.town!=='sanctuary')return;
 const stance=sanctuaryWeather(s).stance;return stance==='unsettled'?undefined:asides[stance][id];
}
