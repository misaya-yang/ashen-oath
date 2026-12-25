import type {ClassId,ProfessionId} from '../shared/types';
import type {GearStats} from './gearConfig';

export type Wielder=ClassId|ProfessionId;
export const armaments:Record<Wielder,string>={
 swordsman:'巡火长剑',mage:'星契法杖',paladin:'裁誓重剑',guardian:'城门塔盾',
 assassin:'隐牙双匕',priest:'镇魂链锤',elementalist:'三相星仪'
};
export const weaponForms={
 cleave:{name:'裂阵',trait:'wall_poise',summary:'撞墙、破盾与普攻末击额外 +15% 架势伤害',base:{attackPct:5,poisePct:6}},
 storm:{name:'疾风',trait:'cancel_wind',summary:'技能取消或精准闪避后下次普攻附带风刃并返还 6 气力/星辉',base:{attackPct:4.8,speedPct:1.5,cdrPct:1}},
 ember:{name:'追焰',trait:'finisher_fire',summary:'普攻末段或重击附带火属性积蓄，稳定启动元素反应',base:{attackPct:4.5,critPct:1.4,critDmgPct:2}},
 focus:{name:'聚星',trait:'skill_element',summary:'非觉醒主动技首击附带霜冻/感电积蓄，降低跨职反应门槛',base:{attackPct:4,elemDmgPct:2.5,manaRegenPct:3}},
} satisfies Record<string,{name:string;trait:string;summary:string;base:Partial<GearStats>}>;
export type WeaponForm=keyof typeof weaponForms;
