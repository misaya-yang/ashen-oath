import type Phaser from 'phaser';
import {expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {ActorView,actorGeometry} from '../../src/game/animation/ActorView';
import {ImpactVfxPool} from '../../src/game/vfx/ImpactVfxPool';
import {normalBladeStrip,steelInbetweens,type BladeInkSample} from '../../src/game/vfx/normalBladeStyle';
import {strikeLight,type Radiance} from '../../src/game/vfx/strikeLight';

vi.mock('phaser',()=>({default:{TintModes:{MULTIPLY:0,FILL:1},BlendModes:{NORMAL:0,ADD:1},WEBGL:2,
 Renderer:{WebGL:{RenderNodes:new Proxy({},{get:()=>class {}})}}}}));

const party=['swordsman','mage','assassin','priest','guardian','paladin','elementalist'] as const;
type Hero=typeof party[number];
type Edge={opacity:number;size:number;points:number[]};

// Only Phaser's display list is replaced. All the combat, pose sampling, clocks,
// input bindings, event dispatch, pool lifetimes and drawing commands are real.
function display(){
 const node=(x=0,y=0,key='',frame=0)=>{
  const o={x,y,originX:.5,originY:.5,rotation:0,scaleX:1,scaleY:1,depth:0,alpha:1,texture:{key},frame:{name:frame},visible:true};
  const n=new Proxy(o,{get(s,k){
   if(k in s)return Reflect.get(s,k);
   return (...v:number[])=>{
    if(k==='setScale'){s.scaleX=v[0];s.scaleY=v[1]??v[0];}
    if(k==='setRotation')s.rotation=v[0];
    if(k==='setPosition'){s.x=v[0];s.y=v[1];}
    if(k==='setOrigin'){s.originX=v[0];s.originY=v[1];}
    return n;
   };
  }});
  return n;
 };
 const scene={registry:new Map(),textures:{exists:(id:string)=>id.startsWith('actor:discipline:')||id.startsWith('actor:v3_hero_sword:')},
  add:{sprite:node,image:node,ellipse:node,rectangle:node,graphics:node},
  sys:{settings:{key:'Dungeon'}},game:{renderer:null}} as unknown as Phaser.Scene;
 const edges:Edge[]=[];
 let size=0,opacity=0;
 const g=new Proxy({},{get:(_,k)=>(...v:number[])=>{
  if(!v.every(Number.isFinite))throw Error('invalid '+String(k));
  if(k==='lineStyle')[size,,opacity]=v;
  if(k==='lineBetween')edges.push({size,opacity,points:v});
  return g;
 }}) as Phaser.GameObjects.Graphics;
 return {scene,edges,g};
}

function combat(job:Hero,key:string,sprint=false){
 const c=Campaign.newGame(job==='mage'||job==='elementalist'?'mage':'swordsman','standard',null);
 if(job!=='swordsman'&&job!=='mage')c.switchProfession(job);
 const sim=new CombatSystem({player:c.getLoadout(),difficulty:'standard',width:1420,seed:14,spawn:{x:485,y:445},
  enemies:[{id:'foe',x:562,y:445,pack:0,definition:{...content.enemies.ashbone,hp:5000,block:0,poise:3000,speed:0,moves:[]}}]});
 const {scene,edges,g}=display(),actor=new ActorView(scene,sim.player),pool=new ImpactVfxPool(scene,false);
 const keys=new InputController(new EventTarget() as Window);
 if(sprint){
  keys.setKey('KeyA',true);keys.setKey('KeyA',false);keys.setKey('KeyA',true);
 }
 keys.setKey(key,true);keys.setKey(key,false);
 const lights:Parameters<Radiance>[]=[],contacts:number[]=[];
 let locked:Edge[]|undefined,max=0,expired=false,move='',root=0;
 try{
  for(let i=0;i<54;i++){
   sim.update(1/60,keys.sample());
   const batch=sim.drainEvents(),f=sim.snapshot,p=f.player;
   if(i===1&&sprint)keys.setKey('KeyA',false);
   actor.sync(p,1/60,p,0,undefined,batch);
   for(const e of batch){
    if(e.type==='hit'&&e.actorId==='player'&&e.amount)contacts.push(e.x!);
    strikeLight(e,(...l)=>lights.push(l));
    pool.consume(e,true,true,false);
   }
   const draw=(enabled:boolean)=>{
    edges.length=0;
    pool.weaponInk.reset();
    pool.updateAndRender(.05,g,g,enabled,true,false,p);
    return edges.filter(edge=>edge.size>2&&edge.opacity>.65);
   };
   const bright=draw(true);
   const strike=batch.some(e=>e.type==='action'&&e.actorId==='player'&&e.phase==='strike');
   if(strike)expect(p.action?.phase).toBe('active');
   if(p.action?.phase==='active'){
    const tip=actorGeometry(scene,p.uid)?.inkSockets?.tip;
    expect(tip?.x).toBeDefined();
    // Re-rendering a stopped action must not wear out its weapon stroke,
    // even as the separate dust, rings and free sparks decay.
    if(!locked&&strike){
     move=p.action.id;root=p.x;
     for(let j=0;j<10;j++)draw(true);
     locked=draw(true);
     expect(draw(true)).toEqual(locked);
     if(sprint)expect(draw(false)).toEqual([]);
    }
    max=Math.max(max,bright.length);
   }
   if(!p.action&&i>44)expired=bright.length===0;
  }
  return {locked,lights,contacts,max,expired,move,root};
 }finally{keys.dispose();actor.destroy();pool.destroy();sim.dispose();}
}

it.each(party)('%s keeps a crisp reduced-flash attack through a held frame, then sheds it on recovery',job=>{
 const {locked,lights,contacts,max,expired}=combat(job,'KeyJ');
 expect(locked?.length).toBeGreaterThan(1);
 expect(max).toBeGreaterThan(1);
 expect(contacts.length).toBeGreaterThan(0);
 expect(lights.some(([x])=>contacts.includes(x))).toBe(true);
 expect(expired).toBe(true);
});

it.each(party)('%s launches its first slotted skill with a live hand or muzzle cue',job=>{
 const {locked}=combat(job,'KeyU');
 expect(locked?.length).toBeGreaterThan(1);
});

it.each(['assassin','paladin','guardian','priest'] as const)('%s carries a leftward sprint strike without lighting an enemy on its right',job=>{
 const {move,root,locked,contacts,lights}=combat(job,'KeyJ',true);
 expect(move).toMatch(/_run_/);
 expect(contacts).toEqual([]);
 expect(lights).toEqual([]);
 expect(locked?.some(edge=>edge.points[2]<root-34)).toBe(true);
});

it('D/J → A/J → D/J does not connect a low backswing to the extended sword across the body',()=>{
 const c=Campaign.newPrologueGame('swordsman','standard',null);
 const s=new CombatSystem({player:c.getLoadout(),difficulty:'standard',seed:64,enemies:[],spawn:{x:176,y:445},width:1520});
 const keys=new InputController(new EventTarget() as Window),{scene,g,edges}=display(),actor=new ActorView(scene,s.player);
 const pool=new ImpactVfxPool(scene,false);
 let history:BladeInkSample[]=[];
 const strokes=new Set<string>();
 try{
  for(let i=0;i<74;i++){
   if(i===0||i===49){keys.setKey('KeyA',false);keys.setKey('KeyD',true);}
   if(i===31){keys.setKey('KeyD',false);keys.setKey('KeyA',true);}
   if(i===24||i===39||i===54){keys.setKey('KeyJ',true);keys.setKey('KeyJ',false);}
   s.update(1/60,keys.sample());
   const p=s.snapshot.player,a=p.action;
   const events=s.drainEvents();
   actor.sync(p,1/60,p,0,undefined,events);
   if(!a)continue;
   const rig=actorGeometry(scene,'player')!;
   const {tip:{x,y},hand:{x:hx,y:hy}}=rig.inkSockets!,point={x,y,hx,hy};
   if(a.phase==='startup')history=[point];
   if(a.phase!=='active')continue;
   const prev=history.at(-1);
   if(prev)history.push(...steelInbetweens(a.id,prev,point));
   history.push(point);
   const ink=normalBladeStrip(a.id,history)!;
   // On the two forward extensions, even loose flecks must start ahead
   // of the wrist rather than hanging over the advancing knee.
   if(a.dir===1&&!strokes.has(a.id)){
    pool.clearAll();edges.length=0;
    for(const e of events)pool.consume(e,true,true,false);
    pool.updateAndRender(.016,g,g,true,true,false,p);
    expect(edges.length).toBeGreaterThan(1);
    for(const {points:[,,X,Y]} of edges)if(Y>p.y-45)expect(X).toBeGreaterThan(hx);
   }
   strokes.add(a.id);
   expect(ink.mark[1]).toEqual({x,y});
   for(const q of ink.edge){
    expect((q.x-hx)*(x-hx)+(q.y-hy)*(y-hy)).toBeGreaterThan(0);
    if(a.id==='ground_3')expect(Math.abs((q.y-hy)*(x-hx)-(q.x-hx)*(y-hy))).toBeLessThan(1);
   }
  }
  expect([...strokes]).toEqual(['ground_1','ground_2','ground_3']);
 }finally{pool.destroy();s.dispose();actor.destroy();keys.dispose();}
});
