import type {ClassId, CommandDirection, ProfessionId, SkillDefinition} from '../shared/types';

export type PathId = ClassId | ProfessionId;
export type BodyArtEffect =
  | 'body-flurry'
  | 'steerable-chain'
  | 'hold-release'
  | 'body-grab'
  | 'stance-counter'
  | 'air-plunge-combo';

export const BODY_ART_EFFECTS = new Set<string>([
  'body-flurry',
  'steerable-chain',
  'hold-release',
  'body-grab',
  'stance-counter',
  'air-plunge-combo',
]);

// Both awakenings use the same weapon family. Keep the real move id on
// combat events so damage, unlocks and cooldowns stay independent.
export const secondAwakeningFamily:Readonly<Record<string,string>>={
  swordsman_ult2:'oath_wake',mage_ult2:'falling_sun',paladin_ult2:'paladin_awakening',
  assassin_ult2:'assassin_awakening',guardian_ult2:'guardian_awakening',
  priest_ult2:'priest_awakening',elementalist_ult2:'elementalist_awakening',
};

export const isBodyArt = (effect?: string): effect is BodyArtEffect => !!effect && BODY_ART_EFFECTS.has(effect);

export const PROFESSION_WEAPON_NAMES: Record<ProfessionId, string> = {
  paladin: '誓印巨刃',
  assassin: '无烛双匕',
  guardian: '山门重盾',
  priest: '狱钟链锤',
  elementalist: '星象法杖',
};

export const LEGACY_SLOT_COMMANDS: readonly (readonly [CommandDirection, CommandDirection])[] = [
  ['up', 'up'],
  ['right', 'right'],
  ['down', 'right'],
  ['down', 'down'],
  ['up', 'down'],
];

const adv = (
  path: PathId,
  baseClass: ClassId,
  slug: string,
  name: string,
  level: number,
  effect: string,
  description: string,
  opts: Partial<SkillDefinition> = {}
): SkillDefinition => {
  const ultimate = slug === 'ult2';
  const caster = baseClass === 'mage';
  const colorMap: Record<PathId, string> = {
    swordsman: '#fb7185',
    mage: '#60a5fa',
    paladin: '#ffc977',
    assassin: '#c084fc',
    guardian: '#fde68a',
    priest: '#fb7185',
    elementalist: '#38e8ff',
  };
  return {
    id: `${path}_${slug}`,
    name,
    classId: baseClass,
    kind: 'active',
    branch: ultimate ? '真誓二觉' : '本体进阶',
    level,
    cost: ultimate ? 3 : slug === 'adv_1' ? 1 : 2,
    maxRank: 5,
    rankPower: 0.12,
    rankCooldown: 0.04,
    effect,
    description,
    color: colorMap[path],
    stamina: caster ? 0 : ultimate ? 24 : 14,
    mana: caster ? (ultimate ? 30 : 14) : 0,
    cooldown: ultimate ? 30 : 7,
    ultimate,
    icon: `${path}_${slug}`,
    ...opts,
  };
};

export const ADVANCED_ARTS: Record<PathId, readonly SkillDefinition[]> = {
  swordsman: [
    adv('swordsman', 'swordsman', 'adv_1', '焚影拔刀斩', 1, 'hold-release',
      '收剑蓄力，松手踏前斩出火弧。蓄满后出刀更重，点燃刃线上的敌人。',
      {role:'拔刀', element: 'fire', power: 2.85, poiseDamage: 72, range: 360, distance: 165, duration: 0.58, superArmor: 0.65, cooldown: 5.5, style: 'iai-draw', burn: 2.0}),
    adv('swordsman', 'swordsman', 'adv_2', '烬风七连舞', 4, 'body-flurry',
      '连续六刀压近，最后一步重劈。贴着敌群前排起手，沿线追着砍。',
      {role:'剑舞', element: 'sword', power: 3.35, poiseDamage: 64, range: 175, distance: 120, hits: 7, duration: 0.72, cooldown: 8.0}),
    adv('swordsman', 'swordsman', 'adv_3', '逐灰三折步', 8, 'steerable-chain',
      '连按三次，每次都能转向。先斜切敌阵，再折回，用末刀挑空。',
      {role:'折步', element: 'sword', power: 3.10, poiseDamage: 56, range: 165, distance: 215, hits: 3, launch: 390, cooldown: 8.5}),
    adv('swordsman', 'swordsman', 'adv_4', '断腕折锋', 14, 'body-grab',
      '抓住面前的杂兵撞向墙角，再把他钉向地面。遇到首领直接破势。',
      {role:'撞墙', element: 'fire', power: 2.95, poiseDamage: 92, range: 150, distance: 185, radius: 160, cooldown: 9.0, style: 'push-wall', guardBreak: true}),
    adv('swordsman', 'swordsman', 'ult2', '无烬·刹那万斩', 20, 'ultimate',
      '三折穿阵，收刀时沿来路斩回起点后方。上下错开折线，让后排也吃到回斩。',
      {element: 'fire', power: 6.9, poiseDamage: 185, range: 460, style: 'sheath-burst'}),
  ],
  mage: [
    adv('mage', 'mage', 'adv_1', '星轨三重奏', 1, 'body-flurry',
      '火星锁敌，霜星织环，雷星贯穿前排。三枚追星命中同一目标时，星环坍缩，将周围杂兵拢到他身边。',
      {element: 'arcane', power: 2.05, poiseDamage: 54, range: 510, speed: 880, hits: 3, duration: 0.56, cooldown: 6.0, style: 'seeking-stars'}),
    adv('mage', 'mage', 'adv_2', '雷翼滑翔冲', 4, 'steerable-chain',
      '化作雷光滑行，聚拢沿途敌人。窗口内再按一次可转向，末段落雷后向后滑离。',
      {element: 'lightning', power: 2.20, poiseDamage: 52, range: 190, distance: 230, hits: 2, pull: 160, cooldown: 8.5}),
    adv('mage', 'mage', 'adv_3', '极星凝束炮', 8, 'hold-release',
      '双脚扎稳蓄力聚能。松手射出一股贯穿星束并强力后滑，命中才触发重击震屏。',
      {element: 'arcane', power: 2.80, poiseDamage: 74, range: 540, distance: 85, duration: 0.62, cooldown: 8.5, style: 'recoil'}),
    adv('mage', 'mage', 'adv_4', '重力星枷', 14, 'body-grab',
      '在目标脚下升起星枷，悬浮时把近处杂兵拖向中心，随后砸落。首领不浮空，只立即破势。',
      {element: 'frost', power: 2.25, poiseDamage: 86, range: 240, radius: 175, slow: 1.8, cooldown: 9.0, style: 'gravity-sling', pull:210}),
    adv('mage', 'mage', 'ult2', '坍缩·星轨终演', 20, 'ultimate',
      '后撤点亮远处的星核，拖回杖前。用方向键拉过敌群，终击沿星轨引爆。',
      {element: 'arcane', power: 7.1, poiseDamage: 175, range: 480, pull: 240, style: 'star-collapse'}),
  ],
  paladin: [
    adv('paladin', 'swordsman', 'adv_1', '誓印三连裁', 1, 'body-flurry',
      '横斩开路，回锋收拢散兵，最后一剑当头劈下。',
      {role:'裁击', element: 'fire', power: 2.01, poiseDamage: 76, range: 185, distance: 105, hits: 3, duration: 0.62, cooldown: 6.5}),
    adv('paladin', 'swordsman', 'adv_2', '圣枪擒罪刺', 4, 'body-grab',
      '圣枪钉住前排，把他推向身后的敌人。枪身贯穿后排，撞墙再破势。',
      {role:'贯阵', element: 'fire', power: 1.94, poiseDamage: 96, range: 165, distance: 250, radius: 165, cooldown: 8.5, style: 'push-wall', guardBreak: true}),
    adv('paladin', 'swordsman', 'adv_3', '炽誓蓄势斩', 8, 'hold-release',
      '举刃蓄积圣火。蓄力期间受击转为满蓄反斩。',
      {role:'蓄誓', element: 'fire', power: 2.28, poiseDamage: 88, range: 310, distance: 135, duration: 0.68, superArmor: 0.75, cooldown: 8.0, style: 'counter-charge'}),
    adv('paladin', 'swordsman', 'adv_4', '逐光二段跃', 14, 'steerable-chain',
      '首跃挑空，再按一次换向落剑，把半空的敌人砸回地面。',
      {role:'跃裁', element: 'fire', power: 2.08, poiseDamage: 70, range: 180, distance: 210, hits: 2, launch: 340, cooldown: 7.5}),
    adv('paladin', 'swordsman', 'ult2', '圣裁·巨剑落天', 20, 'ultimate',
      '挑起敌人，追到高处再垂直落剑。裂隙越远越窄，落地前用上下对准后排。',
      {element: 'fire', power: 6.8, poiseDamage: 195, range: 470, style: 'giant-cleave'}),
  ],
  assassin: [
    adv('assassin', 'swordsman', 'adv_1', '无烛千影刃', 1, 'body-flurry',
      '双匕交替疾刺，按住上或下沿侧线追击。',
      {role:'连刺', element: 'arcane', power: 2.70, poiseDamage: 52, range: 155, distance: 95, hits: 8, duration: 0.56, cooldown: 6.2}),
    adv('assassin', 'swordsman', 'adv_2', '绝命背刺锁', 4, 'body-grab',
      '瞬身至猎物背后，锁住目标刺击。击中后可再次闪避。',
      {role:'背刺', element: 'arcane', power: 2.55, poiseDamage: 68, range: 260, radius: 130, cooldown: 7.5, style: 'backstab'}),
    adv('assassin', 'swordsman', 'adv_3', '影梭四连闪', 8, 'steerable-chain',
      '最多四次换向穿刺。穿到敌人背后时转身，下一刺可折回原路。',
      {role:'影步', element: 'lightning', power: 2.84, poiseDamage: 58, range: 160, distance: 205, hits: 4, cooldown: 8.0}),
    adv('assassin', 'swordsman', 'adv_4', '凌空螺旋绞', 14, 'air-plunge-combo',
      '旋刃卷起身边杂兵，再从空中俯冲砸落。',
      {role:'绞杀', element: 'arcane', power: 2.63, poiseDamage: 72, range: 185, distance: 210, radius: 165, cooldown: 7.0}),
    adv('assassin', 'swordsman', 'ult2', '永夜·影界终刑', 20, 'ultimate',
      '从两个方向穿过同一目标，留下交叉印。终击收印，即使对方逃出刀路也能追到。',
      {element: 'arcane', power: 7.2, poiseDamage: 155, range: 460, style: 'shadow-verdict'}),
  ],
  guardian: [
    adv('guardian', 'swordsman', 'adv_1', '铁山崩撞', 1, 'hold-release',
      '压盾蓄力，松手顶开前排。挡下正面可招架的攻击，立刻满蓄反冲。',
      {role:'蓄盾', element: 'physical', power: 3.74, poiseDamage: 96, range: 220, distance: 280, duration: 0.65, superArmor: 0.85, cooldown: 7.0, style: 'counter-charge', guardBreak:true, requiresShield:true}),
    adv('guardian', 'swordsman', 'adv_2', '擒敌砸盾', 4, 'body-grab',
      '擒住近敌，连续两次砸向地面。抓不动首领时改用一记破势重压。',
      {role:'压盾', element: 'physical', power: 3.72, poiseDamage: 108, range: 155, radius: 180, cooldown: 5.8, style: 'overhead-slam', guardBreak:true, requiresShield:true}),
    adv('guardian', 'swordsman', 'adv_3', '城门连壁推', 8, 'body-flurry',
      '抵盾踏进，前三步把敌人压在盾前。顶到墙角或首领时，末击额外破势。',
      {role:'推阵', element: 'physical', power: 4.05, poiseDamage: 102, range: 175, distance: 110, hits: 4, duration: 0.68, cooldown: 6.0, requiresShield:true}),
    adv('guardian', 'swordsman', 'adv_4', '不动反震架势', 14, 'stance-counter',
      '举盾迎击，受击后自动踏前反撞。敌人出手前再摆架，别把窗口耗在空处。',
      {role:'反震', element: 'physical', power: 4.28, poiseDamage: 120, range: 220, distance: 150, duration: 0.90, cooldown: 7.0, requiresShield:true}),
    adv('guardian', 'swordsman', 'ult2', '永固·城垒倾轧', 20, 'ultimate',
      '上下换线，把敌人压到墙上。遇到硬目标就蓄住冲力，终击集中破甲，轻敌被钉在原地。',
      {element: 'physical', power: 6.4, poiseDamage: 230, range: 480, style: 'citadel-ram', requiresShield:true}),
  ],
  priest: [
    adv('priest', 'swordsman', 'adv_1', '狱锤大风车', 1, 'hold-release',
      '按住转动链锤，边走边扫。松手借回旋之势挥出最后一锤。',
      {role:'抡锤', element: 'fire', power: 2.54, poiseDamage: 82, range: 195, duration: 1.25, hits: 6, superArmor: 1.25, cooldown: 7.5, style: 'spin-move'}),
    adv('priest', 'swordsman', 'adv_2', '铁链锁头砸', 4, 'body-grab',
      '链锤锁住前排，抡过头顶砸到身后。先背对另一群敌人，再把两群砸在一起。',
      {role:'背摔', element: 'fire', power: 2.31, poiseDamage: 98, range: 250, radius: 190, cooldown: 8.5, style: 'back-slam', guardBreak: true}),
    adv('priest', 'swordsman', 'adv_3', '血怒狂砸四连', 8, 'body-flurry',
      '站稳连砸四锤，越砸越快。前三锤把杂兵拢向锤心，末锤震开。',
      {role:'震地', element: 'fire', power: 2.66, poiseDamage: 94, range: 195, distance: 70, hits: 4, duration: 0.68, superArmor: 0.72, cooldown: 8.0}),
    adv('priest', 'swordsman', 'adv_4', '焚身跳砸压顶', 14, 'air-plunge-combo',
      '扛锤起跳，升空时按上或下修正落点，落地向四周震飞。',
      {role:'跳砸', element: 'fire', power: 2.5, poiseDamage: 104, range: 210, distance: 260, radius: 195, cooldown: 8.0}),
    adv('priest', 'swordsman', 'ult2', '焚钟·业火降临', 20, 'ultimate',
      '火链拢敌，摆锤挑起杂兵。趁他们还在半空，跃起把整群敌人砸回地面。',
      {element: 'fire', power: 7.4, poiseDamage: 210, range: 470, style: 'bell-cataclysm'}),
  ],
  elementalist: [
    adv('elementalist', 'mage', 'adv_1', '三相共鸣', 1, 'body-flurry',
      '沿杖尖划出火沟，冰脊从远端倒卷挑空，落雷砸下。三拍全中时雷击穿防，破势再增 45%。上或下可斜扫侧排。',
      {element: 'arcane', power: 2.09, poiseDamage: 58, range: 550, speed: 960, pierce: 3, hits: 3, duration: 0.56, cooldown: 6.0, style: 'element-lanes'}),
    adv('elementalist', 'mage', 'adv_2', '极寒冲浪步', 4, 'steerable-chain',
      '踏冰滑行，冻结沿途敌人。再次施放可转向，对冻结或减速的目标引爆碎冰。',
      {element: 'frost', power: 2.2, poiseDamage: 62, range: 195, distance: 225, hits: 2, slow: 1.6, cooldown: 8.5, style: 'snap-shatter'}),
    adv('elementalist', 'mage', 'adv_3', '炽雷过载光束', 8, 'hold-release',
      '松手后连续三脉贯穿雷光。放射时按上或下扇扫前方，最后一脉重击；满蓄力可破防。',
      {element: 'lightning', power: 2.66, poiseDamage: 74, range: 520, distance: 36, duration: 0.62, interval:.14, hits:3, cooldown: 8.5, style: 'rail-sweep'}),
    adv('elementalist', 'mage', 'adv_4', '冰棺爆裂握', 14, 'body-grab',
      '把一名敌人留在原地冰棺中，延迟碎裂；周围杂兵短时间冻住。首领不冰封，只立即破势。',
      {element: 'frost', power: 2.24, poiseDamage: 88, range: 265, radius: 185, slow: 1.8, cooldown: 9.0, style: 'crystal-lock'}),
    adv('elementalist', 'mage', 'ult2', '终末·四象星涡', 20, 'ultimate',
      '牵引敌人汇入星涡。第三到第四拍按上用冰封，按下用火推开，不按则落雷破势。',
      {element: 'lightning', power: 7.0, poiseDamage: 180, range: 490, pull: 260, style: 'elemental-nova'}),
  ],
};

const pas = (
  job: ProfessionId,
  baseClass: ClassId,
  slug: string,
  name: string,
  level: number,
  effect: string,
  bonus: number,
  description: string
): SkillDefinition => ({
  id: `${job}_p_${slug}`,
  name,
  classId: baseClass,
  kind: 'passive',
  branch: '专属被动',
  level,
  cost: 1,
  maxRank: 3,
  effect,
  bonus,
  description,
  icon: `vault/${job}-7`,
});

export const PROFESSION_PASSIVES: Record<ProfessionId, readonly SkillDefinition[]> = {
  paladin: [
    pas('paladin', 'swordsman', 'vital', '圣誓坚心', 2, 'vitality', 42, '每阶提高 42 点生命上限。'),
    pas('paladin', 'swordsman', 'poise', '重刃裁断', 6, 'poise', 0.14, '每阶提高 14% 架势伤害。'),
    pas('paladin', 'swordsman', 'crit', '终审判决', 10, 'critBonus', 0.05, '每阶提高 5% 暴击率。'),
    pas('paladin', 'swordsman', 'fire', '余烬圣焰', 14, 'elementPower', 0.12, '每阶提高 12% 火属性与圣焰伤害。'),
  ],
  assassin: [
    pas('assassin', 'swordsman', 'haste', '影步轻身', 2, 'stamina', 16, '每阶提高 16 点气力上限。'),
    pas('assassin', 'swordsman', 'crit', '致命裂隙', 6, 'critBonus', 0.06, '每阶提高 6% 暴击率。'),
    pas('assassin', 'swordsman', 'cdmg', '绝命割喉', 10, 'critDamageBonus', 0.16, '每阶提高 16% 暴击伤害。'),
    pas('assassin', 'swordsman', 'cdr', '无烛连息', 14, 'cdrBonus', 0.06, '每阶缩短 6% 技能冷却。'),
  ],
  guardian: [
    pas('guardian', 'swordsman', 'vital', '山门厚甲', 2, 'vitality', 58, '每阶提高 58 点生命上限。'),
    pas('guardian', 'swordsman', 'poise', '破城巨力', 6, 'poise', 0.18, '每阶提高 18% 架势伤害。'),
    pas('guardian', 'swordsman', 'stam', '沉气稳桩', 10, 'stamina', 20, '每阶提高 20 点气力上限。'),
    pas('guardian', 'swordsman', 'cdr', '永固回响', 14, 'cdrBonus', 0.05, '每阶缩短 5% 技能冷却。'),
  ],
  priest: [
    pas('priest', 'swordsman', 'vital', '血誓体魄', 2, 'vitality', 48, '每阶提高 48 点生命上限。'),
    pas('priest', 'swordsman', 'poise', '链锤粉碎', 6, 'poise', 0.16, '每阶提高 16% 架势伤害。'),
    pas('priest', 'swordsman', 'cdmg', '狂怒沸血', 10, 'critDamageBonus', 0.18, '每阶提高 18% 暴击伤害。'),
    pas('priest', 'swordsman', 'fire', '狱火焚心', 14, 'elementPower', 0.14, '每阶提高 14% 火属性伤害。'),
  ],
  elementalist: [
    pas('elementalist', 'mage', 'mana', '星海盈潮', 2, 'mana', 24, '每阶提高 24 点星辉上限。'),
    pas('elementalist', 'mage', 'haste', '瞬咏共鸣', 6, 'castHaste', 0.08, '每阶加快 8% 施法起收手速度。'),
    pas('elementalist', 'mage', 'cdr', '流转律动', 10, 'cdrBonus', 0.06, '每阶缩短 6% 技能冷却。'),
    pas('elementalist', 'mage', 'elem', '三元增幅', 14, 'elementPower', 0.14, '每阶提高 14% 元素反应与法术伤害。'),
  ],
};

const ALL_ADV_LIST: readonly SkillDefinition[] = Object.values(ADVANCED_ARTS).flat();
const ALL_PAS_LIST: readonly SkillDefinition[] = Object.values(PROFESSION_PASSIVES).flat();
const BY_ID = new Map<string, SkillDefinition>([...ALL_ADV_LIST, ...ALL_PAS_LIST].map(s => [s.id, s]));

export function advancedSkillsFor(path: PathId): readonly SkillDefinition[] {
  return ADVANCED_ARTS[path];
}

export function findAdvancedOrPassive(id: string): SkillDefinition | undefined {
  return BY_ID.get(id);
}

export function isSecondAwakening(id: string): boolean {
  return id.endsWith('_ult2');
}

export function allAdvancedSkills(): readonly SkillDefinition[] {
  return ALL_ADV_LIST;
}

export function pathOfSkill(id: string): PathId | undefined {
  const s = BY_ID.get(id);
  if (!s) return undefined;
  return id.split('_')[0] as PathId;
}
