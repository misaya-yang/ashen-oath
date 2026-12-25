import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {chosenBoons} from '../../src/data/vaultBoons';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {SAVE_KEY} from '../../src/save/storage';
import {EMPTY_INPUT} from '../../src/shared/types';

function cold(path:string){
 const raw=readFileSync(resolve(path),'utf8'),disk=new Map([[SAVE_KEY,raw]]);
 const store={getItem:(k:string)=>disk.get(k)??null,setItem:(k:string,v:string)=>{disk.set(k,v);}};
 return {c:Campaign.load(store)!,store,raw};
}
function room(c:Campaign){
 const b=c.roomBattle(),r=c.currentRoom()!,run=c.state.run!;
 const s=new CombatSystem({roomTactic:c.currentRoomTactic(),player:c.getLoadout(),difficulty:run.difficulty??c.state.difficulty,
  width:r.width??1280,boons:chosenBoons(run),spawn:{x:176,y:445},waves:r.waves,seed:c.state.runCounter+17,...b});
 if(c.checkpoint())s.restore(c.checkpoint()!);
 return s;
}
const plan=JSON.parse(readFileSync(resolve('design/playtest/v6/M5/shield-browser-plan.json'),'utf8')) as {
 fixture:string;fixtureSha256:string;edges:Array<[number,string[]]>;maxFrames:number};
it('an untouched ten-enemy save plays the physical browser tape to two genuine enemy heavies, zero stamina, and a damaging third hit',()=>{
 const {c,raw}=cold(plan.fixture);expect(createHash('sha256').update(raw).digest('hex')).toBe(plan.fixtureSha256);
 const s=room(c),io=new InputController(new EventTarget() as Window),held=new Set<string>(),edges=new Map(plan.edges);
 const contacts:{frame:number;move:string|undefined;stamina:number;chain:number}[]=[];
 let peak=0,brokenAt:number|undefined,recovered:number|undefined,charged=false,swungWhileBroken=false,clearHit=0,lived=false;
 try{for(let frame=0;frame<plan.maxFrames;frame++){
  const wanted=edges.get(frame);
  if(wanted){for(const k of [...held])if(!wanted.includes(k)){io.setKey(k,false);held.delete(k);}
   for(const k of wanted)if(!held.has(k)){io.setKey(k,true);held.add(k);}}
  const hadBreak=(s.player.statuses.guardBroken??0)>0;s.update(1/60,io.sample());
  const p=s.player,ev=s.drainEvents(),t=s.snapshot.time;
  peak=Math.max(peak,(p.statuses.ward??0)/p.maxHp);
  if(ev.some(e=>e.kind==='shield-fatigue'))for(const e of ev.filter(e=>e.kind==='shield-fatigue')){
   contacts.push({frame,move:e.moveId,stamina:p.stamina,chain:Number(e.data?.chain)});
   if(e.phase==='break'){brokenAt=t;expect(p.hp).toBe(p.maxHp);expect(pst(p.statuses.guardBroken)).toBe(.6);}
  }
  if(p.statuses.guardBroken>0){
   expect(s.snapshot.guardLead).toBe(0);
   if(s.snapshot.player.action)swungWhileBroken=true;
   if(ev.some(e=>e.type==='hit'&&e.targetId===p.uid&&e.moveId==='vault-hound-strike'))clearHit++;
  }
  if(brokenAt!==undefined&&hadBreak&&!(p.statuses.guardBroken>0)&&recovered===undefined)recovered=t;
  charged||=!!p.cooldowns.guardian_wall;lived||=!!(recovered&&p.hp>0);
 }
 expect(contacts.slice(0,2)).toMatchObject([{frame:146,move:'vault-acolyte-strike',chain:1},{frame:219,move:'cold-censer',chain:2,stamina:0}]);
 expect(peak).toBeCloseTo(.28,6);expect(charged).toBe(true);expect(swungWhileBroken).toBe(false);expect(clearHit).toBe(1);
 expect(recovered!-brokenAt!).toBeCloseTo(.6,5);expect(lived).toBe(true);
 }finally{io.dispose();s.dispose();}
});
const pst=(n:number)=>Number(n.toFixed(6));

it.each(['standard','challenge'] as const)('an earned rank-five guardian on %s caps a paid wall at 35%%; a weaker support grant neither replaces spent HP nor rolls back the clock',mode=>{
 const {c,store}=cold('design/playtest/v6/M3/marshal-earned.json');expect(c.state.level).toBe(21);
 expect(c.finishRun('retreat')?.reason).toBe('retreat');expect(c.returnTown()).toBe(true);
 expect(c.switchProfession('guardian')).toBe(true);
 while(c.canLearnProfessionSkill('guardian_wall'))expect(c.learnProfessionSkill('guardian_wall')).toBe(true);
 expect(c.getLoadout().skills.guardian_wall).toBe(5);
 expect(c.bindProfessionSkill('guardian_wall',1)).toBe(true);expect(c.enterDelve('dungeon',mode)).toBe(true);
 const s=room(c),io=new InputController(new EventTarget() as Window);let f=0;
 try{
  io.setKey('KeyI',true);s.update(1/60,io.sample());io.setKey('KeyI',false);
  while(!(s.player.statuses.ward>0)&&f++<45)s.update(1/60,io.sample());
  const p=s.player,initial=p.statuses.ward,ef=s.enemies[0];expect(initial).toBeCloseTo(p.maxHp*.35,7);
  // This second test isolates damage/refresh accounting with a controlled enemy contact.
  // The separate test above uses actual AI, movement and projectiles exclusively.
  const beforeSt=p.stamina;
  s.hit(p,{attacker:ef,move:'contact-accounting',amount:23,dir:ef.dir,element:'physical',heavy:false,poise:1});
  const spent=p.statuses.ward;expect(spent).toBeGreaterThan(0);expect(spent).toBeLessThan(initial);expect(p.stamina).toBe(beforeSt);
  for(let i=0;i<14;i++)s.update(1/60,EMPTY_INPUT);
  const clock=p.statuses.wardTime;
  s.supportCrew('rally',p.x,p.y);
  expect(p.statuses.ward).toBe(spent);expect(p.statuses.wardTime).toBe(clock);
  const cp=s.checkpoint();expect(cp.guardLedger).toMatchObject({issuer:'skill',face:initial,window:clock});
  expect(c.saveCheckpoint(cp)).toBe(true);const resume=room(Campaign.load(store)!);
  try{expect(resume.player.statuses.ward).toBe(spent);expect(resume.player.statuses.wardTime).toBe(clock);
   resume.supportCrew('rally',resume.player.x,resume.player.y);expect(resume.player.statuses.ward).toBe(spent);
   expect(resume.checkpoint().guardLedger?.window).toBe(clock);
  }finally{resume.dispose();}
 }finally{io.dispose();s.dispose();}
});
