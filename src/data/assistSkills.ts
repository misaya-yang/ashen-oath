import type {Element} from '../shared/types';
import type {ProfessionId} from './professions';
import type {PathId} from './advancedArts';

export interface AssistSkillDef {
  job: PathId;
  name: string;
  summary: string;
  cue: string;
  payoff: string;
  element: Element;
  color: string;
  power: number;
  poise: number;
  radius: number;
  pull?: number;
  freeze?: number;
  shieldPct?: number;
}

export const ASSIST_COOLDOWN = 25;
export const PARTNER_WINDOW=4;

export const ASSIST_SKILLS: Record<ProfessionId, AssistSkillDef> = {
  paladin: {
    job:'paladin',name:'誓印降世',cue:'重击破甲',payoff:'誓印碎甲',
    summary:'重剑聚敌。再以重击、挑空或下砸击中烙印，额外削去 46 点架势。',
    element:'fire',color:'#fbbf24',power:2.5,poise:68,radius:220,pull:.38,
  },
  assassin: {
    job:'assassin',name:'无烛影袭',cue:'绕背追刺',payoff:'背袭得手',
    summary:'穿刺布印。绕到有印目标身后命中，刷新闪避，令其受伤提高 10%，持续 2 秒，与点燃易伤不叠加。',
    element:'lightning',color:'#c084fc',power:2.8,poise:38,radius:210,
  },
  guardian: {
    job:'guardian',name:'山门壁垒',cue:'迎击回气',payoff:'山门不退',
    summary:'获得生命上限 18% 的护盾。用护盾接住敌人一击，回复 18 气力并获得 1.2 秒霸体。',
    element:'physical',color:'#60a5fa',power:1.9,poise:78,radius:230,shieldPct:.18,
  },
  priest: {
    job:'priest',name:'赎火钟声',cue:'换招回血',payoff:'续命钟鸣',
    summary:'锁链拢敌。分三次出招击中有印目标，每次回复生命上限的 3%，两次钟鸣至少间隔 0.6 秒。',
    element:'fire',color:'#ff9969',power:2.2,poise:58,radius:320,pull:.72,
  },
  elementalist: {
    job:'elementalist',name:'霜雷星陨',cue:'接技引雷',payoff:'裂冰落雷',
    summary:'冻住杂兵，减速首领。用技能击中烙印，召来一道落雷劈向命中点。敌人能躲出雷区。',
    element:'frost',color:'#67e8f9',power:1.55,poise:32,radius:260,freeze:1.85,
  },
};

export const partners:Record<PathId,AssistSkillDef>={
  ...ASSIST_SKILLS,
  swordsman:{
    job:'swordsman',name:'桥断潮回',cue:'普攻挑空',payoff:'踏浪挑月',
    summary:'回斩拢敌。普攻击中烙印可挑起杂兵，击中精英或首领则额外削去 24 点架势。',
    element:'sword',color:'#ffae86',power:2.15,poise:76,radius:235,pull:.44,
  },
  mage:{
    job:'mage',name:'逆潮星轨',cue:'接技回能',payoff:'潮汐回流',
    summary:'落霜控场，获得生命上限 9% 的护盾。用技能击中烙印，回补 18 星辉或气力。',
    element:'frost',color:'#97dbff',power:1.8,poise:44,radius:242,freeze:1.4,shieldPct:.09,
  },
};
