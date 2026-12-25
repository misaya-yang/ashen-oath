import {expect,it,vi} from 'vitest';
import type Phaser from 'phaser';
import {aftermathRoutes} from '../../src/data/aftermath';
import {Campaign} from '../../src/domain/Campaign';
import {aftermathChief} from '../../src/game/ai/aftermathChief';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {AftermathArt} from '../../src/game/vfx/AftermathArt';
import {EMPTY_INPUT} from '../../src/shared/types';

vi.mock('../../src/game/animation/ActorView',()=>({actorGeometry:()=>undefined}));

// Observe the draw commands from a real fight, including its live owner,
// frozen poses, safe areas, and actual counter receipts.
function stage(index:number){
  const site=aftermathRoutes[index];
  const definition=aftermathChief(site,{difficulty:'standard',entryLevel:site.level,events:{}});
  const sim=new CombatSystem({width:1450,seed:42,difficulty:'standard',spawn:{x:534,y:443},
    player:Campaign.create('swordsman','standard',null).getLoadout(),
    enemies:[{id:'foe',x:685,y:443,pack:0,chief:true,authoredMoves:true,definition}]});
  const boss=sim.enemies[0];
  boss.hp=boss.maxHp*.4;
  const pass=new AftermathArt(),sprites:Sprite[]=[];
  class Sprite{
    texture={key:''};frame={name:0};visible=false;
    constructor(key:string,cel:number){this.setTexture(key,cel);sprites.push(this);}
    setTexture(key:string,cel:number){this.texture.key=key;this.frame.name=cel;return this;}
    setVisible(on:boolean){this.visible=on;return this;}
    setName(){return this;}setPosition(){return this;}setDisplaySize(){return this;}
    setDepth(){return this;}setAlpha(){return this;}setFlipX(){return this;}
    destroy(){this.visible=false;}
  }
  const scene={textures:{exists:()=>true},add:{image:(_x:number,_y:number,key:string,cel:number)=>new Sprite(key,cel)}} as unknown as Phaser.Scene;
  const update=(jump=false)=>{
    sim.update(1/60,{...EMPTY_INPUT,jump});
    const events=sim.drainEvents();
    for(const e of events)pass.consume(e);
    return events;
  };
  const render=(effects=true)=>{
    const ink:{name:string;args:number[]}[]=[];
    const pen=new Proxy({},{get:(_,name:string)=>(...args:number[])=>{ink.push({name,args});return pen;}}) as Phaser.GameObjects.Graphics;
    const settings={effects,muted:true,reducedShake:false,reducedFlash:false};
    const frame=sim.snapshot;
    pass.draw(scene,pen,pen,frame,settings);
    let lines=0;
    for(const z of frame.zones){
      if(z.owner!==boss.uid)continue;
      pass.mark(pen,pen,pen,z,boss,frame,settings,()=>lines++);
    }
    return {ink,lines,paint:sprites.filter(s=>s.visible).map(s=>s.texture.key+'/'+s.frame.name)};
  };
  for(let i=0;i<240&&!sim.snapshot.zones.some(z=>z.kind.startsWith('ritual-'));i++)update();
  return {sim,boss,update,render,close(){pass.destroy();sim.dispose();}};
}

it.each(aftermathRoutes.map((site,i)=>[site.id,i] as const))('%s shows its committed pattern from the first tick, with and without decorative effects',(_,i)=>{
  const {sim,boss,render,close}=stage(i);
  try{
    const marks=sim.snapshot.zones.filter(z=>z.kind.startsWith('ritual-'));
    expect(marks.length).toBeGreaterThan(0);
    const detailed=render();
    expect(detailed.paint.length).toBeGreaterThan(0);
    expect(detailed.ink.flatMap(x=>x.args).every(Number.isFinite)).toBe(true);
    expect(render()).toEqual(detailed);
    const quiet=render(false);
    expect(quiet.paint).toEqual([]);
    expect(quiet.lines).toBe(marks.filter(z=>z.kind==='ritual-line').length);
    for(const mark of marks){
      if(mark.kind==='ritual-line')continue;
      const outlines=quiet.ink.filter(s=>s.name==='strokeEllipse').map(s=>s.args);
      expect(outlines).toContainEqual([mark.x,mark.y,2*mark.radius,2*mark.depth]);
    }
    boss.dead=true;
    expect(render()).toEqual({ink:[],lines:0,paint:[]});
  }finally{close();}
});

it('a timely jump clears the low fire lane and shatters the crest until the opening settles',()=>{
  const {sim,update,render,close}=stage(0);
  try{
    expect(render().lines).toBe(1);
    let jump=false,opened=false;
    for(let i=0;i<160;i++){
      const lane=sim.snapshot.zones.find(z=>z.kind==='ritual-line');
      const now:boolean=!jump&&lane!==undefined&&lane.delay<.205;
      jump||=now;
      if(update(now).some(e=>e.type==='action'&&e.phase==='opening'&&e.kind==='ritual')){
        opened=true;break;
      }
    }
    expect(opened).toBe(true);
    const shattered=render();
    expect(shattered.lines).toBe(0);
    expect(shattered.paint).toHaveLength(0);
    expect(shattered.ink.some(v=>v.name==='fillTriangle')).toBe(true);
    for(let i=0;i<48;i++)update();
    expect(render().ink).toHaveLength(0);
  }finally{close();}
});
