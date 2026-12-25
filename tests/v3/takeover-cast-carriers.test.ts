import {expect,it,vi} from 'vitest';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {MAGE_HEIGHT,mageClip,samplePaintedMage} from '../../src/game/animation/mageRig';
import {localSocket} from '../../src/game/animation/rigSheets';
import {Soundscape} from '../../src/game/audio/Soundscape';
import {drawnCarrierEvent} from '../../src/game/vfx/castDrawing';
import type {ClassId,CombatEvent,Vec3} from '../../src/shared/types';

function cast(cls:ClassId,takeContact:boolean){
  const c=Campaign.create(cls,'standard',null);
  const spell=cls==='mage'?'hearth_pillar':'reed_wave';
  const book=c.currentBook();book.skills[spell]=1;c.equipSkill(spell,0);
  const sim=new CombatSystem({player:c.getLoadout(),enemies:[
    {id:'target',x:takeContact?610:1410,y:takeContact?434:550,pack:0,
      definition:{...content.enemies.ashbone,speed:0,moves:[],hp:4500,poise:999}}
  ],width:1600,difficulty:'standard',spawn:{x:340,y:434}});
  const input=new InputController(new EventTarget() as Window);
  const events:CombatEvent[]=[],path:number[]=[],anchor:Vec3[]=[],soles:Vec3[]=[],targets:number[]=[];
  const p=sim.player;
  let firstDrawn:Vec3|undefined,activeField=false,forecast=false;
  try{
    const startHP=sim.enemies[0].hp;
    input.setKey('KeyU',true);
    for(let i=0;i<127;i++){
      if(i===1)input.setKey('KeyU',false);
      // Walking in recovery must not retarget the committed cast.
      if(i===17)input.setKey('KeyA',true);
      if(i===49)input.setKey('KeyA',false);
      sim.update(1/60,input.sample());const batch=sim.drainEvents();events.push(...batch);
      if(cls==='mage'&&batch.some(e=>e.type==='zone'&&e.kind==='pillar'&&e.phase==='mark')){
        const f=samplePaintedMage(p,mageClip(p),0),local=localSocket(f,'emit',MAGE_HEIGHT);
        firstDrawn={x:p.x+p.dir*local.x,y:p.y,z:p.z+local.z};
      }
      for(const z of sim.snapshot.zones.filter(z=>z.kind==='pillar')){
        if(z.ignitionFrom)anchor.push({...z.ignitionFrom});soles.push({x:z.x,y:z.y,z:0});
        if(z.active)activeField=true;else forecast=true;
      }
      for(const s of sim.snapshot.projectiles.filter(s=>s.sourceMove===spell))path.push(s.x);
      targets.push(sim.enemies[0].x);
    }
    return {events:events.filter(e=>e.moveId===spell&&e.actorId===p.uid),path,anchor,soles,firstDrawn,activeField,forecast,
      startHP,endHP:sim.enemies[0].hp,caster:p.x,targets};
  }finally{input.dispose();sim.dispose();}
}

it('the furnace ignition leaves the actual release cel and the delayed fire stays at the committed sole after moving',()=>{
  const honest=cast('mage',true),miss=cast('mage',false);
  const e=honest.events,mark=e.find(e=>e.phase==='mark')!,pulse=e.find(e=>e.phase==='pulse')!,hit=e.find(e=>e.type==='hit')!;
  expect(honest.anchor.length).toBeGreaterThan(10);expect(honest.anchor[0]).toEqual(honest.firstDrawn);
  expect(honest.caster).toBeLessThan(honest.anchor[0].x-60);
  expect(new Set(honest.anchor.map(p=>JSON.stringify(p))).size).toBe(1);
  expect(new Set(honest.soles.map(p=>JSON.stringify(p))).size).toBe(1);
  expect([mark.x,mark.y]).toEqual([pulse.x,pulse.y]);expect(honest.forecast&&honest.activeField).toBe(true);
  expect(pulse.time-mark.time).toBeCloseTo(.32,1);expect(hit.time).toBe(pulse.time);
  expect(honest.endHP).toBeLessThan(honest.startHP);
  expect(miss.events.some(e=>e.phase==='pulse')).toBe(true);
  expect(miss.events.some(e=>e.type==='hit')).toBe(false);expect(miss.endHP).toBe(miss.startHP);
  // The two native carriers should suppress old stamps, not elemental reaction receipts.
  expect(drawnCarrierEvent(pulse)).toBe(true);
  expect(drawnCarrierEvent({...pulse,kind:'steam',phase:'burst'})).toBe(false);
});

it('a detached wave advances ahead of its caster, leaves behind no phantom target and retains a real contact if struck',()=>{
  const hit=cast('swordsman',true),whiff=cast('swordsman',false);
  for(const run of [hit,whiff]){
    expect(run.path.length).toBeGreaterThan(20);
    expect(run.path.at(-1)!-run.path[0]).toBeGreaterThan(350);
    expect(run.events.find(e=>e.phase==='release')).toBeDefined();
  }
  expect(hit.endHP).toBeLessThan(hit.startHP);expect(whiff.endHP).toBe(whiff.startHP);
  const strike=hit.events.find(e=>e.type==='hit')!;
  expect(strike.x).toBeGreaterThan(hit.path[0]);expect(drawnCarrierEvent(strike)).toBe(false);
});

it('dry skill releases play cast Foley rather than a hit punch; an empty blood-moon sweep has no bass hit',()=>{
  const sound=new Soundscape({} as never),internals=sound as unknown as {ready():boolean;note(...v:unknown[]):void;
    rustle(...v:unknown[]):void;playImpactPunch(...v:unknown[]):void};
  vi.spyOn(internals,'ready').mockReturnValue(true);vi.spyOn(internals,'note').mockImplementation(()=>{});
  const noise=vi.spyOn(internals,'rustle').mockImplementation(()=>{}),impact=vi.spyOn(internals,'playImpactPunch').mockImplementation(()=>{});
  const opt={effects:true,muted:false,reducedFlash:false,reducedShake:false};
  const dry=['swordsman','mage'].flatMap((c,i)=>cast(c as ClassId,false).events.map(e=>({...e,time:e.time+i*5})));
  for(const e of dry)sound.consume([e],opt);
  expect(noise).toHaveBeenCalled();expect(impact).not.toHaveBeenCalled();
  const fin:CombatEvent={type:'action',id:780,time:12,actorId:'player',kind:'blood-moon',phase:'finisher',moveId:'blood_moon_finisher'};
  sound.consume([fin],opt);expect(impact).not.toHaveBeenCalled();
  const contact:CombatEvent={type:'hit',id:783,time:13,actorId:'player',moveId:fin.moveId,amount:33,targetId:'actual',data:{sharedImpact:true}};
  sound.consume([{...fin,time:13},contact],opt);expect(impact).toHaveBeenCalledTimes(1);
});
