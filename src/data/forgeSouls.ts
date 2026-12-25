import type {CrossingSlug} from './crossings';

export const forgeSouls:Record<CrossingSlug,{name:string;hint:string}>={
  comb:{name:'蜂尾三针',hint:'普攻末击命中，向后排扇射三枚穿针，每针造成 32% 攻击伤害。'},
  pendulum:{name:'回钟追刑',hint:'招架后 3 秒内首次直接命中，0.3 秒后回响追击，穿防削势，造成 80% 攻击伤害。'},
  keel:{name:'沉锚收网',hint:'重击或技能满蓄命中，将落点周围 220 范围内可牵引的敌人拽近，震击造成 45% 攻击伤害。'},
  whiteout:{name:'飞雪穿阵',hint:'精准闪避后 3 秒内下一次地面普攻向前滑步 78，发出贯穿霜刺，造成 60% 攻击伤害。'},
  sluice:{name:'坠炉踏浪',hint:'空中普攻命中，落地震起 155 范围内的小怪，造成 65% 攻击伤害。'},
  masque:{name:'帷后回刃',hint:'非觉醒主动技命中，0.24 秒后从目标背后斩返，造成 70% 攻击的穿防伤害。'},
};

export function isForgeSoul(value:unknown):value is CrossingSlug{
  return typeof value==='string'&&Object.hasOwn(forgeSouls,value);
}
