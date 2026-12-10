import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {impactScreenFlash} from '../../src/game/feel/impactPresentation';
import type {CombatEvent} from '../../src/shared/types';

const dt=1/60;
const finisher='blood_moon_finisher';

function encounter(){
  const book=Campaign.create('swordsman','standard',null).getLoadout();
  const common={...content.enemies.ashbone,moves:[],hp:2500,speed:0,poise:4000,boss:true};
  const s=new CombatSystem({
    player:book,width:2080,difficulty:'standard',spawn:{x:404,y:438},
    enemies:[
      ...Array.from({length:5},(_,i)=>({id:'close-'+i,x:488,y:425+i*6,definition:common,pack:0})),
      {id:'far-shield',x:1930,y:493,definition:{...content.enemies.rootguard,moves:[],hp:100,speed:0},pack:0},
      {id:'far-boss',x:1820,y:555,definition:{...content.bosses.rootwarden,hp:3000,speed:0,poise:150},pack:0},
    ],
  });
  const cp=s.checkpoint();
  cp.player.hp=Math.floor(s.player.maxHp/2);
  cp.player.stamina=Math.floor(s.player.maxStamina/2);
  s.restore(cp);
  const input=new InputController(new EventTarget() as Window);
  const tap=(key:string)=>{input.setKey(key,true);input.setKey(key,false);};
  const step=()=>{s.update(dt,input.sample());return s.drainEvents();};
  const buildCombo=()=>{
    const result:CombatEvent[]=[];
    for(let i=0;i<480;i++){
      if(i%8===0)tap('KeyJ');
      result.push(...step());
      if(s.snapshot.bloodMoon)return result;
    }
    throw new Error('The input sequence did not reach 35 consecutive hits. Last count: '+s.snapshot.combo);
  };
  return {s,step,tap,buildCombo,dispose:()=>{s.dispose();input.dispose();}};
}

it('the 35th actual hit activates SSS, heals, grants invulnerability and preserves time through hitstop',()=>{
  const f=encounter();
  try{
    const initial=f.s.player.hp,events=f.buildCombo();
    const activation=events.find(e=>e.type==='action'&&e.kind==='blood-moon'&&e.phase==='surge')!;
    expect(events.filter(e=>e.type==='hit'&&e.id<activation.id)).toHaveLength(35);
    expect(f.s.snapshot.bloodMoon).toEqual({remaining:10,finisherReady:true});
    expect(f.s.player.hp-initial).toBe(Math.round(f.s.player.maxHp*.15));
    expect(f.s.player.stamina).toBe(f.s.player.maxStamina);
    expect(f.s.player.invulnerable).toBe(.75);
    expect(f.s.snapshot.hitstop).toBeGreaterThan(0);
    f.step();
    expect(f.s.snapshot.bloodMoon?.remaining).toBe(10);
  }finally{f.dispose();}
});

it('the awakening key at zero mana and with an empty slot sweeps the room once with one camera impulse',()=>{
  const f=encounter();
  try{
    f.buildCombo();
    expect(f.s.player.mana).toBe(0);
    f.tap('KeyJ');
    f.step();
    f.tap('Space');
    const events:CombatEvent[]=[];
    for(let i=0;i<20;i++)events.push(...f.step());
    expect(events.filter(e=>e.type==='action'&&e.kind==='blood-moon'&&e.phase==='finisher')).toHaveLength(1);
    const hits=events.filter(e=>e.type==='hit'&&e.moveId===finisher);
    expect(hits).toHaveLength(7);
    expect(hits.find(e=>e.targetId==='far-shield')?.data?.blocked).toBe(false);
    expect(events.find(e=>e.type==='kill'&&e.targetId==='far-shield')?.moveId).toBe(finisher);
    expect(events.find(e=>e.actorId==='far-boss'&&e.kind==='boss-collapse')?.phase).toBe('start');
    const impulses=events.filter(e=>e.type==='shake'&&e.data?.feel==='ultimate');
    expect(impulses).toHaveLength(1);
    expect(impactScreenFlash(impulses[0],true)).toBeUndefined();
    expect(f.s.snapshot.bloodMoon?.finisherReady).toBe(false);
    const cp=f.s.checkpoint();
    f.s.restore(cp);
    expect(f.s.snapshot.bloodMoon?.finisherReady).toBe(false);
    f.tap('Space');
    for(let i=0;i<15;i++)expect(f.step().some(e=>e.moveId===finisher)).toBe(false);
    for(let i=0;i<610;i++)f.step();
    expect(f.s.snapshot.bloodMoon).toBeUndefined();
    expect(f.s.checkpoint().bloodMoon?.cooldown).toBeGreaterThan(0);
  }finally{f.dispose();}
});

it('W → S → J spends the same blood moon charge with 10% additional damage even on a legacy sword build',()=>{
  const f=encounter();
  try{
    f.buildCombo();
    const cp=f.s.checkpoint();
    // Both attempts use the same persisted surge, vitals, targets and neutral combo snapshot.
    const damageFor=(keys:string[])=>{
      f.s.restore(cp);
      for(const key of keys)f.tap(key);
      let applied:CombatEvent|undefined,cast:CombatEvent|undefined;
      for(let i=0;i<20;i++)for(const e of f.step()){
        if(e.moveId===finisher&&e.kind==='blood-moon'&&e.phase==='finisher')cast=e;
        if(e.moveId===finisher&&e.type==='hit'&&e.targetId==='far-boss')applied=e;
      }
      return {damage:applied?.amount??0,manual:cast?.data?.manualCommand};
    };
    const direct=damageFor(['Space']),manual=damageFor(['KeyW','KeyS','KeyJ']);
    expect(direct.damage).toBeGreaterThan(100);
    expect(direct.manual).toBe(false);
    expect(manual.manual).toBe(true);
    expect(Math.abs(manual.damage-direct.damage*1.1)).toBeLessThan(1.1);
  }finally{f.dispose();}
});
