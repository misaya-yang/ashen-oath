import type Phaser from 'phaser';
import {expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {ActorView,actorGeometry} from '../../src/game/animation/ActorView';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {ImpactVfxPool} from '../../src/game/vfx/ImpactVfxPool';
import type {CombatEvent,Direction} from '../../src/shared/types';

vi.mock('phaser',()=>({default:{TintModes:{FILL:1,MULTIPLY:0,SCREEN:2},BlendModes:{ADD:1,NORMAL:0}}}));
vi.mock('../../src/game/animation/swordTrimRaster',()=>({bindSwordTrimRaster:()=>{}}));
function capture(quiet=false){
  const nodes:ReturnType<typeof state>[]=[],calls:{owner:string;command:string;args:unknown[]}[]=[];
  function state(x=0,y=0,key='',f:number|string=0){return {x,y,texture:{key},frame:{name:f},originX:.5,originY:.5,scaleX:1,scaleY:1,rotation:0,alpha:1,depth:0,flipX:false,
      name:'',visible:true,tint:0xffffff,mode:0,destroyed:false};}
  const node=(x=0,y=0,key='',f=0)=>{
    const o=state(x,y,key,f);nodes.push(o);
    const q=new Proxy(o,{get(target,prop){if(prop in o)return Reflect.get(target,prop);
      return (...a:(number|string|boolean)[])=>{
        switch(prop){
          case 'setName':o.name=String(a[0]);break;
          case 'setVisible':o.visible=Boolean(a[0]);break;
          case 'setRotation':o.rotation=Number(a[0]);break;
          case 'setAlpha':o.alpha=Number(a[0]);break;
          case 'setDepth':o.depth=Number(a[0]);break;
          case 'setTintMode':o.mode=Number(a[0]);break;
          case 'setTint':o.tint=Number(a[0]);break;
          case 'setFlipX':o.flipX=!!a[0];break;
          case 'setPosition':o.x=Number(a[0]);o.y=Number(a[1]);break;
          case 'setScale':o.scaleX=Number(a[0]);o.scaleY=Number(a[1]??a[0]);break;
          case 'setOrigin':o.originX=Number(a[0]);o.originY=Number(a[1]??a[0]);break;
          case 'setTexture':o.texture.key=String(a[0]);o.frame.name=a[1] as string|number;break;
          case 'setFrame':o.frame.name=a[0] as string|number;break;
          case 'destroy':o.destroyed=true;break;
          default:calls.push({owner:o.name,command:String(prop),args:a});
        }
        return q;
      };
    }});return q;
  };
  const registry=new Map([['ash:reducedFlash',quiet],['ash:combatEffects',true],['ash:inCombat',true]]);
  const scene={registry,game:{renderer:null},textures:{exists:()=>false},add:{graphics:node,sprite:node,image:node,ellipse:node,rectangle:node},sys:{settings:{key:'Dungeon'}}} as unknown as Phaser.Scene;
  return {scene,nodes,calls,node};
}
function encounter(dir:Direction,poise=5000,elite=false){
  const product=Campaign.create('swordsman','standard',null);
  // Ordinary campaign gear and normal J, test encounter geometry only.
  const g=new CombatSystem({player:product.getLoadout(),difficulty:'standard',width:1380,seed:23,spawn:{x:490,y:445},
    enemies:[{id:'foe',x:490+dir*64,y:445,definition:{...content.enemies.ashbone,tier:elite?'elite':'grunt',elite,moves:[],speed:0,hp:800,poise,block:0},pack:0}]});
  const keys=new InputController(new EventTarget() as Window);
  keys.setKey(dir===1?'KeyD':'KeyA',true);g.update(1/60,keys.sample());g.drainEvents();keys.setKey(dir===1?'KeyD':'KeyA',false);
  keys.setKey('KeyJ',true);keys.setKey('KeyJ',false);
  for(let i=0;i<80;i++){
    g.update(1/60,keys.sample());const events=g.drainEvents();
    if(events.some(e=>e.type==='hit'&&e.targetId==='foe'&&(e.amount??0)>0))return {g,keys,events,foe:g.snapshot.enemies[0],dispose:()=>{g.dispose();keys.dispose();}};
  }
  g.dispose();keys.dispose();throw Error('authored first sword contact did not reach foe');
}

it('landed public J draws just two 60Hz frames of white edge and a signed six-degree recoil; underlying art, hitstop and collision stay intact',()=>{
  for(const dir of [-1,1] as const)for(const hz of [60,120]){
    const {g,events,foe,dispose}=encounter(dir),ink=capture(false),plain=capture(false);
    const v=new ActorView(ink.scene,foe),ref=new ActorView(plain.scene,foe);
    try{
      const snapBefore=g.checkpoint(),hit=events.find(e=>e.type==='hit')!;
      // As in DungeonScene: a zero-duration socket pass receives the event, then the visible
      // passes advance a presentation-only clock, even when native sim is in hitstop.
      expect(g.snapshot.hitstop).toBeGreaterThan(0);expect(hit.dir).toBe(dir);
      ref.sync(foe,0);v.sync(foe,0,undefined,0,undefined,events);
      const body=ink.nodes.find(n=>n.name==='actor:foe')!,rim=ink.nodes.find(n=>n.name==='impact:white-edge')!;expect(rim.visible).toBe(true);expect(rim.tint).toBe(0xffffff);
      expect(rim.mode).toBe(1);expect(rim.depth).toBeLessThan(v.sprite.depth);
      expect(v.sprite.rotation-ref.sprite.rotation).toBeCloseTo(dir*Math.PI/30,8);
      const sample=()=>({rim:rim.visible,lean:v.sprite.rotation-ref.sprite.rotation});
      const draws:{rim:boolean;lean:number}[]=[];
      for(let i=0;i<Math.ceil(.18*hz);i++){
        v.sync(foe,1/hz);ref.sync(foe,1/hz);draws.push(sample());
        if(i===0)v.sync(foe,0,undefined,0,undefined,[hit]); // duplicate socket refresh must not restart.
        expect(body.mode).not.toBe(1);expect(body.alpha).toBe(1);
      }
      expect(draws.filter(f=>f.rim)).toHaveLength(hz/30);expect(draws[hz/30].rim).toBe(false);
      expect(draws[0].lean).toBeCloseTo(dir*Math.PI/30,8);
      expect(Math.abs(draws[Math.ceil(.07*hz)].lean)).toBeLessThan(.05);
      expect(draws.at(-1)?.lean).toBeCloseTo(0,8);
      expect(g.checkpoint()).toEqual(snapBefore);
    }finally{v.destroy();ref.destroy();dispose();}
  }
});

it('an intact shield and another target do not flash; secondary real damage still gets a quiet local edge with artwork fully opaque',()=>{
  const {events,foe,dispose}=encounter(1),r=capture(true),v=new ActorView(r.scene,foe);
  try{
    const hit=events.find(e=>e.type==='hit')!;
    v.sync(foe,0,undefined,0,undefined,[{...hit,id:90,targetId:'player'},{...hit,id:91,data:{...hit.data,blocked:true,impact:'guard',feel:'guard'}}]);
    expect(r.nodes.some(n=>n.name==='impact:white-edge'&&n.visible)).toBe(false);
    v.sync(foe,0,undefined,0,undefined,[{...hit,id:92,data:{...hit.data,secondary:true}}]);
    const q=r.nodes.find(n=>n.name==='impact:white-edge')!;
    expect(q.visible).toBe(true);expect(q.tint).toBe(0xffffff);expect(q.alpha).toBeLessThan(.45);expect(q.alpha).toBeGreaterThan(.2);
    expect(v.sprite.alpha).toBe(1);
    v.sync(foe,1/60);v.sync(foe,1/60);v.sync(foe,1/60);expect(q.visible).toBe(false);
  }finally{v.destroy();dispose();}
});

it('only the product receipt for a newly emptied poise bar generates the short break ring; no ring just from an execute label, expired wave or disabled FX',()=>{
  for(const elite of [false,true]){
    const {events,foe,dispose}=encounter(1,1,elite),r=capture(),pool=new ImpactVfxPool(r.scene,false);
    const ground=r.node() as unknown as Phaser.GameObjects.Graphics,vfx=r.node() as unknown as Phaser.GameObjects.Graphics;
    try{
      ground.setName('capture:ground');vfx.setName('capture:air');
      const notice=events.find(e=>e.type==='message'&&e.targetId===foe.uid&&(e.kind==='stagger'||e.kind==='poise-break'))!;
      expect(notice.kind).toBe(elite?'poise-break':'stagger');
      const hit=events.find(e=>e.type==='hit')!,control={...hit,data:{...hit.data,impact:'break',feel:'break'}} as CombatEvent;
      const rings=(dt:number)=>{r.calls.length=0;pool.updateAndRender(dt,ground,vfx,true,false,false);return r.calls.filter(c=>c.owner==='capture:ground'&&c.command==='strokeEllipse');};
      // Same real contact class but without a new poise transition. Critical feedback can
      // spark or crack, yet no extra ground-wave should masquerade as a second opening.
      pool.consume(control,true,false,false);expect(rings(.01)).toHaveLength(0);
      pool.consume(notice,true,false,false);
      const first=rings(.01),next=rings(.04);expect(first).toHaveLength(2);expect(next).toHaveLength(2);
      expect(next[0].args[2]).toBeGreaterThan(Number(first[0].args[2]));
      for(let i=0;i<6;i++)rings(.04);
      expect(rings(.01)).toHaveLength(0);
      pool.consume(notice,false,false,false);expect(rings(.01)).toHaveLength(0);
    }finally{pool.destroy();dispose();}
  }
});

it('airborne poise break lands on the lane shadow, not the lifted cel or the hit socket',()=>{
  const {g,foe,keys,dispose}=encounter(1),r=capture(),v=new ActorView(r.scene,foe),pool=new ImpactVfxPool(r.scene,false);
  const floor=r.node() as unknown as Phaser.GameObjects.Graphics,air=r.node() as unknown as Phaser.GameObjects.Graphics;
  try{
    const launcher={attacker:g.player,move:'sky_break',amount:3,poise:1,dir:1 as const,element:'sword' as const,launch:880};
    expect(g.hit(foe,launcher)).toBe(true);
    for(let i=0;i<32&&foe.z<55;i++) {g.update(1/60,keys.sample());g.drainEvents();}
    expect(foe.z).toBeGreaterThan(50);
    // Use a real subsequent hit at an off-centre point. The horizontal centre of the
    // ground ring follows the actor, not the weapon's contact socket on either axis.
    expect(g.hit(foe,{...launcher,move:'air_2',launch:undefined,poise:foe.poise+9,point:{x:foe.x+11,y:foe.y+15,z:foe.z+50}})).toBe(true);
    const events=g.drainEvents(),receipt=events.find(e=>e.type==='message'&&e.kind==='stagger')!;
    expect(receipt.y).not.toBe(foe.y);
    v.sync(foe,0,undefined,0,undefined,events);
    const geometry=actorGeometry(r.scene,foe.uid)!;
    expect(geometry.footY).toBeCloseTo(foe.y-foe.z,5);
    floor.setName('capture:floor');pool.consume(receipt,true,false,false);r.calls.length=0;
    pool.updateAndRender(1/60,floor,air,true,false,false);
    const waves=r.calls.filter(c=>c.owner==='capture:floor'&&c.command==='strokeEllipse');
    expect(waves.length).toBe(2);
    for(const c of waves){expect(c.args[0]).toBeCloseTo(foe.x,4);expect(c.args[1]).toBeCloseTo(foe.y,4);}
  }finally{pool.destroy();v.destroy();dispose();}
});
