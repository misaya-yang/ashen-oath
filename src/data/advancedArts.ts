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

// Keep the starter's two advanced skills distinguishable from the basic bar.
const starterIcons:Record<PathId,readonly [string,string]>={
  swordsman:['clear_edge','ninefold_sky'],mage:['glass_orbit','storm_step'],
  paladin:['sword_altar','sun_needle'],assassin:['needle_rain','silent_wheel'],
  guardian:['iron_vow','root_shatter'],priest:['furnace_bloom','ember_hook'],
  elementalist:['arc_gate','glacier_fan'],
};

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
    icon: slug==='adv_1'?starterIcons[path][0]:slug==='adv_2'?starterIcons[path][1]:path === 'swordsman'
      ? (ultimate ? 'oath_wake' : 'cinder_slash')
      : path === 'mage'
        ? (ultimate ? 'falling_sun' : 'spark_chain')
        : `vault/${path}-${ultimate ? 8 : slug === 'adv_3' ? 5 : 6}`,
    ...opts,
  };
};

export const ADVANCED_ARTS: Record<PathId, readonly SkillDefinition[]> = {
  swordsman: [
    adv('swordsman', 'swordsman', 'adv_1', '焚影拔刀斩', 1, 'hold-release',
      '压低重心霸体蓄力收刀，松手瞬间跨步 160 px 斩出 360 px 宽弧一闪；满蓄或破招触发额外气爆。',
      {element: 'fire', power: 2.85, poiseDamage: 72, range: 360, distance: 165, duration: 0.58, superArmor: 0.65, cooldown: 5.5, style: 'iai-draw', burn: 2.0}),
    adv('swordsman', 'swordsman', 'adv_2', '烬风七连舞', 4, 'body-flurry',
      '贴身推进高速斩出 6 段交错快剑 + 第 7 段跨步重劈横扫，每刀递增强度与顿帧。',
      {element: 'sword', power: 3.35, poiseDamage: 64, range: 175, distance: 120, hits: 7, duration: 0.72, cooldown: 8.0}),
    adv('swordsman', 'swordsman', 'adv_3', '逐灰三折步', 8, 'steerable-chain',
      '3 段可由方向键实时控制横纵折返的高速穿刺斩，连按可在怪群中画 Z 字撕裂，末段挑空。',
      {element: 'sword', power: 3.10, poiseDamage: 56, range: 165, distance: 215, hits: 3, launch: 390, cooldown: 8.5}),
    adv('swordsman', 'swordsman', 'adv_4', '断腕折锋', 14, 'body-grab',
      '贴身横剑无敌擒拿，拖行敌人撞向后排并钉地爆燃；对首领转为高破势破霸撩刺。',
      {element: 'fire', power: 2.95, poiseDamage: 92, range: 150, distance: 185, radius: 160, cooldown: 9.0, style: 'push-wall', guardBreak: true}),
    adv('swordsman', 'swordsman', 'ult2', '无烬·刹那万斩', 20, 'ultimate',
      '真誓二觉：本体化作黑红闪光全屏 9 连瞬闪斩击，落地收刀瞬间所有目标同步爆发延迟一闪。',
      {element: 'fire', power: 6.9, poiseDamage: 185, range: 460, style: 'sheath-burst', icon: 'oath_wake'}),
  ],
  mage: [
    adv('mage', 'mage', 'adv_1', '星轨三重奏', 1, 'body-flurry',
      '操控三枚追踪星弹锁住单体。后两枚优先追击第一发指向的敌人，末发雷星穿透前排。',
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
      '真誓二觉：浮空展开星环强力引力聚怪至中心，随后本体俯冲持杖直插星核引爆三元超新星。',
      {element: 'arcane', power: 7.1, poiseDamage: 175, range: 480, pull: 240, style: 'star-collapse', icon: 'falling_sun'}),
  ],
  paladin: [
    adv('paladin', 'swordsman', 'adv_1', '誓印三连裁', 1, 'body-flurry',
      '大开大合的三段重刃连斩（横劈→逆撩→双手竖劈砸地），末击引爆十字圣火裂地。',
      {element: 'fire', power: 2.01, poiseDamage: 76, range: 185, distance: 105, hits: 3, duration: 0.62, cooldown: 6.5}),
    adv('paladin', 'swordsman', 'adv_2', '圣枪擒罪刺', 4, 'body-grab',
      '前突穿刺目标并一路顶推 250 px 撞向后排或场边后重砸，撞边额外大幅削减架势。',
      {element: 'fire', power: 1.94, poiseDamage: 96, range: 165, distance: 250, radius: 165, cooldown: 8.5, style: 'push-wall', guardBreak: true}),
    adv('paladin', 'swordsman', 'adv_3', '炽誓蓄势斩', 8, 'hold-release',
      '举刃过顶霸体蓄积圣火，期间受击立刻转为满蓄惩戒反斩（伤害 +35%）。',
      {element: 'fire', power: 2.28, poiseDamage: 88, range: 310, distance: 135, duration: 0.68, superArmor: 0.75, cooldown: 8.0, style: 'counter-charge'}),
    adv('paladin', 'swordsman', 'adv_4', '逐光二段跃', 14, 'steerable-chain',
      '2 段可控方向的跃劈连击，首跃挑飞敌人、次跃凌空猛砸弹地。',
      {element: 'fire', power: 2.08, poiseDamage: 70, range: 180, distance: 210, hits: 2, launch: 340, cooldown: 7.5}),
    adv('paladin', 'swordsman', 'ult2', '圣裁·巨剑落天', 20, 'ultimate',
      '真誓二觉：凝聚遮天巨型光刃纵身跃至顶点全力双手劈下，沿地面切出燃烧裂谷圣路。',
      {element: 'fire', power: 6.8, poiseDamage: 195, range: 470, style: 'giant-cleave'}),
  ],
  assassin: [
    adv('assassin', 'swordsman', 'adv_1', '无烛千影刃', 1, 'body-flurry',
      '贴身双匕以极快节奏连续疾刺 8 刀 + 反身蹬踢终结，瞬间叠高连击与战技评阶。',
      {element: 'arcane', power: 2.81, poiseDamage: 52, range: 155, distance: 95, hits: 8, duration: 0.56, cooldown: 6.5}),
    adv('assassin', 'swordsman', 'adv_2', '绝命背刺锁', 4, 'body-grab',
      '瞬闪至前方目标背后无敌锁喉连刺后蹬背拉开，必定触发袭背暴击加成。',
      {element: 'arcane', power: 2.72, poiseDamage: 68, range: 260, radius: 130, cooldown: 8.0, style: 'backstab'}),
    adv('assassin', 'swordsman', 'adv_3', '影梭四连闪', 8, 'steerable-chain',
      '最多 4 段超高速可控方向折返影步切斩，穿梭怪群附带感电与满屏残影。',
      {element: 'lightning', power: 3.03, poiseDamage: 58, range: 160, distance: 205, hits: 4, cooldown: 9.0}),
    adv('assassin', 'swordsman', 'adv_4', '凌空螺旋绞', 14, 'air-plunge-combo',
      '纵身跃起化作刀刃龙卷向下斜 45° 高速钻刺落地，裹挟沿途浮空敌砸地爆开。',
      {element: 'arcane', power: 2.63, poiseDamage: 72, range: 185, distance: 210, radius: 165, cooldown: 7.5}),
    adv('assassin', 'swordsman', 'ult2', '永夜·影界终刑', 20, 'ultimate',
      '真誓二觉：暗紫影域展开，本体与镜像四角交叉穿刺 6 轮，最后现身主目标背后慢放终割。',
      {element: 'arcane', power: 7.2, poiseDamage: 155, range: 460, style: 'shadow-verdict'}),
  ],
  guardian: [
    adv('guardian', 'swordsman', 'adv_1', '铁山崩撞', 1, 'hold-release',
      '压低身位抵盾蓄力（硬吃攻击叠满怒壁增伤 +35%），松手如火车头般平推撞飞直线敌群。',
      {element: 'physical', power: 3.59, poiseDamage: 96, range: 220, distance: 280, duration: 0.65, superArmor: 0.85, cooldown: 7.0, style: 'counter-charge', guardBreak:true, requiresShield:true}),
    adv('guardian', 'swordsman', 'adv_2', '擒敌砸盾', 4, 'body-grab',
      '巨盾前扑将目标死死拍进地面连砸 2 下后掀飞，砸地冲击波震晕周围杂兵。',
      {element: 'physical', power: 3.41, poiseDamage: 108, range: 155, radius: 180, cooldown: 7.0, style: 'overhead-slam', guardBreak:true, requiresShield:true}),
    adv('guardian', 'swordsman', 'adv_3', '城门连壁推', 8, 'body-flurry',
      '大步前踏用盾面左右猛拍 3 下 + 末段合盾巨力轰飞，高额破势与沉重金属撞击。',
      {element: 'physical', power: 3.78, poiseDamage: 102, range: 175, distance: 110, hits: 4, duration: 0.68, cooldown: 7.0, requiresShield:true}),
    adv('guardian', 'swordsman', 'adv_4', '不动反震架势', 14, 'stance-counter',
      '举盾扎马 0.9s，期间任何敌方攻击打在盾上瞬间触发反击顿帧与自动前冲盾击反杀。',
      {element: 'physical', power: 4.28, poiseDamage: 120, range: 220, distance: 150, duration: 0.90, cooldown: 7.0, requiresShield:true}),
    adv('guardian', 'swordsman', 'ult2', '永固·城垒倾轧', 20, 'ultimate',
      '真誓二觉：双侧铁壁护佑，本人顶盾化作金色破城锤平推碾压全场后猛插巨盾震裂大地。',
      {element: 'physical', power: 6.4, poiseDamage: 230, range: 480, style: 'citadel-ram', requiresShield:true}),
  ],
  priest: [
    adv('priest', 'swordsman', 'adv_1', '狱锤大风车', 1, 'hold-release',
      '按住高速抡起链锤旋转最长 1.25s（期间可用 WASD 自由追怪移动），松手借离心力超重一击。',
      {element: 'fire', power: 2.54, poiseDamage: 82, range: 195, duration: 1.25, hits: 6, superArmor: 1.25, cooldown: 7.5, style: 'spin-move'}),
    adv('priest', 'swordsman', 'adv_2', '铁链锁头砸', 4, 'body-grab',
      '甩出链锤套住中距目标直接抡过头顶反手背摔砸向身后地面，爆出大范围冲击波。',
      {element: 'fire', power: 2.31, poiseDamage: 98, range: 250, radius: 190, cooldown: 8.5, style: 'back-slam', guardBreak: true}),
    adv('priest', 'swordsman', 'adv_3', '血怒狂砸四连', 8, 'body-flurry',
      '霸体原地双手交替疯魔狂砸地面 4 次，越砸越快、血量越低火浪威力越强。',
      {element: 'fire', power: 2.66, poiseDamage: 94, range: 195, distance: 70, hits: 4, duration: 0.68, superArmor: 0.72, cooldown: 8.0}),
    adv('priest', 'swordsman', 'adv_4', '焚身跳砸压顶', 14, 'air-plunge-combo',
      '高高跃起大跨度扑击，双手举锤垂直猛砸落点，触发剧烈震屏与全向击飞。',
      {element: 'fire', power: 2.5, poiseDamage: 104, range: 210, distance: 260, radius: 195, cooldown: 8.0}),
    adv('priest', 'swordsman', 'ult2', '焚钟·业火降临', 20, 'ultimate',
      '真誓二觉：燃血巨影横扫聚怪后半空三连重锤狂砸大地，终击伴随熔岩喷柱与 15 帧停顿。',
      {element: 'fire', power: 7.4, poiseDamage: 210, range: 470, style: 'bell-cataclysm'}),
  ],
  elementalist: [
    adv('elementalist', 'mage', 'adv_1', '三相共鸣', 1, 'body-flurry',
      '火、冰、雷三个术式覆盖你选的同一纵深，不自动追踪。朝上或下施法可扫侧排，叠中同一目标触发元素反应。',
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
      '真誓二觉：浮空压缩火/冰/雷三层同心法阵并亲自法杖砸地引爆全屏元素大坍缩。',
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
