import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {RecordedInput as InputController} from '../v6/support/replayClock';
import type {CombatEvent} from '../../src/shared/types';

const raw=readFileSync(new URL('./fixtures/first-sword-bell-choir-standard.raw.json',import.meta.url));
type Pattern=readonly [number,string,'tap'|'down'|'up'];
function drive(keys:Pattern[],cap=140){
  expect(createHash('sha256').update(raw).digest('hex')).toBe('062761b8744f8fc99e0e84a586f7841f37df8f1fa536f5bd10f558377732b8d8');
  const c=new Campaign(JSON.parse(raw.toString()),null);
  expect([c.state.classId,c.state.level,c.state.difficulty,c.state.run?.path]).toEqual(['swordsman',5,'standard',['market','script','choir']]);
  expect(c.state.books.swordsman.equipped.slice(0,4)).toEqual(['cinder_slash','sky_break','ashen_step','reed_wave']);
  const s=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),width:c.currentRoom()?.width||1280,difficulty:'standard',seed:c.state.runCounter+17});
  s.restore(c.checkpoint()!);
  const p=s.player,input=new InputController(new EventTarget() as Window),e:{t:number;v:CombatEvent}[]=[],trace=[];
  for(let t=0;t<cap;t++){
    for(const [n,key,kind] of keys)if(t===n){input.setKey(key,kind!=='up');if(kind==='tap')input.setKey(key,false);}
    const pre={t,time:s.snapshot.time,p:[p.x,p.y,p.hp,p.stamina],f:p.cooldowns.reed_wave,r:p.cooldowns.ashen_step,e:p.cooldowns.sky_break,act:p.action?.id,hitstop:s.snapshot.hitstop};
    s.update(1/60,input.sample());trace.push({...pre,after:s.snapshot.time});
    e.push(...s.drainEvents().map(v=>({t,v})));
  }
  const starts=(id:string)=>e.filter(({v})=>v.type==='action'&&v.actorId==='player'&&v.phase==='start'&&v.moveId===id).map(({t})=>t);
  const hits=(id:string)=>e.filter(({v})=>v.type==='hit'&&v.actorId==='player'&&v.moveId===id);
  const incoming=e.filter(({v})=>v.type==='hit'&&v.targetId==='player');const hp=p.hp;input.dispose();s.dispose();return{e,trace,starts,hits,incoming,hp};
}
const setup:Pattern[]=[[0,'KeyD','down'],[44,'KeyD','up'],[56,'KeyP','tap']];


it('自然原档的R只差8个固定步：K恢复中提前按，原顺位等待就绪仍然交付',()=>{
  const x=drive([[14,'ShiftLeft','tap'],[28,'KeyO','tap']],92);
  expect(x.trace[28]).toMatchObject({act:'dodge',hitstop:0});expect(x.trace[28].r).toBeCloseTo(.1333333,6);
  expect(x.starts('dodge')).toEqual([14]);expect(x.starts('ashen_step')).toEqual([36]);expect(x.hp).toBe(219);
});

