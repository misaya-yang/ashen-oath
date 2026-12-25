import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {districtCombat} from '../../src/data/regionalEncounters';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {drawCompanySignal} from '../../src/game/vfx/companyInk';
import {authoredSampleCue} from '../../src/game/audio/CombatVoices';
import {yieldHop} from '../../src/game/ai/companySignal';
import {EMPTY_INPUT,type ActorViewState,type InputFrame,type CombatEvent} from '../../src/shared/types';

function make(units:readonly [string,string,number,number][]){
 return new CombatSystem({player:Campaign.newGame('swordsman','standard',null).getLoadout(),width:1280,seed:23,difficulty:'standard',spawn:{x:350,y:445},
  enemies:units.map(([id,kind,x,y])=>({id,definition:{...content.enemies[kind],...districtCombat[kind]},x,y,pack:0}))});
}
function run(s:CombatSystem,n:number,ctl:(tick:number)=>InputFrame){
 const actions:Array<CombatEvent&{tick:number}>=[],poses:Array<{tick:number;id:string;state:string;pose:ActorViewState}>=[];const states=new Set<string>();
 try{for(let i=0;i<n;i++){s.update(1/60,ctl(i));actions.push(...s.drainEvents().map(e=>({...e,tick:i})));
  for(const e of s.enemies){states.add(e.aiState??'');if(e.companyCue)poses.push({tick:i,id:e.uid,state:e.aiState??'',pose:structuredClone(e)});}
 }}finally{s.dispose();}
 return {actions,poses,states,signals:actions.filter(x=>x.kind==='company-cue')};
}
function pens(){
 const lines:number[][]=[],ellipses:number[][]=[];const pen={lineStyle(){return this;},fillStyle(){return this;},lineBetween(...n:number[]){lines.push(n);return this;},fillEllipse(...n:number[]){ellipses.push(n);return this;}};
 return {lines,ellipses,p:pen as unknown as Parameters<typeof drawCompanySignal>[0]};
}
const rig=(x:number,y:number)=>({footX:x,footY:y,groundY:y,bodyHeight:84,hand:{x:x+8,y:y-41},tip:{x:x+30,y:y-64}} as NonNullable<ReturnType<Parameters<typeof drawCompanySignal>[4]>>);
it('restored salt stairs: only the second committed throw earns one 0.40s shield-to-ally line; assets follow each actor, losing the rear body cancels the drawing',()=>{
 const raw=readFileSync(new URL('../v2/fixtures/tidalwell-steps-first-earned-harpoon.raw.json',import.meta.url),'utf8'),c=new Campaign(JSON.parse(raw),null);
 const s=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),width:c.currentRoom()?.width??1280,difficulty:c.state.difficulty,seed:c.state.runCounter+17,spawn:{x:176,y:445}});
 s.restore(c.checkpoint()!);const rear=s.enemies.find(x=>x.uid==='steps/mob0')!;
 const k=new InputController(new EventTarget() as Window),keys:[number,string,boolean][]=[[0,'KeyD',true],[117,'KeyD',false],[287,'KeyD',true],[287,'KeyS',true],[287,'ShiftLeft',true],[288,'ShiftLeft',false],[291,'KeyS',false],[313,'KeyD',false],[314,'KeyA',true],[314,'KeyJ',true],[316,'KeyA',false],[316,'KeyJ',false]];
 const r=run(s,356,i=>{for(const [f,key,on] of keys)if(f===i)k.setKey(key,on);return k.sample();});k.dispose();
 expect(r.signals).toMatchObject([{tick:287,type:'action',moveId:'company-cover',actorId:'steps/mob2',targetId:rear.uid,duration:.4}]);
 expect(authoredSampleCue(r.signals[0])).toMatchObject({group:'shield-bash',gain:.32});
 for(const wrong of [{targetId:undefined},{actorId:'player'},{phase:'strike'},{moveId:'company-yield'}])expect(authoredSampleCue({...r.signals[0],...wrong})).toBeUndefined();
 expect(r.actions.filter(e=>e.type==='projectile'&&e.actorId===rear.uid).map(e=>e.tick)).toEqual([81,331]);
 const frames=r.poses.filter(f=>f.pose.companyCue?.beat==='cover');expect(frames[0].tick).toBe(287);expect(frames.at(-1)!.pose.companyCue!.age).toBeCloseTo(.4,2);
 const subject=frames[4].pose,a=rig(400,445),b=rig(500,449),draw=(dead:boolean,offset:number)=>{const g=pens();
  const visible=drawCompanySignal(g.p,g.p,subject,{time:0,enemies:[subject,{...rear,dead}]},id=>id===subject.uid?a:rig(b.footX+offset,b.footY),{effects:false,reducedFlash:true});
  return {visible,lines:g.lines};};
 const base=draw(false,0),longer=draw(false,54);expect(base.visible).toBe(true);expect(base.lines.length).toBeGreaterThan(6);expect(longer.lines.length).toBeGreaterThan(base.lines.length);
 expect(Math.min(...base.lines.flatMap(l=>[l[1],l[3]]))).toBeGreaterThan(375);expect(Math.max(...base.lines.flatMap(l=>[l[1],l[3]]))).toBeLessThan(425);
 expect(draw(true,0)).toEqual({visible:false,lines:[]});
});
it('a rushing ally clears a real lane: exactly one cosmetic hop and grounded dust per committed order, no extra arrival or permanent lift',()=>{
 const r=run(make([['rush','thornhound',690,445],['walker','ashbone',574,445]]),500,()=>EMPTY_INPUT),no=run(make([['walker','ashbone',574,445]]),500,()=>EMPTY_INPUT);
 expect(no.signals).toEqual([]);const sig=r.signals.filter(x=>x.moveId==='company-yield');
 expect(sig).toMatchObject([{tick:85,actorId:'walker',targetId:'rush'}]);expect(r.actions.some(e=>e.actorId==='rush'&&e.phase==='windup'&&e.tick<=85)).toBe(true);
 const f=r.poses.find(e=>e.pose.companyCue!.age>.025)!,cue=f.pose.companyCue!;expect(f.pose.z).toBe(0);
 expect(yieldHop(cue,cue.start+cue.duration/2)?.lift).toBeCloseTo(9);expect(yieldHop(cue,cue.start+cue.duration+.001)).toBeUndefined();
 const g=pens();expect(drawCompanySignal(g.p,g.p,f.pose,{time:0,enemies:[f.pose]},()=>rig(f.pose.x,f.pose.y),{effects:false,reducedFlash:true})).toBe(true);
 expect(g.ellipses).toHaveLength(3);expect(g.lines).toHaveLength(0);expect(g.ellipses.every(v=>Math.abs(v[1]-f.pose.y)<12)).toBe(true);
});
it('the bow glint follows an actual post-release sidestep or earned wing switch; a distant unprovoked cinderbow and a beam caster do not borrow it',()=>{
 const archer=(near:boolean)=>{const s=make([['kiln/mob1','cinderbow',615,445]]);let drawn=false,cross=false;
  return run(s,520,()=>{const e=s.enemies[0],p=s.player;drawn||=e.action?.id==='cinderbow-0';cross||=e.aiState==='松弦侧步';
   return {...EMPTY_INPUT,x:near&&drawn&&!cross&&e.x-p.x>-44?1:0,y:near&&drawn?(cross?-1:Math.abs(e.y-p.y)>7?Math.sign(e.y-p.y):0):0};});};
 const near=archer(true),far=archer(false),wing=run(make([['rear','harpooner',686,445]]),500,()=>EMPTY_INPUT),caster=run(make([['caster','starseer',686,445]]),500,()=>EMPTY_INPUT);
 expect(near.signals).toMatchObject([{tick:132,moveId:'company-bow-loose'}]);expect(near.actions.find(e=>e.type==='projectile')!.tick).toBeLessThan(132);
 expect(far.signals).toEqual([]);expect(wing.signals.map(e=>[e.tick,e.moveId])).toEqual([[113,'company-bow-wing'],[269,'company-bow-wing'],[425,'company-bow-wing']]);
 expect(caster.states.has('换翼再射')).toBe(true);expect(caster.signals).toEqual([]);
 for(const take of [near,wing]){
  const subject=take.poses[2].pose,g=pens(),a=rig(600,440);
  expect(drawCompanySignal(g.p,g.p,subject,{time:0,enemies:[subject]},()=>a,{effects:false,reducedFlash:true})).toBe(true);
  expect(g.lines).toHaveLength(2);expect(g.lines.flat().every(Number.isFinite)).toBe(true);
  expect(g.lines.every(l=>Math.abs(l[0]-a.hand.x)<40&&Math.abs(l[2]-a.tip.x)<40)).toBe(true);
 }
});
