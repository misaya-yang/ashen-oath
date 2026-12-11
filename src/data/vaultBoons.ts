import type {Expedition} from '../domain/types';
import {delveSceneSeed} from './delves';
import {activeEdict,type Edict} from './delveEdicts';

export const VAULT_BOONS={
  storm:{name:'响雷',trigger:'连击',description:'每 6 次直接命中，落雷震击目标周围。',frame:4,color:'#d9b0ff',
    element:'lightning',radius:118,power:.88,poise:15,cooldown:.34,count:6},
  tide:{name:'回潮',trigger:'聚怪',description:'技能命中后卷回附近杂兵，方便接下一招。',frame:9,color:'#82e4de',
    element:'arcane',radius:202,power:.44,poise:9,cooldown:2.4,pull:.59},
  cinder:{name:'焚羽',trigger:'击杀',description:'击倒敌人时爆出火浪，波及身边敌群。',frame:1,color:'#f8ad66',
    element:'fire',radius:168,power:1.1,poise:17,cooldown:.38},
  star:{name:'陨星',trigger:'破势',description:'重击命中时落下陨火，大幅削减架势。',frame:11,color:'#ff9974',
    element:'fire',radius:126,power:1.08,poise:46,cooldown:1.6},
  rime:{name:'寒径',trigger:'闪避',description:'闪避时在原地升起冰棱，减速周围敌人。',frame:3,color:'#90ddff',
    element:'frost',radius:155,power:.72,poise:14,cooldown:1.8,slow:1.35},
  ward:{name:'狮心',trigger:'反制',description:'弹反或精准闪避时，震开近敌并回复体力与星辉。',frame:6,color:'#8ae9d6',
    element:'arcane',radius:168,power:1.28,poise:30,cooldown:.7,refund:22,launch:260},
} as const;
export type VaultBoon=keyof typeof VAULT_BOONS;
export const BOON_RULES={rooms:[1,3,5],options:3,height:170} as const;
const ids=Object.keys(VAULT_BOONS) as VaultBoon[];
const token=(stage:number,id:VaultBoon)=>'vault.boon.'+stage+'.'+id;
export function draftedBoons(run:Expedition|null):VaultBoon[]{
  const selected:VaultBoon[]=[];
  if(!run?.delve)return selected;
  for(const stage of BOON_RULES.rooms){
    const id=ids.find(id=>run.events[token(stage,id)]);
    if(id&&!selected.includes(id))selected.push(id);
  }
  return selected;
}
const edictGifts:Record<Edict,readonly VaultBoon[]>={
  strike:['star','storm','cinder','tide','ward','rime'],
  watch:['rime','ward','tide','cinder','storm','star'],
};
export function edictGift(style:Edict,taken:readonly VaultBoon[]):VaultBoon{
  // The permanent draft is capped at three out of six, so there is always a fresh gift.
  return edictGifts[style].find(id=>!taken.includes(id))!;
}
export function chosenBoons(run:Expedition|null):VaultBoon[]{
  const permanent=draftedBoons(run);
  const style=run&&activeEdict(run);
  return run&&style?[...permanent,edictGift(style,permanent)]:permanent;
}
export function boonStage(run:Expedition){
  return run.delve?.mode==='endless'?run.delve.wave:Number(run.room.slice('vault-'.length));
}
export function boonOffers(run:Expedition):VaultBoon[]{
  if(!run.delve)return [];
  const stage=boonStage(run);
  if(!BOON_RULES.rooms.some(n=>n===stage)||ids.some(id=>run.events[token(stage,id)]))return [];
  const taken=draftedBoons(run);
  const available=ids.filter(id=>!taken.includes(id));
  let seed=delveSceneSeed(run.delve,run.room+'/boon');
  for(let i=available.length-1;i>0;i--){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const j=Math.floor(seed/4294967296*(i+1));
    [available[i],available[j]]=[available[j],available[i]];
  }
  return available.slice(0,BOON_RULES.options);
}
export function acceptBoon(run:Expedition,id:VaultBoon):boolean{
  if(!boonOffers(run).includes(id))return false;
  run.events[token(boonStage(run),id)]=true;
  return true;
}
