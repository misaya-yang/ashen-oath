import {company} from './company';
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
    subtitle: '王冠之下，坐着上一轮的你',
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
        label: '庇护守灯：留小禾稳住守火庭防线',
        tag: '守火',
        consequenceHint: '小禾留守守火庭强化灯防，炭工助守林径；立场偏守火。',
        summary: '你选择留住第七盏窗灯的余温，让小禾在守火庭替晚归人稳住门廊。',
        legacyChronicleId: 'third_wick',
        legacyChoiceId: 'oil',
      },
      {
        id: 'open_road',
        label: '公开林路：挂高白布打通灰港路标',
        tag: '断环',
        consequenceHint: '小禾化身林口信使，解锁灰林旧工坊残响线索；立场偏断环。',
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
    subtitle: '白鸦自白按钟旧罪，东岸二十九名何去何从',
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
    subtitle: '阿兰与弥娅残响诀别，代签盐契当烧还是当留',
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
    subtitle: '索恩崩溃坦白锁门旧债，门轴与重刃如何取舍',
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
        consequenceHint: '索恩将亲临焚日熔炉敲响停炉钟助战，铁砧重现学徒；立场偏守火。',
        summary: '你将旧图分给两岸工匠共铸三十六对门轴，索恩重新扛起停炉重锤。',
        legacyChronicleId: 'thirty_hinges',
        legacyChoiceId: 'share',
      },
      {
        id: 'old_ring_edge',
        label: '催逼旧环锻法：倾力淬炼斩神重刃',
        tag: '断环',
        consequenceHint: '决绝备战焚日熔炉，战后索恩留锤冷炉独自远行；立场偏断环。',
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
    subtitle: '轮回真相揭破，你在守火庭直面璃灯的隐瞒',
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
        consequenceHint: '与璃灯割席，获「独行孤焰」意志印记，终局独面无王座；立场偏断环。',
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
              playerBeat(state, 'grim', '小禾的第七盏窗灯熄了。你把炭窑路封死了。'),
              {speakerId: 'rootwarden', speakerName: '缠根监守·赫尔', speakerTag: '第一执誓者', expression: 'sorrow', side: 'right', text: '王命说，根不能松。根一松，灰潮就要漫过林子。', cue: 'ember'},
              playerBeat(state, 'grim', '可树下的活人，等不到你盼的那个春天。'),
            ]
          : [
              {speakerId: 'rootwarden', speakerName: '缠根监守·赫尔', speakerTag: '第一执誓者', expression: 'grim', side: 'right', text: '王命尚在……踩过界碑的人，休想惊动根脉。'},
              playerBeat(state, 'grim', '守火庭的第七扇窗黑了。让出这条林路。'),
              {speakerId: 'rootwarden', speakerName: '缠根监守·赫尔', speakerTag: '第一执誓者', expression: 'sorrow', side: 'right', text: '我守的不是王冠，是根下还没开完的脸。', cue: 'ember'},
              playerBeat(state, 'grim', '那我便斩断这枚根誓，替活人点灯。'),
            ],
      };
    }
    case 'bellsaint': {
      const hasRoll = state.claims['proof:belltower:original'] === true || state.flags.bellRollFiled === true;
      return {
        id: 'boss_open_bellsaint',
        title: '第十三钟室 · 无声钟圣',
        subtitle: '第二幕首领对峙',
        backdrop: 'assets/bg-bellcrypt-hd.webp',
        beats: hasRoll
          ? [
              {speakerId: 'bellsaint', speakerName: '无声钟圣·伊瑟尔', speakerTag: '第二执誓者', expression: 'grim', side: 'right', text: '安静。这座圣堂容不下多余的哭声。'},
              playerBeat(state, 'grim', '《第十三响原页》在我手里。背面有二十九个名字。', 'flash'),
              {speakerId: 'bellsaint', speakerName: '无声钟圣·伊瑟尔', speakerTag: '第二执誓者', expression: 'sorrow', side: 'right', text: '你把那页纸带来了？！埃瑟说它早该烂在铅匣里！', cue: 'shake'},
              {speakerId: 'bellsaint', speakerName: '无声钟圣·伊瑟尔', speakerTag: '第二执誓者', expression: 'grim', side: 'right', text: '若让他们醒来记起东桥那夜，谁来替我们闭眼！'},
            ]
          : [
              {speakerId: 'bellsaint', speakerName: '无声钟圣·伊瑟尔', speakerTag: '第二执誓者', expression: 'neutral', side: 'right', text: '十二声报灾足矣。第十三声，本就不该响起。'},
              playerBeat(state, 'grim', '东岸二十九户人家的声音，被你缝进了钟舌。'),
              {speakerId: 'bellsaint', speakerName: '无声钟圣·伊瑟尔', speakerTag: '第二执誓者', expression: 'sorrow', side: 'right', text: '我给他们静默，是为了让活着的人不必发疯。', cue: 'ember'},
              playerBeat(state, 'grim', '把声誓印交出来。活人与死者，都该自己说话。'),
            ],
      };
    }
    case 'tidalwidow': {
      const hasAlanClue =
        (state.npcBonds?.wanderer?.stage ?? 0) >= 2 ||
        (state.affinity?.wanderer ?? 0) >= 3 ||
        state.flags.tideFerryHome === true ||
        state.quests.lantern_book === 'complete';
      return {
        id: 'boss_open_tidalwidow',
        title: '退潮庭 · 潮汐孀后',
        subtitle: '第三幕首领对峙',
        backdrop: 'assets/bg-drowned-hd.webp',
        beats: hasAlanClue
          ? [
              {speakerId: 'tidalwidow', speakerName: '潮汐孀后·弥娅', speakerTag: '第三执誓者', expression: 'neutral', side: 'right', text: '又一个替城主收账的巡烬者？名字沉井，便不再痛。'},
              playerBeat(state, 'warm', '阿兰托我带块焦痕木牌给你。他说你总把麦饼烤焦。', 'flash'),
              {speakerId: 'tidalwidow', speakerName: '潮汐孀后·弥娅', speakerTag: '第三执誓者', expression: 'sorrow', side: 'right', text: '烤焦的……麦饼？阿兰？！埃瑟说他已经过桥了！', cue: 'shake'},
              {speakerId: 'tidalwidow', speakerName: '潮汐孀后·弥娅', speakerTag: '第三执誓者', expression: 'grim', side: 'right', text: '别再念那个名字！井水一旦倒灌，所有人都会溺死！'},
            ]
          : [
              {speakerId: 'tidalwidow', speakerName: '潮汐孀后·弥娅', speakerTag: '第三执誓者', expression: 'neutral', side: 'right', text: '你也来归还一个名字？可这座城，已记不起任何人。'},
              playerBeat(state, 'grim', '水底的盐契写着「代后人应允」——你替谁签的字？'),
              {speakerId: 'tidalwidow', speakerName: '潮汐孀后·弥娅', speakerTag: '第三执誓者', expression: 'sorrow', side: 'right', text: '埃瑟说，忘掉痛就能撑过这一冬。我信了他。', cue: 'ember'},
              playerBeat(state, 'warm', '可岸上还有人点着灯，一直在等你记住他的名字。'),
            ],
      };
    }
    case 'frostking': {
      const hasPanyue = state.profession === 'guardian' || state.assistJob === 'guardian';
      return {
        id: 'boss_open_frostking',
        title: '霜王骨坛 · 霜骸王',
        subtitle: '第四幕首领对峙',
        backdrop: 'assets/bg-frostpeak-hd.webp',
        beats: hasPanyue
          ? [
              {speakerId: 'frostking', speakerName: '霜骸王·罗德', speakerTag: '第四执誓者', expression: 'grim', side: 'right', text: '风雪未停，谁准你擅离北坡队列？'},
              playerBeat(state, 'sorrow', '磐岳到了。陛下——那封归令，我迟了整整一冬。', 'flash'),
              {speakerId: 'frostking', speakerName: '霜骸王·罗德', speakerTag: '第四执誓者', expression: 'sorrow', side: 'right', text: '……是你？山下的三十六扇门，当年究竟开了没有？', cue: 'shake'},
              {speakerId: 'frostking', speakerName: '霜骸王·罗德', speakerTag: '第四执誓者', expression: 'grim', side: 'right', text: '举盾！让我看看，活下来的弟兄有没有忘了归路！'},
            ]
          : [
              {speakerId: 'frostking', speakerName: '霜骸王·罗德', speakerTag: '第四执誓者', expression: 'grim', side: 'right', text: '我的远征尚未结束。山的另一边，一定还有太阳。'},
              playerBeat(state, 'sorrow', '你背后的残旗缝着归令。远征军是被锁死在门外的。'),
              {speakerId: 'frostking', speakerName: '霜骸王·罗德', speakerTag: '第四执誓者', expression: 'grim', side: 'right', text: '胡言！守火庭答应过会为伤兵留门！', cue: 'shake'},
              playerBeat(state, 'grim', '那就让我斩碎冰枷，送你的弟兄们下山回家。'),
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
              playerBeat(state, 'warm', '炉门今晚必开。索拉，再撑最后一程！', 'flash'),
            ]
          : [
              {speakerId: 'sunbeast', speakerName: '噬日狮·索拉', speakerTag: '第五执誓者', expression: 'grim', side: 'right', text: '吼——！（日核熔炉轰鸣，灼链死死绞紧焦黑狮鬃）', cue: 'shake'},
              playerBeat(state, 'sorrow', '炉壁上画着追绿蝶的幼狮……索恩一直在唤你索拉。'),
              {speakerId: 'sunbeast', speakerName: '噬日狮·索拉', speakerTag: '第五执誓者', expression: 'sorrow', side: 'right', text: '呜吼——！（烈焰翻涌，它已分不清来人是锁还是钥匙）', cue: 'ember'},
              playerBeat(state, 'grim', '我会斩断锁住正午的铁链，让这座炉子今夜停火。'),
            ],
      };
    }
    case 'ringless': {
      const {mercy, sever} = oathStanceCounts(state);
      const bothProofs = state.flags.seventhLampHome === true && state.flags.bellRollFiled === true;
      const aetherSecond = bothProofs
        ? '第七扇窗亮了，二十九个名字也抄回了岸边。真像当年。'
        : sever > mercy
          ? '一路斩断旧誓，你倒比我更狠心。熄灯后的冬夜谁来扛？'
          : '你一路扶着活人走来。现在告诉我，西桥的人今晚睡在哪？';
      const heroReply =
        state.v7Oaths?.act5_truth === 'shared_dawn_spark'
          ? '这一次不一样。城门外站着的，不止我一个人。'
          : state.v7Oaths?.act5_truth === 'sever_hearth'
            ? '我不是谁的薪柴，也不是上一轮的你。拔剑吧。'
            : '我带着两岸的实证而来。王冠之下，不该只剩你一人。';
      return {
        id: 'boss_open_ringless',
        title: '无王之座 · 两代巡烬者',
        subtitle: '终幕信念总决战',
        backdrop: 'assets/bg-throne-hd.webp',
        beats: [
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '上一轮巡烬者', expression: 'neutral', side: 'right', text: '你终于走上这级台阶。比上一轮的你，多带了些火气。'},
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '上一轮巡烬者', expression: 'grim', side: 'right', text: aetherSecond},
          playerBeat(state, 'grim', heroReply, 'flash'),
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '上一轮巡烬者', expression: 'sorrow', side: 'right', text: '那就用剑证明——你接得住王冠，或扛得住无环的夜！', cue: 'ember'},
        ],
      };
    }
    default:
      return null;
  }
}

export function bossFinalBreath(bossId: string, state: CampaignState): StoryScene | null {
  switch (bossId) {
    case 'rootwarden':
      return {
        id: 'boss_breath_rootwarden',
        title: '临终一刻 · 西桥半砖',
        subtitle: '第一幕余波',
        backdrop: 'assets/bg-ashwood-hd.webp',
        beats: [
          {speakerId: 'rootwarden', speakerName: '缠根监守·赫尔', speakerTag: '根誓松动', expression: 'sorrow', side: 'right', text: '根誓松了……树，还会再开花么？', cue: 'ember'},
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '烬影初现', expression: 'grim', side: 'right', text: '赫尔松手了。救下树下的孩子——你现在很得意？', cue: 'shake'},
          {speakerId: 'keeper', speakerName: '守火人·璃灯', speakerTag: '守火庭回响', expression: 'grim', side: 'left', text: '退后！别接他的话，那是西桥的——'},
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '烬影初现', expression: 'sorrow', side: 'right', text: '焦黑的桥砖。根誓一松，灰港的灰潮提前三日涨了。', cue: 'ember'},
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '烬影初现', expression: 'grim', side: 'right', text: '你救了眼前的小禾，却把两百人推向断桥。去灰港听钟吧。'},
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
          playerBeat(state, 'grim', '声誓印已落。回城，把东岸的旧账彻底摊开。'),
        ],
      };
    case 'tidalwidow':
      return {
        id: 'boss_breath_tidalwidow',
        title: '临终一刻 · 呼唤真名',
        subtitle: '第三幕余波',
        backdrop: 'assets/bg-drowned-hd.webp',
        beats: [
          {speakerId: 'tidalwidow', speakerName: '潮汐孀后·弥娅', speakerTag: '忆誓回潮', expression: 'sorrow', side: 'right', text: '潮水退了……那个总把麦饼烤焦的人，一直在等我。', cue: 'ember'},
          {speakerId: 'tidalwidow', speakerName: '潮汐孀后·弥娅', speakerTag: '忆誓回潮', expression: 'warm', side: 'right', text: '我记得他的名字了。替我告诉阿兰——别只写亡者了。'},
          {speakerId: 'wanderer', speakerName: '寻名者·阿兰', speakerTag: '记名之人', expression: 'sorrow', side: 'left', text: '弥娅……你真的认出我了。可这纸盐契，往后该归谁？', cue: 'flash'},
          playerBeat(state, 'warm', '带回忆誓印。是留井安眠还是烧尽旧契，我们回岸定。'),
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
          playerBeat(state, 'grim', '骨誓印到手了。这笔铁砧之债，该当面清算。'),
        ],
      };
    case 'sunbeast':
      return {
        id: 'boss_breath_sunbeast',
        title: '临终一刻 · 炉中鸟鸣',
        subtitle: '第五幕余波 · 终极揭晓',
        backdrop: 'assets/bg-sunforge-hd.webp',
        beats: [
          {speakerId: 'sunbeast', speakerName: '噬日狮·索拉', speakerTag: '日誓归昼', expression: 'warm', side: 'right', text: '（锁链尽断，炉海骤静——熔炉深处首次传来清脆鸟鸣）', cue: 'ember'},
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '炉口拦截', expression: 'grim', side: 'right', text: '五枚誓印齐了。你真以为，璃灯只是碰巧捞起了你？', cue: 'flash'},
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '炉口拦截', expression: 'sorrow', side: 'right', text: '你是她送上的第几轮巡烬者？上一轮的我，就是现在的你。'},
          playerBeat(state, 'grim', '上一轮的我……就是你？！回守火庭，当面问清璃灯！', 'shake'),
        ],
      };
    case 'ringless':
      return {
        id: 'boss_breath_ringless',
        title: '临终一刻 · 两岸开门',
        subtitle: '终幕落幕',
        backdrop: 'assets/bg-throne-hd.webp',
        beats: [
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '冠落人归', expression: 'sorrow', side: 'right', text: '王冠滑落了……原来不靠我一个人顶着，天也没塌。', cue: 'ember'},
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '冠落人归', expression: 'warm', side: 'right', text: '你看殿外——城门，原来已经能从两边推开了。', cue: 'flash'},
          playerBeat(state, 'warm', '这枚断开的无王之环，我带回守火庭的长桌前。'),
          {speakerId: 'aether', speakerName: '无王者·埃瑟', speakerTag: '冠落人归', expression: 'neutral', side: 'right', text: '去吧。这一次，换你在长桌前写下明天的答案。'},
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
        ? '需先点亮第七窗灯、抄录东岸 29 名，并达成 2 位核心同伴 4 阶心结'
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
  switch (actId) {
    case 'act1_lamp':
      return {
        id: 'town_act1_lamp',
        title: '熄灯潮 · 窗灯之誓',
        subtitle: '第一幕现场誓约抉择',
        backdrop: 'assets/bg-sanctuary-hd.webp',
        beats: [
          {speakerId: 'keeper', speakerName: '守火人·璃灯', speakerTag: '守火庭', expression: 'grim', side: 'right', text: '埃瑟那块西桥砖没撒谎。根誓一松，灰潮提早三日逼近了。'},
          {speakerId: 'xiaohe', speakerName: '巡夜灯童·小禾', speakerTag: '第七窗灯', expression: 'sorrow', side: 'left', text: '林口白布还在飘……要是现在封路，炭窑那边的人就回不来了！'},
          {speakerId: 'keeper', speakerName: '守火人·璃灯', speakerTag: '守火庭', expression: 'sorrow', side: 'right', text: '留火守庭能稳住眼前；公开林路，灰潮便会直冲门栏。'},
          {
            speakerId: 'keeper',
            speakerName: '守火人·璃灯',
            speakerTag: '第一誓约',
            expression: 'neutral',
            side: 'right',
            text: '第一道誓约由你裁断。第七盏窗灯，照屋里，还是照林外？',
            choices: buildOathChoices('act1_lamp', state),
          },
        ],
      };
    case 'act2_bell':
      return {
        id: 'town_act2_bell',
        title: '第十三响 · 无目之罪',
        subtitle: '第二幕现场誓约抉择',
        backdrop: 'assets/world/town-greyharbor.webp',
        beats: [
          {speakerId: 'mentor', speakerName: '无目剑师·白鸦', speakerTag: '钟楼旧人', expression: 'sorrow', side: 'right', text: '我的眼睛不是战伤。是东桥塌那晚，我自己用炽灰烫盲的。', cue: 'ember'},
          playerBeat(state, 'grim', '白鸦师父……当年帮埃瑟按住第十三响钟舌的人，有你？'),
          {speakerId: 'mentor', speakerName: '无目剑师·白鸦', speakerTag: '钟楼旧人', expression: 'grim', side: 'right', text: '西桥活了三百一十七人，东岸二十九户却连一声警钟都没听见！', cue: 'shake'},
          {
            speakerId: 'mentor',
            speakerName: '无目剑师·白鸦',
            speakerTag: '第二誓约',
            expression: 'sorrow',
            side: 'right',
            text: '原页在你手里。这二十九个名字，钉上钟楼，还是私下送还？',
            choices: buildOathChoices('act2_bell', state),
          },
        ],
      };
    case 'act3_name':
      return {
        id: 'town_act3_name',
        title: '退潮之名 · 弥娅诀别',
        subtitle: '第三幕现场誓约抉择',
        backdrop: 'assets/world/town-moonquay.webp',
        beats: [
          {speakerId: 'wanderer', speakerName: '寻名者·阿兰', speakerTag: '沉月水岸', expression: 'sorrow', side: 'right', text: '我找了半辈子那个烤焦麦饼的人……原来她就睡在月井底下。', cue: 'ember'},
          playerBeat(state, 'warm', '弥娅临终记起了你。她说，别让册子里只剩下亡者的名字。'),
          {speakerId: 'wanderer', speakerName: '寻名者·阿兰', speakerTag: '沉月水岸', expression: 'grim', side: 'right', text: '盐契背面写着「代后人应允」——埃瑟连未出生的人都押进了水里。'},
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
        backdrop: 'assets/world/town-frostwatch.webp',
        beats: [
          {speakerId: 'smith', speakerName: '失臂铁匠·索恩', speakerTag: '西桥共犯', expression: 'sorrow', side: 'right', text: '罗德的远征军不是冻死在山里。是被我和埃瑟亲手关死在门外的。', cue: 'shake'},
          playerBeat(state, 'grim', '那夜炉里明明还有铁——你们为什么不修北坡的三十六对门轴？'),
          {speakerId: 'smith', speakerName: '失臂铁匠·索恩', speakerTag: '西桥共犯', expression: 'grim', side: 'right', text: '铸环只要一刻钟，修门要敲一夜！我赔了左臂，却赔不起徒弟！', cue: 'ember'},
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
          playerBeat(state, 'grim', '埃瑟就是上一轮的我。你早知结局，却只肯分六段告诉我？', 'shake'),
          {speakerId: 'keeper', speakerName: '守火人·璃灯', speakerTag: '灯火对质', expression: 'grim', side: 'right', text: '我不敢一次说破——怕你知道结局后，连第一扇窗灯都不肯去救！'},
          {
            speakerId: 'keeper',
            speakerName: '守火人·璃灯',
            speakerTag: '第五誓约',
            expression: 'sorrow',
            side: 'right',
            text: '无王之座就在门外。这一次，你还要替这座城走上台阶吗？',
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
        sharedDawnPrereqsMet(state)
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
      oaths.act1_lamp === 'open_road'
        ? '她系上树冠的白布成了灰林与灰港之间的路标。如今小禾提着第七盏窗灯往返渡口，带每一个晚归的人认路回家。'
        : state.flags.seventhLampHome === true
          ? '第七扇窗的灯再也没有熄过。小禾学会了替别人修剪灯芯，夜里推开窗，便能看见西桥上亮成一串的回灯。'
          : '雾散以后，炭窑下路的白布仍迎风招展。守火庭的新一盏窗灯亮起时，小禾在门口挂上了崭新的铜铃。',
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
    text:
      ending === 'shared_dawn'
        ? `「${hero?.vow ?? '余火长明'}」——${partner ? `你与${partner.name}并肩` : '你'}带着两岸实证推开了三十六扇旧门，把黎明还给了每一盏肯亮起来的窗灯。`
        : ending === 'break'
          ? `无王之环碎作晨风。${partner ? `你与${partner.name}收起染灰的兵刃` : '你收起染灰的兵刃'}，在无人为神的清冽清晨里，踏上了不再兜回原点的新路。`
          : `你把王冠搁在众人触手可及的矮凳上，在值夜簿第一页签下名字。${partner ? `${partner.name}笑着把次夜的班排在了你后面。` : '这一次，守夜的人不再孤身一人。'}`,
  };

  return [keeperCard, smithCard, mentorCard, wandererCard, xiaoheCard, aetherCard, heroCard];
}
