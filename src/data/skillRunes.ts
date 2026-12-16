import type {PathId} from './advancedArts';

export interface SkillRune {
  id: string;
  path: PathId;
  name: string;
  skillName: string;
  summary: string;
  tacticalBonus?: number;
  cdrBonus?: number;
  critBonus?: number;
  critDmgBonus?: number;
  poiseBonus?: number;
  speedBonus?: number;
}

export const RUNE_UNLOCK_LEVELS = [12, 20, 30] as const;

export function unlockedRuneSlots(level: number, training = false): number {
  if (training) return 3;
  return RUNE_UNLOCK_LEVELS.reduce((n, lv) => n + Number(level >= lv), 0);
}

const r = (path: PathId, slug: string, name: string, skillName: string, summary: string, mod: Partial<SkillRune>): SkillRune => ({
  id: `${path}_rune_${slug}`, path, name, skillName, summary, ...mod,
});

export const SKILL_RUNES: Record<PathId, readonly SkillRune[]> = {
  swordsman: [
    r('swordsman', 'twin_tide', '双潮折返', '一线潮', '剑波回卷增强聚怪，技能冷却 -6%，破势 +10%。', {cdrBonus: 0.06, poiseBonus: 0.10}),
    r('swordsman', 'shadow_step', '影步残锋', '掠火步', '突进后接招伤害 +12%，移速 +6%。', {tacticalBonus: 0.12, speedBonus: 0.06}),
    r('swordsman', 'iron_rise', '霸体升龙', '挑月式', '挑空起手破势 +18%，暴击率 +5%。', {poiseBonus: 0.18, critBonus: 0.05}),
    r('swordsman', 'iai_walk', '流影居合', '焚影拔刀斩', '拔刀蓄力更轻盈，暴伤 +20%，移速 +4%。', {critDmgBonus: 0.20, speedBonus: 0.04}),
    r('swordsman', 'seven_gale', '疾风九连', '烬风七连舞', '连舞收刀提速，技战术伤害 +15%。', {tacticalBonus: 0.15}),
    r('swordsman', 'grab_reset', '折锋回气', '断腕折锋', '擒拿后技能冷却 -8%，破势 +14%。', {cdrBonus: 0.08, poiseBonus: 0.14}),
  ],
  mage: [
    r('mage', 'deep_frost', '脱手寒渊', '寒井/凝霜针', '冰系控制强化，冷却 -7%，暴击 +4%。', {cdrBonus: 0.07, critBonus: 0.04}),
    r('mage', 'overload', '过载雷链', '链雷', '雷链增威，技战术伤害 +14%，暴伤 +12%。', {tacticalBonus: 0.14, critDmgBonus: 0.12}),
    r('mage', 'tri_whip', '三色辉光', '星杖旋耀击', '挥杖连打附带强力破势 +16%，移速 +5%。', {poiseBonus: 0.16, speedBonus: 0.05}),
    r('mage', 'star_cannon', '凝核星炮', '极星凝束炮', '星炮暴伤 +24%，冷却 -5%。', {critDmgBonus: 0.24, cdrBonus: 0.05}),
    r('mage', 'gravity', '深井重力', '重力星枷摔', '擒摔破势 +22%，伤害 +10%。', {poiseBonus: 0.22, tacticalBonus: 0.10}),
    r('mage', 'storm_wing', '迅雷双翼', '雷翼滑翔冲', '滑冲后移速 +8%，冷却 -6%。', {speedBonus: 0.08, cdrBonus: 0.06}),
  ],
  paladin: [
    r('paladin', 'holy_three', '炽印裁决', '誓印三连裁', '三连重刃伤害 +15%，破势 +14%。', {tacticalBonus: 0.15, poiseBonus: 0.14}),
    r('paladin', 'wall_lance', '撞壁圣枪', '圣枪擒罪刺', '顶推破势 +22%，暴击 +5%。', {poiseBonus: 0.22, critBonus: 0.05}),
    r('paladin', 'retribution', '天罚反斩', '炽誓蓄势斩', '蓄势反斩暴伤 +24%，伤害 +8%。', {critDmgBonus: 0.24, tacticalBonus: 0.08}),
    r('paladin', 'dawn_leap', '流光二跃', '逐光二段跃', '跃劈冷却 -7%，移速 +6%。', {cdrBonus: 0.07, speedBonus: 0.06}),
    r('paladin', 'flame_wave', '燃誓扩波', '燃誓裂波', '火焰斩波暴击 +6%，冷却 -5%。', {critBonus: 0.06, cdrBonus: 0.05}),
    r('paladin', 'banner_oath', '不灭誓旗', '持烬圣祝', '誓旗庇护期间伤害 +12%，移速 +5%。', {tacticalBonus: 0.12, speedBonus: 0.05}),
  ],
  assassin: [
    r('assassin', 'thousand', '疾影千刃', '无烛千影刃', '极速连刺暴击 +7%，伤害 +10%。', {critBonus: 0.07, tacticalBonus: 0.10}),
    r('assassin', 'throat', '绝影割喉', '绝命背刺锁', '背刺暴伤 +28%，冷却 -5%。', {critDmgBonus: 0.28, cdrBonus: 0.05}),
    r('assassin', 'four_step', '瞬身四梭', '影梭四连闪', '穿梭移速 +10%，冷却 -7%。', {speedBonus: 0.10, cdrBonus: 0.07}),
    r('assassin', 'spiral', '深渊钻绞', '凌空螺旋绞', '螺旋钻刺破势 +18%，伤害 +12%。', {poiseBonus: 0.18, tacticalBonus: 0.12}),
    r('assassin', 'lotus', '重莲吸魂', '暗刃重莲', '聚怪冷却 -8%，暴击 +5%。', {cdrBonus: 0.08, critBonus: 0.05}),
    r('assassin', 'echo_twin', '双影协同', '遗影连斩', '连斩伤害 +14%，移速 +4%。', {tacticalBonus: 0.14, speedBonus: 0.04}),
  ],
  guardian: [
    r('guardian', 'train', '破城列车', '铁山崩撞', '蓄力冲撞破势 +24%，伤害 +12%。', {poiseBonus: 0.24, tacticalBonus: 0.12}),
    r('guardian', 'crush', '震狱压杀', '擒敌砸盾', '砸盾冲击破势 +20%，暴击 +5%。', {poiseBonus: 0.20, critBonus: 0.05}),
    r('guardian', 'gate_push', '山门连推', '城门连壁推', '三连拍击伤害 +16%，冷却 -5%。', {tacticalBonus: 0.16, cdrBonus: 0.05}),
    r('guardian', 'counter', '反震绝壁', '不动反震架势', '防反暴伤 +24%，冷却 -7%。', {critDmgBonus: 0.24, cdrBonus: 0.07}),
    r('guardian', 'shield_spin', '双轮飞盾', '轮壁飞盾', '飞盾冷却 -8%，移速 +5%。', {cdrBonus: 0.08, speedBonus: 0.05}),
    r('guardian', 'bastion', '永固铁壁', '刻光壁垒', '护盾期间伤害 +12%，破势 +12%。', {tacticalBonus: 0.12, poiseBonus: 0.12}),
  ],
  priest: [
    r('priest', 'whirlwind', '狂澜风车', '狱锤大风车', '旋风锤移速 +9%，伤害 +14%。', {speedBonus: 0.09, tacticalBonus: 0.14}),
    r('priest', 'suplex', '陨链背摔', '铁链锁头砸', '背摔破势 +24%，暴伤 +18%。', {poiseBonus: 0.24, critDmgBonus: 0.18}),
    r('priest', 'frenzy', '疯魔四锤', '血怒狂砸四连', '低血连锤伤害 +18%，暴击 +5%。', {tacticalBonus: 0.18, critBonus: 0.05}),
    r('priest', 'meteor', '焚天跳砸', '焚身跳砸压顶', '跳砸冷却 -7%，破势 +18%。', {cdrBonus: 0.07, poiseBonus: 0.18}),
    r('priest', 'chain_pull', '炽链回曳', '狱链回拽', '拉拽冷却 -8%，移速 +5%。', {cdrBonus: 0.08, speedBonus: 0.05}),
    r('priest', 'blood_vow', '嗜血狂誓', '血誓狂化', '狂化暴伤 +22%，暴击 +5%。', {critDmgBonus: 0.22, critBonus: 0.05}),
  ],
  elementalist: [
    r('elementalist', 'tri_lash', '聚变长鞭', '三元聚变鞭', '元素鞭伤害 +15%，暴击 +6%。', {tacticalBonus: 0.15, critBonus: 0.06}),
    r('elementalist', 'frost_surf', '冰刃冲浪', '极寒冲浪步', '滑行移速 +9%，冷却 -7%。', {speedBonus: 0.09, cdrBonus: 0.07}),
    r('elementalist', 'rail_beam', '炽雷过载', '炽雷过载光束', '射线暴伤 +26%，破势 +12%。', {critDmgBonus: 0.26, poiseBonus: 0.12}),
    r('elementalist', 'ice_grip', '爆裂冰棺', '冰棺爆裂握', '擒爆破势 +20%，伤害 +12%。', {poiseBonus: 0.20, tacticalBonus: 0.12}),
    r('elementalist', 'well_nova', '坍缩引井', '坠星引井', '引力井冷却 -8%，伤害 +10%。', {cdrBonus: 0.08, tacticalBonus: 0.10}),
    r('elementalist', 'thunder', '连锁雷狱', '连锁霆狱', '链雷暴击 +6%，暴伤 +16%。', {critBonus: 0.06, critDmgBonus: 0.16}),
  ],
};

const ALL_RUNES = new Map(Object.values(SKILL_RUNES).flat().map(x => [x.id, x]));
export const findSkillRune = (id: string) => ALL_RUNES.get(id);
export const runesForPath = (path: PathId) => SKILL_RUNES[path];
