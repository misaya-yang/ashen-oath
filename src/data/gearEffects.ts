export interface GearUniqueEffect {
  id: string;
  name: string;
  summary: string;
  tacticalBonus?: number;
  critBonus?: number;
  critDmgBonus?: number;
  cdrBonus?: number;
  bloodMoonDelta?: number;
  bloodMoonDurationBonus?: number;
  counterCdr?: number;
  shatterRefund?: number;
  cancelDamageBonus?: number;
  grabDamageBonus?: number;
  chargeBonus?: number;
  lowHpBonus?: number;
}

export const GEAR_UNIQUE_EFFECTS: readonly GearUniqueEffect[] = [
  {id: 'ember_chain', name: '残烬连鸣', summary: '用取消衔接使出新招时，仅这招的伤害加成 +24%。', cancelDamageBonus: 0.24},
  {id: 'frost_echo', name: '寒渊回响', summary: '用重击或技能打碎冰冻，立即恢复 20% 最大气力与星辉；非觉醒主动技冷却各缩短 1 秒。', shatterRefund: 0.20},
  {id: 'bell_verdict', name: '断钟裁决', summary: '在敌人起手或出招时打出破招，剩余冷却最长的非觉醒主动技缩短 1.2 秒。', counterCdr: 1.2},
  {id: 'blood_eclipse', name: '血月孤影', summary: '血月触发门槛降至 28 连击，持续时间延长 3 秒。', bloodMoonDelta: -7, bloodMoonDurationBonus: 3},
  {id: 'shadow_step', name: '无烛鬼步', summary: '暴击率常驻 +10%，暴击伤害 +22%。', critBonus: 0.10, critDmgBonus: 0.22},
  {id: 'iron_revenge', name: '山门反响', summary: '攻击伤害加成 +14%；计入攻击面板。', tacticalBonus: 0.14},
  {id: 'storm_arc', name: '过载雷枢', summary: '冷却缩减 +8%，暴击率 +6%。', cdrBonus: 0.08, critBonus: 0.06},
  {id: 'cinder_crown', name: '炽火王冠', summary: '无属性和元素攻击均获得 +18% 伤害加成；计入攻击面板。', tacticalBonus: 0.18},
  {id: 'executioner_seal', name: '断誓行刑', summary: '命中破绽状态或生命不高于 40% 的敌人，伤害加成 +22%。', lowHpBonus: 0.22},
  {id: 'titan_grip', name: '裂骨擒锁', summary: '体术主动技（如抓投、连舞、蓄势或反架）伤害加成 +20%。', grabDamageBonus: 0.20},
  {id: 'dawn_draw', name: '破晓居合', summary: '蓄势释放类技能、剑士重击与拔刀伤害加成 +26%；冷却缩减 +5%。', chargeBonus: 0.26, cdrBonus: 0.05},
  {id: 'oath_eternal', name: '无王誓印', summary: '全技能冷却缩减 +7%、暴击率 +7%、暴伤 +18%。', cdrBonus: 0.07, critBonus: 0.07, critDmgBonus: 0.18},
] as const;

const BY_ID = new Map(GEAR_UNIQUE_EFFECTS.map(e => [e.id, e]));
export const findUniqueEffect = (id?: string) => (id ? BY_ID.get(id) : undefined);
