import type Phaser from 'phaser';
import {expect,it,vi} from 'vitest';
import {chronicles} from '../../src/data/chronicles';
import {chronicleChief} from '../../src/game/ai/chronicleChief';
import {BossArts} from '../../src/game/vfx/BossArts';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {Soundscape} from '../../src/game/audio/Soundscape';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EncounterMarks} from '../../src/game/scenes/EncounterMarks';
import {enemyStroke} from '../../src/game/vfx/EnemyStroke';
import {committedLane} from '../../src/game/vfx/enemyTellPresentation';
import {EMPTY_INPUT,type CombatEvent,type EnemyDefinition} from '../../src/shared/types';

vi.mock('../../src/game/animation/ActorView',()=>({actorGeometry:()=>undefined}));
const settings={effects:true,reducedFlash:false,reducedShake:true,muted:false};
function duel(definition:EnemyDefinition,x=780,y=445){
  const player=Campaign.newGame('swordsman','standard',null).getLoadout();
  const sim=new CombatSystem({width:1280,spawn:{x:334,y:445},seed:2,difficulty:'standard',player,
    enemies:[{id:'attacker',x,y,authoredMoves:true,pack:0,definition}]});
  const step=(dx=0,dy=0)=>{
    sim.update(1/60,{...EMPTY_INPUT,x:dx,y:dy});
    return sim.drainEvents();
  };
  const strokes:{shape:string;args:number[]}[]=[];
  const pen=new Proxy({},{get:(_,shape:string)=>(...args:number[])=>{strokes.push({shape,args});return pen;}}) as Phaser.GameObjects.Graphics;
  const scene={registry:{get:(name:string)=>name==='ash:combatEffects'},cameras:{main:{scrollX:0,width:1280}},
    add:{graphics:()=>pen,text:()=>pen}} as unknown as Phaser.Scene;
  const marks=new EncounterMarks(scene);
  const paint=()=>{
    strokes.length=0;
    const frame=sim.snapshot;
    marks.update(frame);
    enemyStroke(pen,pen,frame.enemies[0],undefined,frame,settings);
    return strokes.slice();
  };
  return {step,sim,paint,scene,strokes,pen,close(){marks.destroy();sim.dispose();}};
}

it.each([true,false])('the committed beam, its optional ground edges and actual contact share one line (sidestep %s)',stepOut=>{
  const def=content.enemies.tidepriest;
  const d=duel({...def,speed:0,moves:def.moves.filter(m=>m.kind==='beam')},780,455);
  const events:CombatEvent[]=[];
  try{
    let armed=false;
    for(let i=0;i<180;i++){
      events.push(...d.step(0,armed&&stepOut?1:0));
      const z=d.sim.snapshot.zones.find(v=>v.kind==='tell-beam');
      if(z&&!armed){
        const path=committedLane(z,1280,19)!;
        expect(path.map(p=>p.x)).toEqual([799,165,165,799]);
        expect(path.map(p=>p.y)).toEqual([430.04,430.04,479.96,479.96]);
        armed=true;
      }
      if(events.some(e=>e.phase==='strike'))break;
    }
    expect(armed).toBe(true);
    expect(events.filter(e=>e.phase==='strike')).toHaveLength(1);
    expect(events.filter(e=>e.type==='hit'&&e.targetId==='player')).toHaveLength(stepOut?0:1);
    expect(d.paint()).toContainEqual({shape:'lineBetween',args:[780,383,184,383]});
    expect(d.sim.player.hp===d.sim.player.maxHp).toBe(stepOut);
    const sound=new Soundscape({} as never);
    const api=sound as unknown as {ready():boolean;note(...v:number[]):void;rustle(...v:number[]):void};
    vi.spyOn(api,'ready').mockReturnValue(true);
    const noise=vi.spyOn(api,'rustle').mockImplementation(()=>{});
    const tone=vi.spyOn(api,'note').mockImplementation(()=>{});
    const warning=events.filter(e=>e.kind==='tell-beam');
    expect(warning.some(e=>e.phase==='pulse')).toBe(true);
    sound.consume(warning,settings,d.sim.player);
    expect(noise).not.toHaveBeenCalled();
    expect(tone).not.toHaveBeenCalled();
    const shot=events.filter(e=>e.phase==='strike');
    sound.consume(shot,settings,d.sim.player);
    sound.consume(shot,settings,d.sim.player);
    expect(tone.mock.calls.map(row=>row[0])).toEqual([819]);
    expect(noise.mock.calls[0][5]).toBeGreaterThan(0);
    sound.destroy();
  }finally{d.close();}
});

it.each(['salvo','pincer','chain'] as const)('%s holds its two true banks while the player runs out, with no filled warning box',kind=>{
  const definition:EnemyDefinition={...content.enemies.ashbone,speed:0,moves:[],
    ...(kind==='chain'?{tier:'elite',elite:true,affixes:['snare_chain','echo']}:{watchOrder:kind})};
  const d=duel(definition);
  try{
    for(let i=0;i<180&&!d.sim.snapshot.field?.marks.length;i++)d.step();
    const mark=d.sim.snapshot.field?.marks.find(m=>m.kind===kind)!;
    expect(mark.live).toBe(false);
    const before=d.paint();
    const isColumn=kind==='pincer',start=kind==='chain'?264:isColumn?332:0,end=kind==='chain'?850:isColumn?566:1280;
    const edges=isColumn?[250,418]:kind==='chain'?[428,462]:[400,490];
    for(let i=0;i<25;i++)d.step(isColumn?1:0,isColumn?0:1);
    const after=d.paint();
    expect(after).not.toEqual(before);
    for(const strokes of [before,after]){
      for(const edge of edges)expect(strokes).toContainEqual({shape:'lineBetween',args:isColumn?[edge,start,edge,end]:[start,edge,end,edge]});
      expect(strokes.some(s=>s.shape==='fillRect'||s.shape==='strokeRect')).toBe(false);
      expect(strokes.some(s=>s.shape==='fillTriangle')).toBe(true);
    }
    for(let i=0;i<44;i++)d.step();
    expect(d.sim.player.hp).toBe(d.sim.player.maxHp);
  }finally{d.close();}
});

it('new captains have distinct weapon tells, hold on the same tick and release ink on the first strike',()=>{
  const marks=new Set<string>();
  for(const site of chronicles){
    const c=Campaign.newGame('swordsman','standard',null);
    for(let i=1;i<site.chapter;i++)c.state.quests['q'+i]='complete';
    c.state.clears[site.requiresClear]=1;
    expect(c.travelTown(site.town)).toBe(true);
    expect(c.enterDungeon(site.id,'challenge')).toBe(true);
    const d=duel(chronicleChief(site,c.state.run!),475),art=new BossArts();
    const render=()=>{
      d.strokes.length=0;
      art.draw(d.scene,d.pen,d.pen,d.sim.snapshot,1);
      return d.strokes.slice();
    };
    try{
      let prepared=false,released=false;
      for(let i=0;i<280&&!released;i++){
        const before=d.sim.snapshot,boss=d.sim.enemies[0];
        for(const e of d.step())if(e.actorId===boss.uid){
          art.consume(d.scene,e,boss,before);
          if(e.phase==='strike')released=true;
        }
        const act=boss.action;
        if(!prepared&&act?.phase==='startup'&&act.elapsed>=.24){
          const posed=render();
          expect(posed.some(s=>s.shape==='fillTriangle'),site.name).toBe(true);
          expect(render()).toEqual(posed);
          const fills=posed.filter(s=>s.shape==='fillStyle').map(s=>s.args[0]);
          marks.add(fills.join(','));
          prepared=true;
        }
      }
      expect(prepared&&released,site.name).toBe(true);
      // The actual post-release frame may be exactly zero age.
      d.step();
      const impact=render();
      expect(impact.filter(s=>s.shape==='lineBetween').length,site.name).toBeGreaterThan(4);
      expect(impact.flatMap(s=>s.args).every(Number.isFinite)).toBe(true);
    }finally{d.close();}
  }
  expect(marks.size).toBe(12);
});
