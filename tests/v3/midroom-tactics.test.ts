import {readFileSync,writeFileSync} from 'node:fs';
import {expect,it,afterEach} from 'vitest';
import {runtime} from '../../src/game/Runtime';
import {Campaign} from '../../src/domain/Campaign';
import {MIDROOM_CHART} from '../../src/data/midroomTactics';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent,type InputFrame} from '../../src/shared/types';
afterEach(()=>{runtime.campaign=null;runtime.combat=null;});
type Role='swordsman'|'mage'|'guardian';
const roles:Role[]=['swordsman','mage','guardian'];
const load=(d:string,r:Role)=>{
 const file=(d==='tidalwell'?'mi7-':'ctq-')+(r==='mage'?'mage':'swordsman')+(d==='tidalwell'?'-post-q3':'-post-q4');
 const c=new Campaign(JSON.parse(readFileSync(new URL('../v2/fixtures/'+file+'.raw.json',import.meta.url),'utf8')),null);
 if(r==='guardian')expect(c.switchProfession('guardian')).toBe(true);
 expect(c.enterDungeon(d,'standard')).toBe(true);
 return c;
};
function live(c:Campaign){
 const room=c.currentRoom()!;const s=new CombatSystem({player:c.getLoadout(),width:room.width||1280,spawn:{x:176,y:445},difficulty:'standard',seed:c.state.runCounter+17,
  ...c.roomBattle(),waves:room.waves,roomTactic:c.currentRoomTactic()});
 const cp=c.checkpoint();if(cp)s.restore(cp);return s;
}
const normalized=(n:number,threshold:number)=>Math.abs(n)>threshold?Math.sign(n):0;
function play(c:Campaign,r:Role,plan:'route'|'walk'='route'){
 const s=live(c),book=c.getLoadout(),events:CombatEvent[]=[];runtime.campaign=c;runtime.combat=s;let firstWater=false,firstTether=false,firstDefense=false;
 const probes:Record<string,number>={};let last='{init}';
 // Under the independently planted M9 wave, the all-on-beat cast line kills
 // the last reserve itself. Offset the opening attack buttons by 3/60 s to
 // leave the real steps/reserve2-102 alive to flee; ledger assertions remain exact.
 const pressOffset=r==='mage'&&c.currentRoom()?.key==='steps'?3:0;
 for(let i=0;i<13000;i++){
  const q=s.snapshot.roomPressure,p=s.player,es=s.enemies.filter(a=>!a.dead),isMage=r==='mage';
  if(s.snapshot.complete||p.dead)break;
  const input:InputFrame={...EMPTY_INPUT};let tactical=false;
  if(es.length){
   const seer=es.find(e=>e.uid==='trench/mob2'),beast=es.find(e=>e.uid==='trench/mob1');
   // Sword flanks the source; mage lines up a shot from range. The guard
   // lures the runner away instead of chasing the caster through its allies.
   const e=(c.currentRoomTactic()==='snow-cord'&&((r==='guardian'||plan==='walk')?beast:seer))||
    [...es].sort((a,b)=>(Math.abs(a.x-p.x)+Math.abs(a.y-p.y)*1.6)-(Math.abs(b.x-p.x)+Math.abs(b.y-p.y)*1.6))[0];
   const dx=e.x-p.x,dy=e.y-p.y;
   input.x=normalized(dx,isMage?185:57)||((dx*p.dir<0&&Math.abs(dx)>6)?Math.sign(dx):0);
   input.y=normalized(dy,10);input.running=!p.action&&Math.abs(dx)>230;
   // Don't let a coincidental skill or blink escape the very first tide:
   // use exactly the input advertised here to earn the matching branch.
   if(c.currentRoomTactic()==='salt-sluice'&&!firstWater){
    if(q?.kind==='salt-sluice'&&q.stage==='tell'){
     input.x=0;input.running=false;tactical=true;
     if(plan==='walk')input.y=0;
     else if(r==='mage')input.y=normalized((q.far?495:396)-p.y,4);
     else if(r==='swordsman'){input.y=0;if(q.progress>.82&&!firstDefense){input.jump=true;firstDefense=true;}}
     else{input.y=0;if(q.progress>.93&&!firstDefense){input.parry=true;firstDefense=true;}}
    }else if(!q){input.x=p.x<340?1:0;input.y=0;input.running=false;tactical=true;}
   }
   if(r==='guardian'&&plan!=='walk'&&c.currentRoomTactic()==='snow-cord'&&!firstTether&&q?.kind==='snow-cord'&&q.stage==='bound'){
    input.x=p.x>55?-1:0;input.y=normalized((beast?.y??445)-p.y,9);tactical=true;
   }
   if(!tactical){
    if(!p.action&&p.flasks>0&&p.hp<p.maxHp*.58){input.heal=true;}
    else if(Math.abs(dx)<(isMage?410:166)&&Math.abs(dy)<50){
     const order=isMage?[1,2,0]:r==='guardian'?[1,0,2,3]:[3,0,1];
     const slot=order.find(n=>book.equipped?.[n]&&!p.cooldowns[book.equipped[n]!]);
     if((i+pressOffset)%5===0&&!p.action&&slot!==undefined)input.skill=slot;
     else if((i+pressOffset)%6===0){input.light=true;input.lightPressed=true;}
    }
   }
  }
  s.update(1/60,input);const es1=s.drainEvents();events.push(...es1);
  // The actual scene handles a kill and a reserve fleeing in the same combat beat. Keeping
  // a second, kill-only ledger here strands a real fleeing fighter behind an unopened door.
  runtime.handleCombat(es1,1/60,0,s.snapshot);
  for(const e of es1){
   if(e.kind==='field-order'){if(e.moveId==='salt-sluice'&&!firstWater){firstWater=true;probes[e.phase!]=1;if(e.data){probes.firstTideHeight=Number(e.data.height);probes.firstTideGuard=Number(e.data.guard);}}if(e.phase==='severed'){firstTether=true;probes[String(e.data?.cause)]=(probes[String(e.data?.cause)]??0)+1;}}
   if(e.type==='hit'&&e.data?.snowCord){probes.wardedHits=(probes.wardedHits??0)+1;}
  }
  if(plan==='walk'&&firstWater)break;
  if(i%2500===0)last=JSON.stringify({i,h:p.hp,x:p.x,y:p.y,e:es.slice(0,2).map(a=>[a.definitionId,a.hp,a.x,a.y]),room:c.state.run!.room});
 }
 const out={r,room:c.currentRoom()!.key,complete:s.snapshot.complete,hp:s.player.hp,events,probes,s,last};return out;
}
for(const r of roles){
 it(r+' clears both chambers on an earned standard campaign loadout',()=>{
  for(const d of ['tidalwell','bonepass']){
   const c=load(d,r),priorKills=c.state.kills;
   if(d==='tidalwell'){const intro=play(c,r);expect(intro.complete,JSON.stringify({role:r,lead:intro.last,hp:intro.hp})).toBe(true);
    if(r==='mage'){
     const escapes=intro.events.filter(e=>e.kind==='formation-rout'&&e.phase==='flee').map(e=>e.targetId);
     const kills=intro.events.filter(e=>e.type==='kill').map(e=>e.targetId);
     // The old earned roster supplies a full wave ledger, not a free exit: a frightened
     // reserve must be settled, but its departure must never masquerade as a kill.
     expect(escapes.length).toBeGreaterThan(0);
     for(const id of escapes){expect(id).toBeTruthy();expect(kills).not.toContain(id);expect(c.state.run!.slain.steps).toContain(id);}
     expect(c.state.kills-priorKills).toBe(kills.length);
     expect(c.spawns()).toEqual([]);
    }
    expect(c.enterRoom('sluice',intro.s.checkpoint())).toBe(true);intro.s.dispose();}
   const got=play(c,r);const ph=got.events.filter(e=>e.kind==='field-order').map(e=>[e.phase,e.data?.cause]);
   const receipt={role:r,room:got.room,hp:got.hp,clear:got.complete,actions:[...new Set(got.events.filter(e=>e.actorId==='player'&&e.type==='hit').map(e=>e.moveId))],probes:got.probes,order:ph.slice(0,9),foesDefeated:c.state.run!.slain[got.room]?.length};
   if(process.env.MIDROOM_EVIDENCE)writeFileSync(process.env.MIDROOM_EVIDENCE+'/'+r+'-'+d+'.json',JSON.stringify(receipt,null,2)+'\n');
   expect(got.complete,JSON.stringify({receipt,last:got.last})).toBe(true);
   if(d==='tidalwell'){expect(got.probes[r==='mage'?'dry':r==='guardian'?'braced':'air'],JSON.stringify(receipt)).toBe(1);if(r==='swordsman')expect(got.probes.firstTideHeight).toBeGreaterThanOrEqual(27);if(r==='guardian')expect(got.probes.firstTideGuard).toBe(1);}
   else{expect(ph.some(([k])=>k==='tied'),JSON.stringify(receipt)).toBe(true);expect(ph.some(([k])=>k==='severed'),JSON.stringify(receipt)).toBe(true);if(r==='swordsman')expect(got.probes.struck).toBeGreaterThan(0);if(r==='guardian')expect(got.probes.distance).toBeGreaterThan(0);}
   expect(c.doorOpen(d==='tidalwell'?'mirror':'ribs')).toBe(true);got.s.dispose();
  }
 });
}
it('straight-line entry without responding to the marked gate loses ground and stamina instead of taking the safe line',()=>{
 const c=load('tidalwell','swordsman'),lead=play(c,'swordsman');expect(c.enterRoom('sluice',lead.s.checkpoint())).toBe(true);lead.s.dispose();
 const a=play(c,'swordsman','walk');expect(a.probes.swept).toBe(1);
 const x=a.s.player.x,stamina=a.s.player.stamina;for(let i=0;i<18;i++)a.s.update(1/60,EMPTY_INPUT);
 const retreat=x-a.s.player.x;expect(retreat).toBeGreaterThan(35);expect(stamina).toBeLessThan(a.s.player.maxStamina);
 if(process.env.MIDROOM_EVIDENCE)writeFileSync(process.env.MIDROOM_EVIDENCE+'/blind-walk.json',JSON.stringify({wetOutcome:'swept',xAtPulse:x,xAfter18IdleFrames:a.s.player.x,retreat,staminaAtPulse:stamina,maximum:a.s.player.maxStamina},null,2)+'\n');
 a.s.dispose();
});
it('old in-flight expeditions are unmodified even on one of these exact rooms',()=>{
 const c=load('bonepass','swordsman'),state=structuredClone(c.state);delete state.run!.events[MIDROOM_CHART];
 const old=new Campaign(state,null);expect(old.currentRoomTactic()).toBeUndefined();
 expect(old.spawns().map(f=>f.id)).toEqual(c.spawns().map(f=>f.id));
});
it('same paid bolt on the same blind straight approach: while the cord is intact the runner really takes less damage than the old encounter',()=>{
 const sample=(active:boolean)=>{
  const c=load('bonepass','mage');
  if(!active)delete c.state.run!.events[MIDROOM_CHART]; // counterfactual: the same departure uses the pre-chart rules
  const s=live(c);let contact:CombatEvent|undefined;
  for(let i=0;i<350&&!contact;i++){
   const p=s.player,e=s.enemies.find(e=>e.definitionId==='icecharger')!;
   const dx=e.x-p.x,dy=e.y-p.y;
   const f:InputFrame={...EMPTY_INPUT,x:normalized(dx,320),y:normalized(dy,6)};
   if(i%15===0&&Math.abs(dx)<440){f.light=f.lightPressed=true;}
   s.update(1/60,f);contact=s.drainEvents().find(ev=>ev.type==='hit'&&ev.targetId===e.uid&&ev.actorId==='player');
  }
  s.dispose();expect(contact).toBeDefined();return contact!;
 };
 const shielded=sample(true),old=sample(false);
 expect(shielded).toMatchObject({moveId:old.moveId,targetId:old.targetId,data:{snowCord:true}});
 expect(shielded.time).toBeCloseTo(old.time,7);
 expect(shielded.amount).toBeLessThan(old.amount!);
 if(process.env.MIDROOM_EVIDENCE)writeFileSync(process.env.MIDROOM_EVIDENCE+'/blind-bolt.json',JSON.stringify({move:old.moveId,target:old.targetId,simulationTime:old.time,withCord:shielded.amount,withoutCord:old.amount},null,2)+'\n');
});
it('a saved ongoing chart never drops the player into a wave on its first restored frame',()=>{
 const c=load('tidalwell','mage'),lead=play(c,'mage');expect(c.enterRoom('sluice',lead.s.checkpoint())).toBe(true);lead.s.dispose();
 const active=live(c);
 for(let i=0;i<330;i++){
  const q=active.snapshot.roomPressure;
  if(q?.kind==='salt-sluice'&&q.stage==='tell'&&q.progress>.96)break;
  active.update(1/60,{...EMPTY_INPUT,x:active.player.x<355?1:0});
 }
 const cp=active.checkpoint();expect(cp.roomPressure).toMatchObject({kind:'salt-sluice',phase:'tell'});
 c.saveCheckpoint(cp);const resume=live(c);active.dispose();
 expect(resume.snapshot.roomPressure).toMatchObject({kind:'salt-sluice',stage:'tell'});
 resume.update(.05,EMPTY_INPUT);
 expect(resume.drainEvents().some(e=>e.kind==='field-order'&&e.phase==='swept')).toBe(false);
 const q=resume.snapshot.roomPressure!;expect(q.progress).toBeLessThan(.55);resume.dispose();
});
