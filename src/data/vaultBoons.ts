import type {Expedition} from '../domain/types';
import {delveSceneSeed} from './delves';
import {vowRank} from './v7Endgame';
import {activeEdict,type Edict} from './delveEdicts';

export type BoonArchetype='skill_mod'|'rule_flip'|'resonance';
export const BOON_ARCHETYPE_LABELS:Record<BoonArchetype,'技能改造'|'规则颠覆'|'触发共鸣'>={
  skill_mod:'技能改造',
  rule_flip:'规则颠覆',
  resonance:'触发共鸣',
};

export const VAULT_BOONS={
  // Original 6 core boons (kept exact IDs/balance for v3 parity, tagged with V7 3-archetype mechanics)
  storm:{name:'响雷',trigger:'连击',archetype:'resonance' as const,archetypeLabel:'触发共鸣' as const,
    description:'每 6 次直接命中，落雷震击并积蓄感电以触发元素反应。',frame:4,color:'#d9b0ff',
    element:'lightning',radius:118,power:.88,poise:15,cooldown:.34,count:6},
  tide:{name:'回潮',trigger:'聚怪',archetype:'skill_mod' as const,archetypeLabel:'技能改造' as const,
    description:'技能命中卷起更广回潮漩涡，拉拢并轻挑杂兵方便接空连。',frame:9,color:'#82e4de',
    element:'arcane',radius:202,power:.44,poise:9,cooldown:2.4,pull:.59,launch:210},
  cinder:{name:'焚羽',trigger:'击杀',archetype:'resonance' as const,archetypeLabel:'触发共鸣' as const,
    description:'击倒敌人时爆出火浪并挂燃蚀积蓄，引燃周遭敌群。',frame:1,color:'#f8ad66',
    element:'fire',radius:168,power:1.1,poise:17,cooldown:.38},
  star:{name:'陨星',trigger:'破势',archetype:'rule_flip' as const,archetypeLabel:'规则颠覆' as const,
    description:'重击或破隙落下陨火，大幅削减架势并刻下碎甲破绽印。',frame:11,color:'#ff9974',
    element:'fire',radius:126,power:1.08,poise:46,cooldown:1.6},
  rime:{name:'寒径',trigger:'闪避',archetype:'rule_flip' as const,archetypeLabel:'规则颠覆' as const,
    description:'闪避升起冰棱减速；精准闪避额外 +8 连击加速开启血月。',frame:3,color:'#90ddff',
    element:'frost',radius:155,power:.72,poise:14,cooldown:1.8,slow:1.35},
  ward:{name:'狮心',trigger:'反制',archetype:'rule_flip' as const,archetypeLabel:'规则颠覆' as const,
    description:'弹反或精准闪避时，震开并挑空近敌、回复体力与星辉。',frame:6,color:'#8ae9d6',
    element:'arcane',radius:168,power:1.28,poise:30,cooldown:.7,refund:22,launch:260},
  // 12 v4 boons (paired into 6 additional resonances -> 18 total, 9 pairs, 6/6/6 archetypes)
  volt:{name:'弧芒',trigger:'暴击',archetype:'resonance' as const,archetypeLabel:'触发共鸣' as const,
    description:'暴击命中迸发连锁电弧，高额积蓄感电引爆共鸣反应。',frame:5,color:'#c084fc',
    element:'lightning',radius:140,power:.78,poise:12,cooldown:.9},
  glacier:{name:'霜柱',trigger:'破隙',archetype:'skill_mod' as const,archetypeLabel:'技能改造' as const,
    description:'破隙命中向前推出三连寒冰尖柱，逐段重挫架势并减速。',frame:2,color:'#67e8f9',
    element:'frost',radius:132,power:1.12,poise:32,cooldown:1.4,slow:1.6},
  ember_nova:{name:'余烬环',trigger:'技能',archetype:'skill_mod' as const,archetypeLabel:'技能改造' as const,
    description:'技能命中沿打击方向拖出 2.5s 灼烧火墙尾迹持续焚敌。',frame:0,color:'#fb923c',
    element:'fire',radius:160,power:.72,poise:14,cooldown:1.8},
  blood_scythe:{name:'血镰',trigger:'击杀',archetype:'rule_flip' as const,archetypeLabel:'规则颠覆' as const,
    description:'击倒敌人横扫血镰回 4% 生命；溢出治疗化为雷盾（守 35% 上限）。',frame:7,color:'#fb7185',
    element:'physical',radius:175,power:.96,poise:18,cooldown:1.1,healPct:.04},
  gale_step:{name:'朔风',trigger:'闪避',archetype:'skill_mod' as const,archetypeLabel:'技能改造' as const,
    description:'闪避顺势斩出穿透疾风刃并提速，回复 14 气力/星辉。',frame:8,color:'#5eead4',
    element:'arcane',radius:142,power:.64,poise:10,cooldown:1.6,refund:14},
  comet:{name:'碎星',trigger:'连击',archetype:'skill_mod' as const,archetypeLabel:'技能改造' as const,
    description:'每 8 次直接命中分裂射出三道奥术星砾弧，贯穿削韧。',frame:10,color:'#fde047',
    element:'arcane',radius:124,power:1.18,poise:38,cooldown:1.2,count:8},
  iron_bell:{name:'镇钟',trigger:'重击',archetype:'rule_flip' as const,archetypeLabel:'规则颠覆' as const,
    description:'重击荡开镇钟波；击破架势时反震清扫周遭敌方弹幕。',frame:6,color:'#fbbf24',
    element:'physical',radius:165,power:.92,poise:40,cooldown:2.0},
  shadow_fang:{name:'影牙',trigger:'背击',archetype:'rule_flip' as const,archetypeLabel:'规则颠覆' as const,
    description:'背击或暴击刺出双道影牙，并缩短冷却最短的主动技冷却。',frame:5,color:'#a78bfa',
    element:'arcane',radius:120,power:1.05,poise:16,cooldown:1.1},
  sol_lance:{name:'日枪',trigger:'破隙',archetype:'resonance' as const,archetypeLabel:'触发共鸣' as const,
    description:'破隙召唤炽阳长枪贯穿目标，引爆高额燃蚀积蓄。',frame:1,color:'#fdba74',
    element:'fire',radius:146,power:1.22,poise:26,cooldown:1.5},
  mist_veil:{name:'寒雾',trigger:'技能',archetype:'resonance' as const,archetypeLabel:'触发共鸣' as const,
    description:'技能命中展开霜雾积蓄霜冻并回 10 气力/星辉，助推元素反应。',frame:3,color:'#93c5fd',
    element:'frost',radius:172,power:.58,poise:12,cooldown:2.2,slow:1.8,refund:10},
  quake:{name:'裂岳',trigger:'重击',archetype:'skill_mod' as const,archetypeLabel:'技能改造' as const,
    description:'重击震裂地面并向前延伸二段地脉震波，挑空近身敌群。',frame:11,color:'#f59e0b',
    element:'physical',radius:154,power:.95,poise:34,cooldown:2.1,launch:240},
  tempest:{name:'霆翼',trigger:'暴击',archetype:'resonance' as const,archetypeLabel:'触发共鸣' as const,
    description:'暴击召唤雷旋卷拢周遭敌人并挂感电积蓄，衔接元素共鸣。',frame:4,color:'#818cf8',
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
const isVaultBoon=(v:string):v is VaultBoon=>Object.hasOwn(VAULT_BOONS,v);
const token=(stage:number,id:VaultBoon)=>'vault.boon.'+stage+'.'+id;

export interface EndlessAscensionOption {
  id: string;
  kind: 'upgrade' | 'swap' | 'purify';
  title: string;
  summary: string;
  targetBoon?: VaultBoon;
  newBoon?: VaultBoon;
}

const ASCEND_PREFIX='vault.ascend.';
const ASCEND_RE=/^vault\.ascend\.(\d+)\.(.+)$/;
const ascendToken=(wave:number,optionId:string)=>ASCEND_PREFIX+wave+'.'+optionId;

function ascensionHistory(run:Expedition|null):Array<{wave:number;optionId:string}>{
  if(!run?.delve)return [];
  const list:Array<{wave:number;optionId:string}>=[];
  for(const [k,v] of Object.entries(run.events)){
    if(!v)continue;
    const m=ASCEND_RE.exec(k);
    if(!m)continue;
    list.push({wave:Number(m[1]),optionId:m[2]});
  }
  return list.sort((a,b)=>a.wave-b.wave||a.optionId.localeCompare(b.optionId));
}

function replayBoons(run:Expedition|null):{selected:VaultBoon[];tiers:Map<VaultBoon,number>}{
  const selected:VaultBoon[]=[];
  const tiers=new Map<VaultBoon,number>();
  if(!run?.delve)return {selected,tiers};
  for(const stage of BOON_RULES.rooms){
    const id=ids.find(id=>run.events[token(stage,id)]);
    if(id&&!selected.includes(id)){selected.push(id);tiers.set(id,1);}
  }
  for(const {optionId} of ascensionHistory(run)){
    if(optionId.startsWith('upgrade-grant-')){
      const gained=optionId.slice('upgrade-grant-'.length);
      if(isVaultBoon(gained)&&!selected.includes(gained)){selected.push(gained);tiers.set(gained,1);}
    }else if(optionId.startsWith('upgrade-')){
      const target=optionId.slice('upgrade-'.length);
      if(isVaultBoon(target))tiers.set(target,(tiers.get(target)??1)+1);
    }else if(optionId.startsWith('swap-new-')){
      const gained=optionId.slice('swap-new-'.length);
      if(isVaultBoon(gained)&&!selected.includes(gained)){selected.push(gained);tiers.set(gained,1);}
    }else if(optionId.startsWith('swap-')){
      const rest=optionId.slice('swap-'.length);
      const split=rest.indexOf('-to-');
      if(split>0){
        const oldId=rest.slice(0,split),newId=rest.slice(split+4);
        if(isVaultBoon(oldId)&&isVaultBoon(newId)){
          const idx=selected.indexOf(oldId);
          if(idx>=0&&!selected.includes(newId)){
            selected[idx]=newId;
            tiers.delete(oldId);
            tiers.set(newId,1);
          }
        }
      }
    }
  }
  return {selected,tiers};
}

export function draftedBoons(run:Expedition|null):VaultBoon[]{
  return replayBoons(run).selected;
}
export function boonTier(run:Expedition|null,id:VaultBoon):number{
  if(!run?.delve)return 1;
  return replayBoons(run).tiers.get(id)??1;
}
export function boonTiers(run:Expedition|null):Partial<Record<VaultBoon,number>>{
  const out:Partial<Record<VaultBoon,number>>={};
  if(!run?.delve)return out;
  for(const [id,tier] of replayBoons(run).tiers)out[id]=tier;
  return out;
}
export function isEndlessAscensionWave(run:Expedition|null):boolean{
  return !!(run?.delve?.mode==='endless'&&run.delve.wave>=10&&run.delve.wave%5===0);
}
function pickDeterministic<T>(items:readonly T[],seed:number):T{
  const next=(Math.imul(seed,1664525)+1013904223)>>>0;
  return items[Math.floor(next/4294967296*items.length)];
}
export function endlessAscensionOffers(run:Expedition):EndlessAscensionOption[]{
  if(!isEndlessAscensionWave(run)||!run.delve)return [];
  const wave=run.delve.wave;
  const prefix=ASCEND_PREFIX+wave+'.';
  if(Object.entries(run.events).some(([k,v])=>v&&k.startsWith(prefix)))return [];
  const seed=delveSceneSeed(run.delve,'wave-'+wave+'/ascend');
  const {selected:taken,tiers}=replayBoons(run);
  const available=ids.filter(id=>!taken.includes(id));
  const offers:EndlessAscensionOption[]=[];

  // 1. Upgrade an existing boon (lowest current tier first for healthy progression)
  if(taken.length>0){
    const minTier=Math.min(...taken.map(id=>tiers.get(id)??1));
    const candidates=taken.filter(id=>(tiers.get(id)??1)===minTier);
    const target=pickDeterministic(candidates,seed^0x13579bdf);
    const nextTier=(tiers.get(target)??1)+1;
    const boon=VAULT_BOONS[target];
    offers.push({
      id:'upgrade-'+target,
      kind:'upgrade',
      title:`升华 · ${boon.name} Lv.${nextTier}`,
      summary:`强化「${boon.name}」(${boon.archetypeLabel})至 Lv.${nextTier}：威力 +22%、破势 +18% 并放大原型特效。`,
      targetBoon:target,
    });
  }else if(available.length>0){
    const gain=pickDeterministic(available,seed^0x13579bdf);
    const boon=VAULT_BOONS[gain];
    offers.push({
      id:'upgrade-grant-'+gain,
      kind:'upgrade',
      title:`初铸 · ${boon.name}`,
      summary:`补录一枚「${boon.name}」(${boon.archetypeLabel})带入后续无尽波次。`,
      newBoon:gain,
    });
  }

  // 2. Swap an existing boon to forge a dual resonance pair (or fresh archetype)
  if(taken.length>0&&available.length>0){
    const unpaired=taken.filter(id=>!taken.includes(partnerOf(id)));
    let drop:VaultBoon;
    let replacement:VaultBoon;
    if(unpaired.length>=2){
      const anchor=pickDeterministic(unpaired,seed^0x2468ace0);
      const dropPool=unpaired.filter(id=>id!==anchor);
      drop=pickDeterministic(dropPool,seed^0x369cf147);
      const wanted=partnerOf(anchor);
      replacement=available.includes(wanted)?wanted:pickDeterministic(available,seed^0x55aa55aa);
    }else{
      drop=pickDeterministic(unpaired.length?unpaired:taken,seed^0x2468ace0);
      const others=taken.filter(id=>id!==drop);
      const pairTargets=others.map(partnerOf).filter(id=>available.includes(id));
      replacement=pairTargets.length
        ?pickDeterministic(pairTargets,seed^0x55aa55aa)
        :pickDeterministic(available,seed^0x55aa55aa);
    }
    const remaining=taken.filter(id=>id!==drop);
    const pair=remaining.includes(partnerOf(replacement))?pairFor(replacement):undefined;
    const dropBoon=VAULT_BOONS[drop],newBoon=VAULT_BOONS[replacement];
    offers.push({
      id:`swap-${drop}-to-${replacement}`,
      kind:'swap',
      title:pair?`易契共鸣 · ${newBoon.name}`:`易契 · ${newBoon.name}`,
      summary:`将「${dropBoon.name}」置换为「${newBoon.name}」(${newBoon.archetypeLabel})`
        +(pair?`，立刻激活双生共鸣【${pair.name}】！`:'，重组本局流派联动。'),
      targetBoon:drop,
      newBoon:replacement,
    });
  }else if(available.length>1){
    const pool=available.filter(id=>id!==offers[0]?.newBoon);
    const gain=pickDeterministic(pool,seed^0x2468ace0);
    const boon=VAULT_BOONS[gain];
    offers.push({
      id:'swap-new-'+gain,
      kind:'swap',
      title:`补契 · ${boon.name}`,
      summary:`额外镌刻「${boon.name}」(${boon.archetypeLabel})入灯。`,
      newBoon:gain,
    });
  }

  // 3. Purify fatigue / controlled sustain supply
  offers.push({
    id:'purify-mend',
    kind:'purify',
    title:'净烬续灯',
    summary:'净化跨波封烬与负面状态，回复 35% 最大生命并稳固后续续航。',
  });
  return offers;
}
export function acceptEndlessAscension(run:Expedition,optionId:string):boolean{
  const offers=endlessAscensionOffers(run);
  const picked=offers.find(o=>o.id===optionId);
  if(!picked||!run.delve)return false;
  run.events[ascendToken(run.delve.wave,picked.id)]=true;
  return true;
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
  const count=vowRank(run.ashenVows,'narrow_boon')>0?Math.min(2,BOON_RULES.options):BOON_RULES.options;
  const offer=available.slice(0,count);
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
