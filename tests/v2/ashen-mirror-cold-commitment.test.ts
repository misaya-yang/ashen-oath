import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {VisualReplayInput as InputController} from '../v6/support/visualReplay';
import type {CombatEvent} from '../../src/shared/types';

const raw=readFileSync(new URL('./fixtures/first-mage-greyharbor-mirror-choice.raw.json',import.meta.url));
type Plan={walk:number;row:number;cast:number;follow:number;end:number;diagonal?:true;trail?:'KeyR'|'KeyV';bind?:true};
const line:Plan={walk:13,row:18,cast:105,follow:113,end:257};
const pressure:Plan={walk:136,row:-45,cast:316,follow:324,end:442};
function play(k:Plan,explicit:boolean){
  expect(createHash('sha256').update(raw).digest('hex')).toBe('e8e92d5e45e3c07106a816558462f93e3cae7dff93669a21f0316b91278ed591');
  const c=Campaign.load({getItem:()=>raw.toString(),setItem:()=>{}})!;
  expect([c.state.classId,c.state.level,c.state.route,c.state.town,c.state.quests.q1]).toEqual(['mage',4,'town','greyharbor','complete']);
  expect((c.learn('ice_mirror')&&c.pinNumber('ice_mirror',0))).toBe(true);
  if(k.bind)expect((c.equipSkill(null,1)&&c.pinNumber('rime_bolt',1))).toBe(true);
  const scribe=c.currentTown().peoplePositions.scribe;
  c.setTownPosition(scribe.x,scribe.y);expect(c.acceptQuest('q2','scribe')).toBe(true);
  expect(c.enterDungeon('belltower','standard')).toBe(true);
  expect(c.currentRoom()?.key).toBe('market');
  const s=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),width:c.currentRoom()!.width||1280,
    difficulty:'standard',seed:c.state.runCounter+17,training:false,spawn:{x:176,y:445}});
  const i=new InputController(new EventTarget() as Window),events:{t:number;e:CombatEvent}[]=[],frames=[];
  const tap=(key:string)=>{i.setKey(key,true);i.setKey(key,false);};
  const movement=k.row>0?'KeyS':'KeyW';
  const pos=()=>{
    const p=s.player;
    return {x:p.x,y:p.y,z:p.z,mp:p.mana,hp:p.hp,stamina:p.stamina,ward:p.statuses.ward||0,life:p.statuses.wardTime||0,
      inv:p.invulnerable,action:p.action?.id,age:p.action?.elapsed,riposte:p.statuses.riposte||0,
      mirror:p.cooldowns.ice_mirror||0,rime:p.cooldowns.rime_bolt||0,
      shell:s.snapshot.zones.some(z=>z.kind==='ward'&&z.owner==='player'),
      foes:s.enemies.map(e=>({x:e.x,y:e.y,z:e.z,hp:e.hp,action:e.action?.id}))};
  };
  try{
    if(k.walk)i.setKey('KeyD',true);if(k.row)i.setKey(movement,true);
    for(let t=0;t<k.end;t++){
      if(t===k.walk)i.setKey('KeyD',false);if(t===Math.abs(k.row))i.setKey(movement,false);
      if(t===k.cast)tap('KeyC');
      if(t===k.follow){
        // Keep the neutral control neutral on the spell edge. Holding only
        // S during the edge now genuinely asks for a planted ice fence.
        if(k.diagonal&&explicit)i.setKey('KeyS',true);
        if(explicit)i.setKey('KeyD',true);tap(k.trail||'KeyE');
        if(!explicit){i.setKey('KeyD',true);if(k.diagonal)i.setKey('KeyS',true);}
        i.setKey('KeyD',false);if(k.diagonal)i.setKey('KeyS',false);
      }
      const pre=pos();s.update(1/60,i.sample());const post=pos();
      frames.push({pre,post});events.push(...s.drainEvents().map(e=>({t,e})));
    }
  }finally{i.dispose();s.dispose();}
  const of=(f:(e:CombatEvent)=>boolean)=>events.filter(({e})=>f(e));
  const start=(id:string)=>of(e=>e.type==='action'&&e.actorId==='player'&&e.moveId===id&&e.phase==='start').map(x=>x.t);
  const absorb=of(e=>e.type==='action'&&e.moveId==='ward'&&e.phase==='ward-absorb').map(({t,e})=>[t,e.data?.sourceMove,e.amount]);
  const sold=of(e=>e.phase==='mirror-counter').map(({t,e})=>[t,e.moveId,Math.round(100*e.amount!)/100]);
  const needle=of(e=>e.type==='hit'&&e.moveId==='rime_bolt').map(({t,e})=>[t,e.targetId,e.amount,!!e.data?.blocked]);
  const hurt=of(e=>e.type==='hit'&&e.targetId==='player').filter(x=>x.t>=k.cast).map(({t,e})=>[t,e.moveId,e.amount]);
  return{events,frames,start,absorb,sold,needle,hurt};
}

it('真实墓市：满挡后交出40.8护壳，同一拍出针；保盾分支还能接住下一击',()=>{
 const a=play(line,true),b=play(line,false);
 expect(a.frames.slice(0,113)).toEqual(b.frames.slice(0,113));expect(a.frames[113].pre).toEqual(b.frames[113].pre);
 expect(a.sold).toEqual([[113,'rime_bolt',40.8]]);expect(b.sold).toEqual([]);
 expect(a.start('ice_mirror')).toEqual([105]);expect(a.start('rime_bolt')).toEqual([113]);expect(b.start('rime_bolt')).toEqual([113]);
 expect(a.frames[105].pre.mp-a.frames[105].post.mp).toBe(16);expect(a.frames[113].pre.mp-a.frames[113].post.mp).toBeCloseTo(21.6,8);
 expect(a.frames[113].post).toMatchObject({ward:0,life:0,shell:false,rime:3.3,riposte:0});
 expect(b.frames[113].post.ward).toBeCloseTo(40.8,7);expect(a.frames[113].post.inv).toBe(b.frames[113].post.inv);
 expect(a.needle).toEqual([[118,'market/mob0',23,true],[126,'market/reserve0-103',37,false],[130,'market/reserve0-101',50,false],[142,'market/mob1',50,false],[167,'market/mob2',50,false]]);
 expect(b.needle).toEqual(a.needle);expect(b.absorb).toEqual([[112,'bellpilgrim-1',17.6],[246,'bellsentinel-1',14.96]]);
 expect(a.absorb).toEqual(b.absorb.slice(0,1));expect(a.hurt).toEqual([[246,'bellsentinel-1',15]]);expect(b.hurt).toEqual([]);
});
it('两次后续威胁：保盾获两次吸收，盲目折盾没有命中并吃原伤',()=>{
 const a=play(pressure,true),b=play(pressure,false);expect(a.frames.slice(0,324)).toEqual(b.frames.slice(0,324));
 expect(a.sold).toEqual([[324,'rime_bolt',42.56]]);expect(a.needle).toEqual([]);expect(b.needle).toEqual([]);
 expect(b.absorb).toEqual([[323,'moth-1',15.84],[415,'bellsentinel-1',14.96],[433,'bellsentinel-1',14.96]]);
 expect(a.absorb).toEqual(b.absorb.slice(0,1));expect(b.hurt).toEqual([]);expect(a.hurt).toEqual([[415,'bellsentinel-1',15]]);
});
it('预输入、迟按、其他法术不能误卖；映射依技能身份，W/S不覆盖已明确的横向指令',()=>{
 for(const k of [{...line,follow:112},{...line,cast:109},{...line,cast:88},{...line,follow:120},{...line,trail:'KeyR' as const}]){
   const a=play(k,true),b=play(k,false);expect(a.sold).toEqual([]);expect(a.needle).toEqual(b.needle);expect(a.absorb).toEqual(b.absorb);
   if(k.cast===109)expect(a.hurt[0]).toEqual([112,'bellpilgrim-1',18]);if(k.follow===112)expect(a.start('rime_bolt')).toEqual([112]);
 }
 const v=play({...line,bind:true,trail:'KeyV'},true),empty=play({...line,bind:true},true),diagonal=play({...line,diagonal:true},true);
 expect(v.sold).toEqual([[113,'rime_bolt',40.8]]);expect(v.needle).toEqual(play(line,true).needle);expect(diagonal.sold).toEqual(v.sold);
 expect(empty.start('rime_bolt')).toEqual([]);expect(empty.frames[113].post.ward).toBeCloseTo(40.8,8);
});
