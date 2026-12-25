import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {VisualReplayInput as InputController} from '../v6/support/visualReplay';
import {Campaign} from '../../src/domain/Campaign';
import {hookPullProgress,sampleSword,SWORD_HEIGHT} from '../../src/game/animation/weaponGeometry';
import {localSocket} from '../../src/game/animation/rigSheets';
import type {CombatEvent} from '../../src/shared/types';

const path=['learned-hook-first-path.raw.json','b425c89df9ff790c22ae305c7a3c705cae366bd138c507f1fbe73e60676a9203'] as const;
const chief=['sword-bell-chief-before-hook.raw.json','ed750c120cf1a051dc2fa936a78bf2f701a707bb28ab84c090c85659bd1b785a'] as const;
function run(mode:'pull'|'empty'|'close'|'boss'|'follow'){
 // Both fixtures are produced through normal campaign play. For the chief,
 // learn into the available fifth slot by the same normal paid transaction.
 const [file,pin]=mode==='boss'?chief:path,raw=readFileSync(new URL('./fixtures/'+file,import.meta.url));
 expect(createHash('sha256').update(raw).digest('hex')).toBe(pin);
 const c=Campaign.load({getItem:()=>raw.toString(),setItem:()=>{}})!;
 if(mode==='boss'){
  const prev=c.currentBook().points;expect(c.learn('ember_hook')).toBe(true);expect(c.currentBook().points).toBe(prev-1);
 }
 const main=c.getLoadout().equipped.indexOf('ember_hook'),reserve=c.getLoadout().reserveSkills?.indexOf('ember_hook')??-1;
 if(main>=0)expect(c.equipSkill(null,main)).toBe(true);
 if(reserve>=0)expect(c.bindExtraSkill(null,reserve)).toBe(true);
 if(c.getLoadout().numberPins?.[0]!=='ember_hook')expect(c.pinNumber('ember_hook',0)).toBe(true);
 expect(c.getLoadout().numberPins?.[0]).toBe('ember_hook');
 const sim=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),width:c.currentRoom()?.width||1280,difficulty:c.state.difficulty,seed:c.state.runCounter+17,spawn:{x:176,y:445}});
 sim.restore(c.checkpoint()!);const i=new InputController(new EventTarget() as Window);
 const tap=(k:string)=>{i.setKey(k,true);i.setKey(k,false);};
 const setup=mode==='close'?26:mode==='boss'?102:0,fire=setup||4;
 const events:(CombatEvent & {t:number})[]=[];const rows=[];
 let next=false,fee=0;
 try{
  if(setup)i.setKey('KeyD',true);
  for(let t=0;t<fire+72;t++){
   if(t===fire){if(setup)i.setKey('KeyD',false);tap('KeyC');}
   if(mode==='empty'&&t===2)tap('KeyA');
   if(next){next=false;tap('KeyE');}
   const before=sim.player.stamina;sim.update(1/60,i.sample());
   const f=sim.snapshot,es=sim.drainEvents().map(e=>({...e,t}));events.push(...es);
   if(es.some(e=>e.moveId==='ember_hook'&&e.phase==='start'))fee=before-f.player.stamina;
   if(mode==='follow'&&es.some(e=>e.moveId==='ember_hook'&&e.kind==='tether'&&e.phase==='mark'))next=true;
   const p=f.player,act=p.action,pull=hookPullProgress(p,f.zones),q=sampleSword(p,0,pull);
   const dir=act?.dir??p.dir,world=(n:'emit'|'hand')=>{const k=localSocket(q,n,SWORD_HEIGHT);return [p.x+dir*k.x,p.y,p.z+k.z];};
   const tether=f.zones.find(z=>z.kind==='tether'),tag=tether?.tetherEnd;
   rows.push({t,act,sheet:q.sheet.id,index:q.index,pull,emit:world('emit'),hand:world('hand'),tag:tag&&{...tag}});
  }
 }finally{i.dispose();sim.dispose();}
 const release=events.find(e=>e.moveId==='ember_hook'&&e.type==='projectile'&&e.phase==='release')!;
 const hit=events.find(e=>e.moveId==='ember_hook'&&e.type==='hit'&&e.actorId==='player');
 return {rows,events,fee,release,hit};
}


it('真 C→E 不用旧链覆盖下一招画面，也不提前灭还存在的链',()=>{
 const r=run('follow'),same=r.rows.find(r=>r.tag&&r.act?.id==='sky_break')!;
 expect(same).toBeDefined();expect(same.pull).toBeUndefined();expect(same.sheet).toBe('sky_break_coil_v22');
 expect(r.events.some(e=>e.moveId==='sky_break'&&e.type==='hit'&&e.targetId==='path/mob0')).toBe(true);
});
