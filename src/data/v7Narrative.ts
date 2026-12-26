import {company} from './company';
import {riverDeedRecord} from '../domain/riverWatch';
import {riverEpilogue} from './riverEpilogue';
import {bondScene} from './v7BondScenes';
import type {StoryBreakId} from './v7Companions';
import type {PathId} from './advancedArts';
import type {CampaignState} from '../domain/types';
import {
  CORE_TOWN_NPC_IDS,
  SHARED_DAWN_KEEPER,
  SHARED_DAWN_LINES,
  V7_ENDING_IDS,
  V7_OATH_ACT_IDS,
  sharedDawnPrereqsMet,
  v7EndingArt,
  type ChapterTitleCardDef,
  type CoreTownNpcId,
  type EpilogueCardDef,
  type StoryBeat,
  type StoryChoice,
  type StoryExpression,
  type StoryScene,
  type V7EndingDef,
  type V7EndingId,
  type V7OathActId,
  type V7OathDef,
} from './v7NarrativeCore';

export * from './v7NarrativeCore';

export const CHAPTER_TITLE_CARDS: readonly ChapterTitleCardDef[] = [
  {
    id: 'chapter_act1',
    actNum: '第一幕',
    regionId: 'ashwood',
    dungeonId: 'rootcourt',
    title: '灰烬林',
    subtitle: '第七盏窗灯熄灭时，林外还有归人',
    backdrop: 'assets/bg-ashwood-hd.webp',
  },
  {
    id: 'chapter_act2',
    actNum: '第二幕',
    regionId: 'bellcrypt',
    dungeonId: 'belltower',
    title: '钟墓城',
    subtitle: '十二声报灾，第十三声被谁按住',
    backdrop: 'assets/bg-bellcrypt-hd.webp',
  },
  {
    id: 'chapter_act3',
    actNum: '第三幕',
    regionId: 'drowned',
    dungeonId: 'tidalwell',
    title: '沉月水都',
    subtitle: '潮水洗去姓名，却留着未凉的灯',
    backdrop: 'assets/bg-drowned-hd.webp',
  },
  {
    id: 'chapter_act4',
    actNum: '第四幕',
    regionId: 'frostpeak',
    dungeonId: 'bonepass',
    title: '霜骸山',
    subtitle: '整支远征军，被锁在归途门外',
    backdrop: 'assets/bg-frostpeak-hd.webp',
  },
  {
    id: 'chapter_act5',
    actNum: '第五幕',
    regionId: 'sunforge',
    dungeonId: 'sunworks',
    title: '焚日熔炉',
    subtitle: '一刻钟铸环，一千年未开炉门',
    backdrop: 'assets/bg-sunforge-hd.webp',
  },
  {
    id: 'chapter_act6',
    actNum: '终幕',
    regionId: 'throne',
    dungeonId: 'hollowthrone',
    title: '无王之座',
    subtitle: '殿门外的三声，等了整整一夜',
    backdrop: 'assets/bg-throne-hd.webp',
  },
];

export function chapterCardForDungeon(dungeonId: string): ChapterTitleCardDef | null {
  return CHAPTER_TITLE_CARDS.find(card => card.dungeonId === dungeonId) ?? null;
}

export const V7_OATHS: Record<V7OathActId, V7OathDef> = {
  act1_lamp: {
    id: 'act1_lamp',
    actNum: '第一幕',
    title: '窗灯之誓',
    subtitle: '灰潮压境，第七盏窗灯该照向屋里还是林外',
    bossId: 'rootwarden',
    npcId: 'keeper',
    townId: 'sanctuary',
    legacyChronicleId: 'third_wick',
    sceneId: 'town_act1_lamp',
    options: [
      {
        id: 'shelter',
        label: '庇护守灯 · 让炭工进庭避风',
        tag: '守火',
        consequenceHint: '守住门廊的灯火，炭工今夜能挤进暖屋。',
        summary: '你把门廊让给来不及过河的炭工，约好将第七盏灯留在屋里。',
        legacyChronicleId: 'third_wick',
        legacyChoiceId: 'oil',
      },
      {
        id: 'open_road',
        label: '公开林路：挂高白布打通灰港路标',
        tag: '断环',
        consequenceHint: '白布引人穿林，灰潮也会沿路逼近庭院。',
        summary: '你将白布系上林口高枝，提前为灰港归人撕开一条直面灰潮的活路。',
        legacyChronicleId: 'third_wick',
        legacyChoiceId: 'cloth',
      },
    ],
  },
  act2_bell: {
    id: 'act2_bell',
    actNum: '第二幕',
    title: '第十三响',
    subtitle: '东岸二十九人的名字，交给谁来念',
    bossId: 'bellsaint',
    npcId: 'mentor',
    townId: 'greyharbor',
    legacyChronicleId: 'witness_roll',
    sceneId: 'town_act2_bell',
    options: [
      {
        id: 'private_copies',
        label: '私下誊交亲属：护住弦生与码头暗线',
        tag: '守火',
        consequenceHint: '保住灰港暗线与隐秘渡灯，白鸦心结留待终章释放；立场偏守火。',
        summary: '你与白鸦连夜誊抄名册，悄悄递回东岸亲属手中，保住暗渡灯火。',
        legacyChronicleId: 'witness_roll',
        legacyChoiceId: 'copies',
      },
      {
        id: 'post_names',
        label: '当众张贴 29 名：将旧案钉上钟楼外墙',
        tag: '断环',
        consequenceHint: '灰港钟楼挂起醒目名榜，白鸦彻底直面旧罪释怀；立场偏断环。',
        summary: '你一锤锤将二十九个名字钉上钟楼外墙，白鸦终于签下自己的姓名。',
        legacyChronicleId: 'witness_roll',
        legacyChoiceId: 'publish',
      },
    ],
  },
  act3_name: {
    id: 'act3_name',
    actNum: '第三幕',
    title: '名字归属',
    subtitle: '月井底下的盐契，能替后人签到哪一天',
    bossId: 'tidalwidow',
    npcId: 'wanderer',
    townId: 'moonquay',
    legacyChronicleId: 'salt_receipt',
    sceneId: 'town_act3_name',
    options: [
      {
        id: 'keep_well',
        label: '保留月井安眠：仅还活人契书',
        tag: '守火',
        consequenceHint: '沉月水都维持宁静长明灯，阿兰长留月井伴弥娅；立场偏守火。',
        summary: '你留下月井的安眠长灯，阿兰合上亡者册，选择守在弥娅身边看潮。',
        legacyChronicleId: 'salt_receipt',
        legacyChoiceId: 'return',
      },
      {
        id: 'burn_deed',
        label: '焚毁代签盐契：唤醒沉月真名',
        tag: '断环',
        consequenceHint: '沉月退潮显露真实水镜，阿兰立志为生者记名入席终章；立场偏断环。',
        summary: '你烧尽「代后人应允」的盐契，阿兰擦干泪水，改写一本生者名录。',
        legacyChronicleId: 'salt_receipt',
        legacyChoiceId: 'copy',
      },
    ],
  },
  act4_anvil: {
    id: 'act4_anvil',
    actNum: '第四幕',
    title: '铁砧之债',
    subtitle: '最后一炉铁，够开几扇门',
    bossId: 'frostking',
    npcId: 'smith',
    townId: 'frostwatch',
    legacyChronicleId: 'thirty_hinges',
    sceneId: 'town_act4_anvil',
    options: [
      {
        id: 'forge_axles',
        label: '共铸 36 门轴：分图予众，共担旧债',
        tag: '守火',
        consequenceHint: '初见索拉，索恩敲响停炉钟，预破 15% 架势。',
        summary: '你将旧图分给两岸工匠共铸三十六对门轴，索恩重新扛起停炉重锤。',
        legacyChronicleId: 'thirty_hinges',
        legacyChoiceId: 'share',
      },
      {
        id: 'old_ring_edge',
        label: '催逼旧环锻法：倾力淬炼斩神重刃',
        tag: '断环',
        consequenceHint: '索恩封炉，索拉的锁链要由你独力斩断。',
        summary: '你逼索恩以旧环秘法淬出斩神利刃，他默默敲完最后一锤便封了炉。',
        legacyChronicleId: 'thirty_hinges',
        legacyChoiceId: 'watch',
      },
    ],
  },
  act5_truth: {
    id: 'act5_truth',
    actNum: '第五幕',
    title: '灯火对质',
    subtitle: '守火人把哪一页藏在了值夜簿背面',
    bossId: 'sunbeast',
    npcId: 'keeper',
    townId: 'sanctuary',
    legacyChronicleId: 'empty_chair',
    sceneId: 'town_act5_truth',
    options: [
      {
        id: 'sever_hearth',
        label: '「你把我当成替死的薪柴。」',
        tag: '断环',
        consequenceHint: '与璃灯割席，独自回应埃瑟的质问。',
        summary: '你斩断替人赴死的轮回默契，不再替任何人的愧疚去当薪柴。',
        legacyChronicleId: 'empty_chair',
        legacyChoiceId: 'stand',
      },
      {
        id: 'stand_together',
        label: '「你也只是怕再死一人。换我替你看完日出。」',
        tag: '守火',
        consequenceHint: '璃灯卸下千年防备同行，温暖收束守火羁绊；立场偏守火。',
        summary: '你接过璃灯藏了一千年的重担，约好这一回一起走到天亮。',
        legacyChronicleId: 'empty_chair',
        legacyChoiceId: 'open',
      },
      {
        id: 'shared_dawn_spark',
        label: '「这一次不一样——门外不止我一个人了。」',
        tag: '隐藏',
        consequenceHint: '点燃真结局「众火同明」引信，于无王长桌解锁隐藏第三结局！',
        summary: '你带着两岸实证与众人心火立誓：天亮不必靠神环，也不必独行。',
        legacyChronicleId: 'empty_chair',
        legacyChoiceId: 'open',
      },
    ],
  },
};

export const V7_OATH_LIST: readonly V7OathDef[] = V7_OATH_ACT_IDS.map(id => V7_OATHS[id]);

export const V7_ENDINGS: Record<V7EndingId, V7EndingDef> = {
  rekindle: {
    id: 'rekindle',
    title: '结局 · 长明守望',
    subtitle: '你成为最后一位守火人',
    choice: '续火：守住眼前的人',
    tradeoff: '保住西桥的灯，让大家先过这个冬天。往后由你承担守火和交班。',
    art: v7EndingArt('rekindle'),
    lines: [
      '你把火种送回环心，将王冠放在众人都能够到的矮凳上。西桥依然亮着，城里人有了一整个冬天修好下山的旧门。',
      '孩子问，火要烧多久。你把值夜簿摊开，写上第一个换班的日子。替众人做主的那一个位置，今夜起也要有人来接班。',
      '埃瑟没有再登上台阶。他给东岸的来客留了座位，听他们一句一句讲完那晚没来得及说出的话。',
      '璃灯带来两碗热水。一碗递给你，一碗放在下一位守夜人的位子上。',
    ],
    keeper: '你的热水还搁在这儿。下一位守夜人刚在值夜簿上写了名字，你喝完就能去睡。',
  },
  break: {
    id: 'break',
    title: '结局 · 无王黎明',
    subtitle: '世间从此，无人需要成为神',
    choice: '断环：把明天还给众生',
    tradeoff: '放下环火的支撑，眼前有一段路要摸黑走。以后的灯由众人自己点。',
    art: v7EndingArt('break'),
    lines: [
      '你将掌中的烬印压入环的缺口，根、声、忆、骨与日各自散去。西桥的灯一盏盏熄灭。没有人马上欢呼。',
      '第一夜有人摸黑背起老人，有人沿坡打起火把。一座失去支撑的旧棚垮在身后，天快亮时，最后一班船终于靠岸。',
      '埃瑟在早船边迎向东岸来客。有人认出了他，也有人当面问起断桥那晚的事。这一回，他留下来等到他们说完。',
      '天光落到水面时，璃灯蹲下去洗了洗手。“原来是这个颜色。”她说。',
    ],
    keeper: '早船回来了。我在码头洗完手才上来。你有空也去坐坐，水上那层光，我从前没见过。',
  },
  shared_dawn: {
    id: 'shared_dawn',
    title: '真结局 · 众火同明',
    subtitle: '三十六门尽开，两岸共迎晨光',
    choice: '同明：分火于众，共推旧门',
    tradeoff: '既不以孤身替天续火，也不让众生独陷长夜。把誓火分给两岸愿意彼此点灯的人。',
    art: v7EndingArt('shared_dawn'),
    hidden: true,
    lines: [...SHARED_DAWN_LINES],
    keeper: SHARED_DAWN_KEEPER,
  },
};

export const V7_ENDING_LIST: readonly V7EndingDef[] = V7_ENDING_IDS.map(id => V7_ENDINGS[id]);

function activeHeroName(state: CampaignState): string {
  const path: PathId = state.profession ?? state.classId;
  return company[path]?.name ?? '巡烬者';
}

function playerBeat(
  state: CampaignState,
  expression: StoryExpression,
  text: string,
  cue?: StoryBeat['cue'],
): StoryBeat {
  return {
    speakerId: 'player',
    speakerName: activeHeroName(state),
    speakerTag: '余火誓团 · 巡烬者',
    expression,
    side: 'left',
    text,
    ...(cue ? {cue} : {}),
  };
}

function ferryBeat(text: string, expression: StoryExpression = 'neutral'): StoryBeat {
  return {
    speakerId: 'sangjiu',
    speakerName: '扳闸人·桑九',
    speakerTag: '灰港断桥 · 渡铃传声',
    expression, side: 'right', text,
  };
}

/** A bell can carry news in the main scene even if the hero never called
 * back. Only a recorded crossing allows someone to credit a specific deed. */
function riverNews(state: CampaignState, index: number, unheard: string, answer: string, divert: string) {
  const reply = riverDeedRecord(state, index)?.reply;
  return reply === 'answer' ? answer : reply === 'divert' ? divert : unheard;
}

const answerTheKnocks: Record<PathId, string> = {
  swordsman: '听见了。小禾，往后退！这把断刃，劈开一道锁还够用。',
  mage: '听见了。下一阵雾往东走，我借星光给你照条路。',
  paladin: '听见了。谁也别替她发誓。她想回家，我替她开门。',
  assassin: '听见了。小禾，再敲一次，把看守的眼睛引过去。',
  guardian: '听见了。小禾，等盾落地，就往我背后跑。',
  priest: '听见了。等我砸开锁，你再敲三下。我得知道你平安。',
  elementalist: '听见了。炉子里也有人这么敲过。这回我一定赶上。',
};

const theLastKnock: Record<PathId, string> = {
  swordsman: '我把断刃的另一半从西桥砖缝里拔了出来。两截正好，作一副门闩。',
  mage: '我在师父的潮汐图上添了一条线。顺着它，两岸的人能在涨潮前碰头。',
  paladin: '折断的徽章挂上了钟舌。东岸每逢起雾，谁都能来敲第十三声。',
  assassin: '旧账的最后一行是我的名字。我没划掉它，在门外多点了一盏灯。',
  guardian: '这一次我亲自把归令送到最后一排，等最后一个人过门，才卸下盾。',
  priest: '我从锤头上截下一小块铜，给矿井口铸了只报平安的铃。',
  elementalist: '我拆开了炉门。这一回，里面敲三下，外面就有人答三下。',
};

export function prologueOpeningScene(state: CampaignState): StoryScene {
  return {
    id: 'prologue_opening',
    title: '序章 · 林径劫灯',
    subtitle: '第七盏窗灯熄灭的夜里',
    backdrop: 'assets/bg-sanctuary-hd.webp',
    beats: [
      {
        speakerId: 'keeper',
        speakerName: '守火人·璃灯',
        speakerTag: '守火庭 · 替无名者留灯',
        expression: 'grim',
        side: 'right',
        text: '嘘。第七扇窗黑了。听，灯座在响……两短，一长。',
        cue: 'ember',
      },
      {
        speakerId: 'xiaohe',
        speakerName: '巡夜灯童·小禾',
        speakerTag: '林径求救',
        expression: 'sorrow',
        side: 'right',
        text: '璃灯姐姐，听得到吗？烬骨抢了窗灯。笼子在林径，我拿发簪敲的……',
        cue: 'shake',
      },
      {
        speakerId: 'keeper',
        speakerName: '守火人·璃灯',
        speakerTag: '守火庭 · 托付',
        expression: 'sorrow',
        side: 'right',
        text: '小禾，别松手！巡烬者，跟着这三声走。趁灰潮还没盖住林径。',
      },
      playerBeat(
        state,
        'grim',
        answerTheKnocks[state.profession ?? state.classId],
        'flash',
      ),
    ],
  };
}

function oathStanceCounts(state: CampaignState): {mercy: number; sever: number} {
  let mercy = 0;
  let sever = 0;
  for (const actId of V7_OATH_ACT_IDS) {
    const picked = state.v7Oaths?.[actId];
    if (!picked) continue;
    const opt = V7_OATHS[actId].options.find(o => o.id === picked);
    if (!opt) continue;
    if (opt.tag === '断环') sever++;
    else mercy++;
  }
  return {mercy, sever};
}

function carriesNameToken(state: CampaignState) {
  return (state.npcBonds?.wanderer?.stage ?? 0) >= 2 ||
    (state.affinity?.wanderer ?? 0) >= 3 ||
    state.flags.tideFerryHome === true ||
    state.quests.lantern_book === 'complete';
}

/** Same evidence drives both the cutscene and the one-shot combat intervention. */
export function storyBreakFor(boss: string, state: CampaignState): StoryBreakId | undefined {
  if (state.defeated.includes(boss)) return;
  const kind = boss === 'tidalwidow' && carriesNameToken(state) ? 'mia_name'
    : boss === 'sunbeast' && state.v7Oaths?.act4_anvil === 'forge_axles' ? 'sola_bell' : undefined;
  return kind && !state.seenBeats?.includes('story-break:' + kind) ? kind : undefined;
}

export function bossColdOpen(bossId: string, state: CampaignState): StoryScene | null {
  switch (bossId) {
    case 'rootwarden': {
      const rescued = state.flags.prologueRescued === true || state.flags.seventhLampHome === true;
      return {
        id: 'boss_open_rootwarden',
        title: '盘根誓庭 · 缠根监守',
        subtitle: '第一幕首领对峙',
        backdrop: 'assets/bg-ashwood-hd.webp',
        beats: rescued
          ? [
              {speakerId: 'rootwarden', speakerName: '缠根监守·赫尔', speakerTag: '第一执誓者', expression: 'grim', side: 'right', text: '脚步放轻些。莫踩坏我刚扶起来的嫩芽。'},
              playerBeat(state, 'grim', '小禾说烬骨听你的号令。为什么抢走第七盏窗灯？'),
              {speakerId: 'rootwarden', speakerName: '缠根监守·赫尔', speakerTag: '第一执誓者', expression: 'sorrow', side: 'right', text: '你把耳朵贴在树上。听见水响了么？我一松手，灰潮就要下山。', cue: 'ember'},
              playerBeat(state, 'grim', '听见了。还有人在树底下喊娘。赫尔，把根挪开。'),
            ]
          : [
              {speakerId: 'rootwarden', speakerName: '缠根监守·赫尔', speakerTag: '第一执誓者', expression: 'grim', side: 'right', text: '王命尚在……踩过界碑的人，休想惊动根脉。'},
              playerBeat(state, 'grim', '守火庭的第七扇窗黑了。让出这条林路。'),
              {speakerId: 'rootwarden', speakerName: '缠根监守·赫尔', speakerTag: '第一执誓者', expression: 'sorrow', side: 'right', text: '根下就是灰潮。你再往前一步，整片林子都得陪葬。', cue: 'ember'},
              playerBeat(state, 'grim', '树洞里还关着个孩子。你守着根，我替她开路。'),
            ],
      };
    }
    case 'bellsaint': {
      const lamp = state.v7Oaths?.act1_lamp;
      const warning = lamp === 'shelter'
        ? '守火庭的炭工一宿没合眼。他们等着听灰港的报潮钟。你为何扣着它？'
        : lamp === 'open_road'
          ? '林口的白布一直挂到渡口了。能见路，听不见潮，你叫船怎么靠岸？'
          : '东岸二十九人的声音，被你缝进了钟舌。';
      const hasRoll = state.claims['proof:belltower:original'] === true || state.flags.bellRollFiled === true;
      return {
        id: 'boss_open_bellsaint',
        title: '第十三钟室 · 无声钟圣',
        subtitle: '第二幕首领对峙',
        backdrop: 'assets/bg-bellcrypt-hd.webp',
        beats: hasRoll
          ? [
              {speakerId: 'bellsaint', speakerName: '无声钟圣·伊瑟尔', speakerTag: '第二执誓者', expression: 'grim', side: 'right', text: '安静。这座圣堂容不下多余的哭声。'},
              ...(lamp ? [playerBeat(state, 'grim', warning)] : []),
              ferryBeat('我每送过去一个，就往红绳上穿一枚铜筹。伊瑟尔，你听得见他们走路吗？'),
              playerBeat(state, 'grim', state.flags.bellRollFiled
                ? '弦生抄过《第十三响原页》。背面有二十九个名字。'
                : '《第十三响原页》在我手里。背面有二十九个名字。', 'flash'),
              {speakerId: 'bellsaint', speakerName: '无声钟圣·伊瑟尔', speakerTag: '第二执誓者', expression: 'sorrow', side: 'right', text: '你把那页纸带来了？！埃瑟说它早该烂在铅匣里！', cue: 'shake'},
              {speakerId: 'bellsaint', speakerName: '无声钟圣·伊瑟尔', speakerTag: '第二执誓者', expression: 'grim', side: 'right', text: '若让他们醒来记起东桥那夜，谁来替我们闭眼！'},
            ]
          : [
              {speakerId: 'bellsaint', speakerName: '无声钟圣·伊瑟尔', speakerTag: '第二执誓者', expression: 'neutral', side: 'right', text: '十二声报灾足矣。第十三声，本就不该响起。'},
              playerBeat(state, 'grim', warning),
              ferryBeat('我每送过去一个，就往红绳上穿一枚铜筹。这声音你也要捂住？'),
              {speakerId: 'bellsaint', speakerName: '无声钟圣·伊瑟尔', speakerTag: '第二执誓者', expression: 'sorrow', side: 'right', text: '我给他们静默，是为了让活着的人不必发疯。', cue: 'ember'},
              playerBeat(state, 'grim', '把声誓印交出来。活人与死者，都该自己说话。'),
            ],
      };
    }
    case 'tidalwidow': {
      const hasAlanClue = carriesNameToken(state);
      const bell = state.v7Oaths?.act2_bell;
      const testimony = bell === 'private_copies'
        ? '送去东岸的抄本，有一封被退了回来。收信人的名字竟在井底。'
        : '钟楼贴出的名字昨夜少了一个。雨水把它冲回了你这口井。';
      const exchange: StoryBeat[] = hasAlanClue ? [
        {speakerId: 'tidalwidow', speakerName: '潮汐孀后·弥娅', speakerTag: '第三执誓者', expression: 'neutral', side: 'right', text: '又一个替城主收账的巡烬者？名字沉井，便不再痛。'},
        playerBeat(state, 'warm', state.seenBeats?.includes('bond_wanderer_2')
          ? '阿兰托我带块焦痕木牌给你。他说你总把麦饼烤焦。'
          : '弥娅。岸边有个人还记得你烤焦的麦饼。他叫阿兰。你记得他吗？', 'flash'),
        {speakerId: 'tidalwidow', speakerName: '潮汐孀后·弥娅', speakerTag: '第三执誓者', expression: 'sorrow', side: 'right', text: '烤焦的……麦饼？阿兰？！埃瑟说他已经过桥了！', cue: 'shake'},
        {speakerId: 'tidalwidow', speakerName: '潮汐孀后·弥娅', speakerTag: '第三执誓者', expression: 'grim', side: 'right', text: '别再念那个名字！井水一旦倒灌，所有人都会溺死！'},
      ] : [
        {speakerId: 'tidalwidow', speakerName: '潮汐孀后·弥娅', speakerTag: '第三执誓者', expression: 'neutral', side: 'right', text: '你也来归还一个名字？可这座城，已记不起任何人。'},
        playerBeat(state, 'grim', '水底的盐契写着「代后人应允」——你替谁签的字？'),
        {speakerId: 'tidalwidow', speakerName: '潮汐孀后·弥娅', speakerTag: '第三执誓者', expression: 'sorrow', side: 'right', text: '埃瑟说，忘掉痛就能撑过这一冬。我信了他。', cue: 'ember'},
        playerBeat(state, 'warm', '可岸上还有人点着灯，一直在等你记住他的名字。'),
      ];
      return {
        id: 'boss_open_tidalwidow',
        title: '退潮庭 · 潮汐孀后',
        subtitle: '第三幕首领对峙',
        backdrop: 'assets/bg-drowned-hd.webp',
        beats: [
          ...(bell ? [playerBeat(state, 'grim', testimony)] : []),
          ferryBeat('渡口的册子只收船钱，不记人名。劳你问问井底，今夜可有人落水？','grim'),
          ...exchange,
        ],
      };
    }
    case 'frostking': {
      const hasPanyue = state.profession === 'guardian' || state.assistJob === 'guardian';
      const tide = state.v7Oaths?.act3_name;
      const order = tide === 'burn_deed'
        ? '盐契烧完，井里浮出一角军旗。罗德，你可看过旗背？'
        : '阿兰守井时捞到一封没寄出的家书。信里说，归令就缝在旗背。';
      const exchange: StoryBeat[] = hasPanyue ? [
        {speakerId: 'frostking', speakerName: '霜骸王·罗德', speakerTag: '第四执誓者', expression: 'grim', side: 'right', text: '谁在喊归令？北坡的兵，报上你的姓名！'},
        state.profession === 'guardian'
          ? playerBeat(state, 'sorrow', '磐岳到了。陛下——那封归令，我迟了整整一冬。', 'flash')
          : {speakerId: 'guardian', speakerName: '磐岳', speakerTag: '北坡旧部', expression: 'sorrow', side: 'left', text: '是我，磐岳。送迟了那封归令的人，是我。', cue: 'flash'},
        {speakerId: 'frostking', speakerName: '霜骸王·罗德', speakerTag: '第四执誓者', expression: 'sorrow', side: 'right', text: '……是你？山下的三十六扇门，当年究竟开了没有？', cue: 'shake'},
        {speakerId: 'frostking', speakerName: '霜骸王·罗德', speakerTag: '第四执誓者', expression: 'grim', side: 'right', text: '举盾！让我看看，活下来的弟兄有没有忘了归路！'},
      ] : [
        {speakerId: 'frostking', speakerName: '霜骸王·罗德', speakerTag: '第四执誓者', expression: 'grim', side: 'right', text: '我的远征尚未结束。山的另一边，一定还有太阳。'},
        playerBeat(state, 'sorrow', tide ? '守门人比你们早三天接到归令。可这栏「全员到家」，是谁替你们画的押？' : '旗背缝着归令。守门人替你们画了押，可门压根没开。'),
        {speakerId: 'frostking', speakerName: '霜骸王·罗德', speakerTag: '第四执誓者', expression: 'grim', side: 'right', text: '胡言！守火庭答应过会为伤兵留门！', cue: 'shake'},
        playerBeat(state, 'grim', '那就让我斩碎冰枷，送你的弟兄们下山回家。'),
      ];
      return {
        id: 'boss_open_frostking',
        title: '霜王骨坛 · 霜骸王',
        subtitle: '第四幕首领对峙',
        backdrop: 'assets/bg-frostpeak-hd.webp',
        beats: [
          ...(tide ? [playerBeat(state, 'grim', order)] : []),
          ferryBeat('劳驾翻翻北坡那本归营簿。灰港领的铜筹，照的就是山上这套规矩。'),
          ...exchange,
        ],
      };
    }
    case 'sunbeast': {
      const smithJoins = state.v7Oaths?.act4_anvil === 'forge_axles';
      return {
        id: 'boss_open_sunbeast',
        title: '日核铸堂 · 噬日狮',
        subtitle: '第五幕首领对峙',
        backdrop: 'assets/bg-sunforge-hd.webp',
        beats: smithJoins
          ? [
              {speakerId: 'smith', speakerName: '失臂铁匠·索恩', speakerTag: '停炉之钟', expression: 'sorrow', side: 'left', text: '索拉！听见这声停炉钟了吗——是我来晚了一千年！', cue: 'shake'},
              {speakerId: 'sunbeast', speakerName: '噬日狮·索拉', speakerTag: '第五执誓者', expression: 'sorrow', side: 'right', text: '吼——！呜……（焦锁剧震，一根锁日铁链应声崩断！）', cue: 'ember'},
              {speakerId: 'smith', speakerName: '失臂铁匠·索恩', speakerTag: '停炉之钟', expression: 'grim', side: 'left', text: '巡烬者，替我斩断剩下的锁链！放它回有风的草地！'},
              playerBeat(state, 'warm', '索拉，听我敲三下。你往有风的地方跑，我给你开门！', 'flash'),
            ]
          : [
              {speakerId: 'sunbeast', speakerName: '噬日狮·索拉', speakerTag: '第五执誓者', expression: 'grim', side: 'right', text: '吼——！（日核熔炉轰鸣，灼链死死绞紧焦黑狮鬃）', cue: 'shake'},
              playerBeat(state, 'sorrow', state.v7Oaths?.act4_anvil === 'old_ring_edge'
                ? '索恩没来。你认出这柄刃上的气味了吗？它和你的锁链出自同一炉铁。'
                : '炉壁上画着追绿蝶的幼狮……索恩一直在唤你索拉。'),
              {speakerId: 'sunbeast', speakerName: '噬日狮·索拉', speakerTag: '第五执誓者', expression: 'sorrow', side: 'right', text: '呜吼——！（烈焰翻涌，它已分不清来人是锁还是钥匙）', cue: 'ember'},
              playerBeat(state, 'grim', '索拉，往后退。等锁链一断，咱们都能腾出手了。'),
            ],
      };
    }
    case 'ringless': {
      const {mercy, sever} = oathStanceCounts(state);
      const lamp = state.flags.seventhLampHome === true;
      const roll = state.flags.bellRollFiled === true;
      const aetherSecond = lamp && roll
        ? '第七扇窗亮了，二十九个名字也抄回了岸边。还有谁没到？'
        : lamp ? '第七扇窗是亮了。东岸那些人，谁来替他们敲门？'
        : roll ? '二十九个名字抄齐了。可林子里，第七扇窗还黑着。'
        : sever > mercy ? '你一路斩断旧誓。西桥的灯灭了，今夜谁去接班？'
        : '等你走到这里，西桥又冷了一夜。明晚，你还能回来吗？';
      const heroReply =
        state.v7Oaths?.act5_truth === 'shared_dawn_spark'
          ? '这一次不一样。城门外站着的，不止我一个人。'
          : state.v7Oaths?.act5_truth === 'sever_hearth'
            ? '那我就把门卸了。谁也休想替下一个人答应。'
            : state.v7Oaths?.act5_truth === 'stand_together'
              ? '我跟璃灯约好了。她从里面开，我在外面接。'
              : '我也怕听不见回答。所以今晚我得把门敲回去。';
      return {
        id: 'boss_open_ringless',
        title: '无王之座 · 两代巡烬者',
        subtitle: '终幕信念总决战',
        backdrop: 'assets/bg-throne-hd.webp',
        beats: [
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '上一轮巡烬者', expression: 'neutral', side: 'right', text: '我也听过那三声。那夜我在门外等到天明，璃灯没开门。'},
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '上一轮巡烬者', expression: 'grim', side: 'right', text: aetherSecond},
          playerBeat(state, 'grim', heroReply, 'flash'),
          ...(state.v7Oaths?.act4_anvil === 'old_ring_edge'
            ? [playerBeat(state, 'neutral', '索恩封炉了。可两岸的学徒把自家铺门都卸了，正抬着旧铁去铸门轴。')]
            : []),
          ferryBeat(riverNews(state, 5,
            '桑九还在。这两岸的渡铃，今夜都系在你那扇门上。敲吧，我听着。',
            '两岸的人轮着牵绳，我登岸了。你们俩谁有空，替我把红绳解开？',
            '浮桥放平了，渡棚冲没了。我在岸上，回头还得找你搭把手。'), 'warm'),
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '上一轮巡烬者', expression: 'grim', side: 'right', text: '真要开门？那就接下我这一击。让门外的人听见你的回答。', cue: 'ember'},
        ],
      };
    }
    default:
      return null;
  }
}

export function bossFinalBreath(bossId: string, state: CampaignState): StoryScene | null {
  const childSafe = state.flags.prologueRescued || state.flags.seventhLampHome;
  switch (bossId) {
    case 'rootwarden':
      return {
        id: 'boss_breath_rootwarden',
        title: '临终一刻 · 西桥半砖',
        subtitle: '第一幕余波',
        backdrop: 'assets/bg-ashwood-hd.webp',
        beats: [
          {speakerId: 'rootwarden', speakerName: '缠根监守·赫尔', speakerTag: '根誓松动', expression: 'sorrow', side: 'right', text: '根誓松了……树，还会再开花么？', cue: 'ember'},
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '烬影初现', expression: 'grim', side: 'right', text: '看看根底下这半块桥砖。潮痕到哪儿了？', cue: 'shake'},
          {speakerId: 'keeper', speakerName: '守火人·璃灯', speakerTag: '守火庭回响', expression: 'grim', side: 'left', text: '西桥的砖……遭了。根誓一松，灰潮提前三天到了灰港！'},
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '烬影初现', expression: 'grim', side: 'right', text: riverDeedRecord(state,0)
            ? '铜筹还攥在你手里。两百个人过桥，你听见了几声脚步？'
            : childSafe ? '你救下了小禾。今夜断桥上那两百个人，你还来得及救吗？' : '树洞里一个孩子，断桥上两百个人。巡烬者，先救哪头？'},
          ferryBeat(riverNews(state, 0,
            '喂，数人头的，让一让！我叫桑九。灰港的闸归我扳，钟楼那口警钟归你敲。',
            '分批过的都到了。那个光脚的小丫头，刚把湿鞋穿上就跑来替我数人。',
            '炭棚板子铺上了，炭也淋透了。老炭头守着桥尾，非说还有个人没过来。'), 'grim'),
          ferryBeat(riverNews(state, 0,
            (childSafe ? '渡铃通六地。' : '别落下树洞里的孩子！') + '回废弃炭窑敲渡铃，我在滩头等你。手记里能补听。',
            '奇了，筹穿满了，她还在数。你去灰港，封蜡墓市有口钟，叫他们一个个答。',
            '可红绳上两百枚筹都齐了。你去灰港的封蜡墓市敲钟，叫他们挨个答。')),
        ],
      };
    case 'bellsaint':
      return {
        id: 'boss_breath_bellsaint',
        title: '临终一刻 · 钟舌松开',
        subtitle: '第二幕余波',
        backdrop: 'assets/bg-bellcrypt-hd.webp',
        beats: [
          {speakerId: 'bellsaint', speakerName: '无声钟圣·伊瑟尔', speakerTag: '声誓解封', expression: 'sorrow', side: 'right', text: '银线……断了。原来钟楼外，还有人在等第十三声。', cue: 'ember'},
          {speakerId: 'bellsaint', speakerName: '无声钟圣·伊瑟尔', speakerTag: '声誓解封', expression: 'warm', side: 'right', text: '别再按住钟舌了……让他们，把话说完。'},
          {speakerId: 'mentor', speakerName: '无目剑师·白鸦', speakerTag: '昔日同谋', expression: 'sorrow', side: 'left', text: '……是我当年帮埃瑟按住了钟舌。回城后，我全告诉你。'},
          ferryBeat(riverNews(state, 1,
            '怪了。红绳上两百枚铜筹，岸上挤来挤去，怎么只有一百九十九个人？',
            '一声报一个，挨个点过。两百枚铜筹，岸上只答了一百九十九声。',
            '割下的钟绳拦住了浮桥。两百枚铜筹，手牵手数了三回，一百九十九个人。'), 'grim'),
          playerBeat(state, 'grim', '少了一个。先听白鸦说完，再去沉月查渡位。别把今晚这人也漏了。'),
          {speakerId: 'wanderer', speakerName: '寻名者·阿兰', speakerTag: '守火庭来讯', expression: 'sorrow', side: 'left', text: '你要去沉月？走前来守火庭找我。有块焦痕木牌，我想托你带给一个人。'},
        ],
      };
    case 'tidalwidow':
      return {
        id: 'boss_breath_tidalwidow',
        title: '临终一刻 · 呼唤真名',
        subtitle: '第三幕余波',
        backdrop: 'assets/bg-drowned-hd.webp',
        beats: [
          {speakerId: 'tidalwidow', speakerName: '潮汐孀后·弥娅', speakerTag: '忆誓回潮', expression: 'sorrow', side: 'right', text: '潮水退了……那个每次都肯吃完焦饼的人，还在岸上等我。', cue: 'ember'},
          {speakerId: 'tidalwidow', speakerName: '潮汐孀后·弥娅', speakerTag: '忆誓回潮', expression: 'warm', side: 'right', text: '我记得他的名字了。替我告诉阿兰——别只写亡者了。'},
          {speakerId: 'wanderer', speakerName: '寻名者·阿兰', speakerTag: '记名之人', expression: 'sorrow', side: 'left', text: '弥娅……你真的认出我了。可这纸盐契，往后该归谁？', cue: 'flash'},
          {speakerId: 'wanderer', speakerName: '寻名者·阿兰', speakerTag: '沉月渡灶', expression: 'warm', side: 'left',
            text: riverNews(state, 2,
              '先添双筷子。扳闸的人总比吃饭的人晚到。她那份，我给留在锅里。',
              '我从灶膛边舀了热水，垫在闸台那碗饭底下。弥娅教我的，凉得慢。',
              '刚才那只空碗在河面上引路，我看见了。拿我的碗，给扳闸人盛饭吧。')},
          ferryBeat('先别洗锅。再劳驾瞧瞧筹孔边上的指印，霜骸山的归营簿上也有。', 'warm'),
          playerBeat(state, 'grim', '盐契带回岸上定。再往北走，查查谁在替没回来的人画押。'),
        ],
      };
    case 'frostking':
      return {
        id: 'boss_breath_frostking',
        title: '临终一刻 · 旗背归令',
        subtitle: '第四幕余波',
        backdrop: 'assets/bg-frostpeak-hd.webp',
        beats: [
          {speakerId: 'frostking', speakerName: '霜骸王·罗德', speakerTag: '骨誓消融', expression: 'sorrow', side: 'right', text: '原来旗背真有归令……弟兄们是输给了那扇打不开的门。', cue: 'ember'},
          {speakerId: 'frostking', speakerName: '霜骸王·罗德', speakerTag: '骨誓消融', expression: 'warm', side: 'right', text: '传令……收旗，回家。替我去看看，山下的门开了没有。'},
          {speakerId: 'smith', speakerName: '失臂铁匠·索恩', speakerTag: '昔日铸环人', expression: 'sorrow', side: 'left', text: '是我和埃瑟锁死了山门……回铁砧前，我认这笔债。', cue: 'shake'},
          playerBeat(state, 'grim', riverDeedRecord(state, 3)
            ? '归营簿末尾的指印，穿个孔就算人到。桑九，你也拿这招糊弄我们？'
            : '归营簿末尾有个拇指印，穿了孔才算人到。桑九，最后那枚铜筹是谁的？'),
          ferryBeat(riverNews(state, 3,
            '我的。我先把自己的穿上了。闸杆一松，最后那条船就得砸在底下。',
            '嗯，穿了我自己的。一个人顶一刻，轮到最后一个，谁送那人上岸？',
            '嗯，我的。担架木抵着闸杆，手还松不得。伤员上了岸，得靠人抬着往回走。'), 'sorrow'),
          playerBeat(state, 'grim', '第二百个人，是你。索恩，这幅旧闸图你看看。焚日炉的铁能替她搭把手吗？', 'flash'),
        ],
      };
    case 'sunbeast':
      return {
        id: 'boss_breath_sunbeast',
        title: '临终一刻 · 炉中鸟鸣',
        subtitle: '第五幕余波 · 门外的人',
        backdrop: 'assets/bg-sunforge-hd.webp',
        beats: [
          {speakerId: 'sunbeast', speakerName: '噬日狮·索拉', speakerTag: '日誓归昼', expression: 'warm', side: 'right', text: '（锁链尽断，炉海骤静——熔炉深处首次传来清脆鸟鸣）', cue: 'ember'},
          ferryBeat(riverNews(state, 4,
            '听，炉子歇了。我这闸把还硌着手。你说，放它一刻，会怎样？',
            '试模一声响，活销扣住了！先别松绳。把销带来环轴底下，得装到真闸上。',
            '双眼配重，绳子正好能穿过去。带到环轴底下，西边挂，东边压。我替你数三声。'), 'neutral'),
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '炉口拦截', expression: 'grim', side: 'right', text: '放她上岸，你去扳闸？承认吧，总得有个人留在门外。', cue: 'flash'},
          playerBeat(state, 'grim', '你怎么知道，那个人愿意？'),
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '炉口拦截', expression: 'sorrow', side: 'right', text: '因为我答应过璃灯。上一轮的你，就是我。我在门外敲了一整夜。'},
          playerBeat(state, 'sorrow', '那晚留在门外的是你……我要回守火庭，问璃灯为什么没开门。', 'shake'),
        ],
      };
    case 'ringless':
      return {
        id: 'boss_breath_ringless',
        title: '冠落人归 · 两岸开门',
        subtitle: '第六幕余波 · 回敲',
        backdrop: 'assets/bg-throne-hd.webp',
        beats: [
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '冠落人归', expression: 'sorrow', side: 'right', text: '王冠滑落了……原来不靠我一个人顶着，天也没塌。', cue: 'ember'},
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '冠落人归', expression: 'warm', side: 'right', text: '听，殿门外……两短一长。这回是谁在等？', cue: 'flash'},
          playerBeat(state, 'warm', state.seenBeats?.includes('bond_xiaohe_4')
            ? '小禾教我的。听见这三声，就得数数，门外还少谁。'
            : '第七盏窗灯的暗号。可光是听见了，门外的人哪知道？'),
          ferryBeat(riverNews(state, 5,
            '桑九在。听得见就回敲，别让我对着一根红绳干等。',
            '两百人到齐。还有一个人没答应。喂，门里面那位，轮到你了。',
            '渡棚冲走了，铃倒没丢。两百人都听着呢。门里那位，你还在吗？'), 'warm'),
          playerBeat(state, 'warm', '（叩了两下，按住门板）埃瑟，长的那一声，你来。'),
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '冠落人归', expression: 'warm', side: 'right', text: '（长长一声。门外应声笑了。）……我在。长桌边，给我也留把椅子。', cue: 'ember'},
        ],
      };
    default:
      return null;
  }
}

function buildOathChoices(actId: V7OathActId, state: CampaignState): StoryChoice[] {
  const oath = V7_OATHS[actId];
  const prereqs = sharedDawnPrereqsMet(state);
  return oath.options.map(opt => {
    const lockedReason =
      actId === 'act5_truth' && opt.id === 'shared_dawn_spark' && !prereqs
        ? '点亮第七窗灯、抄录东岸 29 名，守火庭两人完成心结或羁绊达 Lv.4'
        : undefined;
    return {
      id: opt.id,
      label: opt.label,
      tag: opt.tag,
      consequenceHint: opt.consequenceHint,
      oathAct: actId,
      ...(lockedReason ? {lockedReason} : {}),
    };
  });
}

function townOathScene(actId: V7OathActId, state: CampaignState): StoryScene {
  const childSafe = state.flags.prologueRescued || state.flags.seventhLampHome;
  switch (actId) {
    case 'act1_lamp':
      return {
        id: 'town_act1_lamp',
        title: '熄灯潮 · 窗灯之誓',
        subtitle: '第一幕现场誓约抉择',
        backdrop: 'assets/bg-sanctuary-hd.webp',
        beats: [
          {speakerId: 'keeper', speakerName: '守火人·璃灯', speakerTag: '守火庭', expression: 'grim', side: 'right', text: '埃瑟那块西桥砖没撒谎。根誓一松，灰潮提早三日逼近了。'},
          childSafe
            ? {speakerId: 'xiaohe', speakerName: '巡夜灯童·小禾', speakerTag: '第七窗灯', expression: 'sorrow', side: 'left', text: '林口白布还在飘……要是现在封路，炭窑那边的人就回不来了！'}
            : playerBeat(state, 'sorrow', '小禾还没回来。我得走炭窑下路，去藏灯树洞接她。'),
          {speakerId: 'keeper', speakerName: '守火人·璃灯', speakerTag: '守火庭', expression: 'sorrow', side: 'right', text: '门廊挤一挤，还能住下炭工。要是把灯举到林口，灰潮也会循着路来。'},
          playerBeat(state, 'grim', '桑九还在等警钟。先把窗灯安顿好，我上灰港钟楼。'),
          {
            speakerId: 'keeper',
            speakerName: '守火人·璃灯',
            speakerTag: '第一誓约',
            expression: 'neutral',
            side: 'right',
            text: state.flags.seventhLampHome
              ? '第七盏窗灯，照屋里，还是照林外？'
              : '等你找回第七盏窗灯，是把它留在屋里，还是拿去照亮林路？',
            choices: buildOathChoices('act1_lamp', state),
          },
        ],
      };
    case 'act2_bell':
      return {
        id: 'town_act2_bell',
        title: '第十三响 · 无目之罪',
        subtitle: '第二幕现场誓约抉择',
        backdrop: 'assets/world/town-greyharbor-stage.webp',
        beats: [
          {speakerId: 'mentor', speakerName: '无目剑师·白鸦', speakerTag: '钟楼旧人', expression: 'sorrow', side: 'right', text: '我的眼睛不是战伤。是东桥塌那晚，我自己用炽灰烫盲的。', cue: 'ember'},
          playerBeat(state, 'grim', '师父，你当年按住第十三响的时候，底下也有人在敲渡铃吗？'),
          {speakerId: 'mentor', speakerName: '无目剑师·白鸦', speakerTag: '钟楼旧人', expression: 'grim', side: 'right', text: '有。西桥过去三百一十七人。东岸二十九人，把指节敲出了血。', cue: 'shake'},
          {speakerId: 'mentor', speakerName: '无目剑师·白鸦', speakerTag: '钟楼旧人', expression: 'sorrow', side: 'right', text: '我只听，没敢回敲。今晚少的那个人，你去沉月查。别跟我一样。'},
          {
            speakerId: 'mentor',
            speakerName: '无目剑师·白鸦',
            speakerTag: '第二誓约',
            expression: 'sorrow',
            side: 'right',
            text: state.claims['proof:belltower:original'] || state.flags.bellRollFiled
              ? '原页上的二十九个名字，钉上钟楼，还是私下送还？'
              : state.quests.q2 === 'complete'
                ? '我还记得他们的名字。先写下来，原页日后去铅封衣室取。'
                : '这二十九个名字我记得。原页在铅封衣室，拿去给弦生，才算有了凭据。',
            choices: buildOathChoices('act2_bell', state),
          },
        ],
      };
    case 'act3_name':
      return {
        id: 'town_act3_name',
        title: '退潮之名 · 弥娅诀别',
        subtitle: '第三幕现场誓约抉择',
        backdrop: 'assets/world/town-moonquay-stage.webp',
        beats: [
          {speakerId: 'wanderer', speakerName: '寻名者·阿兰', speakerTag: '沉月水岸', expression: 'sorrow', side: 'right', text: '我找了半辈子那个烤焦麦饼的人……原来她就睡在月井底下。', cue: 'ember'},
          playerBeat(state, 'warm', '弥娅临终记起了你。她说，别让册子里只剩下亡者的名字。'),
          {speakerId: 'wanderer', speakerName: '寻名者·阿兰', speakerTag: '沉月水岸', expression: 'grim', side: 'right', text: '井底的盐契背面，是埃瑟的字。连没出生的人，他都替他们签了。'},
          playerBeat(state, 'sorrow', '桑九指给我的筹孔，正好穿透那个指印。我要上霜骸山，看看最早那本归营簿。'),
          {
            speakerId: 'wanderer',
            speakerName: '寻名者·阿兰',
            speakerTag: '第三誓约',
            expression: 'sorrow',
            side: 'right',
            text: '烧掉它，整座水都会痛醒；留着它，弥娅便能留在宁静井水里。',
            choices: buildOathChoices('act3_name', state),
          },
        ],
      };
    case 'act4_anvil':
      return {
        id: 'town_act4_anvil',
        title: '铁砧之债 · 三十六扇门',
        subtitle: '第四幕现场誓约抉择',
        backdrop: 'assets/world/town-frostwatch-stage.webp',
        beats: [
          {speakerId: 'smith', speakerName: '失臂铁匠·索恩', speakerTag: '西桥共犯', expression: 'sorrow', side: 'right', text: '罗德的远征军不是冻死在山里。是被我和埃瑟亲手关死在门外的。', cue: 'shake'},
          playerBeat(state, 'grim', '那夜炉里明明还有铁——你们为什么不修北坡的三十六对门轴？'),
          {speakerId: 'smith', speakerName: '失臂铁匠·索恩', speakerTag: '西桥共犯', expression: 'grim', side: 'right', text: '铸环只要一刻钟，修门要敲一夜！我赔了左臂，却赔不起徒弟！', cue: 'ember'},
          {speakerId: 'smith', speakerName: '失臂铁匠·索恩', speakerTag: '焚日旧图', expression: 'sorrow', side: 'right', text: '我认得这闸。省了半块铁，得拿个活人顶上。把图带去焚日炉。'},
          {
            speakerId: 'smith',
            speakerName: '失臂铁匠·索恩',
            speakerTag: '第四誓约',
            expression: 'sorrow',
            side: 'right',
            text: '旧锻环图就在砧上。这一回，跟我共铸门轴，还是催逼旧环重刃？',
            choices: buildOathChoices('act4_anvil', state),
          },
        ],
      };
    case 'act5_truth':
      return {
        id: 'town_act5_truth',
        title: '守火庭 · 灯火对质',
        subtitle: '第五幕终极誓约抉择',
        backdrop: 'assets/bg-sanctuary-hd.webp',
        beats: [
          {speakerId: 'keeper', speakerName: '守火人·璃灯', speakerTag: '灯火对质', expression: 'sorrow', side: 'right', text: '……是。我送你上路过四次。每一次，你都在王座前停下脚步。', cue: 'ember'},
          playerBeat(state, 'grim', '根下那块桥砖……你拿走了另一半。你知道埃瑟就是上一轮的我。', 'shake'),
          {speakerId: 'keeper', speakerName: '守火人·璃灯', speakerTag: '灯火对质', expression: 'grim', side: 'right', text: '埃瑟敲门那夜，我手里攥着钥匙。我怕打开门，又得送你走一次。'},
          playerBeat(state, 'sorrow', '所以你也没回敲。璃灯，桑九还在听。你要我怎么答她？'),
          {
            speakerId: 'keeper',
            speakerName: '守火人·璃灯',
            speakerTag: '第五誓约',
            expression: 'sorrow',
            side: 'right',
            text: '渡铃的绳头通到无王之座。你要上去，我给你开门。你还肯让我送你吗？',
            choices: buildOathChoices('act5_truth', state),
          },
        ],
      };
  }
}

function act5SparkUpgradeScene(state: CampaignState): StoryScene {
  return {
    id: 'town_act5_spark_upgrade',
    title: '守火庭 · 众火引信',
    subtitle: '隐藏真结局契机',
    backdrop: 'assets/bg-sanctuary-hd.webp',
    beats: [
      {speakerId: 'keeper', speakerName: '守火人·璃灯', speakerTag: '守火庭', expression: 'warm', side: 'right', text: '窗灯全亮了，东岸名册也抄齐了，大家都在门廊外等你。', cue: 'ember'},
      playerBeat(state, 'warm', '你看，这一次真的不一样了。两岸都有人愿意自己推门。'),
      {speakerId: 'keeper', speakerName: '守火人·璃灯', speakerTag: '守火庭', expression: 'sorrow', side: 'right', text: '原来不必只靠一个人续火，也不必让众生在黑暗里独行……'},
      {
        speakerId: 'keeper',
        speakerName: '守火人·璃灯',
        speakerTag: '真结局引信',
        expression: 'warm',
        side: 'right',
        text: '若你决意带众火上无王长桌，现在便立下这枚引信吧。',
        choices: [
          {
            id: 'shared_dawn_spark',
            label: '「这一次不一样——门外不止我一个人了。」',
            tag: '隐藏',
            consequenceHint: '点燃真结局「众火同明」引信，于无王长桌解锁隐藏第三结局！',
            oathAct: 'act5_truth',
          },
          {
            id: 'keep_current_oath',
            label: '「那句话我还算数。先把火种收好。」',
            tag: state.v7Oaths?.act5_truth === 'sever_hearth' ? '断环' : '守火',
            consequenceHint: '保留原誓，在决定结局前仍能回来找璃灯。',
          },
        ],
      },
    ],
  };
}

function npcIntroScene(npcId: CoreTownNpcId, state: CampaignState): StoryScene {
  switch (npcId) {
    case 'keeper':
      return {
        id: 'npc_intro_keeper',
        title: '窗灯余温 · 守火人璃灯',
        subtitle: '守火庭 · 核心人物剧场',
        backdrop: 'assets/bg-sanctuary-hd.webp',
        beats: [
          {speakerId: 'keeper', speakerName: '守火人·璃灯', speakerTag: '替无名者留灯', expression: 'warm', side: 'right', text: '炉上的水还热着。第七扇窗空了以后，整座庭院都冷了半分。'},
          playerBeat(state, 'neutral', '你一直守在这里——从西桥那夜起，就没离开过守火庭？'),
          {speakerId: 'keeper', speakerName: '守火人·璃灯', speakerTag: '替无名者留灯', expression: 'sorrow', side: 'right', text: '只要还有人在灰潮里赶路，门廊上的灯就不能先闭眼。', cue: 'ember'},
          {speakerId: 'keeper', speakerName: '守火人·璃灯', speakerTag: '替无名者留灯', expression: 'grim', side: 'right', text: '记住：每拔出一枚誓印，旧环都会裂开一寸。务必活着回来。'},
        ],
      };
    case 'smith':
      return {
        id: 'npc_intro_smith',
        title: '冷铁余火 · 失臂铁匠索恩',
        subtitle: '守火庭 · 核心人物剧场',
        backdrop: 'assets/bg-sanctuary-hd.webp',
        beats: [
          {speakerId: 'smith', speakerName: '失臂铁匠·索恩', speakerTag: '最后一座温热铁砧', expression: 'neutral', side: 'right', text: '把兵器搁案上来。刃口崩得不多，说明你还没学会硬拼。'},
          playerBeat(state, 'neutral', '你的左袖一直空着。真是铸那枚神环时留下的？'),
          {speakerId: 'smith', speakerName: '失臂铁匠·索恩', speakerTag: '最后一座温热铁砧', expression: 'grim', side: 'right', text: '哼，神环要的从来不是一条胳膊。它要的是往后再没人敢修门。', cue: 'shake'},
          {speakerId: 'smith', speakerName: '失臂铁匠·索恩', speakerTag: '最后一座温热铁砧', expression: 'warm', side: 'right', text: '少废话。拿好淬过的锋，别让我的锤声白响一千年。'},
        ],
      };
    case 'mentor':
      return {
        id: 'npc_intro_mentor',
        title: '听风辨刃 · 无目剑师白鸦',
        subtitle: '守火庭 · 核心人物剧场',
        backdrop: 'assets/bg-sanctuary-hd.webp',
        beats: [
          {speakerId: 'mentor', speakerName: '无目剑师·白鸦', speakerTag: '听见剑锋之前的风', expression: 'neutral', side: 'right', text: '你进门前踏碎了三片枯叶。换作在钟墓城，这够死三回了。'},
          playerBeat(state, 'grim', '你蒙着眼，却连我的换气声都听得一清二楚。'),
          {speakerId: 'mentor', speakerName: '无目剑师·白鸦', speakerTag: '听见剑锋之前的风', expression: 'sorrow', side: 'right', text: '眼睛太容易骗人。只有声音——尤其是被捂住的声音——忘不掉。', cue: 'ember'},
          {speakerId: 'mentor', speakerName: '无目剑师·白鸦', speakerTag: '听见剑锋之前的风', expression: 'grim', side: 'right', text: '到了灰港钟楼，替我听听第十三声还在不在。'},
        ],
      };
    case 'wanderer':
      return {
        id: 'npc_intro_wanderer',
        title: '未合之册 · 寻名者阿兰',
        subtitle: '守火庭 · 核心人物剧场',
        backdrop: 'assets/bg-sanctuary-hd.webp',
        beats: [
          {speakerId: 'wanderer', speakerName: '寻名者·阿兰', speakerTag: '写下归不来的人', expression: 'warm', side: 'right', text: '别急着走。若在路上听见谁临终留了名，求你替我带回一字。'},
          playerBeat(state, 'warm', '你的名册都快翻烂了。你自己要找的，究竟是谁？'),
          {speakerId: 'wanderer', speakerName: '寻名者·阿兰', speakerTag: '写下归不来的人', expression: 'sorrow', side: 'right', text: '我忘了她的名字……只记得她爱笑，还总把炉上的麦饼烤焦。', cue: 'ember'},
          {speakerId: 'wanderer', speakerName: '寻名者·阿兰', speakerTag: '写下归不来的人', expression: 'neutral', side: 'right', text: '若你去沉月水都，请替我留意井边还亮着的那一盏灯。'},
        ],
      };
    case 'xiaohe':
      return {
        id: 'npc_intro_xiaohe',
        title: '第七窗灯 · 巡夜灯童小禾',
        subtitle: '守火庭 · 核心人物剧场',
        backdrop: 'assets/bg-sanctuary-hd.webp',
        beats: [
          {speakerId: 'xiaohe', speakerName: '巡夜灯童·小禾', speakerTag: '巡夜灯童', expression: 'warm', side: 'right', text: '你回来啦！我刚替你把袖口白布重新叠好，夜里起雾也能认路。'},
          playerBeat(state, 'warm', '昨晚那阵灰雾那么冷，你一个人守着林径不害怕吗？'),
          {speakerId: 'xiaohe', speakerName: '巡夜灯童·小禾', speakerTag: '巡夜灯童', expression: 'sorrow', side: 'right', text: '怕呀。可窗灯要是黑了，桥对岸晚归的叔叔就找不着渡口了。', cue: 'ember'},
          {speakerId: 'xiaohe', speakerName: '巡夜灯童·小禾', speakerTag: '巡夜灯童', expression: 'warm', side: 'right', text: '这回换我替你看门！你打完坏家伙，一定要平平安安回来！'},
        ],
      };
  }
}

export function pendingTownStoryScene(state: CampaignState): StoryScene | null {
  if (state.ending) return null;
  const seen = (id: string) => !!state.seenBeats?.includes(id);

  if (
    state.town === 'sanctuary' &&
    state.defeated.includes('sunbeast') &&
    !state.v7Oaths?.act5_truth &&
    !seen('town_act5_truth') &&
    state.quests.q6 !== 'complete'
  ) {
    return townOathScene('act5_truth', state);
  }
  if (
    (state.town === 'frostwatch' || state.town === 'sanctuary') &&
    state.defeated.includes('frostking') &&
    !state.v7Oaths?.act4_anvil &&
    !seen('town_act4_anvil') &&
    state.quests.q5 !== 'complete'
  ) {
    return townOathScene('act4_anvil', state);
  }
  if (
    (state.town === 'moonquay' || state.town === 'sanctuary') &&
    state.defeated.includes('tidalwidow') &&
    !state.v7Oaths?.act3_name &&
    !seen('town_act3_name') &&
    state.quests.q4 !== 'complete'
  ) {
    return townOathScene('act3_name', state);
  }
  if (
    (state.town === 'greyharbor' || state.town === 'sanctuary') &&
    state.defeated.includes('bellsaint') &&
    !state.v7Oaths?.act2_bell &&
    !seen('town_act2_bell') &&
    state.quests.q3 !== 'complete'
  ) {
    return townOathScene('act2_bell', state);
  }
  if (
    state.town === 'sanctuary' &&
    state.defeated.includes('rootwarden') &&
    !state.v7Oaths?.act1_lamp &&
    !seen('town_act1_lamp') &&
    state.quests.q2 !== 'complete'
  ) {
    return townOathScene('act1_lamp', state);
  }
  return null;
}

export function npcStorySceneFor(npcId: string, state: CampaignState): StoryScene | null {
  if (!(CORE_TOWN_NPC_IDS as readonly string[]).includes(npcId)) return null;
  const id = npcId as CoreTownNpcId;
  const seen = (beatId: string) => !!state.seenBeats?.includes(beatId);

  if (!state.ending) {
    if (id === 'keeper') {
      if (state.defeated.includes('sunbeast') && !state.v7Oaths?.act5_truth) {
        return townOathScene('act5_truth', state);
      }
      if (
        state.defeated.includes('sunbeast') &&
        state.v7Oaths?.act5_truth &&
        state.v7Oaths.act5_truth !== 'shared_dawn_spark' &&
        sharedDawnPrereqsMet(state) &&
        (!seen('town_act5_spark_upgrade') || seen('bond_keeper_4'))
      ) {
        return act5SparkUpgradeScene(state);
      }
      if (state.defeated.includes('rootwarden') && !state.v7Oaths?.act1_lamp) {
        return townOathScene('act1_lamp', state);
      }
    }
    if (id === 'xiaohe' && state.defeated.includes('rootwarden') && !state.v7Oaths?.act1_lamp) {
      return townOathScene('act1_lamp', state);
    }
    if (id === 'mentor' && state.defeated.includes('bellsaint') && !state.v7Oaths?.act2_bell) {
      return townOathScene('act2_bell', state);
    }
    if (id === 'wanderer' && state.defeated.includes('tidalwidow') && !state.v7Oaths?.act3_name) {
      return townOathScene('act3_name', state);
    }
    if (id === 'smith' && state.defeated.includes('frostking') && !state.v7Oaths?.act4_anvil) {
      return townOathScene('act4_anvil', state);
    }
  }

  const visit = bondScene(id, state);
  if (visit) return visit;
  if (state.ending || state.seenBeats?.includes('bond_' + id + '_4')) return null;
  if ((id === 'wanderer' && state.seenBeats?.includes('bond_wanderer_2')) ||
    (id === 'mentor' && state.defeated.includes('bellsaint')) ||
    (id === 'keeper' && state.defeated.includes('sunbeast')) ||
    (id === 'smith' && state.defeated.includes('frostking'))) return null;
  const introId = 'npc_intro_' + id;
  if (!seen(introId)) return npcIntroScene(id, state);
  return null;
}

export function v7EpilogueCards(state: CampaignState): EpilogueCardDef[] {
  const ending = (state.ending as V7EndingId | null) ?? 'rekindle';
  const oaths = state.v7Oaths ?? {};
  const path: PathId = state.profession ?? state.classId;
  const hero = company[path];
  const partner = state.assistJob ? company[state.assistJob] : undefined;

  const keeperCard: EpilogueCardDef = {
    id: 'epilogue_keeper',
    name: '守火人·璃灯',
    role: '守火庭长灯人',
    portraitId: 'keeper',
    expression: ending === 'shared_dawn' ? 'warm' : oaths.act5_truth === 'sever_hearth' ? 'sorrow' : 'warm',
    text:
      ending === 'shared_dawn'
        ? '三十六扇门同开的清晨，璃灯第一次吹熄了值夜油灯。她坐在满桌热麦饼旁，终于不必一个人替众生守到天亮。'
        : ending === 'break'
          ? '天光落满水面时，璃灯蹲在码头洗去千年灰痕。没有神环的第一个清晨，她笑着说原来水光这样明亮。'
          : oaths.act5_truth === 'sever_hearth'
            ? '她仍按时替值夜簿换页，只是不再替后来人隐瞒真相。两碗热水之间，终于放下了坦诚的余温。'
            : '她将最后一本旧值夜簿交到你手里，自己走下石阶去看了那场迟来千年的日出。',
  };

  const smithCard: EpilogueCardDef = {
    id: 'epilogue_smith',
    name: '失臂铁匠·索恩',
    role: '三十六门铸匠',
    portraitId: 'smith',
    expression: oaths.act4_anvil === 'old_ring_edge' ? 'sorrow' : 'warm',
    text:
      oaths.act4_anvil === 'old_ring_edge'
        ? '熔炉熄火那夜，索恩将旧锤留在冷砧上，只身踏上北坡雪路去寻徒弟的衣冠冢，再未锻过一枚王印。'
        : ending === 'shared_dawn'
          ? '守火庭铁砧旁站满两岸学徒，三十六对新铸门轴俱已安妥。索恩单手敲响收工钟，笑道这回终于还清了债。'
          : '他把最后一张旧门轴图纸赠予最年轻的学徒。炉火第一次不再为王冠而燃，只为修补人间推得开的门。',
  };

  const mentorCard: EpilogueCardDef = {
    id: 'epilogue_mentor',
    name: '无目剑师·白鸦',
    role: '钟楼听证剑师',
    portraitId: 'mentor',
    expression: oaths.act2_bell === 'post_names' || ending === 'shared_dawn' ? 'warm' : 'neutral',
    text:
      oaths.act2_bell === 'post_names'
        ? '在钟楼外二十九个名字的最末一行，白鸦亲手签下了自己的姓名。他摘下染灰的缚眼布，开始教两岸孩子如何扶起同伴。'
        : '他把两份誊抄名册并排摆在酒馆木桌上，替东岸来客与西桥旧人各搬了一把椅子，安静听他们说完那夜。',
  };

  const wandererCard: EpilogueCardDef = {
    id: 'epilogue_wanderer',
    name: '寻名者·阿兰',
    role: oaths.act3_name === 'burn_deed' ? '生者名录书记' : '月井守灯人',
    portraitId: 'wanderer',
    expression: oaths.act3_name === 'burn_deed' || ending === 'shared_dawn' ? 'warm' : 'sorrow',
    text:
      oaths.act3_name === 'burn_deed'
        ? '烧尽旧盐契后，阿兰合上了沉重的亡者册。他背起新纸走遍四城，把每个活着归来的人与烤焦麦饼的香气一一记下。'
        : '阿兰长留在退潮的月井边，每日替弥娅点亮一盏长明灯。每当第一场雨落下，他便对着水面轻轻唤她的名字。',
  };

  const xiaoheCard: EpilogueCardDef = {
    id: 'epilogue_xiaohe',
    name: '巡夜灯童·小禾',
    role: '第七窗灯向导',
    portraitId: 'xiaohe',
    expression: state.flags.seventhLampHome === true ? 'warm' : 'neutral',
    text:
      !state.flags.seventhLampHome && !state.flags.prologueRescued
        ? '窗边一直留着一盏空灯座。炭工每天轮班进林，沿着小禾留在树梢的白布往下找。'
        : !state.flags.seventhLampHome
          ? '第七扇窗还空着。小禾在门口挂了只铜铃，等人来接班，一起去林径找灯。'
          : oaths.act1_lamp === 'open_road'
            ? '她系上树冠的白布成了灰林与灰港之间的路标。如今小禾提着第七盏窗灯往返渡口，带每一个晚归的人认路回家。'
            : '第七扇窗的灯再也没有熄过。小禾学会了替别人修剪灯芯，夜里推开窗，便能看见西桥上亮成一串的回灯。',
  };

  const aetherCard: EpilogueCardDef = {
    id: 'epilogue_aether',
    name: '无王者·埃瑟',
    role: '卸冠巡烬者',
    portraitId: 'aether',
    expression: ending === 'shared_dawn' ? 'warm' : 'sorrow',
    text:
      ending === 'shared_dawn'
        ? '他在无王长桌尽头坐下，第一次没有触碰王冠。面对两岸递来的名册与质问，他一句不逃，陪着众人听到了天明。'
        : state.flags.bellRollFiled === true
          ? '埃瑟把弦生的二十九人抄本带上了早船。东岸亲属逐字念完姓名，又问起断桥那夜——这一回，他等到他们全部说完。'
          : '他走下空荡的王座石阶，为东岸来客留好座位。卸下王冠以后，他终于变回了一个敢直面旧账的凡人。',
  };

  const heroCard: EpilogueCardDef = {
    id: 'epilogue_hero',
    name: hero?.name ?? '巡烬者',
    role: partner ? `余火誓团 · 与${partner.name}同行` : '余火誓团 · 巡烬者',
    portraitId: 'player',
    expression: 'warm',
    text: theLastKnock[path] + (ending === 'shared_dawn'
      ? ' 这一桌，人人都有钥匙。'
      : ending === 'break' ? ' 灯灭之后，我听见两岸都有人应声。'
        : ' 第一夜我替大家守门，第二夜的名单早已写满。'),
  };

  if (state.seenBeats?.includes('bond_keeper_4')) {
    keeperCard.text = '门外响起两短一长。璃灯没去摸灯，也没问门外是谁。两把钥匙同时拧响，门开了。';
  }
  if (state.seenBeats?.includes('bond_mentor_4')) {
    mentorCard.text = oaths.act2_bell === 'post_names'
      ? '白鸦留着被戳破的第三十行。晨练一结束，他便领着孩子们上楼，让他们亲手敲一次第十三响。'
      : '白鸦接上那半截旧绳，让归来的伤兵轮流试钟。每响一声，就有一户人家打开门。';
  }
  if (state.seenBeats?.includes('bond_xiaohe_4')) {
    xiaoheCard.text = oaths.act1_lamp === 'open_road'
      ? '小禾领着最后一队炭工穿过林口。在他们身后，白布和蓝布结在一起，成了第一条渡索。'
      : '小禾把蓝布缝成了门帘。窗下睡过一夜的炭工带来木板，在门外又架起了一间暖棚。';
  }
  if (state.seenBeats?.includes('bond_smith_4')) {
    smithCard.text = oaths.act4_anvil === 'old_ring_edge'
      ? '雪线下多了一座小碑，碑上只嵌着半个铁字。来年开春，有人把另外半个字刻在旁边，落款是师父。'
      : '三十六对门轴装好，索恩的锤柄却短了一寸。学徒们争着站到那块旧门板前，请他再刻一道。';
  }
  if (state.seenBeats?.includes('bond_wanderer_4')) {
    wandererCard.text = oaths.act3_name === 'burn_deed'
      ? '阿兰带着新册走遍四城。最后一页写满时，他翻回第一页，照着你的名字往守火庭寄了两张麦饼。'
      : '月井边多了座小炉。阿兰每天烤两张饼，头一张总要焦一点。第二张留给夜里还没回家的人。';
  }
  if (ending === 'shared_dawn' && oaths.act4_anvil === 'old_ring_edge') {
    smithCard.role = '北坡寻徒人';
    smithCard.text = '索恩封了炉。三十六对门轴，是两岸学徒拆下自家铺门，凑齐旧铁重铸的。'
      + (state.seenBeats?.includes('bond_smith_4')
        ? '最小的学徒沿雪线找到他，陪他在碑上补完了那个字。'
        : '学徒给雪线上的师父带去一封信。只写了三个字，门开了。');
  }
  const ferryman = riverEpilogue(state);
  return [keeperCard, smithCard, mentorCard, wandererCard, xiaoheCard,
    ...(ferryman ? [ferryman] : []), aetherCard, heroCard];
}
