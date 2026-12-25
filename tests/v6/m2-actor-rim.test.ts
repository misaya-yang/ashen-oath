import {readFileSync} from 'node:fs';
import type Phaser from 'phaser';
import {expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {ActorView} from '../../src/game/animation/ActorView';
import {content} from '../../src/data/content';

vi.mock('phaser',()=>({default:{TintModes:{MULTIPLY:0,FILL:1},BlendModes:{NORMAL:0,ADD:1}}}));
vi.mock('../../src/game/animation/swordTrimRaster',()=>({bindSwordTrimRaster:()=>{}}));
/** Shader-less driver: capture the actual requested images. Native GPU proof belongs to the browser run. */
function recorder(){
  const textures=new Set<string>(),operations=new Map<string,{mode:string;op:string;args:unknown[]}[]>();
  const removed:string[]=[];
  function canvas(key:string){
    const log:{mode:string;op:string;args:unknown[]}[]=[];operations.set(key,log);textures.add(key);
    const state={globalCompositeOperation:'source-over'};
    const context=new Proxy(state,{get:(o,k)=>{
      if(k in o)return Reflect.get(o,k);
      if(k==='createRadialGradient')return ()=>({addColorStop(){}});
      return (...args:unknown[])=>log.push({mode:o.globalCompositeOperation,op:String(k),args});
    }});
    return {getContext:()=>context,refresh(){}};
  }
  const data=(x=0,y=0,key='',frame:string|number=0)=>({x,y,name:'',texture:{key},frame:{name:frame,sourceIndex:0},width:0,height:0,originX:.5,originY:.5,
      depth:0,scaleX:1,scaleY:1,alpha:1,flipX:false,rotation:0,visible:true,dead:false,tint:0,mode:0});
  const nodes:ReturnType<typeof data>[]=[];
  function node(x=0,y=0,key='',frame:string|number=0){
    const o=data(x,y,key,frame);
    const p=new Proxy(o,{get(target,k){
      if(k in o)return Reflect.get(target,k);
      return (...v:(string|number|boolean)[])=>{
        switch(k){
          case 'setName':o.name=String(v[0]);break;case 'setAlpha':o.alpha=Number(v[0]);break;
          case 'setDepth':o.depth=Number(v[0]);break;case 'setVisible':o.visible=!!v[0];break;
          case 'setFlipX':o.flipX=!!v[0];break;case 'setRotation':o.rotation=Number(v[0]);break;
          case 'setScale':o.scaleX=Number(v[0]);o.scaleY=Number(v[1]??v[0]);break;
          case 'setPosition':o.x=Number(v[0]);o.y=Number(v[1]);break;
          case 'setOrigin':o.originX=Number(v[0]);o.originY=Number(v[1]??v[0]);break;
          case 'setTexture':o.texture.key=String(v[0]);o.frame.name=v[1] as string|number;break;
          case 'setFrame':o.frame.name=v[0] as string|number;break;
          case 'setTint':o.tint=Number(v[0]);break;case 'setTintMode':o.mode=Number(v[0]);break;
          case 'destroy':o.dead=true;break;
        }
        return p;
      };
    }});nodes.push(o);return p;
  }
  const registry=new Map<string,boolean>([['ash:inCombat',true],['ash:combatEffects',false],['ash:reducedFlash',true]]);
  const scene={game:{renderer:null},textures:{exists:(key:string)=>textures.has(key),createCanvas:canvas,
    remove:(key:string)=>{removed.push(key);textures.delete(key);}},
    registry,sys:{settings:{key:'Dungeon'}},add:{sprite:node,image:node,text:()=>node(),graphics:node,rectangle:node,ellipse:node}} as unknown as Phaser.Scene;
  return {nodes,scene,registry,operations,removed};
}

it('keys combat-only rims to real roster ranks; no standard-mob copies or changed death/town material',()=>{
  const c=Campaign.create('swordsman','standard',null),r=recorder(),fixture=Object.values(content.enemies).find(d=>d.tier==='elite'||d.elite)!;
  const sim=new CombatSystem({player:c.getLoadout(),difficulty:'standard',width:1500,enemies:[
    {id:'grunt',x:800,y:430,definition:Object.values(content.enemies).find(d=>!d.elite&&!d.boss&&d.tier!=='elite')!,pack:0},
    {id:'elite',x:1020,y:455,definition:fixture,pack:0},{id:'boss',x:1170,y:480,definition:content.bosses.rootwarden,pack:0,chief:true}]});
  const bodies=[sim.snapshot.player,...sim.snapshot.enemies],views=bodies.map(a=>new ActorView(r.scene,a));
  try{
    const body=bodies.map(a=>r.nodes.find(n=>n.name==='actor:'+a.uid)!);
    expect(r.nodes.filter(n=>n.name.startsWith('actor:rim:')).map(n=>n.name).sort()).toEqual(['actor:rim:boss','actor:rim:elite','actor:rim:player']);
    const rims=r.nodes.filter(n=>n.name.startsWith('actor:rim:'));
    expect(rims.every(n=>n.visible&&n.alpha>0&&n.mode===1)).toBe(true);
    expect(new Set(rims.map(n=>n.tint)).size).toBe(3);
    for(const edge of rims){const b=body.find(n=>'actor:rim:'+n.name.slice(6)===edge.name)!;
      expect(edge.depth).toBeLessThan(b.depth);expect(edge.texture.key).toBe(b.texture.key);expect(edge.frame.name).toBe(b.frame.name);
      expect(b.alpha).toBe(1);}
    expect(r.nodes.filter(n=>n.name==='actor:hero-bearing')).toHaveLength(1);
    // Leave combat through the actual scene registry switch, and use the real room-clear/death
    // material paths (the renderer must not make an inactive target glow or persist a ring).
    r.registry.set('ash:inCombat',false);for(let i=0;i<bodies.length;i++)views[i].sync(bodies[i],1/60);
    expect(r.nodes.filter(n=>(n.name.startsWith('actor:rim')||n.name==='actor:hero-bearing')&&n.visible)).toEqual([]);
    r.registry.set('ash:inCombat',true);for(let i=0;i<bodies.length;i++)views[i].sync({...bodies[i],dead:true,action:null,pose:'knockdown',poseTime:1.5},1/60);
    expect(rims.every(n=>!n.visible)).toBe(true);
  }finally{for(const v of views)v.destroy();sim.dispose();}
  expect(r.nodes.every(n=>n.dead)).toBe(true);
});

it('on real key input follows left/right and remains planted while the jumping body rises, including reduced FX',()=>{
  const raw=readFileSync(new URL('../v2/fixtures/vestry-first-mage-double-cut.raw.json',import.meta.url),'utf8');
  const c=new Campaign(JSON.parse(raw),null),sim=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),width:c.currentRoom()?.width||1280,
    difficulty:c.state.difficulty,seed:c.state.runCounter+17,spawn:{x:176,y:445}});sim.restore(c.checkpoint()!);
  const io=new InputController(new EventTarget() as Window),r=recorder(),v=new ActorView(r.scene,sim.player),bearing=r.nodes.find(n=>n.name==='actor:hero-bearing')!;
  const trace:{x:number;y:number;z:number;dir:number;flipped:boolean;bodyY:number;bearingY:number}[]=[];
  try{for(let t=0;t<45;t++){
    if(t===0)io.setKey('KeyD',true);if(t===9){io.setKey('KeyD',false);io.setKey('KeyA',true);}
    if(t===13)io.setKey('Space',true);if(t===14)io.setKey('Space',false);
    sim.update(1/60,io.sample());const a=sim.snapshot.player;v.sync(a,1/60,a,0,undefined,sim.drainEvents());
    expect(bearing.visible).toBe(true);expect(bearing.x).toBeCloseTo(a.x,6);expect(bearing.y).toBeCloseTo(a.y+1,6);
    expect(bearing.depth).toBeLessThan(747);expect(bearing.depth).toBeGreaterThan(r.nodes.find(n=>n.name==='shadow:player')!.depth);
    trace.push({x:a.x,y:a.y,z:a.z,dir:a.action?.dir??a.dir,flipped:bearing.flipX,bodyY:v.sprite.y,bearingY:bearing.y});
  }}finally{v.destroy();sim.dispose();io.dispose();}
  expect(trace.some(f=>f.dir===1&&!f.flipped)).toBe(true);
  expect(trace.some(f=>f.dir===-1&&f.flipped&&f.z>20&&f.bearingY-f.bodyY>20)).toBe(true);
  expect(trace.every(f=>f.flipped===(f.dir===-1))).toBe(true);
});


it('recovers only the exterior of a covered painted cel; the source, depth ordering, bearings and every interior pixel are preserved',()=>{
  const c=Campaign.create('swordsman','standard',null),sim=new CombatSystem({player:c.getLoadout(),difficulty:'standard',enemies:[],width:1500});
  const r=recorder(),v=new ActorView(r.scene,sim.player);
  try{
    const body=v.sprite,frame=body.frame;
    // Unequal X/Y offsets and an asymmetric crop deliberately catch origin/flip drift on packed art.
    Object.assign(frame,{cutX:40,cutY:16,cutWidth:80,cutHeight:120,x:13,y:29,realWidth:144,realHeight:192,source:{image:{}}});
    body.setOrigin(.39,.79).setScale(.8,.65).setPosition(341,428).setRotation(.13).setFlipX(true);
    const original={texture:body.texture.key,depth:body.depth,alpha:body.alpha};
    v.revealHero(true,true);
    const stamp=r.nodes.find(n=>n.name==='actor:covered-player')!,bearing=r.nodes.find(n=>n.name==='actor:hero-bearing')!;
    expect(stamp?.visible).toBe(true);expect(stamp.texture.key).not.toBe(original.texture);
    expect(stamp.depth).toBeGreaterThan(original.depth+30);expect(stamp.depth).toBeLessThan(3900);
    expect(bearing.depth).toBe(742);expect(bearing.visible).toBe(true);
    expect([stamp.x,stamp.y,stamp.rotation,stamp.flipX]).toEqual([body.x,body.y,body.rotation,true]);
    const log=r.operations.get(stamp.texture.key)!,paints=log.filter(p=>p.op==='drawImage');
    expect(paints.length).toBeGreaterThan(2);
    // All taps must be confined to the exact packed cel (no neighbouring sword/hand pollution);
    // the last draw subtracts the original alpha, and source-in then only colours the remaining rim.
    expect(paints.every(p=>p.args[0]===frame.source.image&&p.args.slice(1,5).join(',')==='40,16,80,120')).toBe(true);
    expect(paints.slice(0,-1).every(p=>p.mode==='source-over')).toBe(true);
    expect(paints.at(-1)?.mode).toBe('destination-out');
    expect(log.at(-1)).toMatchObject({op:'fillRect',mode:'source-in'});
    const rect=paints.at(-1)!.args.map(Number),dw=rect[7]+6;
    // Undo the stamp's padding + pivot: the point corresponding to the first opaque source
    // column must project to exactly the same world X as on the mirrored underlying actor.
    const masked=(dw*(1-stamp.originX)-rect[5])*stamp.scaleX;
    expect(masked).toBeCloseTo(((1-body.originX)*frame.realWidth-frame.x)*body.scaleX,6);
    expect((rect[6]-(rect[8]+6)*stamp.originY)*stamp.scaleY)
      .toBeCloseTo((frame.y-body.originY*frame.realHeight)*body.scaleY,6);
    expect([body.texture.key,body.depth,body.alpha]).toEqual([original.texture,original.depth,original.alpha]);
    v.revealHero(false);expect(stamp.visible).toBe(false);expect(bearing.depth).toBe(742);
    body.setFlipX(false);v.revealHero(true);
    expect(stamp.visible).toBe(true);expect(stamp.flipX).toBe(false);
    expect(r.operations.get(stamp.texture.key)).toBe(log);
    expect([...r.operations.keys()].filter(k=>k.startsWith('rim-mask:'))).toEqual([stamp.texture.key]);
    expect((-dw*stamp.originX+rect[5])*stamp.scaleX).toBeCloseTo((frame.x-body.originX*frame.realWidth)*body.scaleX,6);
  }finally{v.destroy();sim.dispose();}
  expect(r.removed.filter(k=>k.startsWith('rim-mask:'))).toHaveLength(1);
});

it('when a mask page cannot be made, a tiny crown cue survives foreground coverage without lifting the ground bearing',()=>{
  const c=Campaign.create('mage','standard',null),sim=new CombatSystem({player:c.getLoadout(),difficulty:'standard',enemies:[],width:1500});
  const r=recorder(),v=new ActorView(r.scene,sim.player);
  try{
    v.revealHero(true,true);
    const crown=r.nodes.find(n=>n.name==='actor:covered-crown')!,bearing=r.nodes.find(n=>n.name==='actor:hero-bearing')!;
    expect(crown.visible).toBe(true);expect(crown.depth).toBeGreaterThan(v.sprite.depth);expect(crown.depth).toBeLessThan(3900);
    expect(crown.y).toBeLessThan(v.sprite.y-20);expect(bearing.depth).toBe(742);expect(bearing.visible).toBe(true);
    expect(r.nodes.filter(n=>n.visible&&n.depth>v.sprite.depth&&n.texture.key===v.sprite.texture.key)).toEqual([]);
    v.revealHero(false);expect(crown.visible).toBe(false);expect(bearing.visible).toBe(true);
  }finally{v.destroy();sim.dispose();}
});
