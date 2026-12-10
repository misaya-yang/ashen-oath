import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {ImpactCamera} from '../../src/game/feel/impactPresentation';

function finish({waves=false,poise=2000,ultimate=false}={}){
  const c=Campaign.create('swordsman','standard',null);
  if(ultimate){
    c.currentBook().skills.oath_wake=1;
    c.currentBook().equipped[4]='oath_wake';
  }
  const enemy={...content.enemies.ashbone,moves:[],speed:0,poise,hp:ultimate?190:1};
  const s=new CombatSystem({player:c.getLoadout(),width:1280,difficulty:'standard',spawn:{x:350,y:445},waves,
    enemies:[
      {id:'first',x:420,y:445,definition:enemy,pack:0,authoredMoves:true},
      ...(waves?[{id:'later',x:750,y:445,definition:enemy,pack:1,authoredMoves:true as const}]:[]),
    ]});
  const i=new InputController(new EventTarget() as Window);
  try{
    const key=ultimate?'Space':'KeyJ';
    i.setKey(key,true);i.setKey(key,false);
    for(let tick=0;tick<120;tick++){
      s.update(1/60,i.sample());
      const events=s.drainEvents();
      if(events.some(e=>e.type==='kill'))return {events,freezeFrames:Math.round(s.snapshot.hitstop*60)};
    }
    throw new Error('The tested input sequence did not defeat the foe');
  }finally{i.dispose();s.dispose();}
}

it('the actual final light hit kicks, zooms and pauses once on the same kill beat',()=>{
  const {events,freezeFrames}=finish();
  const hit=events.find(e=>e.type==='hit')!,kill=events.find(e=>e.type==='kill')!,clear=events.find(e=>e.type==='clear')!;
  const impulses=events.filter(e=>e.type==='shake');
  expect([hit.moveId,kill.data?.roomClear,clear.time]).toEqual(['ground_1',true,kill.time]);
  expect(impulses).toHaveLength(1);
  expect(impulses[0]).toMatchObject({time:hit.time,data:{feel:'light',roomClear:true}});
  expect(freezeFrames).toBe(6);
  const camera=new ImpactCamera(),reduced=new ImpactCamera();
  camera.add(impulses[0],false);reduced.add(impulses[0],true);
  let zoom=1;
  for(let tick=0;tick<6;tick++){
    zoom=camera.step(1/60,.1,false).zoom;
    expect(reduced.step(1/60,.1,true).zoom).toBe(1);
  }
  expect(zoom).toBeGreaterThan(1.06);
});

it('a cleared wave with reinforcements still due keeps the two-frame light recoil',()=>{
  const {events,freezeFrames}=finish({waves:true});
  expect(events.find(e=>e.type==='clear')).toBeUndefined();
  expect(events.find(e=>e.type==='kill')?.data?.roomClear).toBeUndefined();
  expect(events.find(e=>e.type==='shake')?.data?.roomClear).toBeUndefined();
  expect(freezeFrames).toBe(2);
});

it('the last kill preserves break contact and an awakening finisher keeps its stronger pause',()=>{
  const broken=finish({poise:1});
  expect(broken.events.find(e=>e.type==='shake')?.data).toMatchObject({feel:'break'});
  expect(broken.events.find(e=>e.type==='shake')?.data?.roomClear).toBeUndefined();
  expect(broken.freezeFrames).toBe(6);
  const ultimate=finish({ultimate:true});
  expect(ultimate.events.find(e=>e.type==='kill')?.moveId).toBe('ultimate_final');
  expect(ultimate.events.find(e=>e.type==='shake')?.data).toMatchObject({feel:'ultimate'});
  expect(ultimate.freezeFrames).toBe(7);
});
