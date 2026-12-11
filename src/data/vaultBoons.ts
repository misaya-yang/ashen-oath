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
export const BOON_PAIRS=[
  {name:'雷鳐',parts:['storm','tide'],trigger:'tide',frame:0,color:'#ceb3ff',element:'lightning',
    description:'回潮聚怪后，原地连落两道雷。',radius:137,power:.62,poise:11,delay:.24,interval:.31,beats:2,step:0,slow:0,cooldown:2.4},
  {name:'霜狼',parts:['rime','ward'],trigger:'ward',frame:1,color:'#95efff',element:'frost',
    description:'弹反或精准闪避，霜狼反扑攻击者并减速。',radius:136,power:1.42,poise:31,delay:.08,interval:0,beats:1,step:0,slow:1.4,cooldown:1.25},
  {name:'焰鹿',parts:['cinder','star'],trigger:'star',frame:2,color:'#ffad6b',element:'fire',
    description:'重击落陨火，向前连掀两道地裂。',radius:105,power:.82,poise:20,delay:.12,interval:.17,beats:2,step:108,slow:0,cooldown:1.8},
] as const;
export type BoonPair=typeof BOON_PAIRS[number];
export function pairFor(id:VaultBoon){
  return BOON_PAIRS.find(pair=>pair.parts.some(part=>part===id))!;
}
export function partnerOf(id:VaultBoon){
  const [a,b]=pairFor(id).parts;
  return id===a?b:a;
}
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
  const offer=available.slice(0,BOON_RULES.options);
  // Keep the rolled order where possible. A player who chose two unrelated
  // blessings gets to complete either path at the last shrine.
  const partners=taken.map(partnerOf).filter(id=>!taken.includes(id));
  for(const partner of partners){
    if(offer.includes(partner))continue;
    for(let n=offer.length-1;n>=0;n--)if(!partners.includes(offer[n])){offer[n]=partner;break;}
  }
  return offer;
}
export function acceptBoon(run:Expedition,id:VaultBoon):boolean{
  if(!boonOffers(run).includes(id))return false;
  run.events[token(boonStage(run),id)]=true;
  return true;
}
