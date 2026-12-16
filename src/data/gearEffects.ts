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
  {id: 'ember_chain', name: '残烬连鸣', summary: '技能取消衔接时，该次及后续技战术伤害 +24%。', cancelDamageBonus: 0.24},
  {id: 'frost_echo', name: '寒渊回响', summary: '触发碎冰或冰冻时，返还 20% 气力/星辉并缩短全冷却 1.0s。', shatterRefund: 0.20},
  {id: 'bell_verdict', name: '断钟裁决', summary: '破隙命中敌人时，缩短当前最长冷却技能 1.2s。', counterCdr: 1.2},
  {id: 'blood_eclipse', name: '血月孤影', summary: '血月触发门槛降至 28 连击，持续时间延长 3 秒。', bloodMoonDelta: -7, bloodMoonDurationBonus: 3},
  {id: 'shadow_step', name: '无烛鬼步', summary: '暴击率常驻 +10%，暴击伤害 +22%。', critBonus: 0.10, critDmgBonus: 0.22},
  {id: 'iron_revenge', name: '山门反响', summary: '架势伤害与技战术伤害常驻 +14%。', tacticalBonus: 0.14},
  {id: 'storm_arc', name: '过载雷枢', summary: '冷却缩减 +8%，暴击率 +6%。', cdrBonus: 0.08, critBonus: 0.06},
  {id: 'cinder_crown', name: '炽火王冠', summary: '烈焚与全属性技战术伤害 +18%。', tacticalBonus: 0.18},
  {id: 'executioner_seal', name: '断誓行刑', summary: '对虚弱/破防与低血敌人伤害额外 +22%。', lowHpBonus: 0.22},
  {id: 'titan_grip', name: '裂骨擒锁', summary: '体术抓投、蓄力重击与本体狂舞伤害 +20%。', grabDamageBonus: 0.20},
  {id: 'dawn_draw', name: '破晓居合', summary: '蓄力爆发与拔刀类伤害 +26%，冷却缩减 +5%。', chargeBonus: 0.26, cdrBonus: 0.05},
  {id: 'oath_eternal', name: '无王誓印', summary: '全技能冷却缩减 +7%、暴击率 +7%、暴伤 +18%。', cdrBonus: 0.07, critBonus: 0.07, critDmgBonus: 0.18},
] as const;

const BY_ID = new Map(GEAR_UNIQUE_EFFECTS.map(e => [e.id, e]));
export const findUniqueEffect = (id?: string) => (id ? BY_ID.get(id) : undefined);
