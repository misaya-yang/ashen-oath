import {readFileSync} from 'node:fs';
import {expect,it,vi} from 'vitest';
import type Phaser from 'phaser';
import {Campaign} from '../../src/domain/Campaign';
import {ActorView,actorGeometry} from '../../src/game/animation/ActorView';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {content} from '../../src/data/content';
import {PROFESSIONS} from '../../src/data/professions';
import {chosenBoons} from '../../src/data/vaultBoons';
import {SAVE_KEY} from '../../src/save/storage';
import {ExpeditionLens} from '../../src/game/rendering/expeditionLens';
import {EMPTY_INPUT,type ActorViewState,type CombatEvent,type InputFrame,type ClassId,type ProfessionId} from '../../src/shared/types';

vi.mock('phaser',()=>({default:{TintModes:{MULTIPLY:0,FILL:1},BlendModes:{NORMAL:0,ADD:1}}}));
vi.mock('../../src/game/animation/swordTrimRaster',()=>({bindSwordTrimRaster:()=>{}}));

/** Capture the live scene's final draw requests, not bits on the movement model. */
function renderer(effects=true){
 const registry=new Map([['ash:inCombat',false],['ash:combatEffects',effects]]);
 const observed:ReturnType<typeof object>[]=[];
 function object(x=0,y=0,key='',frame:string|number=0){return {x,y,depth:0,originX:.5,originY:.5,scaleX:1,scaleY:1,alpha:1,rotation:0,
   flipX:false,visible:true,dead:false,name:'',tint:0,texture:{key},frame:{name:frame,sourceIndex:0},marks:[] as number[][]};}
 function node(x=0,y=0,key='',frame:string|number=0){
  const o=object(x,y,key,frame),p=new Proxy(o,{get:(t,k)=>{
   if(k in t)return Reflect.get(t,k);
   return (...v:(number|string|boolean)[])=>{
    switch(k){
     case 'setName':o.name=String(v[0]);break;case 'setTexture':o.texture.key=String(v[0]);o.frame.name=v[1] as string|number;break;
     case 'setFrame':o.frame.name=v[0] as string|number;break;case 'setTint':o.tint=Number(v[0]);break;
     case 'setOrigin':o.originX=Number(v[0]);o.originY=Number(v[1]??v[0]);break;
     case 'setPosition':o.x=Number(v[0]);o.y=Number(v[1]);break;
     case 'setScale':o.scaleX=Number(v[0]);o.scaleY=Number(v[1]??v[0]);break;
     case 'setRotation':o.rotation=Number(v[0]);break;case 'setFlipX':o.flipX=!!v[0];break;
     case 'setDepth':o.depth=Number(v[0]);break;case 'setAlpha':o.alpha=Number(v[0]);break;
     case 'setVisible':o.visible=!!v[0];if(o.visible&&o.name.startsWith('impact:afterimage:'))o.marks.push([o.x,o.y]);break;
     case 'destroy':o.dead=true;o.visible=false;break;
    }return p;
   };
  }});observed.push(o);return p;
 }
 const scene={game:{renderer:null},textures:{exists:()=>false},sys:{settings:{key:'Dungeon'}},registry,
  add:{sprite:node,image:node,ellipse:node,rectangle:node,graphics:node,text:node}} as unknown as Phaser.Scene;
 return {scene,registry,observed,ghosts:(id='player')=>observed.filter(n=>n.name.startsWith('impact:afterimage:'+id+':'))};
}
function sim(classId:'swordsman'|'mage'='swordsman',x=400){
 return new CombatSystem({player:Campaign.create(classId,'standard',null).getLoadout(),enemies:[],width:1500,spawn:{x,y:445},difficulty:'standard'});
}
const tick=(game:CombatSystem,partial:Partial<InputFrame>={})=>{game.update(1/60,{...EMPTY_INPUT,...partial});return game.drainEvents();};
function paint(view:ActorView,a:ActorViewState,events:CombatEvent[]=[]){
 if(events.length)view.sync(a,0,undefined,0,undefined,events);
 view.sync(a,1/60);
}
it('real roll, round-two reuse, sprint after walking, wall-stop, frozen input and a toggle never mint a phantom body',()=>{
 const g=sim(),r=renderer(),v=new ActorView(r.scene,g.player);
 const pool=r.ghosts(),count=r.observed.length,samples=()=>pool.flatMap(n=>n.marks);
 const go=(p:Partial<InputFrame>={})=>{const e=tick(g,p);paint(v,g.player,e);};
 try{
  expect(pool).toHaveLength(4);
  for(let i=0;i<12;i++)go({x:1});expect(samples()).toHaveLength(0);expect(g.player.sprinting).toBe(false);
  const x=g.player.x;
  for(let i=0;i<48;i++)go(i===0?{dodge:true,x:1}:{});
  const first=samples().sort((a,b)=>a[0]-b[0]);
  expect(first.length).toBeGreaterThanOrEqual(2);expect(first.length).toBeLessThanOrEqual(4);
  first.forEach((p,i)=>{expect(p[0]).toBeCloseTo(x+i*23,5);expect(p[1]).toBe(445);});
  expect(pool.every(n=>!n.visible&&n.depth<747&&n.tint!==0xffffff)).toBe(true);
  expect(g.player.stamina).toBeLessThanOrEqual(g.player.maxStamina);
  for(let i=0;i<50;i++)go(i===0?{dodge:true,x:-1}:{});
  expect(samples()).toHaveLength(first.length*2);expect(r.ghosts()).toEqual(pool);
  let sawSprint=false;for(let i=0;i<20;i++){go({x:1,running:true});sawSprint||=!!g.player.sprinting;}
  expect(sawSprint).toBe(true);expect(samples().length).toBeGreaterThan(first.length*2);
  r.registry.set('ash:combatEffects',false);const prev=samples().length;
  for(let i=0;i<12;i++)go({x:1,running:true});expect(samples()).toHaveLength(prev);expect(pool.every(n=>!n.visible)).toBe(true);
  expect(r.observed).toHaveLength(count);
 }finally{v.destroy();g.dispose();}
 expect(pool.every(n=>n.dead)).toBe(true);
 const blocked=sim('swordsman',38),same=renderer(),u=new ActorView(same.scene,blocked.player);
 try{for(let i=0;i<40;i++)paint(u,blocked.player,tick(blocked,i===0?{x:-1,dodge:true}:{x:-1,running:true}));
  expect(blocked.player.x).toBe(38);expect(same.ghosts().flatMap(n=>n.marks)).toEqual([]);
 }finally{u.destroy();blocked.dispose();}
});
it('blink crosses a single teleport tick: four different grounded silhouettes, linearly fading for 120ms, never actual collider duplicates',()=>{
 const g=sim('mage'),r=renderer(),v=new ActorView(r.scene,g.player);
 try{
  let picked:ReturnType<typeof r.ghosts>[number]|undefined,placed:CombatEvent|undefined;
  for(let j=0;j<18;j++){const e=tick(g,j===0?{dodge:true,x:-1}:{});paint(v,g.player,e);const blink=e.find(a=>a.phase==='blink');
   if(blink){placed=blink;picked=r.ghosts().at(-1);break;}}
  expect(placed).toBeDefined();expect(placed!.targetX).toBe(g.player.x);
  const sample=r.ghosts().flatMap(n=>n.marks).sort((a,b)=>b[0]-a[0]);expect(sample.length).toBe(4);
  const xs=sample.map(p=>p[0]),span=placed!.x!-placed!.targetX!;
  xs.forEach((x,i)=>{expect(Math.abs(x-(placed!.x!-span*i/4))).toBeLessThan(1);});expect(picked!.visible).toBe(true);
  const a0=picked!.alpha;
  for(let j=0;j<4;j++)v.sync(g.player,.015);
  expect(picked!.alpha).toBeCloseTo(a0/2,8);expect(g.player.x).toBe(placed!.targetX);
  for(let j=0;j<4;j++)v.sync(g.player,.015);
  expect(r.ghosts().every(n=>!n.visible)).toBe(true);
 }finally{v.destroy();g.dispose();}
});
it('actual jump and earned airborne grave dive squeeze about the foot for exactly 80ms, never alter authored hand, floor, payment or enemy damage',()=>{
 const raw=readFileSync(new URL('../v2/fixtures/real-learned-kiln-replay.raw.json',import.meta.url),'utf8');
 const c=new Campaign(JSON.parse(raw),null);expect(c.learn('grave_dive')).toBe(true);expect(c.equipSkill('grave_dive',2)).toBe(true);
 const g=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),width:c.currentRoom()!.width||1280,
  difficulty:c.state.difficulty,seed:c.state.runCounter+17,spawn:{x:176,y:445}});g.restore(c.checkpoint()!);
 const r=renderer(),off=renderer(),v=new ActorView(r.scene,g.player),control=new ActorView(off.scene,g.player);let jump=0,land=0,paid=0;
 const dt=.016;
 try{for(let i=0;i<210;i++){
  const events=tick(g,i===104?{jump:true}:i===134?{skill:2}:{});
  if(events.some(e=>e.moveId==='grave_dive'&&e.phase==='start'))paid++;
  const mark=events.find(e=>e.actorId==='player'&&(e.moveId==='jump'&&e.type==='action'||e.type==='land'&&g.player.action?.landsFromAir));
  if(!mark)continue;
  const rising=mark.moveId==='jump';if(rising)jump++;else land++;
  const a=g.player;const snap=JSON.stringify(g.checkpoint());
  control.sync(a,0);v.sync(a,0,undefined,0,undefined,[mark]);
  const ratios=()=>[v.sprite.scaleX/control.sprite.scaleX,v.sprite.scaleY/control.sprite.scaleY];
  const [x,y]=rising?[.88,1.14]:[1.16,.86];
  expect(ratios()[0]).toBeCloseTo(x,9);expect(ratios()[1]).toBeCloseTo(y,9);
  expect([v.sprite.x,v.sprite.y]).toEqual([control.sprite.x,control.sprite.y]);
  for(let j=0;j<6;j++){
    v.sync(a,dt);control.sync(a,dt);
    if(j===0){expect(ratios()[0]).toBeCloseTo(x,9);v.sync(a,0,undefined,0,undefined,[mark]);}
    if(j===3){expect((ratios()[0]-1)*(x-1)).toBeLessThan(0);}
    const g1=actorGeometry(r.scene,a.uid)!,g2=actorGeometry(off.scene,a.uid)!;
    expect([g1.hand,g1.tip,g1.footX,g1.footY]).toEqual([g2.hand,g2.tip,g2.footX,g2.footY]);
  }
  expect(ratios()).toEqual([1,1]);expect(JSON.stringify(g.checkpoint())).toBe(snap);
 }}finally{control.destroy();v.destroy();g.dispose();}
 expect([jump,land,paid]).toEqual([1,1,1]);
});
it('a real committed charge leaves boss-coloured impressions; the same charge by a standard enemy and stationary windup leave none',()=>{
 const base=content.enemies.icecharger,charge=base.moves.find(m=>m.kind==='charge')!;
 const run=(chief:boolean)=>{
   const definition={...base,boss:chief,speed:0,moves:[charge]},g=new CombatSystem({player:Campaign.create('mage','standard',null).getLoadout(),
    enemies:[{id:'opponent',definition,x:610,y:445,pack:0,authoredMoves:true}],width:1400,spawn:{x:400,y:445},difficulty:'standard',seed:112});
   const r=renderer(),a=g.enemies[0],view=new ActorView(r.scene,a);let committed=false;
   try{for(let i=0;i<260;i++){
     const events=tick(g);if(!committed&&r.ghosts('opponent').some(n=>n.visible))expect(a.action?.kind).toBe('charge');
     paint(view,a,events);if(a.action?.kind==='charge'&&a.action.phase==='active')committed=true;
     if(committed&&a.action?.phase==='recovery')break;
   }
   expect(committed,JSON.stringify({chief,charge:charge?.id,range:charge?.range,actor:a.definitionId,pose:a.pose,xy:[a.x,a.y],ai:a.aiState})).toBe(true);return r.ghosts('opponent').flatMap(n=>n.marks);
   }finally{view.destroy();g.dispose();}
 };
 expect(run(false)).toEqual([]);const track=run(true);
 expect(track.length).toBeGreaterThanOrEqual(2);expect(track.length).toBeLessThanOrEqual(4);
 expect(new Set(track.map(([x])=>Math.round(x))).size).toBe(track.length);
});

it('seven playable loadouts: visible class ink between start and actual clamped stop, projected through both edges of the live bounded camera, with no opposite-wall phantom',()=>{
 const classes:readonly (ClassId|ProfessionId)[]=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'];
 const all=new Map<string,number>();
 for(const id of classes){
  const role=id==='swordsman'||id==='mage'?undefined:id;
  const base=role?PROFESSIONS[role].baseClass:id as ClassId;
  const c=Campaign.newGame(base,'standard',null);if(role)expect(c.switchProfession(role)).toBe(true);
  for(const sign of [1,-1] as const){
   const start=sign===1?1315:185,g=new CombatSystem({player:c.getLoadout(true),enemies:[],width:1500,spawn:{x:start,y:445},difficulty:'standard'});
   const r=renderer(),v=new ActorView(r.scene,g.player),lens=new ExpeditionLens();
   try{
    expect(g.player.profession).toBe(role);
    const colors=new Set<number>();let peak=0;
    for(let i=0;i<30;i++){paint(v,g.player,tick(g,i===0?{dodge:true,x:sign}:{}));
     const player=g.player,cam=lens.sample(1500,player,[],1/60);
     const live=r.ghosts().filter(m=>m.visible);peak=Math.max(peak,live.length);
     for(const n of live){colors.add(n.tint);expect(n.x).toBeGreaterThanOrEqual(Math.min(player.x,start)-1);
      expect(n.x).toBeLessThanOrEqual(Math.max(player.x,start)+1);
      const screenX=640+(n.x-cam.x-640)*cam.zoom,screenY=360+(n.y-cam.y-360)*cam.zoom;
      expect(screenX).toBeGreaterThanOrEqual(0);expect(screenX).toBeLessThanOrEqual(1280);
      expect(screenY).toBeGreaterThan(0);expect(screenY).toBeLessThan(720);}
    }
    expect(peak,`${id} ${sign}`).toBeGreaterThanOrEqual(2);expect(peak).toBeLessThanOrEqual(4);
    expect(colors.size).toBe(1);const color=[...colors][0];if(all.has(id))expect(color).toBe(all.get(id));else all.set(id,color);
   }finally{v.destroy();g.dispose();}
  }
 }
 expect(new Set(all.values()).size).toBe(classes.length);
});
it('pausing a live room removes old anchors immediately; resuming, weak flashing, and a fresh scene for a checkpoint never bridge a paused gap',()=>{
 const g=sim('swordsman'),r=renderer(),v=new ActorView(r.scene,g.player),pool=r.ghosts();
 try{
  for(let i=0;i<8;i++)paint(v,g.player,tick(g,i===0?{x:1,dodge:true}:{}));
  expect(pool.some(s=>s.visible)).toBe(true);
  v.suspendMotion();expect(pool.every(s=>!s.visible)).toBe(true);
  const count=pool.flatMap(s=>s.marks).length,saved=JSON.stringify(g.checkpoint());
  for(let i=0;i<120;i++)v.sync(g.player,0);
  expect(pool.flatMap(s=>s.marks)).toHaveLength(count);
  expect(JSON.stringify(g.checkpoint())).toBe(saved);
  const x0=g.player.x;for(let i=0;i<16;i++)paint(v,g.player,tick(g));
  for(const n of pool)if(n.visible)expect(n.x).toBeGreaterThanOrEqual(x0-.001);
  r.registry.set('ash:reducedFlash',true);let max=0;
  for(let i=0;i<35;i++){paint(v,g.player,tick(g,{x:1,running:true}));max=Math.max(max,pool.filter(n=>n.visible).length);}
  expect(max).toBeGreaterThan(0);expect(max).toBeLessThanOrEqual(2);
 }finally{v.destroy();g.dispose();}
 expect(pool.every(n=>n.dead&&!n.visible)).toBe(true);
 const next=sim('swordsman',1180),fresh=new ActorView(r.scene,next.player);
 try{const copy=r.ghosts().filter(n=>!n.dead);
  expect(copy).toHaveLength(4);for(let i=0;i<4;i++)paint(fresh,next.player,tick(next));
  expect(copy.every(n=>n.marks.length===0&&!n.visible)).toBe(true);
 }finally{fresh.destroy();next.dispose();}
});
it('identical real sprint input gives the same historical marker spacing at 30, 60 and 120 display Hz, independent of the fixed sim clock',()=>{
 const route=(hz:30|60|120)=>{
  const g=sim(),r=renderer(),v=new ActorView(r.scene,g.player);
  try{const total=32;
   for(let i=0;i<total;i++){
    const before=g.player.x;tick(g,{running:true,x:1});
    if(hz===120){v.sync(g.player,1/120,undefined,0,undefined,undefined,{x:(before+g.player.x)/2,y:g.player.y,z:0});v.sync(g.player,1/120);}
    else if(hz===60||i%2===1)v.sync(g.player,1/hz);
   }
   return r.ghosts().flatMap(n=>n.marks.map(p=>Math.round(p[0]*1000)/1000)).sort((a,b)=>a-b);
  }finally{v.destroy();g.dispose();}
 };
 const reference=route(60);expect(reference.length).toBeGreaterThan(8);
 expect(route(30)).toEqual(reference);expect(route(120)).toEqual(reference);
});

it.each([['rootwarden','root_lunge'],['marshal','frontier_night07-march']])('a saved campaign %s: an actual chapter oath / marshal charge paints in its own colour without changing the scene save', (fixture,move)=>{
 const blob=readFileSync(new URL('../../design/playtest/v6/M3/'+fixture+'-earned.json',import.meta.url),'utf8');
 const memory=new Map([[SAVE_KEY,blob]]),c=Campaign.load({getItem:k=>memory.get(k)??null,setItem:(k,v)=>{memory.set(k,v);}})!;
 const run=c.state.run!,b=c.roomBattle()!,room=c.currentRoom()!;
 const g=new CombatSystem({roomTactic:c.currentRoomTactic(),autoExecute:c.state.settings.autoExecute,player:c.getLoadout(),
  boons:chosenBoons(run),enemies:b.enemies,width:room.width??1280,difficulty:run.difficulty??c.state.difficulty,
  spawn:{x:176,y:445},waves:room.waves,seed:c.state.runCounter+17,wavePacks:b.wavePacks,announceOpeningPack:b.announceOpeningPack});
 g.restore(c.checkpoint()!);
 const a=g.enemies.find(e=>e.boss)!,r=renderer(),v=new ActorView(r.scene,a),pool=r.ghosts(a.uid);
 let started=false,finished=false,points:number[][]=[];const colors=new Set<number>();
 try{for(let i=0;i<500;i++){
   const e=tick(g);
   if(a.action?.id===move&&!started){expect(pool.flatMap(n=>n.marks)).toHaveLength(0);started=true;}
   if(started&&a.action?.id!==move){finished=true;break;}
   paint(v,a,e);
   if(started)for(const n of pool)if(n.visible)colors.add(n.tint);
  }
  expect([started,finished]).toEqual([true,true]);points=pool.flatMap(n=>n.marks);
  expect(points.length).toBeGreaterThanOrEqual(2);expect(points.length).toBeLessThanOrEqual(4);
  expect(new Set(points.map(n=>Math.round(n[0]))).size).toBe(points.length);
  expect([...colors]).toEqual([Number.parseInt(a.color.slice(1),16)]);
  expect(memory.get(SAVE_KEY)).toBe(blob);
 }finally{v.destroy();g.dispose();}
});
