import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {VisualReplayInput as InputController} from '../v6/support/visualReplay';
import type {CombatEvent} from '../../src/shared/types';

const raw=readFileSync(new URL('./fixtures/mi7-mage-post-q3.raw.json',import.meta.url));
type Plan={walk:number;row:number;ward:number;needle:number;stop:number;axis:'KeyW'|'KeyS';neutral?:true;diagonal?:true;follow?:'KeyC'|'KeyR';line?:true};
const press:Plan={walk:57,row:16,ward:71,needle:78,stop:234,axis:'KeyW',line:true,follow:'KeyC'};
const late:Plan={walk:0,row:0,ward:104,needle:114,stop:303,axis:'KeyS'};
function play(k:Plan){
  expect(createHash('sha256').update(raw).digest('hex')).toBe('dcd2772636657bb6ac6175f235d4e197448f96cc40823ee267fc3385c3008915');
  const c=Campaign.load({getItem:()=>raw.toString(),setItem:()=>{}})!;
  expect([c.state.classId,c.state.level,c.state.town,c.state.quests.q3,c.state.runCounter])
    .toEqual(['mage',10,'moonquay','complete',3]);
  expect(c.travelTown('frostwatch')).toBe(true);
  const host=c.currentTown().peoplePositions.standard;c.setTownPosition(host.x,host.y);
  expect(c.acceptQuest('q4','standard')).toBe(true);
  expect(c.enterDungeon('bonepass','standard')).toBe(true);
  const room=c.currentRoom()!;expect(room.key).toBe('trench');
  for(const id of ['ice_mirror','storm_lance']){const i=c.getLoadout().reserveSkills?.indexOf(id)??-1;if(i>=0)expect(c.bindExtraSkill(null,i)).toBe(true);}
  expect(c.pinNumber('ice_mirror',1)).toBe(true);expect(c.pinNumber('storm_lance',0)).toBe(true);
  const sim=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),difficulty:'standard',
    width:room.width||1280,seed:c.state.runCounter+17,spawn:{x:176,y:445}});
  const io=new InputController(new EventTarget() as Window),p=sim.player;
  const tap=(key:string)=>{io.setKey(key,true);io.setKey(key,false);};
  const tape:{t:number;e:CombatEvent}[]=[],frames=[];
  const read=()=>({p:[p.x,p.y,p.z,p.hp,p.mana,p.invulnerable,p.statuses.ward||0,p.statuses.wardTime||0],
    action:p.action?.id,age:p.action?.elapsed,cd:p.cooldowns.rime_bolt||0,
    foes:sim.enemies.map(o=>[o.uid,o.x,o.y,o.hp,o.action?.id,o.action?.phase,o.statuses.skillFrost])});
  try{
    if(k.walk)io.setKey('KeyD',true);if(k.row)io.setKey('KeyS',true);
    for(let t=0;t<k.stop;t++){
      if(t===k.walk)io.setKey('KeyD',false);if(t===k.row)io.setKey('KeyS',false);
      if(t===k.ward)tap('KeyV');
      if(t===k.needle){
        if(k.diagonal)io.setKey('KeyD',true);
        if(!k.neutral)io.setKey(k.axis,true);
        tap('KeyE');
        if(k.neutral)io.setKey(k.axis,true);
        io.setKey(k.axis,false);if(k.diagonal)io.setKey('KeyD',false);
      }
      if(k.line&&t===120)io.setKey('KeyW',true);
      if(k.line&&t===130)io.setKey('KeyW',false);
      if(k.follow&&t===148)tap(k.follow);
      const before=read();sim.update(1/60,io.sample());
      tape.push(...sim.drainEvents().map(e=>({t,e})));
      frames.push({before,after:read()});
    }
  }finally{sim.dispose();io.dispose();}
  const select=(f:(e:CombatEvent)=>boolean)=>tape.filter(({e})=>f(e));
  const paid=select(e=>e.phase==='mirror-counter').map(({t,e})=>[t,e.moveId,e.amount]);
  const absorbed=select(e=>e.phase==='ward-absorb').map(({t,e})=>[t,e.targetId,e.data?.sourceMove,e.amount]);
  const wall=select(e=>e.kind==='ice-fence'&&e.phase==='shatter').map(({t,e})=>[t,e.targetId,e.x,e.y,e.z]);
  const hits=select(e=>e.type==='hit'&&e.actorId==='player'&&!e.data?.secondary).map(({t,e})=>[t,e.moveId,e.targetId,e.amount]);
  const harm=select(e=>e.type==='hit'&&e.targetId==='player').map(({t,e})=>[t,e.moveId,e.amount]);
  return {tape,frames,paid,absorbed,wall,hits,harm,select};
}
// V3 FR4.2 leaves W/S to depth travel. A directionless needle now keeps the
// reserve ward; an explicit horizontal catch still spends it (market suite).
it('雪沟：纵深加热键不能把冰针换成地面冰栏，剩余霜壳仍挡住冲锋，雷梭仍实际命中',()=>{
 const a=play(press),b=play({...press,neutral:true});expect(a.frames.slice(0,78)).toEqual(b.frames.slice(0,78));
 expect(a.absorbed).toEqual([[77,'trench/mob0','frostdead-1',27.28],[136,'trench/mob1','icecharger-0',36.96]]);
 expect(a.paid).toEqual([]);expect(a.wall).toEqual([]);expect(a.harm).toEqual([]);expect(b.absorbed).toEqual(a.absorbed);
 expect(a.hits).toContainEqual([176,'storm_lance','trench/mob2',155]);expect(a.hits).toEqual(b.hits);
 expect(a.frames[78].after.p[6]).toBeGreaterThan(0);
});
it('倒向另一侧也不消耗护壳；护壳不是无限免伤，后续伤害有真实收据',()=>{
 const a=play(late),b=play({...late,neutral:true});expect(a.absorbed).toEqual([[113,'trench/mob0','frostdead-1',27.28],[172,'trench/mob0','frostdead-0',30.8]]);
 expect(a.paid).toEqual([]);expect(a.wall).toEqual([]);expect(a.harm).toEqual([[190,'frostdead-0',2],[252,'icecharger-0',37]]);
 expect(b.hits).toEqual(a.hits);expect(b.harm).toEqual(a.harm);expect(a.hits).toContainEqual([119,'rime_bolt','trench/mob0',100]);
});