import {expect,it,vi} from 'vitest';
import type Phaser from 'phaser';
import {nightHunts,type NightHunt} from '../../src/data/nightHunts';
import {Campaign} from '../../src/domain/Campaign';
import {nightChief} from '../../src/game/ai/nightChief';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {Soundscape} from '../../src/game/audio/Soundscape';
import {BossArts} from '../../src/game/vfx/BossArts';
import {CombatEffects} from '../../src/game/vfx/CombatEffects';
import {EMPTY_INPUT,type CombatEvent,type ZoneViewState} from '../../src/shared/types';

const socket=vi.hoisted(()=>({x:719,y:303}));
vi.mock('phaser',()=>({default:{BlendModes:{NORMAL:0,ADD:1},WEBGL:2}}));
vi.mock('../../src/game/animation/ActorView',()=>({actorGeometry:()=>({inkSockets:{hand:socket,tip:socket,emit:socket}})}));

function fight(site:NightHunt,late:boolean){
  const player=Campaign.newGame('swordsman','standard',null).getLoadout();
  player.stats.maxHp=1960;
  const definition=nightChief(site,{difficulty:'standard',entryLevel:site.level,events:{}});
  const sim=new CombatSystem({player,width:1650,seed:7,difficulty:'standard',spawn:{x:450,y:445},
    enemies:[{id:'captain',x:830,y:445,pack:0,chief:true,definition}]});
  const boss=sim.enemies[0],art=new BossArts(),scene={} as Phaser.Scene;
  const ink:{shape:string;args:number[]}[]=[];
  const pen=new Proxy({},{get:(_,shape:string)=>(...args:number[])=>{ink.push({shape,args});return pen;}}) as Phaser.GameObjects.Graphics;
  const sound=new Soundscape(scene);
  const consoleBus=sound as unknown as {ready():boolean;rustle(...args:number[]):void;note(...args:number[]):void};
  vi.spyOn(consoleBus,'ready').mockReturnValue(true);
  const noise=vi.spyOn(consoleBus,'rustle').mockImplementation(()=>{});
  const tone=vi.spyOn(consoleBus,'note').mockImplementation(()=>{});
  const settings={effects:true,reducedShake:false,reducedFlash:false,muted:false};
  const audio=(events:CombatEvent[],muted=false)=>{
    tone.mockClear();noise.mockClear();
    sound.consume(events,{...settings,muted},sim.player);
    return [...noise.mock.calls,...tone.mock.calls].map(s=>s[0]);
  };
  if(late)boss.hp=Math.floor(boss.maxHp*.52);
  const step=()=>{
    const before=sim.snapshot;
    sim.update(1/60,EMPTY_INPUT);
    const events=sim.drainEvents().filter(e=>e.actorId===boss.uid);
    for(const e of events)art.consume(scene,e,boss,before);
    return events;
  };
  const floor=(z:ZoneViewState,detail:boolean)=>{
    ink.length=0;
    const pass=Object.assign(Object.create(CombatEffects.prototype),{ground:pen,ink:pen,
      warning:pen,latest:sim.snapshot,settings:{...settings,effects:detail,reducedFlash:!detail}});
    pass.warningZone(z);
    return ink.slice();
  };
  const body=(x:number)=>{
    socket.x=x;
    ink.length=0;
    art.draw(scene,pen,pen,sim.snapshot,1);
    return ink.filter(s=>s.shape==='lineBetween').map(s=>s.args);
  };
  return {sim,boss,step,audio,body,floor,close(){sim.dispose();sound.destroy();}};
}

it.each([false,true])('all six commanders speak and mark every committed pulse, second phase %s',late=>{
  const calls=new Set<string>(),alerts=new Set<string>(),impacts=new Set<string>();
  for(const site of nightHunts.filter(h=>h.rank===7)){
    const r=fight(site,late);
    const move=site.id+(late?'-rite':'-edict');
    try{
      let alarm:CombatEvent|undefined,acted=false,painted=false;
      for(let tick=0;tick<230;tick++){
        const batch=r.step().filter(e=>e.moveId===move);
        const cast=batch.find(e=>e.phase==='windup');
        if(cast){
          expect(r.audio([cast],true)).toEqual([]);
          const opening=r.audio([cast]);
          expect(opening.length).toBeGreaterThan(1);
          calls.add(opening.join(','));
          expect(r.audio(batch)).toEqual([]);
        }
        if(!painted&&r.boss.action?.id===move&&r.boss.action.elapsed>.46){
          const anchored=r.body(660);
          expect(anchored.length).toBeGreaterThan(4);
          expect(anchored).toEqual(r.body(660));
          const moved=r.body(691);
          expect(moved.some((s,i)=>Math.abs(s[0]-anchored[i][0]-31)<1e-6)).toBe(true);
          const zones=r.sim.snapshot.zones.filter(z=>z.sourceMove===move);
          expect(zones.length).toBeGreaterThan(0);
          for(const z of zones){
            const full=r.floor(z,true),low=r.floor(z,false);
            expect(full.flatMap(c=>c.args).every(Number.isFinite)).toBe(true);
            expect(full.some(c=>/Rect/.test(c.shape))).toBe(false);
            if(z.kind==='ritual-line')expect(low.some(c=>c.shape==='strokePath')).toBe(true);
            else if(z.kind==='ritual-ring'){
              for(const scale of [.88,1.12])expect(low).toContainEqual({
                shape:'strokeEllipse',args:[z.x,z.y,2*z.radius*scale,2*z.depth*scale]
              });
            }else expect(low).toContainEqual({shape:'strokeEllipse',args:[z.x,z.y,z.radius*2,z.depth*2]});
          }
          painted=true;
        }
        const cue=batch.find(e=>e.kind==='night-pulse');
        if(cue){
          alarm=cue;
          const received=r.audio([cue]);
          expect(received.length).toBeGreaterThan(1);
          alerts.add(received.join(','));
        }
        const pulse=batch.find(e=>e.phase==='pulse'&&e.kind?.startsWith('ritual-'));
        if(!pulse)continue;
        expect(alarm).toBeDefined();
        expect(pulse.time-alarm!.time).toBeGreaterThan(.12);
        expect(pulse.time-alarm!.time).toBeLessThan(.175);
        const landed=r.audio(batch);
        expect(landed.length).toBeGreaterThan(1);
        impacts.add(landed.join(','));
        expect(r.audio(batch)).toEqual([]);
        acted=true;
        break;
      }
      expect(acted&&painted,site.name).toBe(true);
    }finally{r.close();}
  }
  expect(calls.size).toBe(6);
  expect(alerts.size).toBe(6);
  expect(impacts.size).toBe(6);
});

it('the crossed fire claws draw their end cap perpendicular to the scaled attack, not the unscaled screen',()=>{
  const r=fight(nightHunts.find(h=>h.army===0&&h.rank===7)!,true);
  try{
    for(let i=0;i<210;i++){
      r.step();
      const z=r.sim.snapshot.zones.find(v=>v.kind==='ritual-line');
      if(!z)continue;
      const hull=r.floor(z,false).filter(v=>v.shape==='moveTo'||v.shape==='lineTo').map(v=>v.args);
      const tangent=hull.find(([x,y])=>Math.abs(Math.hypot(x-z.targetX!,(y-z.targetY!)*1.45)-41)<1e-4&&
        Math.abs((x-z.targetX!)*(z.targetX!-z.x)+(y-z.targetY!)*(z.targetY!-z.y)*1.45*1.45)<.01);
      expect(tangent).toBeDefined();
      return;
    }
    throw new Error('No crossed claw marks reached the floor');
  }finally{r.close();}
});
