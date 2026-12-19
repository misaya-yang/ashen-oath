import type {Expedition} from '../domain/types';
import {delveSceneSeed} from './delves';
import {activeEdict,type Edict} from './delveEdicts';

export const VAULT_BOONS={
  // Original 6 core boons (kept exact for v3 balance/test parity)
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
  // 12 new v4 boons (paired into 6 additional resonances -> 18 total, 9 pairs)
  volt:{name:'弧芒',trigger:'暴击',description:'暴击命中时迸发连锁电弧，附加感电冲击。',frame:5,color:'#c084fc',
    element:'lightning',radius:140,power:.78,poise:12,cooldown:.9},
  glacier:{name:'霜柱',trigger:'破隙',description:'破隙命中时刺出寒冰尖柱，重挫架势并减速。',frame:2,color:'#67e8f9',
    element:'frost',radius:132,power:1.12,poise:32,cooldown:1.4,slow:1.6},
  ember_nova:{name:'余烬环',trigger:'技能',description:'施放技能命中时向外扩散炽热火环。',frame:0,color:'#fb923c',
    element:'fire',radius:160,power:.72,poise:14,cooldown:1.8},
  blood_scythe:{name:'血镰',trigger:'击杀',description:'击倒敌人时横扫血月镰光，并回复 4% 生命。',frame:7,color:'#fb7185',
    element:'physical',radius:175,power:.96,poise:18,cooldown:1.1,healPct:.04},
  gale_step:{name:'朔风',trigger:'闪避',description:'闪避触发疾风刃，回复 14 气力并切裂路径。',frame:8,color:'#5eead4',
    element:'arcane',radius:142,power:.64,poise:10,cooldown:1.6,refund:14},
  comet:{name:'碎星',trigger:'连击',description:'每 8 次直接命中坠落一颗星砾，大幅削韧。',frame:10,color:'#fde047',
    element:'arcane',radius:124,power:1.18,poise:38,cooldown:1.2,count:8},
  iron_bell:{name:'镇钟',trigger:'重击',description:'重击荡开金色钟波，大范围震击并削减架势。',frame:6,color:'#fbbf24',
    element:'physical',radius:165,power:.92,poise:40,cooldown:2.0},
  shadow_fang:{name:'影牙',trigger:'背击',description:'背击或暴击命中时刺出双道暗影刃牙。',frame:5,color:'#a78bfa',
    element:'arcane',radius:120,power:1.05,poise:16,cooldown:1.1},
  sol_lance:{name:'日枪',trigger:'破隙',description:'破隙时召唤炽阳长枪贯穿目标，引爆灼伤。',frame:1,color:'#fdba74',
    element:'fire',radius:146,power:1.22,poise:26,cooldown:1.5},
  mist_veil:{name:'寒雾',trigger:'技能',description:'技能命中展开霜雾，持续减速并回 10 星辉/气力。',frame:3,color:'#93c5fd',
    element:'frost',radius:172,power:.58,poise:12,cooldown:2.2,slow:1.8,refund:10},
  quake:{name:'裂岳',trigger:'重击',description:'重击震裂地面，将近身杂兵挑空。',frame:11,color:'#f59e0b',
    element:'physical',radius:154,power:.95,poise:34,cooldown:2.1,launch:240},
  tempest:{name:'霆翼',trigger:'暴击',description:'暴击时召唤小型雷旋卷拢周围敌人。',frame:4,color:'#818cf8',
    element:'lightning',radius:188,power:.68,poise:14,cooldown:2.3,pull:.45},
} as const;
export type VaultBoon=keyof typeof VAULT_BOONS;
export const BOON_PAIRS=[
  {name:'雷鳐',parts:['storm','tide'],trigger:'tide',frame:0,color:'#ceb3ff',element:'lightning',
    description:'回潮聚怪后，原地连落两道雷。',radius:137,power:.62,poise:11,delay:.24,interval:.31,beats:2,step:0,slow:0,cooldown:2.4},
  {name:'霜狼',parts:['rime','ward'],trigger:'ward',frame:1,color:'#95efff',element:'frost',
    description:'弹反或精准闪避，霜狼反扑攻击者并减速。',radius:136,power:1.42,poise:31,delay:.08,interval:0,beats:1,step:0,slow:1.4,cooldown:1.25},
  {name:'焰鹿',parts:['cinder','star'],trigger:'star',frame:2,color:'#ffad6b',element:'fire',
    description:'重击落陨火，向前连掀两道地裂。',radius:105,power:.82,poise:20,delay:.12,interval:.17,beats:2,step:108,slow:0,cooldown:1.8},
  {name:'血月枭',parts:['blood_scythe','shadow_fang'],trigger:'shadow_fang',frame:0,color:'#fb7185',element:'arcane',
    description:'影牙触发后，追加两道暗红斩裂波。',radius:140,power:.92,poise:20,delay:.14,interval:.18,beats:2,step:64,slow:0,cooldown:2.0},
  {name:'极光鲸',parts:['glacier','mist_veil'],trigger:'mist_veil',frame:1,color:'#67e8f9',element:'frost',
    description:'寒雾展开后，坠落大范围极寒冰潮并减速。',radius:175,power:1.15,poise:28,delay:.22,interval:0,beats:1,step:0,slow:2.0,cooldown:2.6},
  {name:'炽阳狮',parts:['ember_nova','sol_lance'],trigger:'sol_lance',frame:2,color:'#fdba74',element:'fire',
    description:'日枪破隙后，连爆两朵炽阳火莲。',radius:148,power:1.05,poise:24,delay:.15,interval:.20,beats:2,step:80,slow:0,cooldown:2.2},
  {name:'天穹隼',parts:['volt','tempest'],trigger:'tempest',frame:0,color:'#c084fc',element:'lightning',
    description:'雷旋聚怪后，劈下三连高能闪电。',radius:126,power:.74,poise:16,delay:.16,interval:.16,beats:3,step:0,slow:0,cooldown:2.8},
  {name:'星陨龟',parts:['comet','gale_step'],trigger:'gale_step',frame:1,color:'#fde047',element:'arcane',
    description:'朔风闪避后，在身前砸落高韧性星核。',radius:145,power:1.25,poise:42,delay:.18,interval:0,beats:1,step:96,slow:0,cooldown:2.2},
  {name:'镇山象',parts:['iron_bell','quake'],trigger:'quake',frame:2,color:'#fbbf24',element:'physical',
    description:'裂岳挑空后，追加双响金色镇魂震波。',radius:168,power:.98,poise:36,delay:.16,interval:.22,beats:2,step:72,slow:0,cooldown:2.5},
] as const;
export type BoonPair=typeof BOON_PAIRS[number];
export function pairFor(id:VaultBoon){
  return BOON_PAIRS.find(pair=>pair.parts.some(part=>part===id))??BOON_PAIRS[0];
}
export function partnerOf(id:VaultBoon):VaultBoon{
  const [a,b]=pairFor(id).parts;
  return (id===a?b:a) as VaultBoon;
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
  strike:['star','storm','cinder','tide','ward','rime','volt','comet','sol_lance','quake'],
  watch:['rime','ward','tide','cinder','storm','star','glacier','mist_veil','iron_bell','gale_step'],
};
export function edictGift(style:Edict,taken:readonly VaultBoon[]):VaultBoon{
  return edictGifts[style].find(id=>!taken.includes(id))??ids.find(id=>!taken.includes(id))??'storm';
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
  if(!run.delve||run.delve.mode==='bossrush')return [];
  const stage=boonStage(run);
  if(run.delve.mode==='tower'&&stage===5)return [];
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
