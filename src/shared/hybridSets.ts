import {GEAR_SET_IDS,GEAR_SETS,type GearSetId} from '../data/gearConfig';

export interface Hybrid {lead:GearSetId;echo:GearSetId}
export const hybridCooldown=3.6;
export const hybridClock='set-hybrid';
export const hybridTriggers:Record<GearSetId,string>={
  hearth:'普攻末击或蓄满重击命中',
  vigil:'招架成功',
  gale:'精准闪避',
  reliquary:'击破精英或首领架势、完成处决',
  astral:'触发元素反应',
  breaker:'主动技暴击或血月中直接命中',
};
export const hybridEchoes:Record<GearSetId,{name:string;effect:string}>={
  hearth:{name:'余烬',effect:'敌人脚下烧出 3 秒火径，分六次灼伤、削势'},
  vigil:{name:'钟衣',effect:'以自身为中心震开钟波，获得 4% 生命的护盾，持续 2.4 秒'},
  gale:{name:'回身',effect:'闪避冷却缩短 0.6 秒，原地残影 1.2 秒后爆裂并回 8 气力'},
  reliquary:{name:'催祷',effect:'剩余冷却最长的非觉醒主动技缩短 2 秒'},
  astral:{name:'追星',effect:'追发星矢，优先射向另一名近敌，独战时折返原敌'},
  breaker:{name:'追斩',effect:'锁定敌人，0.24 秒后补一记穿防斩，原敌倒下时另寻近敌'},
};
export function hybridFor(counts?:Partial<Record<string,number>>):Hybrid|undefined{
  if(!counts)return;
  let lead:GearSetId|undefined,echo:GearSetId|undefined;
  for(const id of GEAR_SET_IDS){
    const n=counts[id]??0;
    if(n===3&&!lead)lead=id;
    else if(n===2&&!echo)echo=id;
    else if(n!==0)return;
  }
  return lead&&echo?{lead,echo}:undefined;
}
export function hybridTitle(mix:Hybrid){
  return GEAR_SETS[mix.lead].name+' · '+hybridEchoes[mix.echo].name;
}
export function hybridHint(mix:Hybrid){
  return hybridTriggers[mix.lead]+'时，'+hybridEchoes[mix.echo].effect+'。冷却 '+hybridCooldown+' 秒。';
}
