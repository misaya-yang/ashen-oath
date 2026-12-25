import {expect,it,vi} from 'vitest';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {ActorView,actorGeometry} from '../../src/game/animation/ActorView';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type ClassId,type InputFrame,type ProfessionId} from '../../src/shared/types';
import {makeActorProbe} from '../v6/support/visualProbe';

vi.mock('phaser',()=>({default:{TintModes:{MULTIPLY:0,FILL:1}}}));
vi.mock('../../src/game/animation/swordTrimRaster',()=>({bindSwordTrimRaster(){},swordTrimRasterStatus:()=>null}));

const heroes=['swordsman','mage','assassin','paladin','guardian','priest','elementalist'] as const;
function encounter(job:ClassId|ProfessionId,enemy=false){
  const c=Campaign.newGame(job==='mage'||job==='elementalist'?'mage':'swordsman','standard',null);
  if(job!=='swordsman'&&job!=='mage')c.switchProfession(job);
  const sim=new CombatSystem({player:c.getLoadout(),difficulty:'standard',width:1600,spawn:{x:640,y:445},
    enemies:enemy?[{id:'foe',pack:0,x:714,y:445,authoredMoves:true,
      definition:{...content.enemies.ashbone,block:0,moves:[],speed:0,hp:9000,poise:5000}}]:[]});
  const probe=makeActorProbe();
  probe.scene.textures.exists=(key:string)=>key.startsWith('actor:')||key==='vault:actors'||key==='vault:movement';
  const view=new ActorView(probe.scene,sim.player);
  const play=(input:Partial<InputFrame>)=>{
    sim.update(1/60,{...EMPTY_INPUT,...input});
    const p=sim.player,events=sim.drainEvents();
    // The same two passes used for an event and display in the game scene.
    if(events.length)view.sync(p,0,p,0,undefined,events);
    view.sync(p,1/60,p);
    const g=actorGeometry(probe.scene,p.uid)!,s=probe.s;
    return {id:p.action?.id,phase:p.action?.phase,clock:p.action?.elapsed,dir:g.dir,pose:g.texture+'/'+g.frame,
      x:p.x,body:[s.x,s.y,s.scaleX,s.scaleY,s.rotation],tip:g.inkSockets?.tip,events};
  };
  return {play,dispose(){view.destroy();sim.dispose();}};
}

it.each(heroes)('%s keeps the active edge forward and steps out facing the held retreat during recovery',job=>{
  const scene=encounter(job);
  try{
    const frames=Array.from({length:34},(_,i)=>scene.play({x:i<3?1:-1,lightPressed:i===0}));
    const active=frames.filter(f=>f.phase==='active');
    expect(active.length).toBeGreaterThan(2);
    expect(active.every(f=>f.dir===1)).toBe(true);
    const turn=frames.filter(f=>f.phase==='recovery'&&f.dir===-1);
    expect(turn.length).toBeGreaterThan(2);
    expect(turn.at(-1)!.x).toBeLessThan(turn[0].x);
    expect(new Set(turn.map(f=>f.pose)).size).toBeGreaterThanOrEqual(2);
    expect(turn.every(f=>!active.some(beat=>beat.pose===f.pose))).toBe(true);
    expect(frames.flatMap(f=>f.events).filter(e=>e.phase==='strike'&&e.actorId==='player')).toHaveLength(1);
  }finally{scene.dispose();}
});

it.each(heroes)('%s turns through a different grip into a fast reversed link, keeping the original contact clock',job=>{
  function trace(dir:1|-1){
    const scene=encounter(job);
    try{
      const frames=Array.from({length:35},(_,i)=>scene.play({x:i<6?1:dir,lightPressed:i===0||i===6}));
      const second=frames.filter(f=>f.id&&f.id!==frames[0].id);
      return {prep:second.find(f=>f.phase==='startup')!,contact:second.find(f=>f.phase==='active')!,
        strikes:frames.flatMap((f,t)=>f.events.filter(e=>e.phase==='strike').map(()=>t))};
    }finally{scene.dispose();}
  }
  const forward=trace(1),back=trace(-1);
  expect(back.strikes).toHaveLength(2);
  expect(back.strikes).toEqual(forward.strikes);
  expect(back.prep.pose).not.toBe(forward.prep.pose);
  expect(back.contact.pose).toBe(forward.contact.pose);
  expect(back.contact.dir).toBe(-1);
});

it.each(heroes)('%s resumes the walk only with real recovery travel, leaving the planted follow-through intact',job=>{
  function trace(walk:boolean){
    const scene=encounter(job);
    try{
      return Array.from({length:30},(_,i)=>scene.play({x:walk?1:0,lightPressed:i===0}));
    }finally{scene.dispose();}
  }
  const moving=trace(true),standing=trace(false);
  const poses=(frames:typeof moving,phase:string)=>frames.filter(f=>f.phase===phase).map(f=>f.pose);
  expect(poses(moving,'active')).toEqual(poses(standing,'active'));
  expect(poses(moving,'recovery')[0]).toBe(poses(standing,'recovery')[0]);
  expect(poses(moving,'recovery').at(-1)).not.toBe(poses(standing,'recovery').at(-1));
  expect(moving.at(-1)!.x).toBeGreaterThan(standing.at(-1)!.x);
});

it('the first sword cut carries shoulder rotation across release instead of snapping from wind-up to recovery',()=>{
  const scene=encounter('swordsman');
  try{
    const frames=Array.from({length:22},(_,i)=>scene.play({lightPressed:i===0}));
    const contact=frames.findIndex(f=>f.phase==='active');
    const rotation=frames.map(f=>f.body[4]);
    expect(Math.min(...rotation.slice(0,contact))).toBeLessThan(-.05);
    expect(Math.max(...rotation.slice(contact))).toBeGreaterThan(.04);
    expect(Math.abs(rotation[contact]-rotation[contact-1])).toBeLessThan(.08);
  }finally{scene.dispose();}
});

it('a confirmed first slash holds the same shoulder, foot and drawn tip throughout hitstop',()=>{
  const scene=encounter('swordsman',true);
  try{
    const frames=Array.from({length:32},(_,i)=>scene.play({lightPressed:i===0}));
    const first=frames.findIndex(f=>f.events.some(e=>e.type==='hit'&&e.targetId==='foe'));
    expect(first).toBeGreaterThan(0);
    const held=frames.filter(f=>f.clock===frames[first].clock&&f.id===frames[first].id);
    expect(held.length).toBeGreaterThan(1);
    for(const row of held.slice(1)){
      expect(row.body).toEqual(held[0].body);
      expect(row.tip).toEqual(held[0].tip);
    }
  }finally{scene.dispose();}
});
