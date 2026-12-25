// Frozen public paths, not snapshots recomputed by the test. A practice-target
// matrix intentionally isolates the cast from later scaling/AI tuning. End-to-end
// room captures are reported separately. No event, hit, poise or action injection.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {ActorView,actorGeometry} from '../../src/game/animation/ActorView';
import {makeActorProbe} from './support/visualProbe';
import {RecordedInput} from './support/replayClock';
vi.mock('phaser',()=>({default:{TintModes:{MULTIPLY:1,FILL:2},WEBGL:2}}));
vi.mock('../../src/game/animation/swordTrimRaster',()=>({bindSwordTrimRaster:()=>{},swordTrimRasterStatus:()=>({mode:'not-needed'})}));
const dt=1/60;
const fixtures={
 sword:'first-rootcourt-path-entry',mage:'first-mage-path-explicit-aim',hook:'learned-hook-first-path',lance:'first-mage-greyharbor-mirror-choice',flame:'steps-earned-pillar-burn',wing:'first-mage-market-winghold',
} as const;
const sums={'sword': 'c0809b826d9757da69ec00bc551e00dd2c3d1a855f1368a44c33b027aa9f5e26', 'mage': 'ed10f9e19f1249448a6132857b24f91812f1466218b9132fc8440019501fa364', 'hook': 'b425c89df9ff790c22ae305c7a3c705cae366bd138c507f1fbe73e60676a9203', 'lance': 'e8e92d5e45e3c07106a816558462f93e3cae7dff93669a21f0316b91278ed591', 'flame': 'ec029dc263f848ef87d68a50378ff10d59ddb9590398b1a7b11ea12cf17e0c63', 'wing': '9c613a935ecef8df6999db57947f5c4eb4af901ad5b32b72b9086e8bf94418e8'} as const;
type Role=keyof typeof fixtures;
type Edge=[number,string,boolean?];
function equip(c:Campaign,id:string,slot:number){
 if(!c.currentBook().skills[id])expect(c.learn(id),'legally learn '+id).toBe(true);
 if(c.getLoadout().equipped[slot]!==id)expect(c.equipSkill(id,slot),'legally equip '+id).toBe(true);
 expect(c.getLoadout().equipped[slot]).toBe(id);
}
type Row=ReturnType<typeof run>[number];
function run(role:Role,commands:Edge[],q:{target?:'bone'|'dog'|'shield'|'flier'|'none';skill?:string;second?:string;distance?:number;flip?:boolean;chain?:boolean;end?:number;durable?:boolean;foes?:[string,number,number][]}={}){
 const file=readFileSync(new URL('../v2/fixtures/'+fixtures[role]+'.raw.json',import.meta.url));expect(createHash('sha256').update(file).digest('hex')).toBe(sums[role]);
 const c=new Campaign(JSON.parse(file.toString()),null);if(q.skill)equip(c,q.skill,3);if(q.second)equip(c,q.second,2);
 const d=q.flip?-1:1,a=content.enemies[q.target==='dog'?'thornhound':q.target==='flier'?'moth':q.target==='shield'?'rootguard':'ashbone'];
 const x=650;const defs=q.foes??(q.target==='none'?[]:[['body',q.distance??78,0]]);const g=new CombatSystem({difficulty:'standard',width:1800,spawn:{x,y:445},
  player:c.getLoadout(),enemies:defs.map(([id,dx,dy])=>({id,x:x+d*Number(dx),y:445+Number(dy),pack:0,definition:{...a,hp:6000,poise:6000,block:q.target==='shield'?a.block:0,speed:0,moves:[]}}))});
 const input=new RecordedInput(new EventTarget() as Window),probe=makeActorProbe(),view=new ActorView(probe.scene,g.player),foe=g.enemies[0],fv=foe?new ActorView(probe.scene,foe):undefined;
 const tap=(k:string)=>{input.setKey(k,true);input.setKey(k,false);};
 let fresh=false;const rows=[];
 try{
  for(let n=0;n<(q.end??205);n++){
   if(n===0&&q.flip)input.setKey('KeyA',true);if(n===1&&q.flip)input.setKey('KeyA',false);
   if(fresh){tap('KeyJ');fresh=false;}for(const [t,k,b] of commands)if(t===n){if(b===undefined)tap(k);else input.setKey(k,b);}
   g.update(dt,input.sample());const events=g.drainEvents();const p=g.player;
   view.sync(p,dt,p,0,undefined,events);if(fv&&foe)fv.sync(foe,dt,p,0,undefined,events);
   const art=actorGeometry(probe.scene,'player')!;const fa=foe?actorGeometry(probe.scene,foe.uid):undefined;
   rows.push({n,events,x:p.x,y:p.y,z:p.z,mp:p.mana,st:p.stamina,inv:p.invulnerable,cd:{...p.cooldowns},pose:[art.clip,art.gpuTexture,art.gpuFrame],hand:{...art.hand},tip:{...art.tip},
    bodies:g.enemies.map(v=>({id:v.uid,hp:v.hp,x:v.x,y:v.y,z:v.z,pose:v.pose,slow:v.statuses.slow||0,mark:v.statuses.skillFrost||0})),
    targetPose:fa?[fa.clip,fa.gpuFrame]:null,stop:g.snapshot.hitstop,
    fields:g.snapshot.zones.map(z=>[z.kind,z.x,z.y]),shots:g.snapshot.projectiles.filter(v=>v.owner==='player').map(v=>({kind:v.kind,vx:v.vx,vy:v.vy,dir:v.dir}))});
   if(q.chain&&events.some(e=>e.actorId==='player'&&e.type==='hit'&&e.moveId?.startsWith('ground_')&&e.moveId!=='ground_6'))fresh=true;
  }
 }finally{fv?.destroy();view.destroy();input.dispose();g.dispose();}return rows;
}
const journal=(r:Row[])=>r.flatMap(f=>f.events.map(e=>({...e,n:f.n})));
const casts=(r:Row[])=>journal(r).filter(e=>e.actorId==='player'&&e.type==='action'&&e.phase==='start').map(e=>e.moveId);
const hits=(r:Row[],id?:string)=>journal(r).filter(e=>e.actorId==='player'&&e.type==='hit'&&(!id||e.moveId===id));
it('six fresh edge-confirmed sword contacts against bone: weaker first and actual airborne/knockdown finish; holding one input cannot fake the chain',()=>{
 const r=run('sword',[[2,'KeyJ']],{target:'bone',chain:true,distance:84}),h=hits(r);expect(casts(r)).toEqual(Array.from({length:6},(_,i)=>'ground_'+(i+1)));
 expect(h.map(e=>e.moveId)).toEqual(casts(r));expect(h.every(e=>e.targetId==='body'&&e.amount!>0)).toBe(true);
 expect(h[5].amount).toBeGreaterThan(h[0].amount!);expect(r[h[5].n].bodies[0].pose).toBe('knockdown');
 expect(r[h[0].n].stop).toBeLessThan(r[h[5].n].stop);expect(r[h[3].n+7].bodies[0].z).toBeGreaterThan(0);
 expect(r[h[5].n].targetPose).not.toEqual(r[0].targetPose);expect(new Set(r.slice(h[0].n,h[5].n).map(x=>x.pose.join(':'))).size).toBeGreaterThan(8);
 const held=run('sword',[[2,'KeyJ',true],[35,'KeyJ',false]],{target:'bone'});
 expect(casts(held)).toEqual(['ground_1','sword_charge','sword_heavy']);expect(hits(held,'ground_6')).toEqual([]);
});
it('the low hound takes a real light contact in its own painted body; a missed swing cannot give it hitstop or stagger',()=>{
 const hit=run('sword',[[2,'KeyJ']],{target:'dog',distance:72}),miss=run('sword',[[2,'KeyJ']],{target:'dog',distance:370});
 const h=hits(hit,'ground_1');expect(h).toHaveLength(1);expect(h[0].targetId).toBe('body');expect(h[0].amount).toBeGreaterThan(0);
 expect(hit[h[0].n].bodies[0].hp).toBe(6000-h[0].amount!);expect(hit[h[0].n].stop).toBeGreaterThan(0);expect(hit[h[0].n].targetPose).not.toEqual(hit[0].targetPose);
 expect(hits(miss)).toEqual([]);expect(miss.every(f=>f.stop===0&&f.bodies[0].hp===6000)).toBe(true);
});
it('three separately tapped mage normals release the earned third painted orb; two taps or a held J cannot fake it, and no target means no hit',()=>{
 const t:Edge[]=[[4,'KeyJ'],[22,'KeyJ'],[40,'KeyJ']];const r=run('mage',t,{distance:160}),end='mage_orb',e=journal(r).find(v=>v.moveId===end&&v.type==='projectile')!;
 expect(casts(r)).toEqual(['mage_spark','mage_twin',end]);expect(e).toBeDefined();expect(hits(r,end)).toHaveLength(1);
 expect(r[e.n].shots.some(v=>v.kind==='orb')).toBe(true);expect(r[e.n].pose).not.toEqual(r[0].pose);
 for(const rows of [run('mage',t.slice(0,2)),run('mage',[[4,'KeyJ',true],[74,'KeyJ',false]])])expect(casts(rows)).not.toContain(end);
 expect(hits(run('mage',t,{target:'none'}),end)).toEqual([]);
});
it('learned Storm Lance preserves its earned slot and real horizontal projectile, including the mirrored empty and grounded/airborne depth-input controls',()=>{
 const id='storm_lance',opts={skill:id,distance:170},plain=run('lance',[[10,'KeyP']],opts);
 expect(casts(plain)).toEqual([id]);const e=journal(plain).find(v=>v.type==='projectile'&&v.moveId===id)!;
 expect(e).toBeDefined();expect(hits(plain,id).length).toBeGreaterThan(0);expect(plain[10].mp).toBeLessThan(plain[9].mp-5);
 for(const keys of [[['KeyS',true],['KeyP'],['KeyS',false]],[['KeyW',true],['KeyP'],['KeyW',false]]] as [string,boolean?][][]){
  for(const jump of [false,true]){const prefix:Edge[]=jump?[[2,'Space']]:[];const a=run('lance',[...prefix,...keys.map(([k,b])=>[10,k,b] as Edge)],opts),b=jump?run('lance',[...prefix,[10,'KeyP']],opts):plain;
   const x=journal(a).filter(v=>v.moveId===id&&v.type==='projectile'),y=journal(b).filter(v=>v.moveId===id&&v.type==='projectile');expect(x).toHaveLength(1);
   expect(x.map(v=>[v.n,v.dir,v.z])).toEqual(y.map(v=>[v.n,v.dir,v.z]));expect(journal(a).filter(v=>v.phase==='lance-down')).toEqual([]);
   expect(a[x[0].n].pose).toEqual(b[y[0].n].pose);expect(a[10].cd[id]).toEqual(b[10].cd[id]);
  }
 }
 const empty=run('lance',[[10,'KeyP']],{...opts,target:'none',flip:true});expect(journal(empty).find(v=>v.type==='projectile'&&v.moveId===id)?.dir).toBe(-1);expect(hits(empty,id)).toEqual([]);
});
it('learned Ember Hook travels before its real tether: mirrored pull on the named body; missing or shielding is not a free aerial tag',()=>{
 const id='ember_hook';for(const flip of [false,true]){
  const r=run('hook',[[2,'KeyP']],{skill:id,flip,distance:290}),log=journal(r),release=log.find(e=>e.moveId===id&&e.type==='projectile'&&e.phase==='release')!,impact=hits(r,id)[0]!;
  expect(release.dir).toBe(flip?-1:1);expect(impact.n).toBeGreaterThan(release.n);expect(impact.targetId).toBe('body');expect(impact.amount).toBeGreaterThan(0);
  expect(r[2].st).toBeLessThan(r[1].st);expect(new Set(r.slice(2,impact.n+5).map(f=>f.pose.join(':'))).size).toBeGreaterThan(1);
  expect(Math.abs(r.at(-1)!.bodies[0].x-r.at(-1)!.x)).toBeLessThan(145);expect(log.some(e=>e.moveId===id&&e.kind==='tether')).toBe(true);
 }
 const miss=run('hook',[[2,'KeyP']],{skill:id,target:'none'});expect(hits(miss,id)).toEqual([]);expect(journal(miss).some(e=>e.kind==='tether')).toBe(false);
});
