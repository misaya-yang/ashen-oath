import {expect,it,vi} from 'vitest';
import type Phaser from 'phaser';
import {nightHunts,type NightHunt} from '../../src/data/nightHunts';
import {Campaign} from '../../src/domain/Campaign';
import {nightChief} from '../../src/game/ai/nightChief';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {Soundscape} from '../../src/game/audio/Soundscape';
import {BossArts} from '../../src/game/vfx/BossArts';
import {bossDyes} from '../../src/game/vfx/BossBrush';
import {mantle} from '../../src/game/vfx/NightMantle';
import {CombatEffects} from '../../src/game/vfx/CombatEffects';
import {EMPTY_INPUT,type CombatEvent,type VisualSettings} from '../../src/shared/types';

vi.mock('phaser',()=>({default:{BlendModes:{NORMAL:0,ADD:1},WEBGL:2}}));
vi.mock('../../src/game/animation/ActorView',()=>({actorGeometry:()=>undefined,actorHand:()=>undefined}));

const view:VisualSettings={effects:true,muted:false,reducedFlash:false,reducedShake:true};
function trial(site:NightHunt){
  const player=Campaign.newGame('swordsman','standard',null).getLoadout();
  const definition=nightChief(site,{difficulty:'standard',entryLevel:site.level,events:{}});
  const sim=new CombatSystem({player,width:1650,difficulty:'standard',seed:7,spawn:{x:450,y:445},
    enemies:[{id:'chief',x:830,y:445,pack:0,chief:true,definition}]});
  const actor=sim.enemies[0],art=new BossArts(),scene={} as Phaser.Scene;
  const strokes:{name:string;args:number[]}[]=[];
  const pen=new Proxy({},{get:(_,name:string)=>(...args:number[])=>{strokes.push({name,args});return pen;}}) as Phaser.GameObjects.Graphics;
  const sound=new Soundscape(scene);
  const speakers=sound as unknown as {ready():boolean;note(...v:number[]):void;rustle(...v:number[]):void};
  vi.spyOn(speakers,'ready').mockReturnValue(true);
  const noise=vi.spyOn(speakers,'rustle').mockImplementation(()=>{});
  const tone=vi.spyOn(speakers,'note').mockImplementation(()=>{});
  const play=(events:CombatEvent[],muted=false)=>{
    tone.mockClear();noise.mockClear();
    sound.consume(events,{...view,muted},sim.player);
    return [...tone.mock.calls,...noise.mock.calls].map(row=>row[0]);
  };
  const paint=(where:'armor'|'weapon'|'floor',detailed=true)=>{
    strokes.length=0;
    const frame=sim.snapshot;
    if(where==='armor')mantle(pen,bossDyes[actor.definitionId],actor,undefined,frame.time,detailed,!detailed);
    else if(where==='weapon')art.draw(scene,pen,pen,frame,1);
    else{
      const pass=Object.assign(Object.create(CombatEffects.prototype),{
        ground:pen,ink:pen,warning:pen,latest:frame,settings:{...view,effects:detailed,reducedFlash:!detailed}
      });
      for(const z of frame.zones)if(z.kind.startsWith('ritual-'))pass.warningZone(z);
    }
    return strokes.slice();
  };
  const step=(x=0)=>{
    const prev=sim.snapshot;
    sim.update(1/60,{...EMPTY_INPUT,x});
    const events=sim.drainEvents();
    for(const e of events)if(e.actorId===actor.uid)art.consume(scene,e,actor,prev);
    return events;
  };
  actor.hp=Math.round(actor.maxHp*.52);
  return {sim,actor,step,paint,play,close(){sim.dispose();sound.destroy();}};
}

it('all 48 night captains retain their insignia at low FX, carry distinct calls, and paint the actual counter shapes',()=>{
  const arms=new Set<string>(),calls=new Set<string>();
  for(const site of nightHunts){
    const r=trial(site);
    try{
      const metal=r.paint('armor',false);
      expect(metal.filter(s=>s.name==='fillTriangle').length,site.name).toBeGreaterThan(1);
      arms.add(JSON.stringify(metal));
      let casting=false;
      for(let i=0;i<180;i++){
        const events=r.step(),act=r.actor.action;
        if(events.some(e=>e.kind==='ritual'&&e.phase==='windup')){
          const action=events.filter(e=>e.type==='action'&&e.kind==='ritual');
          expect(r.play(action,true)).toEqual([]);
          const cues=r.play(action);
          expect(cues.length).toBeGreaterThan(1);
          calls.add(cues.join(','));
          expect(r.play(action)).toEqual([]);
        }
        if(act?.kind==='ritual'&&act.elapsed>.41){casting=true;break;}
      }
      expect(casting,site.name).toBe(true);
      expect(r.paint('weapon').filter(s=>s.name==='lineBetween').length).toBeGreaterThan(5);
      expect(r.paint('armor',false)).not.toEqual(metal);
      const full=r.paint('floor');
      expect(full).toEqual(r.paint('floor'));
      expect(full.flatMap(s=>s.args).every(Number.isFinite),site.name).toBe(true);
      const low=r.paint('floor',false);
      for(const calls of [full,low]){
        expect(calls.some(s=>s.name==='fillRect'||s.name==='strokeRect')).toBe(false);
        for(const z of r.sim.snapshot.zones){
          if(z.kind==='ritual-line')expect(calls.some(s=>s.name==='strokePath')).toBe(true);
          else if(z.kind==='ritual-safe'||z.kind==='ritual-circle'||z.kind==='ritual-anchor')
            expect(calls).toContainEqual({name:'strokeEllipse',args:[z.x,z.y,z.radius*2,z.depth*2]});
        }
      }
    }finally{r.close();}
  }
  expect(arms.size).toBe(48);
  expect(calls.size).toBe(48);
});

it('the mirror catches the two-frame glint on its real parry chime and the ray stays committed',()=>{
  const r=trial(nightHunts.find(s=>s.rank===2)!);
  try{
    const stars=()=>r.paint('floor').filter(s=>s.name==='fillCircle'&&s.args[2]===39);
    for(let i=0;i<220;i++){
      const events=r.step(),signal=events.find(e=>e.kind==='night-reflect');
      if(!signal)continue;
      expect(r.play([signal])).toContain(1007);
      expect(stars()).toHaveLength(1);
      const at=stars()[0];
      r.step(1);
      expect(stars()).toEqual([at]);
      r.step(1);
      expect(stars()).toHaveLength(0);
      return;
    }
    throw new Error('The committed beam never gave a deflection signal');
  }finally{r.close();}
});

it('the stillness seal lights only after holding the plate and loses its glow on a real step',()=>{
  const r=trial(nightHunts.find(s=>s.rank===5)!);
  try{
    const seal=()=>r.sim.snapshot.zones.find(z=>z.kind==='ritual-safe');
    for(let i=0;i<180&&!seal();i++)r.step();
    const target=seal()!;
    for(let i=0;i<40&&r.sim.player.x<target.x-4;i++)r.step(1);
    const lit=()=>r.paint('floor',false).some(s=>s.name==='strokeEllipse'&&Math.abs(s.args[2]-76.32)<.01);
    expect(lit()).toBe(false);
    for(let i=0;i<40&&!lit();i++)r.step();
    expect(lit()).toBe(true);
    expect(seal()?.active).toBe(false);
    r.step(-1);
    expect(seal()?.progress).toBe(0);
    expect(lit()).toBe(false);
  }finally{r.close();}
});
