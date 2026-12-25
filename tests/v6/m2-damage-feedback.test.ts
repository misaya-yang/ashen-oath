import type Phaser from 'phaser';
import {afterEach,expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {ActorView,actorGeometry} from '../../src/game/animation/ActorView';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {ImpactVfxPool} from '../../src/game/vfx/ImpactVfxPool';
import {impactLabelFactory} from '../../src/game/vfx/impactNumberFont';
import type {CombatEvent} from '../../src/shared/types';
vi.mock('phaser',()=>({default:{TintModes:{MULTIPLY:0,FILL:1,SCREEN:2},BlendModes:{NORMAL:0,ADD:1},WEBGL:2,
 Textures:{FilterMode:{LINEAR:1}},Renderer:{WebGL:{RenderNodes:{BatchHandlerQuadSingle:class{},RenderNode:class{}}}}}}));
const cleanup:(()=>void)[]=[];
afterEach(()=>{for(const done of cleanup.splice(0))done();});
type Draw={name:string,x:number,y:number,scaleX:number,scaleY:number,rotation:number,depth:number,text:string,color:string,
 visible:boolean,alpha:number,originX:number,originY:number,fontSize:number,texture:{key:string},frame:{name:number|string,sourceIndex:number}};
/** A recording canvas adapter: all layout, pose selection, animation clocks, number pooling
 * and text style calls go through production ActorView + ImpactVfxPool, not a formula fixture.
 * This tests draw commands; the separate real browser passes inspect actual pixels. */
function sceneOutput(){
 const objects:Draw[]=[];
 const make=(x=0,y=0,k='',i:number|string=0)=>{
  const state:Draw={name:'',x,y,scaleX:1,scaleY:1,rotation:0,depth:0,text:'',color:'',visible:true,alpha:1,
   originX:0,originY:0,fontSize:0,texture:{key:k},frame:{name:i,sourceIndex:0}};
  objects.push(state);
  const handlers:Record<string,(...args:any[])=>void>={
   setFrame:(f)=>{state.frame.name=f;},setTexture:(key,f)=>{state.texture.key=key;state.frame.name=f;},
   setName:n=>{state.name=n;},setPosition:(x,y)=>{state.x=x;state.y=y;},setDepth:d=>{state.depth=d;},
   setOrigin:(x,y=x)=>{state.originX=x;state.originY=y;},setScale:(x,y=x)=>{state.scaleX=x;state.scaleY=y;},
   setRotation:r=>{state.rotation=r;},setAlpha:a=>{state.alpha=a;},setVisible:v=>{state.visible=v;},
   setText:s=>{state.text=String(s);},setColor:c=>{state.color=c;},setFontSize:s=>{state.fontSize=Number(s);},
  };
  const p=new Proxy(state,{has:(s,n)=>n==='setColor'||n in s,get(s,n){
   if(n==='displayWidth')return s.text.length*s.fontSize*.62*s.scaleX;
   if(n==='displayHeight')return s.fontSize*1.23*s.scaleY;
   if(n==='width')return s.text.length*s.fontSize*.62;
   if(n==='height')return s.fontSize*1.23;
   if(n in s)return Reflect.get(s,n);
   return(...args:unknown[])=>{handlers[String(n)]?.(...args);return p;};
  }});
  return p;
 };
 const scene={add:{graphics:()=>make(),text:()=>make(),sprite:make,ellipse:()=>make(),image:make},game:{renderer:{type:1}},registry:new Map(),
  textures:{exists:()=>false},sys:{settings:{key:'Dungeon'}},cameras:{main:{zoom:1,worldView:{left:0,top:0,right:1280,bottom:720}}}} as unknown as Phaser.Scene;
 const pool=new ImpactVfxPool(scene),pen=scene.add.graphics();
 const draws=()=>objects.filter(n=>n.name==='impact:damage-number'&&n.visible);
 const step=(dt:number,show=true)=>pool.updateAndRender(dt,pen,pen,false,true,show);
 cleanup.push(()=>pool.destroy());
 return {objects,scene,pool,draws,step};
}
function match(guardian=false,positions=[594]){
 const campaign=Campaign.newGame('swordsman','standard',null);
 if(guardian){campaign.switchProfession('guardian');campaign.state.level=30;campaign.currentBook().points=60;
  expect(campaign.learnProfessionSkill('guardian_adv_1')).toBe(true);expect(campaign.bindProfessionSkill('guardian_adv_1',0)).toBe(true);}
 const sim=new CombatSystem({player:campaign.getLoadout(),difficulty:'standard',seed:21,width:1600,spawn:{x:500,y:445},enemies:
  positions.map((x,i)=>({id:'foe'+i,x,y:445,pack:0,authoredMoves:true,definition:{...content.enemies.ashbone,speed:0,block:0,hp:30000,poise:5000,moves:[]}}))});
 const keys=new InputController(new EventTarget() as Window);
 cleanup.push(()=>{keys.dispose();sim.dispose();});
 return {sim,keys};
}
/** Use the actual light input until the sim emits its first outgoing contact, then sync
 * the foe at the same render instant as DungeonScene and let the renderer consume it. */
function normal(){
 const r=sceneOutput(),{sim,keys}=match();
 const foe=new ActorView(r.scene,sim.snapshot.enemies[0]);
 keys.setKey('KeyJ',true);keys.setKey('KeyJ',false);
 for(let tick=0;tick<60;tick++){
  sim.update(1/60,keys.sample());const batch=sim.drainEvents(),snap=sim.snapshot,hit=batch.find(e=>e.type==='hit'&&e.actorId==='player');
  foe.sync(snap.enemies[0],0,snap.player,undefined,undefined,batch);
  if(hit){
   const art=actorGeometry(r.scene,hit.targetId)!,sprite=r.objects.find(x=>x.name==='actor:foe0')!;
   return {...r,art,sprite,hit,paint:(data:Partial<CombatEvent>={})=>r.pool.consume({...hit,...data},false,true,true)};
  }
 }
 throw Error('no outgoing normal contact on the real input timeline');
}
it('real light input → rendered enemy pose → bottom of the muted number is 18px above the crown, then parabolically drifts out and fades',()=>{
 const r=normal();r.paint();
 expect(r.draws()).toHaveLength(1);
 const text=r.draws()[0],bodyPx=r.art.bodyHeight!/r.art.scale*r.sprite.scaleY;
 const crownX=r.sprite.x+Math.sin(r.sprite.rotation)*bodyPx,crownY=r.sprite.y-Math.cos(r.sprite.rotation)*bodyPx;
 expect(text.text).toBe(String(r.hit.amount));expect(text.fontSize).toBe(17.5);expect(text.alpha).toBe(.85);
 expect(text.color).toBe('#d7d2c7');expect(text.depth).toBe(2150);expect(text.originY).toBe(1);
 expect(text.x).toBeCloseTo(crownX,5);expect(text.y).toBeCloseTo(crownY-18,5);
 expect(text.y).not.toBeCloseTo((r.hit.y??0)-(r.hit.z??0),1);
 const start={x:text.x,y:text.y};r.step(.05);const mid=text.y;r.step(.05);
 expect(Math.sign(text.x-start.x)).toBe(r.hit.dir);expect(mid).toBeLessThan(start.y);
 expect(text.y-2*mid+start.y).toBeCloseTo(2*105*.05**2,6);
 for(let i=0;i<8;i++)r.step(.05);
 expect(text.alpha).toBeLessThan(.85);expect(text.y).toBeLessThan(start.y);
 for(let i=0;i<3;i++)r.step(.05);
 expect(r.draws()).toHaveLength(0);
 r.paint({dir:-1});const mirrored=r.draws()[0].x;r.step(.05);expect(r.draws()[0].x).toBeLessThan(mirrored);
});
it('80ms is inclusive for repeat stacking; later totals may merge on their base row; no orphan, zero or numbers-disabled hits',()=>{
 const r=normal(),{time,amount}=r.hit;r.paint();const base=r.draws()[0].y;
 r.step(.04);r.step(.04);r.paint({time:time+.08});
 expect(r.draws()).toHaveLength(1);expect(r.draws()[0].text).toBe(String(amount!*2));
 expect(base-r.draws()[0].y).toBeGreaterThanOrEqual(30);
 r.step(.04);r.step(.05);r.paint({time:time+.17});
 expect(r.draws()).toHaveLength(1);expect(r.draws()[0].text).toBe(String(amount!*3));expect(r.draws()[0].y).toBeCloseTo(base);
 r.step(.01,false);r.paint({amount:0});r.paint({targetId:'not-rendered'});
 r.pool.consume(r.hit,true,false,false);
 expect(r.draws()).toHaveLength(0);
});
it('ordinary followups cannot erase a critical/counter/break/execution; simultaneous contacts fit distinct draw rows',()=>{
 const r=normal(),{id,time}=r.hit;r.paint();
 for(const [n,data,caption,color] of [[1,{crit:true},'✦41!','#ffdf83'],[2,{counterHit:true},'41!','#ffb57e'],
  [3,{earnedBreak:true},'41!','#ffad73'],[4,{},'41!','#ffdec0']] as const){
  r.paint({id:id+n,time:time+n*.001,data,amount:41,...(n===4?{moveId:'boss_execute'}:{})});
  const label=r.draws().find(o=>o.color===color)!;
  expect(label.text).toBe(caption);expect(label.alpha).toBe(1);expect(label.fontSize).toBeGreaterThan(25);
  expect(label.scaleX).toBeGreaterThan(1.4);expect(label.y).toBeLessThanOrEqual(r.art.head!.y-18);
 }
 expect(r.draws()).toHaveLength(5);expect(new Set(r.draws().map(d=>d.y)).size).toBeGreaterThanOrEqual(3);
 const critical=r.draws().find(n=>n.color==='#ffdf83')!;r.step(.05);r.paint({time:time+.055});
 expect(r.draws()).toHaveLength(5);expect(critical.text).toBe('✦41!');expect(critical.scaleX).toBeLessThan(1.48);
 const high=normal();high.paint({data:{blocked:true},amount:9});expect(high.draws()[0].text).toBe('格挡 9');
});
it('a real caught frontal swing flags the earned shield reversal; an unanswered hold does not',()=>{
 for(const caught of [true,false]){
  const {sim,keys}=match(true),hits:CombatEvent[]=[];
  const tick=(count:number)=>{for(let i=0;i<count;i++){sim.update(1/60,keys.sample());hits.push(...sim.drainEvents());}};
  keys.setKey('KeyU',true);tick(7);
  if(caught)expect(sim.hit(sim.player,{attacker:sim.enemies[0],move:'swing',amount:18,poise:1,dir:-1,element:'physical',parryable:true})).toBe(false);
  else keys.setKey('KeyU',false);
  tick(100);const paid=hits.filter(h=>h.type==='hit'&&h.moveId==='guardian_adv_1');
  expect(paid.length).toBeGreaterThan(0);
  expect(paid.every(h=>!!h.data?.riposte===caught)).toBe(true);
 }
});
it('a launched body reaching the top strip never gets its number or shoulder callout clamped down onto the airborne target',()=>{
 const r=sceneOutput(),{sim,keys}=match(),foe=new ActorView(r.scene,sim.snapshot.enemies[0]);
 const swing={attacker:sim.player,move:'sky_break',amount:20,poise:20,dir:1 as const,element:'sword' as const,launch:1050};
 expect(sim.hit(sim.enemies[0],swing)).toBe(true);
 let highest=Infinity;
 for(let i=0;i<54;i++){
  sim.update(1/60,keys.sample());const a=sim.snapshot.enemies[0],batch=sim.drainEvents();foe.sync(a,0,sim.snapshot.player,undefined,undefined,batch);
  const head=actorGeometry(r.scene,a.uid)!.head!;highest=Math.min(head.y,highest);
  if(head.y>=110)continue;
  expect(sim.hit(sim.enemies[0],{...swing,move:'air_2',amount:11,launch:undefined})).toBe(true);
  const hit=sim.drainEvents().find(e=>e.type==='hit'&&e.targetId===a.uid)!;
  r.pool.consume(hit,false,true,true);
  r.pool.consume({...hit,type:'message',kind:'poise-break'},false,true,true);
  const caption=r.objects.find(o=>o.visible&&o.text==='破势!')!;
  expect(r.draws()[0].y).toBeLessThanOrEqual(head.y-18);
  expect(caption.y+caption.fontSize*caption.scaleY/2).toBeLessThan(head.y-18);
  r.step(.05);expect(caption.y+caption.fontSize*caption.scaleY/2).toBeLessThan(head.y-18);
  return;
 }
 throw Error('launch did not reach HUD strip, minimum rendered crown y='+highest);
});
it('the live WebGL font cache actually contains the glyphs for break, interception and both executions; no cell spills out of its atlas',()=>{
 type Glyph={x:number;y:number;width:number;height:number};
 let glyphs:Record<number,Glyph>|undefined,atlas:{width:number;height:number}|undefined;
 const pen={strokeText:vi.fn(),fillText:vi.fn(),measureText:()=>({width:38})};
 const labels:{font:string;kind:string}[]=[];
 const scene={game:{renderer:{type:2}},cache:{bitmapFont:{exists:()=>false,add:(_k:string,p:{data:{chars:Record<number,Glyph>}})=>{glyphs=p.data.chars;}}},
  textures:{exists:()=>false,createCanvas:(_k:string,width:number,height:number)=>{atlas={width,height};return{getContext:()=>pen,refresh(){},setFilter(){}};}},
  add:{bitmapText:(_x:number,_y:number,font:string)=>{labels.push({font,kind:'bitmap'});return {setTint(){return this;}};},
   text:()=>{throw Error('production WEBGL font unexpectedly fell back to system text');}}} as unknown as Phaser.Scene;
 impactLabelFactory(scene)(17.5,0xd7d2c7);
 expect(labels).toEqual([{font:'impact:numerals-and-calls',kind:'bitmap'}]);
 for(const ch of '✦0123456789!格挡破势精准格挡破隙袭背碎冰烈焚冻僵感电截锋处决压轴处决星锁破誓'){
  const g=glyphs?.[ch.charCodeAt(0)];expect(g,ch).toBeDefined();
  expect(g!.width*g!.height).toBeGreaterThan(0);
  expect(g!.x+g!.width).toBeLessThanOrEqual(atlas!.width);expect(g!.y+g!.height).toBeLessThanOrEqual(atlas!.height);
 }
});

it('three actual targets in one 60 Hz contact step retain separate totals and nonoverlapping text envelopes',()=>{
 const r=sceneOutput(),{sim}=match(false,[588,595,602]);
 for(const foe of sim.snapshot.enemies)new ActorView(r.scene,foe);
 for(const [i,foe] of sim.enemies.entries()){
  expect(sim.hit(foe,{attacker:sim.player,move:'ground_1',amount:18+i*7,poise:1,dir:1,element:'sword'})).toBe(true);
 }
 const batch=sim.drainEvents().filter(e=>e.type==='hit');
 expect(batch).toHaveLength(3);expect(new Set(batch.map(e=>e.time)).size).toBe(1);
 for(const hit of batch)r.pool.consume(hit,false,true,true);
 const all=r.draws();expect(all).toHaveLength(3);
 for(let i=0;i<all.length;i++){
  expect(all[i].text).toBe(String(batch[i].amount));expect(all[i].y).toBeLessThanOrEqual(actorGeometry(r.scene,batch[i].targetId)!.head!.y-18);
  for(let j=0;j<i;j++)expect(Math.abs(all[i].y-all[j].y)).toBeGreaterThanOrEqual(30);
 }
});
it('a freshly painted weapon edge redirects the label from its true -18 anchor, not the hit or the weapon; once clear its lane stays stable',()=>{
 const r=normal();r.paint();
 const number=r.draws()[0],x=number.x,y=number.y;expect(y).toBeCloseTo(r.art.head!.y-18);
 // A curve rising across the numeral. No collision or pose is inserted in the game.
 // Only the real per-frame draw geometry is submitted through the typography port.
 r.pool.weaponInk.record([{x:x-22,y:y+6},{x:x+2,y:y-10},{x:x+19,y:y-34}],9);
 r.step(0);const displaced=number.x-x;
 expect(Math.abs(displaced)).toBeGreaterThan(15);expect(number.y).toBeCloseTo(y);
 expect(number.alpha).toBe(.85);expect(number.text).toBe(String(r.hit.amount));
 expect(r.pool.weaponInk.crosses(number.x,number.y,number.text.length*number.fontSize*.62*number.scaleX/2,number.fontSize*1.23*number.scaleY)).toBe(false);
 r.step(0);expect(number.x-x).toBeCloseTo(displaced);
 r.pool.weaponInk.reset();r.step(0);expect(number.x-x).toBeCloseTo(displaced);
 const other=normal();other.paint({data:{crit:true},amount:99});const c=other.draws()[0];
 other.pool.weaponInk.record([{x:c.x+200,y:c.y+40},{x:c.x+250,y:c.y-120}],18);const unchanged=c.x;other.step(0);
 expect(c.x).toBe(unchanged);expect(c.text).toBe('✦99!');expect(c.alpha).toBe(1);
});
