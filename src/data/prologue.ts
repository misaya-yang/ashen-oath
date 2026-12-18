import type {DungeonDefinition} from './content';

export const PROLOGUE_DUNGEON_ID = 'prologue_ambush';
export const PROLOGUE_ROOM_KEY = 'ambush';
export const PROLOGUE_SCENE_ID = 'd_prologue_ambush';
export const PROLOGUE_CAGE_ID = 'prologue_xiaohe_cage';
export const XIAOHE_ART = 'assets/world/xiaohe-girl.webp';
export const XIAOHE_CHARM_ID = '["prologue","xiaohe-lamp-charm"]';

export const PROLOGUE_FOE_NAMES = ['抢灯灰骨', '护笼荆犬', '馋油小骨', '独眼劫灯骨'] as const;

export const PROLOGUE_DUNGEON: DungeonDefinition = {
  id: PROLOGUE_DUNGEON_ID,
  name: '序章 · 林径劫灯',
  region: 'ashwood',
  town: 'sanctuary',
  mission: 'q1',
  level: 1,
  chapter: 1,
  side: false,
  hook: '烬骨劫匪在林径拖走了守火庭的小禾与第七盏窗灯！击退劫匪，劈开囚笼救出她！',
  firstXP: 120,
  bossXP: 60,
  firstItem: 'ember_vial',
  salvage: 'soot_token',
  rooms: [{
    key: PROLOGUE_ROOM_KEY,
    sceneId: PROLOGUE_SCENE_ID,
    name: '林径劫灯 · 救下小禾',
    exits: [],
    width: 1280,
    waves: false,
    feature: '击退抢灯劫匪，劈开囚笼救出小禾！',
    foes: [
      {type: 'ashbone', x: 560, y: 425, pack: 0},
      {type: 'thornhound', x: 645, y: 492, pack: 0},
      {type: 'ashbone', x: 740, y: 418, pack: 0},
      {type: 'ashbone', x: 812, y: 470, pack: 0},
    ],
    objects: [{
      id: PROLOGUE_CAGE_ID,
      name: '劈开囚笼 · 救出小禾',
      x: 928,
      y: 452,
      prop: 'cage',
      message: '小禾：太好了——谢谢你救了我！',
    }],
    escort: {
      name: '小禾',
      body: 'xiaohe',
      start: 928,
      end: 928,
      y: 452,
    },
  }],
};

export interface PrologueBeat {
  speaker: string;
  tag: string;
  text: string;
}

export const PROLOGUE_RESCUE_DIALOGUE: readonly PrologueBeat[] = [
  {
    speaker: '小禾',
    tag: '守火庭 · 巡夜灯童',
    text: '呼……吓死我了！谢谢你救了我！他们把我往林子里拖，还把第七盏窗灯藏进了炭窑下边的树洞。我在岔路口系了白布，你认得吗？',
  },
  {
    speaker: '小禾',
    tag: '守火庭 · 巡夜灯童',
    text: '你刚才那几招好厉害！这个「暖灯护符」是我用残火丝编的，送你防身——还有路上攒的 200 烬魂和两瓶伤药也拿着！',
  },
  {
    speaker: '小禾',
    tag: '守火庭 · 巡夜灯童',
    text: '听说这群家伙是受缠根庭院的「赫尔」指使的……快跟我回守火庭找璃灯姐姐，顺便在「锻造」把兵器磨亮吧！',
  },
];

export const XIAOHE_TOPICS: readonly {title: string; text: string}[] = [
  {
    title: '那晚的林径',
    text: '我本来只是去替西桥第七户换灯芯，结果四只烬骨从枯树后面扑了出来。我在炭窑下路偷偷扯了半截袖口白布系在门边——要是你再晚来一会儿，我的窗灯就要熄了！',
  },
  {
    title: '关于「暖灯护符」',
    text: '那是璃灯姐姐教我用残火丝和铜铃绳编的。带着它进缠根庭院的话，哪怕雾气再冷，心里也会像揣着一颗小炭火一样暖和。',
  },
  {
    title: '守火庭的大家',
    text: '璃灯姐姐嘴上总是很克制，其实每晚都会数七盏窗灯；索恩大叔虽然少了一条臂膀，敲出来的剑锋却比谁都亮；伊芙拉姐姐最擅长划粉笔路，迷路了记得找她！',
  },
];
