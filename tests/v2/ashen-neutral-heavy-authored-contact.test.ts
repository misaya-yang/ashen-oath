import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {RecordedInput as InputController} from '../v6/support/replayClock';
import {sampleSword,SWORD_HEIGHT} from '../../src/game/animation/weaponGeometry';
import {localSocket} from '../../src/game/animation/rigSheets';
import type {CombatEvent} from '../../src/shared/types';

const receipts={
 path:['first-rootcourt-path-entry','c0809b826d9757da69ec00bc551e00dd2c3d1a855f1368a44c33b027aa9f5e26',1],
 chief:['first-herl-neutral-confirm','74ac707e61b10e19edba1ea1c679110302ae379b0254ff054079e2b0bfe905b2',2],
} as const;
type Edge=readonly [number,string,boolean];
type Room=keyof typeof receipts;
type Timed=CombatEvent&{tick:number};
const tap=(n:number,key='MouseHeavy'):Edge[]=>[[n,key,true],[n,key,false]];
const approach:Edge[]=[[0,'KeyD',true],[0,'KeyW',true],[1,'KeyW',false],[37,'KeyD',false]];
const chief=(n:number):Edge[]=>[[0,'KeyD',true],[0,'KeyW',true],[9,'KeyW',false],[15,'KeyW',true],[16,'KeyW',false],[n,'KeyD',false],...tap(n)];
const afar:Edge[]=[[0,'KeyD',true],[4,'KeyD',false]];
const r=(x:number)=>+x.toFixed(5);
function play(room:Room,keys:Edge[],max=210){
 const [file,hash,lv]=receipts[room],raw=readFileSync(new URL('./fixtures/'+file+'.raw.json',import.meta.url));
 expect(createHash('sha256').update(raw).digest('hex')).toBe(hash);
 const c=new Campaign(JSON.parse(raw.toString()),null);
 expect([c.state.classId,c.state.difficulty,c.state.level,c.currentRoom()?.key]).toEqual(['swordsman','standard',lv,room]);
 const s=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),width:c.currentRoom()?.width||1280,spawn:{x:176,y:445},
  difficulty:c.state.difficulty,seed:c.state.runCounter+17});
 s.restore(c.checkpoint()!);
 const input=new InputController(new EventTarget() as Window),p=s.player,foe=s.enemies[0],journal:Timed[]=[],frames=[];
 try{for(let tick=0;tick<=max;tick++){
  for(const [at,key,on] of keys)if(tick===at)input.setKey(key,on);
  s.update(1/60,input.sample());
  journal.push(...s.drainEvents().map(e=>({...e,tick})));
  const a=p.action,art=sampleSword(p,0),dir=a?.dir??p.dir;
  const point=(k:'hand'|'tip')=>{const v=localSocket(art,k,SWORD_HEIGHT);return [p.x+v.x*dir,p.y,p.z+v.z].map(r);};
  frames.push({p:[p.x,p.y,p.z,p.hp,p.stamina].map(r),target:[foe.x,foe.y,foe.hp,foe.action?.phase],
   id:a?.id,phase:a?.phase,frame:art.index,atlas:art.sheet.key,stop:r(s.snapshot.hitstop),hand:point('hand'),tip:point('tip')});
 }}finally{s.dispose();input.dispose();}
 const own=journal.filter(e=>e.actorId==='player');
 return {frames,own,
  starts:own.filter(e=>e.phase==='start').map(e=>[e.tick,e.moveId]),
  strikes:own.filter(e=>e.phase==='strike').map(e=>[e.tick,e.moveId]),
  hits:own.filter(e=>e.type==='hit').map(e=>[e.tick,e.moveId,e.targetId,e.amount]),
  heavy:own.filter(e=>e.moveId==='sword_heavy')};
}









it('真实柴刀在前摇打断，原价原伤仍有，不再冒出一次未落下的I出刀',()=>{
 const s=play('path',[[0,'KeyD',true],[28,'KeyD',false],...tap(105)],120);
 expect(s.heavy.map(e=>[e.tick,e.phase])).toEqual([[105,'start'],[114,'interrupted']]);
 expect(s.hits).toEqual([]);expect(s.frames[113].p[3]).toBe(220);
 expect(s.frames[114].p[3]).toBe(206);
});
