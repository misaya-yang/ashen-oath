import type Phaser from 'phaser';
import {expect,it,vi} from 'vitest';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {ActorView,actorGeometry} from '../../src/game/animation/ActorView';
import {CombatEffects} from '../../src/game/vfx/CombatEffects';
import {WeaponSmear} from '../../src/game/vfx/weaponSmear';
import {WeaponReadoutClearance} from '../../src/game/vfx/weaponReadoutClearance';
import type {ProfessionId} from '../../src/shared/types';
vi.mock('phaser',()=>({default:{TintModes:{MULTIPLY:0,FILL:1,SCREEN:2},BlendModes:{NORMAL:0,ADD:1},WEBGL:2,
 Renderer:{WebGL:{RenderNodes:{BatchHandlerQuadSingle:class{},RenderNode:class{}}}}}}));
const edgeColors=new Set([0xfff0ce,0xedfff0,0xfff7da,0xf7eaff,0xffecc6]);
const shellColors=new Set([0x914840,0x476965,0x92602b,0x64457c,0x8e442d,0xffae74,0x8bdbc6,0xfbc570,0xd0a1f2,0xf9a153]);
type Mark={c:number;opacity:number;width:number;xy:number[];depth:number};
const report=(o:object)=>{if(process.env.ASHEN_REPORT_SMEAR==='1')console.info('smear-observation '+JSON.stringify(o));};
function recorder(){
 const edges:Mark[]=[],fills:Mark[]=[],labels:{x:number;y:number;name:string;visible:boolean;text:string;fontSize:number;scaleX:number;scaleY:number;depth:number}[]=[];
 const node=(x=0,y=0,key='',id=0)=>{
  const n={x,y,originX:.5,originY:.5,scaleX:1,scaleY:1,rotation:0,flipX:false,depth:0,visible:true,name:'',
   texture:{key},frame:{name:id,sourceIndex:0},width:16,height:16,alpha:1,text:'',fontSize:17.5,commandBuffer:[] as number[]};
  labels.push(n);
  let c=0,opacity=1,width=0,fill=0,fa=0;
  const proxy=new Proxy(n,{get(o,p){
   if(p==='displayWidth')return o.text.length*o.fontSize*.62*o.scaleX;
   if(p==='displayHeight')return o.fontSize*1.23*o.scaleY;
   if(p in o)return Reflect.get(o,p);
   return(...args:any[])=>{
    switch(p){
     case 'setTexture':o.texture.key=args[0];o.frame.name=args[1];break;
     case 'setText':o.text=String(args[0]);break;
     case 'setFontSize':o.fontSize=Number(args[0]);break;
     case 'setFrame':o.frame.name=args[0];break;
     case 'setDepth':o.depth=args[0];break;
     case 'setPosition':o.x=args[0];o.y=args[1];break;
     case 'setScale':o.scaleX=args[0];o.scaleY=args[1]??args[0];break;
     case 'setRotation':o.rotation=args[0];break;
     case 'setVisible':o.visible=args[0];break;
     case 'setFlipX':o.flipX=args[0];break;
     case 'setName':o.name=args[0];break;
     case 'setOrigin':o.originX=args[0];o.originY=args[1]??args[0];break;
     case 'setAlpha':o.alpha=args[0];break;
     case 'lineStyle':[width,c,opacity]=args as [number,number,number];break;
     case 'fillStyle':[fill,fa]=args as [number,number];break;
     case 'lineBetween':if(edgeColors.has(c))edges.push({c,opacity,width,xy:args,depth:o.depth});break;
     case 'fillTriangle':if(shellColors.has(fill))fills.push({c:fill,opacity:fa,width:0,xy:args,depth:o.depth});break;
    }
    return proxy;
   };
  }});
  return proxy;
 };
 const scene={add:{graphics:()=>node(),text:()=>node(),sprite:node,image:node,rectangle:()=>node(),ellipse:()=>node(),particles:()=>node()},
  game:{renderer:null},registry:new Map(),sys:{settings:{key:'Dungeon'},updateList:{remove(){}},game:{renderer:{type:1}}},
  textures:{exists:(k:string)=>k.startsWith('actor:discipline:')},cameras:{main:{zoom:1,worldView:{left:0,right:1280,top:0,bottom:720}}}} as unknown as Phaser.Scene;
 return {scene,node,edges,fills,labels};
}
type ReplayOpts={job?:ProfessionId|'mage';heavy?:boolean;unarmed?:boolean;quiet?:boolean;fx?:boolean;target?:number};
function replay({job,heavy,unarmed,quiet=false,fx=true,target}:ReplayOpts={}){
 const c=Campaign.newGame(job==='mage'||job==='elementalist'?'mage':'swordsman','standard',null);
 if(job&&job!=='mage')c.switchProfession(job);
 const s=new CombatSystem({player:c.getLoadout(),difficulty:'standard',seed:64,enemies:target===undefined?[]:[{id:'dummy',pack:0,x:target,y:445,authoredMoves:true,definition:{...content.enemies.ashbone,speed:0,block:0,hp:30000,poise:5000,moves:[]}}],spawn:{x:490,y:445},width:1520});
 if(unarmed)s.player.statuses.shieldAway=60;
 const input=new InputController(new EventTarget() as Window),r=recorder();
 const actor=new ActorView(r.scene,s.player),effects=new CombatEffects(r.scene,{effects:fx,reducedFlash:quiet,reducedShake:true,muted:true});
 const rows=[],events=[],foe=s.enemies[0]?new ActorView(r.scene,s.enemies[0]):undefined;
 try{
  let firstActive:{p:typeof s.snapshot.player;rig:NonNullable<ReturnType<typeof actorGeometry>>}|undefined;
  if(heavy)input.setKey('MouseHeavy',true);
  for(let i=0;i<(heavy?70:150);i++){
   if(!heavy&&i%23===0){input.setKey('KeyJ',true);input.setKey('KeyJ',false);}
   if(heavy&&i===1)input.setKey('MouseHeavy',false);
   s.update(1/60,input.sample());
   const f=s.snapshot,batch=s.drainEvents();events.push(...batch);
   actor.sync(f.player,1/60,f.player,0,undefined,batch);
   if(foe)foe.sync(f.enemies[0],1/60,f.player,0,undefined,batch);
   const rig=actorGeometry(r.scene,'player')!,weapon=rig.inkSockets??rig,a=f.player.action;
   if(!firstActive&&a?.weaponSmear&&a.phase==='active')firstActive={p:structuredClone(f.player),rig:structuredClone(rig)};
   r.edges.length=r.fills.length=0;
   effects.consume(batch);effects.sync(f,1/60);
   rows.push({t:f.time,id:a?.id,kind:a?.weaponSmear,phase:a?.phase,socket:structuredClone(weapon),edges:r.edges.slice(),fills:r.fills.slice(),
    labels:r.labels.filter(l=>l.visible&&l.name==='impact:damage-number').map(n=>({x:n.x,y:n.y,w:n.text.length*n.fontSize*.62*n.scaleX,h:n.fontSize*1.23*n.scaleY,depth:n.depth,text:n.text}))});
  }
  return {rows,events,firstActive};
 }finally{effects.destroy();foe?.destroy();actor.destroy();input.dispose();s.dispose();}
}
it('six real keyboard edges run all six live sword actions; only the launcher and finisher submit a wide, shaded tip arc under numbers and danger',()=>{
 const {rows,events}=replay();
 expect(events.find(e=>e.type==='hit')).toBeUndefined();
 const painted=rows.filter(f=>f.edges.length&&f.fills.length);
 expect([...new Set(painted.map(f=>f.id))]).toEqual(['ground_4','ground_6']);
 expect(painted.every(f=>f.phase==='active'&&f.edges.every(e=>e.depth===1830&&e.depth<2150&&e.depth<4210))).toBe(true);
 for(const id of ['ground_4','ground_6']){
  const frames=painted.filter(f=>f.id===id);
  expect(frames.length).toBeGreaterThanOrEqual(2);
  expect(new Set(frames.flatMap(f=>f.fills.map(e=>e.c))).size).toBe(2);
  expect(frames.some(f=>f.edges.length>=3)).toBe(true);
  expect(frames.some(f=>f.fills.some(q=>Math.hypot(q.xy[4]-q.xy[2],q.xy[5]-q.xy[3])>=10))).toBe(true);
  expect(frames.some(f=>f.edges.some(e=>Math.hypot(e.xy[2]-f.socket.tip.x,e.xy[3]-f.socket.tip.y)<1e-5))).toBe(true);
  expect(new Set(frames.flatMap(f=>f.edges.map(e=>e.opacity.toFixed(3)))).size).toBeGreaterThan(2);
  report({move:id,activePaintedFrames:frames.length,firstSimTime:frames[0].t,lastSimTime:frames.at(-1)!.t,
   exactTipFrames:frames.filter(f=>f.edges.some(e=>Math.hypot(e.xy[2]-f.socket.tip.x,e.xy[3]-f.socket.tip.y)<1e-5)).length,
   maxEdgeSubmissions:Math.max(...frames.map(f=>f.edges.length)),inks:[...new Set(frames.flatMap(f=>f.fills.map(e=>e.c)))]});
 }
});
it('physical gear acquires the receipt from its own chain length and actual final registered art; spell volleys and fist-only J do not',()=>{
 for(const [job,fin] of [['guardian',4],['priest',4],['assassin',5],['paladin',6]] as const){
  const {rows}=replay({job});
  const finish=rows.filter(r=>r.id===job+'_normal_'+fin&&r.phase==='active');
  expect(finish.length,job).toBeGreaterThan(0);expect(finish.every(r=>r.kind==='finisher'),job).toBe(true);
  expect(finish.some(r=>r.fills.length&&r.edges.length),job).toBe(true);
 }
 for(const opt of [{job:'mage'},{job:'elementalist'},{job:'guardian',unarmed:true}] as const){
  const {rows}=replay(opt);
  expect(rows.some(r=>r.phase==='active')).toBe(true);
  expect(rows.some(r=>r.kind||r.edges.length&&r.fills.length)).toBe(false);
 }
});
it('a real mouse-heavy release draws without an enemy, quiet mode dims the same ribbons, disabled effects submit nothing',()=>{
 const full=replay({heavy:true}),quiet=replay({heavy:true,quiet:true}),none=replay({heavy:true,fx:false});
 const a=full.rows.filter(r=>r.kind==='heavy'&&r.fills.length);
 expect(a.length).toBeGreaterThan(0);expect(a.every(f=>f.id==='sword_heavy'&&f.phase==='active')).toBe(true);
 expect(none.rows.every(r=>!r.fills.length)).toBe(true);
 expect(quiet.events).toEqual(full.events);expect(none.events).toEqual(full.events);
 for(const f of a){
  const other=quiet.rows.find(i=>Math.abs(i.t-f.t)<1e-10)!;
  expect(other.edges.map(x=>x.xy)).toEqual(f.edges.map(x=>x.xy));
  expect(other.edges[0].opacity).toBeLessThan(f.edges[0].opacity*.55);
 }
});
it('interpolates around the live hand, keeps hitstop still, honors the font clearance and does not bridge cancels, facing breaks, or teleports',()=>{
 const frame=replay().firstActive!;expect(frame).toBeDefined();
 const r=recorder(),g=r.node() as unknown as Phaser.GameObjects.Graphics,ink=new WeaponSmear(),mask=new WeaponReadoutClearance();
 const p=frame.p,rig=frame.rig,a=p.action!;
 const sample=(time:number,x:number,y:number,ox=0)=>{
  a.elapsed=time;const hand={x:300+ox,y:200},tip={x:hand.x+x,y:hand.y+y};
  const art={...rig,inkSockets:{hand,tip,emit:tip}};r.edges.length=r.fills.length=0;
  return ink.draw(g,p,art,false,mask);
 };
 const t=a.startup; a.phase='startup';expect(sample(t-.013,75,-5)).toBe(false);
 a.phase='active';expect(sample(t+.004,-5,-75)).toBe(true);
 expect(r.edges.length).toBeGreaterThan(3);
 for(const edge of r.edges)for(const i of [0,2])expect(Math.hypot(edge.xy[i]-300,edge.xy[i+1]-200)).toBeCloseTo(Math.hypot(75,5),4);
 expect(mask.crosses(295,125,1,1)).toBe(true);expect(mask.crosses(300,200,5,10)).toBe(false);
 const frozen=structuredClone(r.edges);expect(sample(t+.004,-5,-75)).toBe(true);expect(r.edges).toEqual(frozen);
 expect(sample(t+.024,20,-70,500)).toBe(false);
 a.dir=-1;expect(sample(t+.042,-75,-5,500)).toBe(false);
 a.phase='recovery';expect(sample(t+.062,-75,0,500)).toBe(false);
 a.phase='active';expect(sample(t+.063,-75,0,500)).toBe(false);
});

// Independent polygon clipping against four text rectangle planes, not the game's SAT routine.
function clippedArea(points:number[],left:number,right:number,top:number,bottom:number){
 let polygon=[[points[0],points[1]],[points[2],points[3]],[points[4],points[5]]];
 for(const [axis,bound,side] of [[0,left,1],[0,right,-1],[1,top,1],[1,bottom,-1]]){
  if(!polygon.length)return 0;
  const output:number[][]=[];let prev=polygon.at(-1)!;
  for(const next of polygon){
   const from=side*(prev[axis]-bound),to=side*(next[axis]-bound);
   if((from>=0)!==(to>=0)){
    const w=from/(from-to);output.push([prev[0]+(next[0]-prev[0])*w,prev[1]+(next[1]-prev[1])*w]);
   }
   if(to>=0)output.push(next);
   prev=next;
  }
  polygon=output;
 }
 return Math.abs(polygon.reduce((acc,a,i)=>{const b=polygon[(i+1)%polygon.length];return acc+a[0]*b[1]-a[1]*b[0];},0))/2;
}
it('accepts the empty center but protects a number fully inside a heavy smear, not only the bright outer lip',()=>{
 const fixture=replay({heavy:true}).firstActive!,a=fixture.p.action!,r=recorder(),g=r.node() as unknown as Phaser.GameObjects.Graphics;
 const ink=new WeaponSmear(),mask=new WeaponReadoutClearance(),hand={x:0,y:0};
 const pose=(x:number,y:number)=>({...fixture.rig,inkSockets:{hand,tip:{x,y},emit:{x,y}}});
 a.phase='startup';a.elapsed=a.startup-.012;expect(ink.draw(g,fixture.p,pose(80,0),false,mask)).toBe(false);
 a.phase='active';a.elapsed+=1/60;expect(ink.draw(g,fixture.p,pose(0,80),false,mask)).toBe(true);
 const area=r.fills.reduce((sum,t)=>sum+clippedArea(t.xy,4,16,55,73),0);
 expect(area).toBeGreaterThan(215);expect(mask.crosses(10,73,6,18)).toBe(true);
 expect(mask.crosses(0,10,4,8)).toBe(false);
 // Outside actual triangles but inside their broadphase AABB must also stay clear.
 const single=new WeaponReadoutClearance();single.face(0,0,100,0,0,100);
 expect(single.crosses(85,85,3,3)).toBe(false);expect(single.crosses(25,25,3,4)).toBe(true);
 mask.reset();expect(mask.crosses(10,73,6,18)).toBe(false);
});
it('during real heavy/launcher contacts flying numbers stay above, outside the lip and the full painted two-color band',()=>{
 let coexist=0,totalHits=0;
 for(const options of [{job:'guardian' as const,target:559},{target:565},{heavy:true,target:572}]){
  const r=replay(options);totalHits+=r.events.filter(e=>e.type==='hit'&&e.actorId==='player').length;
  const rows=r.rows.filter(f=>f.edges.length&&f.labels.length&&f.fills.length);
  let clearances=0,faces=0;
  for(const row of rows){
   coexist++;
   for(const n of row.labels){
    expect(n.text.length).toBeGreaterThan(0);expect(n.depth).toBeGreaterThan(row.edges[0].depth);
    for(const triangle of row.fills){
     const overlap=clippedArea(triangle.xy,n.x-n.w/2,n.x+n.w/2,n.y-n.h,n.y);
     expect(overlap,JSON.stringify({time:row.t,move:row.id,label:n.text,color:triangle.c})).toBeLessThan(.001);faces++;
    }
    // Independent separating-axis check against the whole submitted segment, including
    // half its stroke width. Text uses Phaser's bottom-centre origin; no sampling gaps.
    for(const e of row.edges){
     const [x,y,X,Y]=e.xy,dx=X-x,dy=Y-y,cx=n.x,cy=n.y-n.h/2,w=(n.w+e.width)/2,h=(n.h+e.width)/2;
     const disjoint=Math.max(x,X)<cx-w||Math.min(x,X)>cx+w||Math.max(y,Y)<cy-h||Math.min(y,Y)>cy+h
      ||Math.abs((cx-x)*dy-(cy-y)*dx)>w*Math.abs(dy)+h*Math.abs(dx);
     expect(disjoint,JSON.stringify({time:row.t,move:row.id,label:n.text})).toBe(true);clearances++;
    }
   }
  }
  report({input:options,playerHits:r.events.filter(e=>e.type==='hit'&&e.actorId==='player').length,
   activeSmearPlusNumberFrames:rows.length,fullPrintedSegmentRectangleChecks:clearances,fullColorFaceRectangleChecks:faces,
   numberTexts:[...new Set(rows.flatMap(row=>row.labels.map(n=>n.text)))],moves:[...new Set(rows.map(row=>row.id))]});
 }
 expect(totalHits).toBeGreaterThan(3);expect(coexist).toBeGreaterThan(3);
});
