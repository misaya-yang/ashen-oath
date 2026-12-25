import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {nightHunts} from '../../src/data/nightHunts';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent} from '../../src/shared/types';
import {restoreCampaign} from '../../src/save/migrate';

const groups=[0,1,2,3,4,5];
function takePost(army:number){
 const c=Campaign.newGame('swordsman','standard',null);
 const group=nightHunts.filter(h=>h.army===army),site=group[7];
 for(let i=1;i<site.chapter;i++)c.state.quests['q'+i]='complete';
 c.state.clears[site.parent]=1;
 for(const previous of group.slice(0,-1))c.state.clears[previous.id]=1;
 expect(c.travelTown(site.town)&&c.enterDungeon(site.id,'standard')).toBe(true);
 kill(c);
 expect(c.enterRoom('post1')).toBe(true);
 return c;
}
function kill(c:Campaign){
 for(const foe of c.spawns().sort((a,b)=>a.pack-b.pack))expect(c.recordKill(foe.id,foe.definition.id)).toBe(true);
}
function meet(army:number){
 const c=takePost(army),book=c.getLoadout();
 book.stats.maxHp=9000;
 // Keep the two named soldiers' complete loadouts and combat AI. Remove
 // the extra packs so a stray third fighter cannot absorb the signal.
 const pair=c.spawns().filter(b=>b.definition.moves[0].id.startsWith('night-'));
 expect(pair).toHaveLength(2);
 return new CombatSystem({player:book,width:1450,difficulty:'standard',seed:21,spawn:{x:420,y:445},
  enemies:pair.map((b,i)=>({...b,x:i?875:680,y:445}))});
}
function play(army:number,respond:boolean){
 const f=meet(army),events:CombatEvent[]=[];
 try{
  const mark='file-'+army;
  for(let i=0;i<390;i++){
   const signal=f.snapshot.zones.find(z=>z.kind===mark),input={...EMPTY_INPUT};
   const p=f.player;
   if(signal&&respond&&signal.delay>0){
    if(army===1){
     input.x=Math.sign(signal.x-p.x);
     input.y=Math.abs(signal.y-p.y)<7?0:Math.sign(signal.y-p.y);
    }else if(army===2)input.jump=signal.delay<.23;
    else if(army===4){
     const gap=(signal.x+signal.targetX!)/2;
     input.x=Math.abs(gap-p.x)<5?0:Math.sign(gap-p.x);
    }else input.y=p.y>365?-1:0;
   }
   f.update(1/60,input);events.push(...f.drainEvents().filter(e=>e.moveId===mark));
   if(events.some(e=>e.phase==='pulse'))break;
  }
  const start=events.find(e=>e.phase==='mark')!,fired=events.find(e=>e.phase==='pulse')!;
  expect(fired.time-start.time).toBeGreaterThan(.85);
  return events.filter(e=>e.type==='hit'&&e.targetId==='player');
 }finally{f.dispose();}
}
it.each(groups)('army %i combines its front and rear, punishing a stationary target with a readable response',army=>{
 expect(play(army,false)).toHaveLength(1);
 expect(play(army,true)).toHaveLength(0);
});
it.each(groups)('army %i loses the committed strike if either soldier falls before impact',army=>{
 for(const index of [0,1]){
  const f=meet(army);
  try{
   for(let tick=0;tick<350&&!f.snapshot.zones.some(z=>z.kind==='file-'+army);tick++)f.update(1/60,EMPTY_INPUT);
   const soldier=f.enemies[index],mate=f.enemies[1-index];
   expect(f.snapshot.zones.some(z=>z.kind==='file-'+army)).toBe(true);
   f.hit(soldier,{attacker:f.player,move:'ground_1',dir:1,element:'sword',amount:soldier.maxHp*2,poise:42,piercesGuard:true});
   expect(soldier.dead).toBe(true);
   expect(mate.statuses.opening).toBeGreaterThan(.75);
   for(let tick=0;tick<230;tick++)f.update(1/60,EMPTY_INPUT);
   expect(f.drainEvents().some(e=>e.moveId==='file-'+army&&e.phase==='pulse')).toBe(false);
  }finally{f.dispose();}
 }
});
it.each(groups)('army %i keeps its second formation until the banner is actually removed',army=>{
 const route=(banner:boolean)=>{
  let c=takePost(army);kill(c);
  if(banner){
   expect(c.enterRoom('ward')).toBe(true);kill(c);
   expect(c.enterRoom('post2')).toBe(false);
   const o=c.currentRoom()!.objects![0];
   expect(c.inspectObject(o.id,{x:50,y:445})).toBe(false);
   expect(c.inspectObject(o.id,o)).toBe(true);
  }
  expect(c.enterRoom('post2')).toBe(true);kill(c);
  expect(c.enterRoom('post3')).toBe(true);
  c=new Campaign(restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!,null);
  const site=c.roomBattle(),guards=site.enemies.filter(f=>f.definition.moves[0].id.startsWith('night-'));
  return {roster:site.enemies.map(s=>[s.id,s.definition.id,s.definition.xp,s.definition.reward]),guards};
 };
 const straight=route(false),broken=route(true);
 expect(broken.guards.length).toBeLessThan(straight.guards.length);
 expect(broken.roster).toEqual(straight.roster);
});
