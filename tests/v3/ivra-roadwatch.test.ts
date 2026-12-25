import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {waybill} from '../../src/domain/lamplighter';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {currentLoadout,freshState} from '../../src/domain/progression';
import {EMPTY_INPUT} from '../../src/shared/types';

it('does not replace the nearby quest giver, award anything or require an Ivra flag on an old first-clear save',()=>{
 const start=Campaign.newGame('mage','standard',null);
 const town=start.currentTown(),p=town.spawn;
 const nearest=[...town.people].sort((a,b)=>{
  const range=(id:string)=>Math.hypot(town.peoplePositions[id].x-p.x,1.32*(town.peoplePositions[id].y-p.y));
  return range(a)-range(b);
 });
 expect(nearest[0]).toBe('keeper');expect(town.people).toEqual(expect.arrayContaining(['keeper','merchant','smith','mentor','wanderer','ivra']));
 expect(start.acceptQuest('q1','ivra')).toBe(false);
 const old=new Campaign(JSON.parse(readFileSync(new URL('../v2/fixtures/root-receipt-first-genuine.raw.json',import.meta.url),'utf8')),null);
 const unchanged=JSON.stringify(old.state);
 expect(waybill(start.missionStatus('q1'),false,false,false).destination).toBe('keeper');
 expect(waybill('active',false,false,false).destination).toBe('gate');
 expect(waybill(old.missionStatus('q1'),old.state.defeated.includes('rootwarden'),false,false).label).toContain('交根誓印');
 expect(waybill('ready',true,true,false).line).toContain('小禾');
 expect(waybill('complete',true,false,false).label).toContain('灰港');
 expect(waybill('complete',true,false,true).destination).toBe('gate');expect(JSON.stringify(old.state)).toBe(unchanged);
});

function bowResponse(approach:boolean,edge:boolean){
 const y=edge?339:445;
 const sim=new CombatSystem({player:currentLoadout(freshState('swordsman'),false),width:1280,spawn:{x:350,y},
  enemies:[{id:'kiln/mob1',definition:content.enemies.cinderbow,x:615,y,pack:0}],difficulty:'standard',seed:23});
 let firstBolt=-1,drawn=false;const moves:{i:number;x:number;y:number;face:number}[]=[],attacks:{i:number;move?:string}[]=[];
 for(let i=0;i<520;i++){
  const e=sim.enemies[0],p=sim.player;
  const dx=e.x-p.x,dy=e.y-p.y;
  if(e.action?.id==='cinderbow-0')drawn=true;
  const x=drawn&&approach&&!moves.length&&dx>-44?1:0;
  // Once the archer takes a step, cut back the opposite way; that observed
  // change must not bend the committed step toward the player's new y.
  const crossStarted=moves.length>0;
  const yy=approach&&drawn?crossStarted?(edge?1:-1):Math.abs(dy)>7?Math.sign(dy):0:0;
  sim.update(1/60,{...EMPTY_INPUT,x,y:yy});const ev=sim.drainEvents();
  if(ev.some(v=>v.type==='projectile'&&v.actorId==='kiln/mob1')&&firstBolt<0)firstBolt=i;
  for(const v of ev)if(v.actorId==='kiln/mob1'&&v.phase==='windup')attacks.push({i,move:v.moveId});
  if(e.aiState==='松弦侧步')moves.push({i,x:e.x,y:e.y,face:e.dir});
 }
 sim.dispose();return {firstBolt,moves,attacks};
}
it('a shooter steps off-line only after a real release has been closed down; the exit foot cannot track a late change',()=>{
 const closed=bowResponse(true,false),far=bowResponse(false,false);
 expect(closed.firstBolt).toBeGreaterThan(0);expect(far.firstBolt).toBe(closed.firstBolt);expect(far.moves).toHaveLength(0);
 const first=closed.moves[0],last=closed.moves.find((m,i,a)=>!a[i+1]||a[i+1].i!==m.i+1)!;
 expect(first?.i).toBeGreaterThan(closed.firstBolt);expect(last.i-first.i).toBeGreaterThan(28);
 expect(Math.abs(last.x-first.x)).toBeLessThan(.01);expect(Math.abs(last.y-first.y)).toBeGreaterThan(23);
 expect(new Set(closed.moves.filter(m=>m.i<=last.i).map(m=>m.face)).size).toBe(1);
 expect(closed.attacks.some(a=>a.i>=first.i&&a.i<=last.i)).toBe(false);expect(closed.attacks.some(a=>a.i>last.i)).toBe(true);
});
it('at a lane edge the same post-shot exit takes the open side rather than running into the boundary',()=>{
 const edge=bowResponse(true,true),a=edge.moves[0],z=edge.moves.find((v,i,all)=>!all[i+1]||all[i+1].i!==v.i+1)!;
 expect(a).toBeDefined();expect(z.y-a.y).toBeGreaterThan(23);expect(a.y).toBeGreaterThanOrEqual(332);expect(z.y).toBeLessThanOrEqual(566);
});
