import type {PathId} from './advancedArts';
import {company} from './company';
import {districtDesk} from './districtDesks';
import {sanctuaryWeather} from './townLife';
import type {CoreTownNpcId} from './v7NarrativeCore';
import type {CampaignState} from '../domain/types';

export type V7NpcBlessingId = CoreTownNpcId;
export type TownIdNormalized = 'sanctuary' | 'greyharbor' | 'moonquay' | 'frostwatch';

export interface V7NpcBlessingDef {
  id: V7NpcBlessingId;
  npcId: CoreTownNpcId;
  npcName: string;
  name: string;
  shortDesc: string;
  detail: string;
  badgeLabel: string;
}

export interface NpcBondStageDef {
  stage: 1 | 2 | 3 | 4;
  title: string;
  summary: string;
  hint: string;
}

export interface CoreNpcBondDef {
  id: CoreTownNpcId;
  name: string;
  title: string;
  theme: string;
  favoriteItem: string;
  stages: readonly [NpcBondStageDef, NpcBondStageDef, NpcBondStageDef, NpcBondStageDef];
  blessing: V7NpcBlessingDef;
}

export interface TelemetryReaction {
  id: string;
  npcId: string;
  eyebrow: string;
  lines: readonly string[];
  tag: 'oath' | 'streak' | 'death' | 'nohit' | 'clutch' | 'heat' | 'partner' | 'class';
  priority: number;
}

export interface DualBanterTurn {
  speakerId: string;
  text: string;
}

export interface DualTownBanterDef {
  id: string;
  townId: TownIdNormalized;
  turns: readonly [DualBanterTurn, DualBanterTurn];
  condition?: (state: CampaignState) => boolean;
}

export interface TownMemoryFlags {
  townId: TownIdNormalized;
  lampLit: boolean;
  oathStance: 'unsettled' | 'mercy' | 'sever';
  smithAxles: boolean;
  campPartners: readonly PathId[];
  bellPosted: boolean;
  whiteClothStair: boolean;
  saltBurned: boolean;
  ferryHome: boolean;
  southBanner: boolean;
  openGate: boolean;
}

const ALL_PATHS: readonly PathId[] = [
  'swordsman',
  'mage',
  'paladin',
  'assassin',
  'guardian',
  'priest',
  'elementalist',
];

function isPathId(id: string | undefined): id is PathId {
  return typeof id === 'string' && Object.hasOwn(company, id);
}

/** Normalize town id aliases (e.g. 'drowned' -> 'moonquay'). */
export function normalizeTownId(townId: string): TownIdNormalized {
  if (townId === 'drowned' || townId === 'moonquay') return 'moonquay';
  if (townId === 'greyharbor') return 'greyharbor';
  if (townId === 'frostwatch') return 'frostwatch';
  return 'sanctuary';
}

/** 5-Choose-1 Single-Slot Lv5 Mechanical Blessings (mutually exclusive via letters.ts carrier slot). */
export const V7_NPC_BLESSINGS: Record<V7NpcBlessingId, V7NpcBlessingDef> = {
  mentor: {
    id: 'mentor',
    npcId: 'mentor',
    npcName: '无目剑师·白鸦',
    name: '听风',
    shortDesc: '精准招架额外返还 12 气力/星辉，反击窗 +0.18s',
    detail: '白鸦卸下旧缚眼布后传授的听声心法：每次精准招架额外返还 12 气力/星辉，并将反击窗口延长 0.18 秒。',
    badgeLabel: '听风',
  },
  smith: {
    id: 'smith',
    npcId: 'smith',
    npcName: '失臂铁匠·索恩',
    name: '余火淬刃',
    shortDesc: '重击或破势溅射燃蚀火星（2.5s 冷却）',
    detail: '索恩以无王印良铁淬出的余温：重击或破势一击溅射低倍率燃蚀火星（2.5 秒内置冷却），便于衔接元素反应。',
    badgeLabel: '余火',
  },
  wanderer: {
    id: 'wanderer',
    npcId: 'wanderer',
    npcName: '寻名者·阿兰',
    name: '记名',
    shortDesc: '处决或击破精英额外获 1 铭尘并标出残响线索',
    detail: '阿兰以生者名册留下的笔迹：处决或击破精英时高亮同房/下房残响密室线索，并额外产出 1 份铭尘。',
    badgeLabel: '记名',
  },
  keeper: {
    id: 'keeper',
    npcId: 'keeper',
    npcName: '守火人·璃灯',
    name: '长明余温',
    shortDesc: '每房首 4s 获 8% 生命微护罩（计入 35% 上限）',
    detail: '璃灯分出的守夜暖焰：踏入战斗房间前 4 秒获得 8% 最大生命微护罩（计入 35% 护盾总上限，每房限 1 次）。',
    badgeLabel: '余温',
  },
  xiaohe: {
    id: 'xiaohe',
    npcId: 'xiaohe',
    npcName: '巡夜灯童·小禾',
    name: '窗灯引路',
    shortDesc: '破物或撞墙返还 8 气力并提速 1.5s',
    detail: '小禾沿巷口系下的窗灯标记：高亮可破坏物与残响，引爆环境物或触发撞墙时返还 8 气力并加速 1.5 秒。',
    badgeLabel: '窗灯',
  },
};

export const CORE_NPC_BONDS: Record<CoreTownNpcId, CoreNpcBondDef> = {
  keeper: {
    id: 'keeper',
    name: '守火人·璃灯',
    title: '守火庭司灯人',
    theme: '千年守夜与轮回真相',
    favoriteItem: 'ember_vial',
    blessing: V7_NPC_BLESSINGS.keeper,
    stages: [
      {
        stage: 1,
        title: '七灯旧约',
        summary: '序章救回小禾后，璃灯首次谈起守火庭门廊上那盏久暗的第七窗灯。',
        hint: '推进第一幕灰烬林主线并带回窗灯线索。',
      },
      {
        stage: 2,
        title: '两岸实证',
        summary: '你在缠根与灰港带回的证物，让璃灯藏了千年的守夜簿露出第一道裂口。',
        hint: '完成第二幕钟墓城主线并交还两岸书信。',
      },
      {
        stage: 3,
        title: '灯火对质',
        summary: '炉口真相揭破，璃灯坦白已送你上路四次，等待你在灯下做出回应。',
        hint: '击败第五幕索拉后返回守火庭触发「灯火对质」。',
      },
      {
        stage: 4,
        title: '无王长桌',
        summary: '璃灯卸下千年防备，愿与你同赴长桌、分灯予两岸，解锁满阶单槽叮嘱「长明余温」。',
        hint: '灯火对质后，与璃灯翻看值夜簿的背面。',
      },
    ],
  },
  smith: {
    id: 'smith',
    name: '失臂铁匠·索恩',
    title: '残炉锻师',
    theme: '断臂之誓与三十六扇门',
    favoriteItem: 'forge_shard',
    blessing: V7_NPC_BLESSINGS.smith,
    stages: [
      {
        stage: 1,
        title: '炉渣旧印',
        summary: '从灰烬林带回的断轴拓片，让索恩失言道出左臂并非战伤，而是铸环时的停工契。',
        hint: '探索第一幕并向索恩呈交锻炉或余铁线索。',
      },
      {
        stage: 2,
        title: '雪门断枢',
        summary: '霜骸山北坡的冻裂门枢与徒弟铭牌，揭开了当年“一刻钟铸环”关死远征军的旧债。',
        hint: '踏足第四幕霜骸山白骨军径，查验山门断枢。',
      },
      {
        stage: 3,
        title: '铁砧抉择',
        summary: '索恩摊开旧锻环图：共铸三十六对门轴，还是以旧环秘法催逼斩神重刃？',
        hint: '完成第四幕后与索恩定下「铁砧之债」誓约。',
      },
      {
        stage: 4,
        title: '停炉之钟',
        summary: '炉口钟声一响，索恩赠出不刻王印的良铁，解锁满阶单槽叮嘱「余火淬刃」。',
        hint: '击败索拉后回守火庭，找索恩看门上的刻痕。',
      },
    ],
  },
  mentor: {
    id: 'mentor',
    name: '无目剑师·白鸦',
    title: '听风断剑者',
    theme: '第十三响与自毁双目之罪',
    favoriteItem: 'stamina_leaf',
    blessing: V7_NPC_BLESSINGS.mentor,
    stages: [
      {
        stage: 1,
        title: '听音识招',
        summary: '白鸦以竹枝听风授艺，却在钟声响起时下意识按住了断剑柄。',
        hint: '与白鸦切磋或携带绿叶向其请教招架之法。',
      },
      {
        stage: 2,
        title: '第十三响',
        summary: '哑钟圣堂一战震碎沉寂，白鸦承认当年正是自己帮埃瑟按住了第十三声钟舌。',
        hint: '在第二幕哑钟圣堂击败伊瑟尔，见证东岸名册真相。',
      },
      {
        stage: 3,
        title: '摘布明心',
        summary: '面对东岸二十九名的公开与否，白鸦第一次不再躲避对岸传来的哭声。',
        hint: '定下第二幕「第十三响」誓约并与白鸦对谈。',
      },
      {
        stage: 4,
        title: '断剑终式',
        summary: '心魔既散，白鸦重握断剑授以「听风」心法，解锁满阶单槽叮嘱。',
        hint: '霜王归旗后，回守火庭陪白鸦敲钟。',
      },
    ],
  },
  wanderer: {
    id: 'wanderer',
    name: '寻名者·阿兰',
    title: '生者名册书记',
    theme: '烤焦麦饼与潮井诀别',
    favoriteItem: 'ember_vial',
    blessing: V7_NPC_BLESSINGS.wanderer,
    stages: [
      {
        stage: 1,
        title: '烤焦麦饼的人',
        summary: '交还前两幕遗言后，阿兰说起自己苦寻多年的爱人总把麦饼烤出焦边。',
        hint: '在前两幕收集遗言并交回守火庭给阿兰。',
      },
      {
        stage: 2,
        title: '焦痕木牌',
        summary: '阿兰将一块焦痕面包木牌托付予你，请你带去倒月潮井交给潮汐孀后·弥娅。',
        hint: '在第三幕见到弥娅之前，先回守火庭找阿兰取木牌。',
      },
      {
        stage: 3,
        title: '潮井诀别',
        summary: '真名唤回一瞬清醒，阿兰在潮水退去后与弥娅残响完成了迟到千年的道别。',
        hint: '击败弥娅并完成第三幕「名字归属」誓约。',
      },
      {
        stage: 4,
        title: '生者名录',
        summary: '阿兰合上亡者旧册、改写生者新录，解锁满阶单槽叮嘱「记名」。',
        hint: '第三幕立誓后回守火庭找阿兰，尝一张麦饼。',
      },
    ],
  },
  xiaohe: {
    id: 'xiaohe',
    name: '巡夜灯童·小禾',
    title: '第七窗灯提灯人',
    theme: '窗灯归家与白布路标',
    favoriteItem: 'stamina_leaf',
    blessing: V7_NPC_BLESSINGS.xiaohe,
    stages: [
      {
        stage: 1,
        title: '第七盏窗灯',
        summary: '从序章灰林脱险归来，小禾盼着把门廊上最后那盏暗灯重新点亮。',
        hint: '救回小禾并在灰烬林炭窑寻回第七盏窗灯。',
      },
      {
        stage: 2,
        title: '白布侧梯',
        summary: '小禾托你向灰港弦生捎话，在码头缆桩系上白布绳结为归人指路。',
        hint: '前往灰港城与弦生互通消息，打通白布侧梯。',
      },
      {
        stage: 3,
        title: '蓝布回信',
        summary: '窗灯之誓落地后，小禾收到了林外归人寄回的第一块蓝布回信。',
        hint: '完成第一幕「窗灯之誓」并回守火庭探望小禾。',
      },
      {
        stage: 4,
        title: '提灯向导',
        summary: '七盏窗灯全亮，小禾成长为守火庭与灰港的提灯向导，解锁满阶单槽叮嘱「窗灯引路」。',
        hint: '点亮第七扇窗，打完钟墓城后回守火庭找小禾。',
      },
    ],
  },
};

const GIFT_LINES: Record<string, {liked: string; fallback: string; byItem?: Record<string, string>}> = {
  keeper: {
    liked: '余火伤药最暖灯芯，今晚的值夜簿不必再添冷墨了。',
    fallback: '谢谢你惦记着门廊里的火，我替晚归的人收下了。',
    byItem: {
      stamina_leaf: '这束绿叶带了林外潮气，泡茶正适合守夜人醒神。',
      forge_shard: '这块余铁留着给索恩打新灯钩，他嘴上嫌弃，心里会高兴的。',
    },
  },
  smith: {
    liked: '成色够硬的余铁！正好拿来打一副两岸都推得开的门轴。',
    fallback: '哼，省着点用吧，我这把老锤子可不挑食。',
    byItem: {
      ember_vial: '炉口烫伤习惯了，不过这瓶药留着给学徒涂手正合适。',
      stamina_leaf: '嚼两片提提神也好，省得我敲钟敲到一半打盹。',
    },
  },
  mentor: {
    liked: '好清苦的绿叶香。含在舌尖，听风辨剑都稳了三分。',
    fallback: '心意我听见了。收好你的呼吸，下一场比试莫贪刀。',
    byItem: {
      ember_vial: '旧伤早就不疼了，但这瓶药的火候极正，多谢。',
      forge_shard: '铁声沉而不燥，拿去磨剑脊比挂在腰间更合用。',
    },
  },
  wanderer: {
    liked: '这瓶余火暖得很，正好替墨水化开潮气——谢谢你。',
    fallback: '我把这份心意记在名册空白页上了，不会弄丢的。',
    byItem: {
      stamina_leaf: '夹进旧账本里能防潮，也压得住沉月带回来的咸味。',
      forge_shard: '沉甸甸的，当镇纸再稳不过，风再大也吹不翻活人的名字。',
    },
  },
  xiaohe: {
    liked: '哇，是带露水的绿叶！我编成小环挂在第七盏灯下，风吹过会响！',
    fallback: '谢谢哥哥/姐姐！我把东西藏在窗台铁盒里，谁也拿不走！',
    byItem: {
      ember_vial: '暖烘烘的像刚出炉的麦饼，我分一半给璃灯姐姐！',
      forge_shard: '亮晶晶的碎铁片！我去求索恩大叔帮我磨成小铃铛！',
    },
  },
  merchant: {
    liked: '好货色！这成色的余铁摆上摊，灰港来的船老大都要抢破头。',
    fallback: '难得见你大方一回，下回买药我给你多添两颗干枣。',
  },
  scribe: {
    liked: '绿叶清目，熬夜抄完东岸二十九名，眼睛总算没那么酸了。',
    fallback: '多谢接济，灰港的钟楼风大，这份情我记在账尾。',
  },
  pilot: {
    liked: '沉月水寒，带回这束绿叶泡水，夜里摇橹都不打颤了。',
    fallback: '借你的吉言，今晚潮线稳，灯舟能按时靠岸。',
  },
  standard: {
    liked: '好火药味！北坡雪冷，这瓶余火能让哨兵少冻僵半夜。',
    fallback: '霜骸军营不兴客套，东西我收下，归令旗替你多扬一寸。',
  },
  ivra: {
    liked: '正合我用，夜巡画路标省了不少气力。',
    fallback: '收下了。巷口的粉笔记号我会替你多描两笔。',
  },
};

/** Dedicated per-NPC gift reaction line for toasts & dialogue feedback. */
export function npcGiftReaction(npcId: string, itemId: string, liked: boolean): string {
  const entry = GIFT_LINES[npcId];
  if (!entry) {
    return liked ? '这份心意正合所求，我记在心里了。' : '多谢馈赠，我会好好收着。';
  }
  if (liked) return entry.liked;
  return entry.byItem?.[itemId] ?? entry.fallback;
}

const BOSS_LABELS: Record<string, string> = {
  rootwarden: '根誓守林人·赫尔',
  bellsaint: '哑钟裁决者·伊瑟尔',
  tidalwidow: '潮汐孀后·弥娅',
  frostking: '霜骸王·罗德',
  sunbeast: '噬日狮·索拉',
  ringless: '无王者·埃瑟',
};

function bossDeathReaction(npcId: string, killer: string): readonly string[] | null {
  if (killer === 'rootwarden') {
    if (npcId === 'mentor') return ['赫尔挥根前肩头会先沉半寸，你贪了第三刀才撞进他怀里。', '林里地湿，听见树皮绷响就先退半步。'];
    if (npcId === 'xiaohe') return ['我熬了热姜汤！赫尔爷爷发起脾气来好凶，你先烤烤手再走。'];
    if (npcId === 'smith') return ['树根抽在肩甲上留了这么深一道印子？把护肩解下来，我顺手替你敲平。'];
    if (npcId === 'keeper') return ['灰林的根须缠了一千年，急不得。先歇口气，窗灯一直给你留着。'];
  }
  if (killer === 'bellsaint') {
    if (npcId === 'mentor') return ['伊瑟尔敲钟前喉头会咽一下气——那半拍空当，足够你架开他的长锤。', '别怕钟声震耳，稳住气力反手破他架势。'];
    if (npcId === 'scribe') return ['钟楼上又响了空钟……你能活着走回码头，就已经比当年许多人幸运了。'];
    if (npcId === 'smith') return ['被钟锤砸得虎口发麻了吧？重甲不是让你硬吃第十三响的。'];
    if (npcId === 'xiaohe') return ['钟墓城的风好冷，我把暖炉抱近些，你别硬撑着。'];
  }
  if (killer === 'tidalwidow') {
    if (npcId === 'wanderer') return ['弥娅在水里比谁都快，可她心里其实比井底还冷。', '若带着那块焦痕木牌，二阶段别只顾着挥剑——喊她的名字。'];
    if (npcId === 'pilot') return ['潮井回流最吞脚力，看清地面水纹再翻滚，莫逆着浪头硬顶。'];
    if (npcId === 'mentor') return ['她的长裙掀浪前会先收袖，盯住袖口，别被水雾晃花了眼。'];
  }
  if (killer === 'frostking') {
    if (npcId === 'smith') return ['罗德那杆战旗重得像半扇山门，硬扛只会震碎架势。', '趁他插旗换气的瞬间贴身破势，别在雪地里跟他拼耐力。'];
    if (npcId === 'standard') return ['将军守了北坡一千年，每一枪都是冲着挡路人去的。若带磐岳同行，或许能让他听进半句归令。'];
    if (npcId === 'mentor') return ['霜骸王的回马枪专治贪斩之人，两招见好就收。'];
  }
  if (killer === 'sunbeast') {
    if (npcId === 'smith') return ['那头幼狮被锁在炉里太久，扑击前锁链会先崩直。', '听见铁链绷紧就立刻侧闪，别被炉火逼到墙角。'];
    if (npcId === 'keeper') return ['炉口烫得连灰都发白，能撤回来便是幸事。喝口温水，再整衣甲。'];
    if (npcId === 'xiaohe') return ['你的披风边都被烤焦啦！我替你拿针线缝一缝吧。'];
  }
  if (killer === 'ringless') {
    if (npcId === 'keeper') return ['埃瑟比任何人都懂你的习惯……因为那曾是他自己走过的路。', '别按他预料的节奏出招，你已经不再是孤身一人了。'];
    if (npcId === 'mentor') return ['无王者的起手与你同源，却多了一分执念。破他不靠蛮力，靠你比他更肯回头看同伴。'];
    if (npcId === 'smith') return ['挨了上一轮自己的刀，滋味不好受吧？缓过劲来，咱们把那顶王冠敲回矮凳上。'];
  }
  return null;
}

function oathReaction(npcId: string, lastOath: string): readonly string[] | null {
  switch (lastOath) {
    case 'act1_lamp:shelter':
      if (npcId === 'keeper') return ['炭工都进门了。我拆了两张旧桌子，够添几条睡人的长凳。'];
      if (npcId === 'xiaohe') return ['我不乱跑啦，就守在门口替晚归的人挑灯芯！'];
      break;
    case 'act1_lamp:open_road':
      if (npcId === 'xiaohe') return ['白布我已经系在最高那根树杈上了！灰港那边的人一定看得见！'];
      if (npcId === 'keeper') return ['把路标挂到灰潮里去……你真舍得拿自家门廊去赌。'];
      if (npcId === 'scribe') return ['林口飘起白布那刻，码头上几个老水手红了眼眶。'];
      break;
    case 'act2_bell:post_names':
      if (npcId === 'mentor') return ['二十九个名字贴上了钟楼。这一回，我不再捂着耳朵装瞎了。', '哪怕告解署残党寻仇，我也替你挡在钟阶前。'];
      if (npcId === 'scribe') return ['榜文墨迹还没干，东岸就有老人划船来认亲人的乳名了。'];
      break;
    case 'act2_bell:private_copies':
      if (npcId === 'scribe') return ['暗线保住了，抄本已经悄悄送进东岸七户人家的窗台。'];
      if (npcId === 'mentor') return ['你护住了活着的人，可钟楼上那笔账，我终究还得亲口认一回。'];
      break;
    case 'act3_name:burn_deed':
      if (npcId === 'wanderer') return ['盐契烧成灰的时候，我终于敢把弥娅的名字从亡者册里划掉了。', '痛是真的，可记得她也是真的。'];
      if (npcId === 'pilot') return ['潮井退潮了半尺，水面清得能照出两岸的灯。'];
      break;
    case 'act3_name:keep_well':
      if (npcId === 'wanderer') return ['让她安安静静睡在月井边也好……我会常去岸上烤一张不焦的麦饼。'];
      if (npcId === 'pilot') return ['井沿的长明灯一盏没熄，水都今夜很静。'];
      break;
    case 'act4_anvil:forge_axles':
      if (npcId === 'smith') return ['三十六对门轴，这一回咱们一起打完！', '炉口若响起停炉钟，别忘了回头看我一眼。'];
      if (npcId === 'standard') return ['山门有了新铜轴，冻僵的弟兄们总算能顺着下山口令回家了。'];
      break;
    case 'act4_anvil:old_ring_edge':
      if (npcId === 'smith') return ['锋口是利了，可这炉火冷得像当年铸环那夜……拿好你的刃，别回头看我。'];
      if (npcId === 'keeper') return ['索恩把锤子按在冷砧上坐了一整晚。决绝之路，从来最耗人心。'];
      break;
    case 'act5_truth:stand_together':
      if (npcId === 'keeper') return ['你没有把我独自留在灯下。走吧，最后一阶台阶，我替你提灯。'];
      if (npcId === 'mentor') return ['璃灯藏了一千年的话终于说出口，守火庭今晚的灯，亮得像刚点起那年。'];
      break;
    case 'act5_truth:sever_hearth':
      if (npcId === 'keeper') return ['……也好。不再做谁的薪柴，你本就该凭自己的意志走向王座。'];
      if (npcId === 'mentor') return ['独行孤焰最难走，却也最不受人摆布。保重，巡烬者。'];
      break;
    case 'act5_truth:shared_dawn_spark':
      if (npcId === 'keeper') return ['门外不止你一个人了……说得真好。今晚长桌，我把所有空椅都擦亮了。'];
      if (npcId === 'xiaohe') return ['大家都要一起去长桌吗？那我多摆七只热茶碗！'];
      if (npcId === 'smith') return ['哼，这才像样——天亮本就不该指望哪一顶王冠施舍！'];
      break;
  }
  return null;
}

function partnerReaction(npcId: string, partnerId: PathId): readonly string[] | null {
  if (partnerId === 'paladin' && (npcId === 'scribe' || npcId === 'mentor')) {
    return npcId === 'scribe'
      ? ['那位提剑的是贺兰吧？折断的告解署徽章我认得——灰港终于等到肯听第十三响的裁决者了。']
      : ['贺兰的剑势比当年沉稳了许多。有她在旁策应，破盾之后莫忘接上斩击。'];
  }
  if (partnerId === 'guardian' && (npcId === 'standard' || npcId === 'smith')) {
    return npcId === 'standard'
      ? ['（抬手敬军礼）磐岳前辈！当年北坡迟到的撤退令，弟兄们从未怪过你。']
      : ['磐岳那面塔盾上的磕痕，还是我十年前替他补的铆钉。站他盾后，放心出手。'];
  }
  if (partnerId === 'mage' && (npcId === 'pilot' || npcId === 'wanderer')) {
    return npcId === 'pilot'
      ? ['泠砂姑娘的星图算得比潮汐表还准，沉月水都的暗流瞒不过她。']
      : ['泠砂替我核对过潮汐旧历，她心里藏着一笔不肯替师门圆谎的账。'];
  }
  if (partnerId === 'swordsman' && (npcId === 'keeper' || npcId === 'mentor')) {
    return npcId === 'keeper'
      ? ['燕迟腰间那半截断刃，还是西桥之夜留下的。帮他找回另一半吧。']
      : ['燕迟出剑极快，唯独收势太急。你若能替他托住破势那一拍，他便无往不利。'];
  }
  if (partnerId === 'assassin' && (npcId === 'wanderer' || npcId === 'xiaohe')) {
    return npcId === 'wanderer'
      ? ['墨灯总在半夜来翻我桌上的旧账……他找的那个名字，是他的亲兄长。']
      : ['墨灯大哥哥走路一点声音都没有，可他每次都会悄悄帮我扶正歪掉的灯笼！'];
  }
  if (partnerId === 'priest' && (npcId === 'smith' || npcId === 'merchant')) {
    return npcId === 'smith'
      ? ['乌铎把矿井丧钟熔了改铸战锤，这手艺粗犷，脾气却合我胃口！']
      : ['乌铎一来，摊子上的铜铃都跟着嗡嗡响，倒省了我吆喝。'];
  }
  if (partnerId === 'elementalist' && (npcId === 'smith' || npcId === 'xiaohe')) {
    return npcId === 'smith'
      ? ['曜璃那丫头拆过炉子，听得懂火舌里的敲击声。炉火暴躁时，多信她的判断。']
      : ['曜璃姐姐指尖会冒蓝金色的小火花，比窗灯还亮堂！'];
  }
  return null;
}

function classReaction(npcId: string, activeClass: PathId): readonly string[] | null {
  if (activeClass === 'paladin' && npcId === 'scribe') {
    return ['你领口那枚折了一半的旧徽，是灰港告解署的样式吧？放心，这里只认救人的人。'];
  }
  if (activeClass === 'guardian' && npcId === 'standard') {
    return ['这身重甲的步法带着北坡旧营的印子——欢迎回家，守门人。'];
  }
  if (activeClass === 'mage' && npcId === 'pilot') {
    return ['观星术士亲自踏上沉月码头，看来这回潮汐真要改写旧历了。'];
  }
  if (activeClass === 'swordsman' && npcId === 'mentor') {
    return ['你握剑的虎口有老茧，却留着替同伴挡风的习惯。很好，剑该这么用。'];
  }
  if (activeClass === 'assassin' && npcId === 'wanderer') {
    return ['习惯隐在暗处的人，往往最记得那些被抹掉的名字。名册借你一阅。'];
  }
  if (activeClass === 'priest' && npcId === 'keeper') {
    return ['你身上有炉灰与铜钟的气息。祈火之人不必跪王冠，只需照亮脚下。'];
  }
  if (activeClass === 'elementalist' && npcId === 'smith') {
    return ['能把炉火揉成掌中雷焰，你这手控温功夫，连我这把老骨头都要夸一句。'];
  }
  return null;
}

type LocalReply = [act: keyof NonNullable<CampaignState['v7Oaths']>, choice: string, whenPicked: string, otherwise: string];
const DISTRICT_REPLIES: Record<string, Record<string, LocalReply>> = {
  greyharbor: {
    smith: ['act2_bell', 'post_names', '铸钟这么多年，头一回给钟楼打的钉子，是用来挂人名的。', '你看，抄本藏进这卷空缆芯，过哨卡连秤都不用上。'],
    mentor: ['act2_bell', 'post_names', '今天不练换手。带孩子们去认认榜上的字，第一行是我外祖母。', '我在码头多走两趟，替送信的人引开巡哨。'],
    merchant: ['act1_lamp', 'open_road', '林子里的白布我看见了。最后那一船不用付钱，我自己垫。', '守火庭要收留这么多人？炭我照旧价算，送到门廊。'],
  },
  moonquay: {
    smith: ['act3_name', 'burn_deed', '契书烧完，铁上浮出了旧款。我第一次知道师父全名。', '井边的灯罩我全换成了铜的，熬到来年都不用再添油。'],
    mentor: ['act3_name', 'burn_deed', '试潮桩下面刻了名字。我让孩子们等水退了，挨个念。', '今天的桩往下游移三步。让井边睡着的人歇一会儿。'],
    merchant: ['act3_name', 'burn_deed', '自从不收盐契，摆渡得当面问一句。你愿意过河吗？', '那盏井灯还在。我拿它的倒影量潮，比竹竿还准。'],
  },
  frostwatch: {
    smith: ['act4_anvil', 'forge_axles', '索恩寄来的图缺了一角，偏巧我手里有原件。凑在一起刚好。', '好铁拿去铸刃，门还得修。我试着削了几根木轴，能撑过这一冬。'],
    mentor: ['act4_anvil', 'forge_axles', '门轴能转了，伤员今晚躺着过门，总算不用拆担架。', '我把救护棚挪到门外了。你安心去炉口，雪线这边有人守。'],
    merchant: ['act4_anvil', 'forge_axles', '这趟带回来的门轴比粮袋还沉。好在下回能推车进山了。', '等索恩上北坡，麻烦告诉他，驮队里给他留了一匹马。'],
  },
};

const FIRST_MORNING: Record<string, [string,string,string]> = {
  keeper: ['值夜簿在窗边。你睡吧，头一班我替你。', '没了环火才知道，清早第一个醒来的是卖炭的。', '长桌太长，茶壶递不过去。我又烧了一壶。'],
  scribe: ['第一张换班表到了。还没人肯签的那一格，我来。', '早船靠岸了。头一回，卸下来的全是乘客，没有贡炭。', '两岸的名册摊在一起，比我这张桌子还宽。'],
  pilot: ['井灯照旧。今天值夜人的名字，轮到我念了。', '井上没有神火了，你听，水底的鱼又回来了。', '每艘船都载一小盏火。你猜水面上有几道日出？'],
  standard: ['守夜的人要换班，守旗的也要。今天我下山去。', '昨晚大雪，三十六户各自在雪地里踩出一条路。', '我把旗子裁成了三十六条。每扇门上，都系一条。'],
};

/**
 * Priority-ordered Hades-style telemetry reaction picker.
 * Checks `state.seenBeats` so every reaction plays ONCE and never repeats.
 */
export function pickTelemetryReaction(state: CampaignState, npcId: string): TelemetryReaction | null {
  const seen = new Set(state.seenBeats ?? []);
  const tel = state.telemetry;
  const candidates: TelemetryReaction[] = [];

  const push = (
    id: string,
    eyebrow: string,
    lines: readonly string[] | null,
    tag: TelemetryReaction['tag'],
    priority: number,
  ) => {
    if (!lines?.length || seen.has(id)) return;
    candidates.push({id, npcId, eyebrow, lines, tag, priority});
  };

  // District trades share service IDs, not identities or memories.
  if (districtDesk(state.town, npcId)) {
    const local = DISTRICT_REPLIES[state.town];
    const reply = local?.[npcId];
    if (!reply) return null;
    const [act, one, positive, other] = reply;
    const choice = state.v7Oaths?.[act];
    if (!choice) return null;
    push('tel:desk:' + state.town + ':' + npcId + ':' + choice, '街巷来信',
      [choice === one ? positive : other], 'oath', 100);
    return candidates[0] ?? null;
  }
  if (state.ending) {
    const answer = FIRST_MORNING[npcId];
    if (answer) {
      const i = state.ending === 'shared_dawn' ? 2 : state.ending === 'break' ? 1 : 0;
      push('tel:morning:' + state.ending + ':' + npcId, '第一个清晨', [answer[i]], 'oath', 105);
    }
  }

  if (tel) {
    // 1. Recent chapter oath choice (highest priority)
    if (tel.lastOath && !state.ending) {
      push(
        `tel:oath:${npcId}:${tel.lastOath}`,
        '誓约回响',
        oathReaction(npcId, tel.lastOath),
        'oath',
        100,
      );
    }

    // 2. Death streak >= 2 (warm encouragement / tactical check)
    if (tel.deathStreak >= 2) {
      const streakTier = tel.deathStreak >= 3 ? 3 : 2;
      const streakLines: Record<string, readonly string[]> = {
        keeper: ['连着折返几次不是丢人的事。坐下喝完这碗热茶，灯芯我都替你剪好了。', '守火庭的门永远朝里开，喘匀了气再出发。'],
        xiaohe: ['你又带着伤回来啦……我把烤热的麦饼留了一块，吃了就不疼了！'],
        mentor: ['连败两阵，心气最容易散。别急着报仇，先回演武场听两遍招架的拍子。'],
        smith: ['衣甲都快敲散架了还硬往上冲？先补一补防具，活人才能拆掉无王之环。'],
        wanderer: ['每一趟折返，你都比上一次多带回了一行活路。别忘了你为什么出发。'],
      };
      push(
        `tel:streak:${npcId}:${streakTier}`,
        '灯下宽慰',
        streakLines[npcId] ?? null,
        'streak',
        90,
      );
    }

    // 3. Specific or generic lastDeathBy
    if (tel.lastDeathBy) {
      const specific = bossDeathReaction(npcId, tel.lastDeathBy);
      if (specific) {
        push(`tel:death:${npcId}:${tel.lastDeathBy}`, '战后复盘', specific, 'death', 82);
      } else {
        const generic: Record<string, readonly string[]> = {
          mentor: ['方才那一阵吃亏在收招太慢。敌势起红光时莫恋战，先闪再反击。'],
          xiaohe: ['回来就好！我把热汤温在灶角了，快暖暖身子。'],
          smith: ['又被磕了口子？把家伙递过来，我替你把刃口再磨利一分。'],
          keeper: ['能退回守火庭便不算输。歇息片刻，窗灯替你挡着外头的寒气。'],
          wanderer: ['记下刚才那股杀气的路数，下回就不会再吃同一招的亏了。'],
        };
        push(`tel:death:${npcId}:${tel.lastDeathBy}`, '战后复盘', generic[npcId] ?? null, 'death', 78);
      }
    }

    // 4. Boss no-hit triumph
    if (tel.lastBossNoHit) {
      const bossKey = tel.lastBossId ?? 'boss';
      const bossName = BOSS_LABELS[bossKey] ?? '强敌';
      const noHitLines: Record<string, readonly string[]> = {
        smith: [`连半道划痕都没带回来就放倒了${bossName}？！好家伙，这刃口简直像刚出炉一样亮！`],
        mentor: [`面对${bossName}竟寸伤未染……你已经听懂风里的空当了。`],
        scribe: [`码头都在传你无伤斩落${bossName}的事迹，我特意另起一页记进了见闻录。`],
        standard: [`干脆利落！若当年北坡有你这等身手，多少弟兄都能活着下山。`],
        keeper: [`衣襟未染一滴血地走回门廊……这一轮，你真的走到了前所未有的远方。`],
        xiaohe: [`哇！你连披风都没破一个口子就打赢了，太厉害了！`],
      };
      push(`tel:nohit:${npcId}:${bossKey}`, '无伤凯旋', noHitLines[npcId] ?? null, 'nohit', 70);
    }

    // 5. Boss clutch win (<15% HP)
    if (tel.lastBossClutch) {
      const bossKey = tel.lastBossId ?? 'boss';
      const bossName = BOSS_LABELS[bossKey] ?? '强敌';
      const clutchLines: Record<string, readonly string[]> = {
        smith: [`剩一口气还敢跟${bossName}换命，你这股狠劲跟我年轻时打铁一模一样！`],
        xiaohe: [`吓死我了，你回来时脸色白得像雪！快坐下，别再这么拼命啦！`],
        mentor: [`绝境反杀最见胆气，可下回莫再把命压在最后半息上。`],
        keeper: [`灯焰都快见底了，你却硬是把它重新吹旺。先歇着，剩下的事不急。`],
        standard: [`伤成这样还能斩将夺旗，霜骸军营敬你一杯烈酒！`],
        scribe: [`听说你在最后关头绝杀${bossName}，连钟楼上的乌鸦都被那股气势惊飞了。`],
      };
      push(`tel:clutch:${npcId}:${bossKey}`, '绝境破阵', clutchLines[npcId] ?? null, 'clutch', 65);
    }

    // 6. High vowHeat >= 6
    if (tel.vowHeat >= 6) {
      const heatLines: Record<string, readonly string[]> = {
        mentor: [`身负 ${tel.vowHeat} 阶苦誓仍能稳步归来，这份定力已足称宗师。`],
        merchant: [`背着这么重的烬誓还活着走回摊前，冲这份胆色，我都得高看你两眼！`],
        keeper: [`你主动揽下如此沉重的烬誓，火光虽烈，也别灼伤了自己。`],
        smith: [`越重的炉火越能炼出真铁——带着 ${tel.vowHeat} 阶烬誓回来，你的刃口都在发烫！`],
      };
      push(`tel:heat:${npcId}:6`, '高烬试炼', heatLines[npcId] ?? null, 'heat', 55);
    }

    // 7. Active partner recognition
    if (isPathId(tel.partnerId)) {
      push(
        `tel:partner:${npcId}:${tel.partnerId}`,
        '誓团同行',
        partnerReaction(npcId, tel.partnerId),
        'partner',
        45,
      );
    }
  }

  // Also check live assistJob if telemetry.partnerId wasn't set yet
  if (isPathId(state.assistJob)) {
    push(
      `tel:partner:${npcId}:${state.assistJob}`,
      '誓团同行',
      partnerReaction(npcId, state.assistJob),
      'partner',
      44,
    );
  }

  // 8. Active class/profession recognition
  const activeClass = isPathId(state.profession) ? state.profession : isPathId(state.classId) ? state.classId : undefined;
  if (activeClass) {
    push(
      `tel:class:${npcId}:${activeClass}`,
      '识人旧事',
      classReaction(npcId, activeClass),
      'class',
      35,
    );
  }

  if (!candidates.length) return null;
  candidates.sort((a, b) => b.priority - a.priority);
  return candidates[0];
}

/**
 * Returns the 3 Oath Company companions seated around Sanctuary's campfire:
 * always the active `assistJob` + 2 rotating other companions.
 */
export function campfireCompanions(state: CampaignState): PathId[] {
  const playerClass: PathId = isPathId(state.profession)
    ? state.profession
    : isPathId(state.classId)
      ? state.classId
      : 'swordsman';
  const primary: PathId = isPathId(state.assistJob)
    ? state.assistJob
    : ALL_PATHS.find(p => p !== playerClass) ?? 'mage';

  const pool = ALL_PATHS.filter(p => p !== primary && p !== playerClass);
  const clearTotal = Object.values(state.clears ?? {}).reduce((sum, n) => sum + (n || 0), 0);
  const seed = Math.abs((state.runCounter ?? 0) + clearTotal);
  const picked: PathId[] = [primary];

  if (pool.length > 0) {
    const firstIdx = seed % pool.length;
    picked.push(pool[firstIdx]);
    if (pool.length > 1) {
      picked.push(pool[(firstIdx + 1) % pool.length]);
    }
  }
  return picked;
}

/** 2-character alternating ambient banter pairs across all 4 towns. */
export const TOWN_DUAL_BANTER: readonly DualTownBanterDef[] = [
  {
    id: 'banter:sanctuary:reply', townId: 'sanctuary',
    condition: s => !!s.seenBeats?.includes('bond_xiaohe_4'),
    turns: [{speakerId: 'xiaohe', text: '两短一长。听见了吗？'}, {speakerId: 'keeper', text: '听见了。去吧，人齐了就开门。'}],
  },
  {
    id: 'banter:greyharbor:quiet', townId: 'greyharbor',
    condition: s => s.v7Oaths?.act2_bell === 'private_copies',
    turns: [{speakerId: 'scribe', text: '船底藏着抄本，别拿灯照。'}, {speakerId: 'pilot', text: '我摸黑也认得东岸那排窗。'}],
  },
  {
    id: 'banter:moonquay:quiet', townId: 'moonquay',
    condition: s => s.v7Oaths?.act3_name === 'keep_well',
    turns: [{speakerId: 'pilot', text: '今天从井边过，别摇铃。'}, {speakerId: 'scribe', text: '知道了。给睡着的人留个好梦。'}],
  },
  {
    id: 'banter:frostwatch:cold', townId: 'frostwatch',
    condition: s => s.v7Oaths?.act4_anvil === 'old_ring_edge' && s.quests.gate_axle !== 'complete',
    turns: [{speakerId: 'smith', text: '铁都铸了刃，木轴怕是撑不住。'}, {speakerId: 'standard', text: '拆我的旗杆。好木头，经得住。'}],
  },
  // Sanctuary
  {
    id: 'banter:sanctuary:scissors',
    condition: s => s.flags.prologueRescued === true || s.flags.seventhLampHome === true,
    townId: 'sanctuary',
    turns: [
      {speakerId: 'xiaohe', text: '索恩大叔，这把灯剪怎么越磨越圆呀？'},
      {speakerId: 'smith', text: '圆头才不扎手——省得你半夜添灯油又划破指头。'},
    ],
  },
  {
    id: 'banter:sanctuary:wax',
    townId: 'sanctuary',
    turns: [
      {speakerId: 'mentor', text: '阿兰，蜡油快滴进名册第三页了。'},
      {speakerId: 'wanderer', text: '多谢白鸦剑师提醒——那一行刚写回来的活人名字，可不能糊了。'},
    ],
  },
  {
    id: 'banter:sanctuary:lamp',
    condition: s => s.flags.seventhLampHome === true,
    townId: 'sanctuary',
    turns: [
      {speakerId: 'keeper', text: '小禾，门廊外头的风转凉了，记得多留半寸灯芯。'},
      {speakerId: 'xiaohe', text: '嗯！我把第七盏灯挪到最靠路口的地方，老远就能看见！'},
    ],
  },
  {
    id: 'banter:sanctuary:buns',
    condition: s => s.v7Oaths?.act4_anvil !== 'old_ring_edge',
    townId: 'sanctuary',
    turns: [
      {speakerId: 'merchant', text: '铁砧旁那屉热麦饼别光顾着敲铁，凉了可就硬了。'},
      {speakerId: 'smith', text: '先替巡烬者留两张，打完这副门轴我再去吃！'},
    ],
  },

  // Greyharbor
  {
    id: 'banter:greyharbor:bell',
    condition: s => s.defeated.includes('bellsaint'),
    townId: 'greyharbor',
    turns: [
      {speakerId: 'scribe', text: '昨夜第十三响的余音散了，码头的水位倒比前日稳了些。'},
      {speakerId: 'pilot', text: '岸上有人肯认账，水底的暗流自然就没那么急了。'},
    ],
  },
  {
    id: 'banter:greyharbor:cargo',
    townId: 'greyharbor',
    turns: [
      {speakerId: 'merchant', text: '弦生，东岸那批炭船靠岸了，名册上要不要再核一遍？'},
      {speakerId: 'scribe', text: '不必扣印了——这一回，凡是归家的人都走明路。'},
    ],
  },
  {
    id: 'banter:greyharbor:wind',
    condition: s => s.flags.bellRollFiled === true,
    townId: 'greyharbor',
    turns: [
      {speakerId: 'mentor', text: '灰港钟楼的风声，今天听着顺耳多了。'},
      {speakerId: 'scribe', text: '若非有人把那页纸带回来，这阵风怕是还要呜咽一千年。'},
    ],
  },

  // Moonquay (Drowned)
  {
    id: 'banter:moonquay:tide',
    condition: s => s.v7Oaths?.act3_name === 'burn_deed',
    townId: 'moonquay',
    turns: [
      {speakerId: 'pilot', text: '井沿的水线退了半寸，灯舟今晚能稳稳泊在石阶旁。'},
      {speakerId: 'scribe', text: '盐契散了，沉月水都总算不必再替谁扣押姓名了。'},
    ],
  },
  {
    id: 'banter:moonquay:anchor',
    townId: 'moonquay',
    turns: [
      {speakerId: 'pilot', text: '这几枚铜钉泡过井水竟没生锈，索恩的手艺真是硬气。'},
      {speakerId: 'smith', text: '那是自然——船锚结实，渡人过岸才不打滑。'},
    ],
  },
  {
    id: 'banter:moonquay:lanterns',
    townId: 'moonquay',
    turns: [
      {speakerId: 'merchant', text: '潮井边的灯笼越挂越多，夜里水面倒映着像一片星河。'},
      {speakerId: 'pilot', text: '每一盏都是生者替亲人点上的，照得见归路。'},
    ],
  },

  // Frostwatch
  {
    id: 'banter:frostwatch:banner',
    condition: s => s.defeated.includes('frostking'),
    townId: 'frostwatch',
    turns: [
      {speakerId: 'standard', text: '归令旗改朝南面挂了，雪谷里再也不会有人迷失下山的方向。'},
      {speakerId: 'wanderer', text: '把这面旗记进名录吧，让后来人都知道回家的路一直开着。'},
    ],
  },
  {
    id: 'banter:frostwatch:hinges',
    condition: s => s.v7Oaths?.act4_anvil === 'forge_axles' || s.quests.gate_axle === 'complete',
    townId: 'frostwatch',
    turns: [
      {speakerId: 'standard', text: '山门换上新铜轴，推起来连霜雪都卡不住了。'},
      {speakerId: 'smith', text: '这三十六对门轴，本来就该从里外两边都能推开。'},
    ],
  },
  {
    id: 'banter:frostwatch:snow',
    townId: 'frostwatch',
    turns: [
      {speakerId: 'mentor', text: '北坡的风雪小了些，哨兵的脚步比前几日沉稳多了。'},
      {speakerId: 'standard', text: '有了归期，人心里就不慌了。'},
    ],
  },
];

/** Pick an alternating 2-character banter pair for the given town. */
export function pickDualTownBanter(
  townId: string,
  state: CampaignState,
  index = 0,
): DualTownBanterDef | null {
  const norm = normalizeTownId(townId);
  const pool = TOWN_DUAL_BANTER.filter(b => b.townId === norm && (!b.condition || b.condition(state)));
  if (!pool.length) return null;
  const i = ((index % pool.length) + pool.length) % pool.length;
  return pool[i];
}

/**
 * Pure derivation of visible 4-town evolution flags (`TownMemory`).
 * Accepts 'sanctuary', 'greyharbor', 'moonquay' (or alias 'drowned'), and 'frostwatch'.
 */
export function townMemoryFlags(townId: string, state: CampaignState): TownMemoryFlags {
  const norm = normalizeTownId(townId);
  const weather = sanctuaryWeather(state);

  // Derive oath stance incorporating V7 oaths if legacy stance is unsettled
  let oathStance = weather.stance;
  if (oathStance === 'unsettled' && state.v7Oaths) {
    let mercy = 0;
    let sever = 0;
    const o = state.v7Oaths;
    if (o.act1_lamp === 'shelter') mercy++;
    else if (o.act1_lamp === 'open_road') sever++;
    if (o.act2_bell === 'private_copies') mercy++;
    else if (o.act2_bell === 'post_names') sever++;
    if (o.act3_name === 'keep_well') mercy++;
    else if (o.act3_name === 'burn_deed') sever++;
    if (o.act4_anvil === 'forge_axles') mercy++;
    else if (o.act4_anvil === 'old_ring_edge') sever++;
    if (o.act5_truth === 'stand_together' || o.act5_truth === 'shared_dawn_spark') mercy++;
    else if (o.act5_truth === 'sever_hearth') sever++;
    if (mercy > 0 || sever > 0) oathStance = mercy >= sever ? 'mercy' : 'sever';
  }

  const lampLit = state.flags.seventhLampHome === true;
  const smithAxles =
    state.v7Oaths?.act4_anvil === 'forge_axles' ||
    state.quests.gate_axle === 'complete' ||
    state.flags.chronicle_thirty_hinges === 'share';
  const campPartners = campfireCompanions(state);

  const bellPosted = state.v7Oaths?.act2_bell
    ? state.v7Oaths.act2_bell === 'post_names'
    : state.flags.chronicle_witness_roll === 'publish' || state.flags.bellRollFiled === true;
  const whiteClothStair =
    state.flags.prologueRescued === true ||
    state.flags.seventhLampHome === true ||
    state.v7Oaths?.act1_lamp === 'open_road';

  const saltBurned =
    state.v7Oaths?.act3_name === 'burn_deed' ||
    state.flags.chronicle_salt_receipt === 'copy';
  const ferryHome =
    state.defeated.includes('tidalwidow') ||
    state.quests.q3 === 'complete' ||
    state.quests.tide_ferry === 'complete';

  const southBanner =
    state.defeated.includes('frostking') ||
    state.quests.q4 === 'complete' ||
    state.quests.banner_hem === 'complete' ||
    state.flags.chronicle_return_order === 'signal';
  const openGate =
    state.v7Oaths?.act4_anvil === 'forge_axles' ||
    state.quests.gate_axle === 'complete' ||
    state.defeated.includes('sunbeast') ||
    state.flags.chronicle_thirty_hinges === 'share';

  return {
    townId: norm,
    lampLit,
    oathStance,
    smithAxles,
    campPartners,
    bellPosted,
    whiteClothStair,
    saltBurned,
    ferryHome,
    southBanner,
    openGate,
  };
}
