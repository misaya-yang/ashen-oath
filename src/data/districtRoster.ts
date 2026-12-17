import type {DungeonDefinition,RoomDefinition} from './content';
import {vaultEnemy} from './vaultEnemies';
import type {EnemyDefinition} from '../shared/types';
type Crew='ember_pot'|'wick_choirmaster'|'moon_fork'|'flag_buckler';
const specialist=(role:Parameters<typeof vaultEnemy>[0])=>vaultEnemy(role,{hp:1,damage:1,speed:1});
const pot=specialist('bombardier'),caller=specialist('summoner'),fork=specialist('marksman'),guard=specialist('sentinel');
const shade={...specialist('hound'),id:'wick_echo',name:'纸灯犬',hp:50,damage:8,xp:0,reward:0};
shade.moves=shade.moves.map(m=>({...m,damage:8}));
/** Distinct illustrated silhouettes from our own actors atlas; their authored
 * attacks, field rules and expedition bounties are separate from Vault mode. */
export const districtFoes:Record<Crew,EnemyDefinition>={
 ember_pot:{...pot,id:'ember_pot',name:'背瓮炭鬼',tier:'grunt',hp:72,xp:34,reward:34,
  description:'点火后不能挪动。打断它，或把追兵引进火圈再撤开。炸开的陶片能让附近小卒失衡。',
  moves:[{...pot.moves[0],id:'ember_pot-fuse',name:'引炭破瓮',windup:1.04,damage:20,radius:94},
   {id:'ember_pot-knock',name:'陶肩磕撞',kind:'melee',windup:.62,active:.14,recovery:.82,cooldown:2.8,range:66,depth:28,damage:11}]},
 wick_choirmaster:{...caller,id:'wick_choirmaster',name:'续芯司铃',hp:106,poise:20,xp:43,reward:37,tier:'ranged',
  description:'双手离开灯座是续芯，不是攻击；贴过去能打断。纸灯犬限一只，过一会儿就灭。',
  reinforcement:{definition:shade,limit:1,fieldLimit:1,lifetime:5.8},moves:caller.moves.map((m,i)=>({...m,id:'wick_choirmaster-'+i,name:i?'掸烬':'拨芯唤纸犬',windup:i?.79:1.28,damage:i?12:0,cooldown:i?3.1:8.8}))},
 moon_fork:{...fork,id:'moon_fork',name:'分潮叉手',hp:148,poise:27,damage:16,xp:51,reward:43,tier:'ranged',
  description:'双叉分向两侧，中线有空隙。追过远端时小心叉柄，别把侧移当成万用解。',
  moves:[{...fork.moves[0],id:'moon_fork-fan',name:'开潮双叉',windup:1.07,damage:16,projectiles:2,spread:.44,speed:254},
   {id:'moon_fork-butt',name:'折柄横敲',kind:'melee',windup:.76,active:.13,recovery:.85,cooldown:2.75,range:86,depth:30,damage:12}]},
 flag_buckler:{...guard,id:'flag_buckler',name:'钉旗盾卒',hp:188,poise:46,xp:58,reward:47,tier:'grunt',turnDelay:.63,
  description:'盾脚钉得稳，转身得先拔钉。正面轻击难破，绕后，或看准敲旗钉后再反打。',
  moves:[{...guard.moves[0],id:'flag_buckler-shove',name:'抵旗盾推',windup:.83,damage:15},
   {id:'flag_buckler-stamp',name:'钉旗落地',kind:'slam',targeted:false,radius:48,windup:1.14,active:.16,recovery:1.12,cooldown:4.7,range:119,depth:32,damage:19}]}
};
export const REGIONAL_CHART='districtRosterI',SLING='quaySling',SOUNDING='sounderSkiff',CARE='flagMedicine',FIELD_MED='field-dressing',ROPE_COPY='hoisted-deposition';
export type DistrictService='rope'|'sounding'|'care';
type Group={room:string;foe:Crew;plus?:[string,number,number]};
const rounds:Record<string,Group[]>={
 rootcourt:[{room:'kiln',foe:'ember_pot'}],sevenbridge:[{room:'ford',foe:'ember_pot'}],
 belltower:[{room:'script',foe:'wick_choirmaster'}],waxarchive:[{room:'press',foe:'wick_choirmaster',plus:['bellpilgrim',851,498]}],
 tidalwell:[{room:'sluice',foe:'moon_fork'}],lastferry:[{room:'pier',foe:'moon_fork',plus:['drownedglider',855,490]}],
 bonepass:[{room:'ribs',foe:'flag_buckler'}],bannertrail:[{room:'fork',foe:'flag_buckler',plus:['icecharger',852,483]}],
 sunworks:[{room:'crucible',foe:'ember_pot'}],axleworks:[{room:'valve',foe:'ember_pot',plus:['moltenarcher',877,397]}],
 hollowthrone:[{room:'axis',foe:'wick_choirmaster'}],unsigned:[{room:'record',foe:'flag_buckler',plus:['starseer',887,386]}]
};
const cached=new WeakMap<DungeonDefinition,Map<number,DungeonDefinition>>();
export function withDistrictRoster(base:DungeonDefinition,events:Record<string,boolean>):DungeonDefinition{
 if(!events[REGIONAL_CHART])return base;
 const region=rounds[base.id];if(!region)return base;
 const bits=+(!!events[SLING])+2*(+(!!events[SOUNDING]))+4*(+(!!events[CARE]));
 let cache=cached.get(base);if(!cache){cache=new Map();cached.set(base,cache);}
 const hit=cache.get(bits);if(hit)return hit;
 const d={...base,rooms:base.rooms.map(room=>{
  let r:RoomDefinition=room;const design=region.find(g=>g.room===room.key);
  if(design){
   if(base.chapter===1){
    // Keep the opening and all stable spawn ids; replace a duplicate in the
    // second formation rather than adding a fourth simultaneous body.
    let eligible=-1;room.foes.forEach((f,i)=>{if(f.pack===1&&f.type==='ashbone')eligible=i;});
    if(eligible>=0)r={...r,foes:r.foes.map((f,i)=>i===eligible?{...f,type:design.foe}:f)};
   }else if(r.reinforcements){
    const pack=r.reinforcements.map((f,i)=>i===0?{...f,type:design.foe}:f);
    if(design.plus){
     const [type,x,y]=design.plus,final=Math.max(1,...pack.map(f=>f.pack));
     pack.push({type,x,y,pack:pack.filter(f=>f.pack===final).length<3?final:final+1});
    }
    r={...r,reinforcements:pack};
   }
  }
  if(base.id==='waxarchive'&&r.key==='press'&&events[SLING]){
   r={...r,objects:[...r.objects??[],{id:ROPE_COPY,name:'摇回货索 · 收证词副本',prop:'wheel',x:963,y:489,optional:true,message:'木箱里有二十九个指印。你将证词副本夹在铜印拓片后，回货索松开了。'}],exits:[...r.exits,'chief'],exitLabels:{...r.exitLabels,chief:'回货索 · 越过卷宗架'},forkHint:'先拓印，再拉索收回证词副本，可直抵销声吏；卷宗架的战利品将留在原处。'};
  }
  if(base.id==='lastferry'&&r.key==='pier'&&events[SOUNDING]&&r.reinforcements){
   // The sounding finds the back berth. Exchange two actual attackers (not
   // two labels), keep pack sizes, reward pool and both possible threats.
   const heavy=r.foes.findIndex(f=>f.type==='brineknight'),light=r.reinforcements.findIndex(f=>f.type==='moon_fork');
   if(heavy>=0&&light>=0)r={...r,rewardBasis:r.foes,feature:'浅水北泊 · 双叉先到，盐盾在后',foes:r.foes.map((f,i)=>i===heavy?{...f,type:'moon_fork'}:f),
    reinforcements:r.reinforcements.map((f,i)=>i===light?{...f,type:'brineknight'}:f)};
  }
  if(base.id==='bonepass'&&r.key==='trench'&&events[CARE]){
   r={...r,objects:[...r.objects??[],{id:FIELD_MED,name:'解开白布伤药包',x:802,y:510,prop:'vault-chest',optional:true,message:'红夹下留了一瓶凝烬药。空布折起，军医就知道人来过。'}]};
  }
  return r;
 })};cache.set(bits,d);return d;
}
