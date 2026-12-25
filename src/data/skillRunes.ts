import type {SkillDefinition} from '../shared/types';
import type {PathId} from './advancedArts';

// Forms only override live mechanics, never skill ID, owner, rank or cost.
type RuneForm = Partial<Pick<SkillDefinition,
  'channelStride' | 'refreshDodge' | 'hits' | 'launch' | 'returning' | 'superArmor' | 'pierce' |
  'radius' | 'range' | 'speed' | 'distance' | 'duration' | 'pull' | 'interval' | 'splash'>>;

export interface SkillRune {
  moveId: string;
  form: RuneForm;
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

const r = (path: PathId, slug: string, name: string, skillName: string, summary: string, mod: Partial<SkillRune>, moveId:string, form:RuneForm): SkillRune => ({
  id: `${path}_rune_${slug}`, path, name, skillName, summary, ...mod, moveId:moveId.startsWith('adv_')?path+'_'+moveId:moveId, form,
});

export const SKILL_RUNES: Record<PathId, readonly SkillRune[]> = {
  swordsman: [
    r('swordsman', 'twin_tide', '双潮折返', '一线潮', '剑波折返再击。冷却 -6%、破势 +10%。', {cdrBonus: 0.06, poiseBonus: 0.10}, 'reed_wave', {returning:true}),
    r('swordsman', 'shadow_step', '影步残锋', '掠火步', '突进更远。伤害 +12%、移速 +6%。', {tacticalBonus: 0.12, speedBonus: 0.06}, 'ashen_step', {distance:426}),
    r('swordsman', 'iron_rise', '霸体升龙', '挑月式', '起手霸体。破势 +18%、暴击率 +5%。', {poiseBonus: 0.18, critBonus: 0.05}, 'sky_break', {superArmor:.28}),
    r('swordsman', 'iai_walk', '流影居合', '焚影拔刀斩', '蓄力可移步。暴伤 +20%、移速 +4%。', {critDmgBonus: 0.20, speedBonus: 0.04}, 'adv_1', {channelStride:.55}),
    r('swordsman', 'seven_gale', '疾风九连', '烬风七连舞', '七连变九连。技战术伤害 +15%。', {tacticalBonus: 0.15}, 'adv_2', {hits:9}),
    r('swordsman', 'grab_reset', '折锋回气', '断腕折锋', '砸中刷新翻滚。冷却 -8%、破势 +14%。', {cdrBonus: 0.08, poiseBonus: 0.14}, 'adv_4', {refreshDodge:true}),
  ],
  mage: [
    r('mage', 'deep_frost', '脱手寒渊', '寒井', '扩大井口并增强牵引。冷却 -7%、暴击 +4%。', {cdrBonus: 0.07, critBonus: 0.04}, 'winter_well', {radius:226,pull:186}),
    r('mage', 'overload', '过载雷链', '叩星电', '可跨远敌跳七道。技战术伤害 +14%、暴伤 +12%。', {tacticalBonus: 0.14, critDmgBonus: 0.12}, 'spark_chain', {hits:7,radius:262}),
    r('mage', 'tri_whip', '三色辉光', '星轨三重奏', '三弹均可穿三敌。破势 +16%、移速 +5%。', {poiseBonus: 0.16, speedBonus: 0.05}, 'adv_1', {pierce:3}),
    r('mage', 'star_cannon', '凝核星炮', '极星凝束炮', '蓄力可移步。暴伤 +24%、冷却 -5%。', {critDmgBonus: 0.24, cdrBonus: 0.05}, 'adv_3', {channelStride:.45}),
    r('mage', 'gravity', '深井重力', '重力星枷', '远距牵锁并扩大震波。破势 +22%、伤害 +10%。', {poiseBonus: 0.22, tacticalBonus: 0.10}, 'adv_4', {range:358,radius:222}),
    r('mage', 'storm_wing', '迅雷双翼', '雷翼滑翔冲', '可转向连冲三次。移速 +8%、冷却 -6%。', {speedBonus: 0.08, cdrBonus: 0.06}, 'adv_2', {hits:3}),
  ],
  paladin: [
    r('paladin', 'holy_three', '炽印裁决', '誓印三连裁', '末击挑空。伤害 +15%、破势 +14%。', {tacticalBonus: 0.15, poiseBonus: 0.14}, 'adv_1', {launch:310}),
    r('paladin', 'wall_lance', '撞壁圣枪', '圣枪擒罪刺', '顶推更远。破势 +22%、暴击 +5%。', {poiseBonus: 0.22, critBonus: 0.05}, 'adv_2', {distance:340}),
    r('paladin', 'retribution', '天罚反斩', '炽誓蓄势斩', '蓄力可移步。暴伤 +24%、伤害 +8%。', {critDmgBonus: 0.24, tacticalBonus: 0.08}, 'adv_3', {channelStride:.42}),
    r('paladin', 'dawn_leap', '流光追跃', '逐光二段跃', '可转向连跃三次。冷却 -7%、移速 +6%。', {cdrBonus: 0.07, speedBonus: 0.06}, 'adv_4', {hits:3}),
    r('paladin', 'flame_wave', '燃誓扩波', '燃誓裂波', '扩大爆燃范围。暴击 +6%、冷却 -5%。', {critBonus: 0.06, cdrBonus: 0.05}, 'paladin_flame', {radius:225}),
    r('paladin', 'banner_oath', '不灭誓旗', '持烬圣祝', '誓旗扩大并持续八秒。伤害 +12%、移速 +5%。', {tacticalBonus: 0.12, speedBonus: 0.05}, 'paladin_blessing', {radius:295,duration:8}),
  ],
  assassin: [
    r('assassin', 'thousand', '疾影千刃', '无烛千影刃', '连刺吸拢轻敌。暴击 +7%、伤害 +10%。', {critBonus: 0.07, tacticalBonus: 0.10}, 'adv_1', {pull:24}),
    r('assassin', 'throat', '绝影割喉', '绝命背刺锁', '背刺命中刷新翻滚。暴伤 +28%、冷却 -5%。', {critDmgBonus: 0.28, cdrBonus: 0.05}, 'adv_2', {refreshDodge:true}),
    r('assassin', 'four_step', '瞬身追击', '影梭四连闪', '可转向穿梭五次。移速 +10%、冷却 -7%。', {speedBonus: 0.10, cdrBonus: 0.07}, 'adv_3', {hits:5}),
    r('assassin', 'spiral', '深渊钻绞', '凌空螺旋绞', '扩大落地冲击。破势 +18%、伤害 +12%。', {poiseBonus: 0.18, tacticalBonus: 0.12}, 'adv_4', {radius:240}),
    r('assassin', 'lotus', '重莲吸魂', '暗刃重莲', '扩大莲阵并增强牵引。冷却 -8%、暴击 +5%。', {cdrBonus: 0.08, critBonus: 0.05}, 'assassin_lotus', {radius:250,pull:460}),
    r('assassin', 'echo_twin', '双影协同', '遗影连斩', '遗影加速并追斩六次。伤害 +14%、移速 +4%。', {tacticalBonus: 0.14, speedBonus: 0.04}, 'assassin_decoy', {hits:6,interval:.32}),
  ],
  guardian: [
    r('guardian', 'train', '破城列车', '铁山崩撞', '蓄力可移步。破势 +24%、伤害 +12%。', {poiseBonus: 0.24, tacticalBonus: 0.12}, 'adv_1', {channelStride:.42}),
    r('guardian', 'crush', '震狱压杀', '擒敌砸盾', '扩大震波范围。破势 +20%、暴击 +5%。', {poiseBonus: 0.20, critBonus: 0.05}, 'adv_2', {radius:246}),
    r('guardian', 'gate_push', '山门连推', '城门连壁推', '连推五次。伤害 +16%、冷却 -5%。', {tacticalBonus: 0.16, cdrBonus: 0.05}, 'adv_3', {hits:5}),
    r('guardian', 'counter', '反震绝壁', '不动反震架势', '延长防反窗口。暴伤 +24%、冷却 -7%。', {critDmgBonus: 0.24, cdrBonus: 0.07}, 'adv_4', {duration:1.25}),
    r('guardian', 'shield_spin', '双轮飞盾', '轮壁飞盾', '飞盾更快更远。冷却 -8%、移速 +5%。', {cdrBonus: 0.08, speedBonus: 0.05}, 'guardian_boomerang', {range:620,speed:1060}),
    r('guardian', 'bastion', '永固铁壁', '刻光壁垒', '护盾延至六秒。伤害 +12%、破势 +12%。', {tacticalBonus: 0.12, poiseBonus: 0.12}, 'guardian_wall', {duration:6}),
  ],
  priest: [
    r('priest', 'whirlwind', '狂澜风车', '狱锤大风车', '扩大旋锤半径。移速 +9%、伤害 +14%。', {speedBonus: 0.09, tacticalBonus: 0.14}, 'adv_1', {range:245}),
    r('priest', 'suplex', '陨链背摔', '铁链锁头砸', '扩大震波范围。破势 +24%、暴伤 +18%。', {poiseBonus: 0.24, critDmgBonus: 0.18}, 'adv_2', {radius:246}),
    r('priest', 'frenzy', '疯魔乱锤', '血怒狂砸四连', '连砸六锤。伤害 +18%、暴击 +5%。', {tacticalBonus: 0.18, critBonus: 0.05}, 'adv_3', {hits:6}),
    r('priest', 'meteor', '焚天跳砸', '焚身跳砸压顶', '跃得更远并扩大落点。冷却 -7%、破势 +18%。', {cdrBonus: 0.07, poiseBonus: 0.18}, 'adv_4', {distance:365,radius:232}),
    r('priest', 'chain_pull', '炽链回曳', '狱链回拽', '远距回拉至多六敌。冷却 -8%、移速 +5%。', {cdrBonus: 0.08, speedBonus: 0.05}, 'priest_hook', {range:640,pierce:6}),
    r('priest', 'blood_vow', '嗜血狂誓', '血誓狂化', '狂化持续七秒。暴伤 +22%、暴击 +5%。', {critDmgBonus: 0.22, critBonus: 0.05}, 'priest_rage', {duration:7}),
  ],
  elementalist: [
    r('elementalist', 'tri_lash', '共鸣晶簇', '三相共鸣', '直线术式命中向周围溅射。伤害 +15%、暴击 +6%。', {tacticalBonus: 0.15, critBonus: 0.06}, 'adv_1', {splash:90}),
    r('elementalist', 'frost_surf', '冰刃冲浪', '极寒冲浪步', '可转向滑行三次。移速 +9%、冷却 -7%。', {speedBonus: 0.09, cdrBonus: 0.07}, 'adv_2', {hits:3}),
    r('elementalist', 'rail_beam', '炽雷过载', '炽雷过载光束', '蓄力可移步。暴伤 +26%、破势 +12%。', {critDmgBonus: 0.26, poiseBonus: 0.12}, 'adv_3', {channelStride:.50}),
    r('elementalist', 'ice_grip', '爆裂冰棺', '冰棺爆裂握', '远距冰封并扩大震波。破势 +20%、伤害 +12%。', {poiseBonus: 0.20, tacticalBonus: 0.12}, 'adv_4', {range:370,radius:242}),
    r('elementalist', 'well_nova', '坍缩引井', '坠星引井', '扩大井口并增强牵引。冷却 -8%、伤害 +10%。', {cdrBonus: 0.08, tacticalBonus: 0.10}, 'elementalist_well', {radius:310,pull:448}),
    r('elementalist', 'thunder', '连锁雷狱', '连锁霆狱', '可跨远敌跳七道。暴击 +6%、暴伤 +16%。', {critBonus: 0.06, critDmgBonus: 0.16}, 'elementalist_thunder', {hits:7,radius:285}),
  ],
};

const ALL_RUNES = new Map(Object.values(SKILL_RUNES).flat().map(x => [x.id, x]));
export const findSkillRune = (id: string) => ALL_RUNES.get(id);
export const runesForPath = (path: PathId) => SKILL_RUNES[path];
