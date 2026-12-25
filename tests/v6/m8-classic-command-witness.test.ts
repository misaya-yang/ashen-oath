// v2's "W/S + attack" and right-click stances were explicitly removed by v3 FR4.2.
// Keep the original SHA-locked saves, not a museum copy of the obsolete controls.
// These comparisons exercise keydown/up -> production combat, paid skill, actor pose,
// projectiles, collisions and terminal states. Confine the no-strafe comparison to
// the same input sample: a W/S held across ticks must of course still move the hero.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {RecordedInput} from './support/replayClock';
import {ActorView,actorGeometry} from '../../src/game/animation/ActorView';
import {makeActorProbe} from './support/visualProbe';
import {content} from '../../src/data/content';
import type {ClassId,EnemySpawn} from '../../src/shared/types';
vi.mock('phaser',()=>({default:{TintModes:{MULTIPLY:1,FILL:2},WEBGL:2}}));
vi.mock('../../src/game/animation/swordTrimRaster',()=>({swordTrimRasterStatus:()=>({mode:'not-needed'}),bindSwordTrimRaster:()=>{}}));

const rooms={
 swordsman:['first-rootcourt-path-entry','c0809b826d9757da69ec00bc551e00dd2c3d1a855f1368a44c33b027aa9f5e26'],
 mage:['first-mage-path-explicit-aim','ed10f9e19f1249448a6132857b24f91812f1466218b9132fc8440019501fa364'],
} as const;
const acts=[
 ['swordsman','cinder_slash',0],['swordsman','sky_break',1],['swordsman','ashen_step',2],['swordsman','reed_wave',3],
 ['mage','cinder_bolt',0],['mage','rime_bolt',1],['mage','spark_chain',2],
] as const;
type Tape=ReturnType<typeof drive>;
type Edge={tick:number;key:string;down:boolean};
const tap=(tick:number,key:string):Edge[]=>[{tick,key,down:true},{tick,key,down:false}];
const mod=(tick:number,key:string,axis='' ):Edge[]=>[...(axis?[{tick,key:axis,down:true}]:[]),...tap(tick,key),...(axis?[{tick,key:axis,down:false}]:[])];
function replay(job:ClassId,edges:Edge[],end=150,setup:{blades?:true;boss?:true;arena?:'near'|'rear'|'empty'|'shield'}={}){
 const [fixture,digest]=rooms[job],bytes=readFileSync(new URL('../v2/fixtures/'+fixture+'.raw.json',import.meta.url));expect(createHash('sha256').update(bytes).digest('hex')).toBe(digest);
 const c=new Campaign(JSON.parse(bytes.toString()),null);
 if(setup.blades){
   const owner=readFileSync(new URL('../v2/fixtures/learned-hook-first-path.raw.json',import.meta.url));expect(createHash('sha256').update(owner).digest('hex')).toBe('b425c89df9ff790c22ae305c7a3c705cae366bd138c507f1fbe73e60676a9203');
   const s=new Campaign(JSON.parse(owner.toString()),null);expect(s.learn('swallow_blades')).toBe(true);expect(s.equipSkill('swallow_blades',3)).toBe(true);
   return drive(s,edges,end,setup);
 }
 return drive(c,edges,end,setup);
}
function drive(c:Campaign,edges:Edge[],end:number,setup:{boss?:true;arena?:'near'|'rear'|'empty'|'shield'}){
 const roster:EnemySpawn[]=setup.arena==='empty'?[]:[
  {id:'front',definition:{...(setup.arena==='shield'?content.enemies.rootguard:content.enemies.ashbone),hp:6000,poise:6000,speed:0,moves:[]},x:setup.arena==='rear'?210:420,y:445,pack:0},
  {id:'flank',definition:{...content.enemies.ashbone,hp:6000,poise:6000,speed:0,moves:[]},x:setup.arena==='rear'?152:501,y:460,pack:0}];
 const sim=new CombatSystem({player:c.getLoadout(),enemies:setup.arena?roster:c.spawns(),width:setup.arena?1420:c.currentRoom()!.width??1280,
  spawn:{x:setup.arena?340:176,y:445},seed:c.state.runCounter+17,difficulty:c.state.difficulty});
 const cp=c.checkpoint();if(cp&&!setup.arena)sim.restore(cp);
 const k=new RecordedInput(new EventTarget() as Window),probe=makeActorProbe(),view=new ActorView(probe.scene,sim.player);const rows=[];
 try{
  for(let i=0;i<end;i++){
   for(const e of edges)if(e.tick===i)k.setKey(e.key,e.down);
   const p=sim.player,before=p[c.state.classId==='mage'?'mana':'stamina'];
   sim.update(1/60,k.sample());const events=sim.drainEvents();view.sync(p,1/60,p,0,undefined,events);
   const g=actorGeometry(probe.scene,p.uid)!;
   rows.push({tick:i,x:p.x,y:p.y,z:p.z,hp:p.hp,inv:p.invulnerable,dir:p.dir,paid:before-p[c.state.classId==='mage'?'mana':'stamina'],
    action:p.action?.id,phase:p.action?.phase,variant:p.action?.variant,cd:{...p.cooldowns},pose:[g.clip,g.gpuTexture,g.gpuFrame,g.dir,g.originY],hand:[g.hand.x,g.hand.y],tip:[g.tip.x,g.tip.y],
    shots:sim.snapshot.projectiles.filter(b=>b.owner==='player').map(b=>({kind:b.kind,x:b.x,y:b.y,z:b.z,vx:b.vx,vy:b.vy,returning:b.returning??false,only:b.committedReturn??false,lane:b.manualLane??false})),
    foes:sim.enemies.map(e=>({id:e.uid,hp:e.hp,z:e.z,slow:e.statuses.slow??0,mark:e.statuses.skillFrost??0})),
    events:events.map(({type,actorId,targetId,phase,moveId,kind,amount,x,y,z,dir,data})=>({type,actorId,targetId,phase,moveId,kind,amount,x,y,z,dir,blocked:data?.blocked}))
   });
  }
 }finally{view.destroy();k.dispose();sim.dispose();}
 return rows;
}
const mine=(rows:Tape,move:string)=>rows.flatMap(r=>r.events.filter(e=>e.actorId==='player'&&e.moveId===move).map(e=>({...e,tick:r.tick})));
const starts=(rows:Tape)=>rows.flatMap(q=>q.events.filter(e=>e.actorId==='player'&&e.type==='action'&&e.phase==='start').map(e=>e.moveId));
// A short direction tap also advances the physical walk integrator a little. Its
// screen-space translation is intentional; it may not change the move, rig frame,
// mana bill, projectile ownership or which material body takes the hit.
const contract=(r:Tape,id:string)=>({
 events:mine(r,id).map(({tick,type,phase,kind,targetId,amount,blocked})=>[tick,type,phase,kind,targetId,amount,blocked]),
 paid:r.map(q=>q.paid),frames:r.map(q=>[q.action,q.phase,q.variant,...q.pose]),
 bolts:r.map(q=>q.shots.map(b=>[b.kind,b.only,b.lane,b.returning])),
 foes:r.map(q=>q.foes.map(f=>[f.id,f.hp,f.mark,f.slow]))
});
it.each(acts)('%s %s: pressed W/S is not a secret spell variant; one live payment, real strike/pose and the same targets', (job,id,slot)=>{
 const key=['KeyU','KeyI','KeyO','KeyP'][slot];
 const natural=replay(job,mod(5,key),99,{arena:'near'}),base=mine(natural,id);
 expect(starts(natural)).toEqual([id]);expect(base.filter(e=>e.phase==='strike')).toHaveLength(1);
 expect(natural[5].paid).toBeGreaterThan(0);expect(natural[5].cd[id]).toBeGreaterThanOrEqual(3);
 expect(new Set(natural.filter(r=>r.action===id).map(r=>r.pose.join(':'))).size).toBeGreaterThan(1);
 const hit=base.filter(e=>e.type==='hit');expect(hit.length,`authored ${id} must reach a real target, not just acknowledge a bind`).toBeGreaterThan(0);
 expect(hit.every(e=>['front','flank'].includes(e.targetId!)&&e.amount!>0)).toBe(true);
 for(const axis of ['KeyW','KeyS']){
  const other=replay(job,mod(5,key,axis),99,{arena:'near'});
  expect(contract(other,id)).toEqual(contract(natural,id));
 }
 const empty=replay(job,mod(5,key),99,{arena:'empty'});expect(mine(empty,id).filter(e=>e.type==='hit')).toHaveLength(0);
 expect(empty[5].paid).toBe(natural[5].paid);
});
it('learned Swallow Blades: the retired W recall never turns the paid homing attacks into a second return hit',()=>{
 const q={arena:'near',blades:true} as const,plain=replay('swordsman',mod(5,'KeyP'),145,q);
 const own=mine(plain,'swallow_blades');expect(plain[5].paid).toBeGreaterThan(0);expect(own.filter(e=>e.type==='hit')).toHaveLength(3);
 expect(own.filter(e=>e.type==='hit').every(e=>e.amount!>0&&['front','flank'].includes(e.targetId!))).toBe(true);
 expect(plain.flatMap(r=>r.shots).length).toBeGreaterThan(0);
 expect(plain.flatMap(r=>r.shots).some(b=>b.only)).toBe(false);
 for(const k of ['KeyW','KeyS'])expect(contract(replay('swordsman',mod(5,'KeyP',k),145,q),'swallow_blades')).toEqual(contract(plain,'swallow_blades'));
 const blocked=replay('swordsman',mod(5,'KeyP','KeyW'),145,{...q,arena:'empty'});
 expect(mine(blocked,'swallow_blades').some(e=>e.type==='hit')).toBe(false);expect(blocked[5].paid).toBe(plain[5].paid);
});
it.each([['KeyW','sword_rise'],['KeyS','heel_break'],['KeyD','sword_lunge'],['KeyA','sword_lunge']] as const)(
 'removed %s+I cannot create %s; the live primary slot still casts on a paid edge and the mouse still charges', (axis,removed)=>{
 const q={arena:'near'} as const, tapHeavy=replay('swordsman',mod(5,'MouseHeavy',axis),95,q), slot=replay('swordsman',mod(5,'KeyI',axis),95,q);
 expect(starts(tapHeavy)).toEqual(['sword_charge','sword_heavy']);expect(starts(slot)).toEqual(['sky_break']);
 expect(starts(tapHeavy)).not.toContain(removed);expect(starts(slot)).not.toContain(removed);
 expect(slot[5].paid).toBeGreaterThan(0);
});
it.each([3,7,14,30])('a J tapped %i ticks into right-mouse charge cannot select the removed quickdraw (even in front of a shield)',age=>{
 const q={arena:'shield'} as const, r=replay('swordsman',[{tick:2,key:'MouseHeavy',down:true},...tap(2+age,'KeyJ'),{tick:2+age,key:'MouseHeavy',down:false}],120,q);
 expect(starts(r)).toEqual(['sword_charge','sword_heavy']);expect(mine(r,'stance_draw')).toEqual([]);expect(mine(r,'sword_heavy').some(e=>e.type==='hit'&&e.amount!>0)).toBe(true);
});

it('Frost Step deliberately keeps its directed blink: same payment and clock, two signed depth exits, only bodies actually in a footprint are marked',()=>{
 const q={arena:'near'} as const;
 const rows=['','KeyW','KeyS'].map(axis=>replay('mage',mod(5,'KeyP',axis),99,q));
 for(const r of rows){expect(starts(r)).toEqual(['rime_step']);expect(mine(r,'rime_step').filter(e=>e.phase==='blink')).toHaveLength(1);
  expect(r[5].paid).toBe(rows[0][5].paid);expect(r[5].cd.rime_step).toBe(rows[0][5].cd.rime_step);
  const hit=mine(r,'rime_step').filter(e=>e.type==='hit').map(e=>e.targetId);
  expect(hit.length).toBeGreaterThan(0);expect(new Set(hit).size).toBe(hit.length);
  expect(r[9].foes.filter(e=>e.mark>0).map(e=>e.id)).toEqual(hit);
 }
 const ends=rows.map(r=>r[17]);expect(ends[0].x).toBeGreaterThan(ends[1].x+80);
 expect(ends[1].y).toBeLessThan(ends[0].y-40);expect(ends[2].y).toBeGreaterThan(ends[0].y+40);
 const empty=replay('mage',mod(5,'KeyP','KeyW'),99,{arena:'empty'});expect(mine(empty,'rime_step').some(e=>e.type==='hit')).toBe(false);
});
