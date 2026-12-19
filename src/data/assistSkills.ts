import type {Element} from '../shared/types';
import type {ProfessionId} from './professions';

export interface AssistSkillDef {
  job: ProfessionId|import('../shared/types').ClassId;
  name: string;
  summary: string;
  element: Element;
  color: string;
  power: number;
  poise: number;
  radius: number;
  pull?: number;
  freeze?: number;
  shieldPct?: number;
  vuln?: number;
}

export const ASSIST_COOLDOWN = 25;

export const ASSIST_SKILLS: Record<ProfessionId, AssistSkillDef> = {
  paladin: {
    job: 'paladin', name: '誓印降世', summary: '惩戒圣骑闪现劈落巨刃，高额破势并小幅聚怪。',
    element: 'fire', color: '#fbbf24', power: 2.5, poise: 68, radius: 220, pull: 0.38,
  },
  assassin: {
    job: 'assassin', name: '无烛影袭', summary: '幽影刺客瞬闪穿刺斩击，高暴伤并挂上感电/易伤。',
    element: 'lightning', color: '#c084fc', power: 2.8, poise: 38, radius: 210, vuln: 4.5,
  },
  guardian: {
    job: 'guardian', name: '山门壁垒', summary: '铁壁守卫落地镇压震飞近敌，并赋予自身 18% 护盾。',
    element: 'physical', color: '#60a5fa', power: 1.9, poise: 78, radius: 230, shieldPct: 0.18,
  },
  priest: {
    job: 'priest', name: '狱链牵引', summary: '狂怒祭司挥舞铁链，大范围将敌群拽至身前重砸！',
    element: 'fire', color: '#f87171', power: 2.2, poise: 58, radius: 320, pull: 0.72,
  },
  elementalist: {
    job: 'elementalist', name: '霜雷星陨', summary: '元素魔导士降下双星裂爆，大范围冻结并触发落雷。',
    element: 'frost', color: '#67e8f9', power: 2.4, poise: 46, radius: 260, freeze: 2.4,
  },
};

// The two traveling founders can accompany the five recruits, too.
export const partners:Record<AssistSkillDef['job'],AssistSkillDef>={
  ...ASSIST_SKILLS,
  swordsman:{job:'swordsman',name:'桥断潮回',summary:'横向斩落，削去架势并将散兵带回刃前。',element:'sword',color:'#ffae86',power:2.15,poise:76,radius:235,pull:.44},
  mage:{job:'mage',name:'逆潮星轨',summary:'落霜减速，冰封小怪并留下短时护盾。',element:'frost',color:'#97dbff',power:1.8,poise:44,radius:242,freeze:1.4,shieldPct:.09},
};
