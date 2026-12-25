import type Phaser from 'phaser';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {expect,it,vi} from 'vitest';
import {SAVE_KEY} from '../../src/save/storage';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {ActorView,actorGeometry} from '../../src/game/animation/ActorView';
import {WeaponSmear} from '../../src/game/vfx/weaponSmear';

vi.mock('phaser',()=>({default:{TintModes:{MULTIPLY:0,FILL:1},BlendModes:{NORMAL:0,ADD:1},WEBGL:2,
 Renderer:{WebGL:{RenderNodes:{BatchHandlerQuadSingle:class{},RenderNode:class{}}}}}}));
const raw=readFileSync(new URL('../v2/fixtures/first-rootcourt-path-entry.raw.json',import.meta.url),'utf8');
const fixture='c0809b826d9757da69ec00bc551e00dd2c3d1a855f1368a44c33b027aa9f5e26';
function paintReceipts(){
 const marks:number[][]=[];
 const entity=(x=0,y=0,texture='',id=0)=>{
  const e={x,y,texture:{key:texture},frame:{name:id,sourceIndex:0},originX:.5,originY:.5,scaleX:1,scaleY:1,rotation:0,alpha:1,flipX:false,visible:true};
  const p=new Proxy(e,{get(o,k){
   if(k in o)return Reflect.get(o,k);
   return (...v:(string|number|boolean)[])=>{
    if(k==='setTexture'){o.texture.key=String(v[0]);o.frame.name=Number(v[1]??0);}
    else if(k==='setFrame')o.frame.name=Number(v[0]);
    else if(k==='setPosition') {o.x=Number(v[0]);o.y=Number(v[1]);}
    else if(k==='setOrigin'){o.originX=Number(v[0]);o.originY=Number(v[1]??v[0]);}
    else if(k==='setScale'){o.scaleX=Number(v[0]);o.scaleY=Number(v[1]??v[0]);}
    else if(k==='setRotation')o.rotation=Number(v[0]);
    else if(k==='setFlipX')o.flipX=!!v[0];
    else if(k==='setAlpha')o.alpha=Number(v[0]);
    else if(k==='setVisible')o.visible=!!v[0];
    return p;
   };
  }});return p;
 };
 const pen=new Proxy({},{get:(_,k)=>(...v:number[])=>{if(k==='lineBetween')marks.push(v);return pen;}}) as unknown as Phaser.GameObjects.Graphics;
 const scene={add:{sprite:entity,image:entity,ellipse:entity,rectangle:entity,graphics:entity},textures:{exists:()=>false},
  game:{renderer:null},registry:new Map(),sys:{settings:{key:'Dungeon'},game:{renderer:{type:1}}},cameras:{main:{zoom:1}}} as unknown as Phaser.Scene;
 return{marks,pen,scene};
}
function trial(paint:boolean){
 const mem=new Map([[SAVE_KEY,raw]]),c=Campaign.load({getItem:k=>mem.get(k)??null,setItem:(k,v)=>{mem.set(k,v);}})!;
 const sim=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),width:c.currentRoom()?.width||1280,difficulty:c.state.difficulty,seed:c.state.runCounter+17,spawn:{x:176,y:445}});
 sim.restore(c.checkpoint()!);
 const k=new InputController(new EventTarget() as Window),r=paint?paintReceipts():undefined,v=r?new ActorView(r.scene,sim.player):undefined,smear=new WeaponSmear();
 const frames=[],events=[];
 try{
  for(let n=0;n<=95;n++){
   if(n===0){k.setKey('KeyD',true);k.setKey('KeyW',true);}if(n===1)k.setKey('KeyW',false);
   if(n===38){k.setKey('KeyD',false);k.setKey('MouseHeavy',true);}if(n===40)k.setKey('MouseHeavy',false);
   sim.update(1/60,k.sample());const f=sim.snapshot,b=f.player.action,ev=sim.drainEvents();events.push(...ev.map(e=>({...e,n})));
   if(r&&v){v.sync(f.player,1/60,f.player,0,undefined,ev);r.marks.length=0;smear.draw(r.pen,f.player,actorGeometry(r.scene,'player'),false);}
   frames.push({n,age:b?.elapsed,id:b?.id,phase:b?.phase,smear:b?.weaponSmear,time:f.time,stop:f.hitstop,edges:r?.marks.map(p=>[...p])??[],hp:sim.enemies.map(x=>x.hp),hero:f.player.hp});
  }
  return{frames,events,bytes:mem.get(SAVE_KEY)};
 }finally{v?.destroy();k.dispose();sim.dispose();}
}
it('a physical heavy from the old first-room checkpoint actually hits its enemy: the swept steel is held, not repainted with a new trail during hitstop',()=>{
 const p=trial(true),plain=trial(false);
 expect(p.events).toEqual(plain.events);expect(p.frames.map(({edges,...v})=>v)).toEqual(plain.frames.map(({edges,...v})=>v));
 expect(p.bytes).toBe(raw);expect(createHash('sha256').update(p.bytes!).digest('hex')).toBe(fixture);
 const hit=p.events.find(e=>e.type==='hit'&&e.moveId==='sword_heavy'&&e.targetId==='path/mob0');
 expect(hit?.amount).toBeGreaterThan(0);
 const rows=p.frames.filter(r=>r.id==='sword_heavy'),painted=rows.filter(r=>r.edges.length>0);
 const locked=rows.filter(r=>r.n>=hit!.n&&r.time===p.frames[hit!.n].time);
 expect(painted.length).toBeGreaterThan(1);
 expect(painted.every(r=>r.phase==='active'&&r.smear==='heavy')).toBe(true);
 expect(rows.filter(r=>r.phase==='recovery').every(r=>r.edges.length===0)).toBe(true);
 expect(locked.length).toBeGreaterThanOrEqual(3);
 expect(locked[0].edges.length).toBeGreaterThan(0);for(const r of locked.slice(1)){expect(r.age).toBe(locked[0].age);expect(r.edges).toEqual(locked[0].edges);}
});
