import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,expect,it,vi} from 'vitest';
import type Phaser from 'phaser';
import {content} from '../../src/data/content';
import {prologueOpeningScene} from '../../src/data/v7Narrative';
import {Campaign} from '../../src/domain/Campaign';
import {isSkillSlotUnlocked,skillUnlockProfile} from '../../src/domain/skillUnlock';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {actorBase} from '../../src/game/combat/model';
import {runtime,type UiState} from '../../src/game/Runtime';
import {ImpactVfxPool} from '../../src/game/vfx/ImpactVfxPool';
import {drawForecast} from '../../src/game/vfx/forecastInk';
import {forecasts} from '../../src/game/vfx/warningForecast';
import {EMPTY_INPUT,type CombatEvent,type CombatSnapshot,type ZoneViewState} from '../../src/shared/types';
import {AWAKENING_CUTIN_SECONDS,AwakeningCutin,awakeningCutinVars} from '../../src/ui/AwakeningCutin';
import {CombatHotbar} from '../../src/ui/CombatHotbar';

vi.mock('phaser',()=>({default:{BlendModes:{NORMAL:0,ADD:1},WEBGL:2,Renderer:{WebGL:{RenderNodes:new Proxy({},{get:()=>class {}})}}}}));

describe('V7.1 review & playtest fixes',()=>{
 it('provides a 4-beat dramatic prologue opening theater scene before ambush combat',()=>{
  const c=Campaign.newPrologueGame('swordsman','standard',null);
  const scene=prologueOpeningScene(c.state);
  expect(scene.id).toBe('prologue_opening');
  expect(scene.beats).toHaveLength(4);
  expect(scene.beats[0].speakerId).toBe('keeper');
  expect(scene.beats[1].speakerId).toBe('xiaohe');
  expect(scene.beats[3].speakerId).toBe('player');
 });

 it('progressively unlocks hotbar slots from prologue (3) -> act1 (5) -> act2+/vault/training (10) and enforces simulation slot gates',()=>{
  const pro=Campaign.newPrologueGame('swordsman','standard',null);
  expect(skillUnlockProfile(pro.state,false).stage).toBe('prologue');
  expect(isSkillSlotUnlocked('prologue',0)).toBe(true);
  expect(isSkillSlotUnlocked('prologue',2)).toBe(true);
  expect(isSkillSlotUnlocked('prologue',3)).toBe(false);
  expect(isSkillSlotUnlocked('prologue',4)).toBe(false);
  expect(isSkillSlotUnlocked('prologue',5)).toBe(false);

  const sim=new CombatSystem({
   player:pro.getLoadout(),width:1280,difficulty:'standard',skillUnlockStage:'prologue',
   spawn:{x:400,y:445},enemies:[{id:'mob',x:480,y:445,pack:0,definition:{...content.enemies.ashbone,hp:2000,moves:[],speed:0}}],
  });
  const prev=runtime.combat;
  runtime.combat=sim;
  try{
   // Pressing P (slot 3) or G (slot 4) during prologue must NOT cast locked skills.
   sim.update(1/60,{...EMPTY_INPUT,skill:3});
   sim.update(1/60,{...EMPTY_INPUT,skill:4});
   const lockedStarts=sim.drainEvents().filter(e=>e.type==='action'&&e.phase==='start');
   expect(lockedStarts).toHaveLength(0);
   // Pressing U (slot 0) casts normally.
   sim.update(1/60,{...EMPTY_INPUT,skill:0});
   expect(sim.drainEvents().some(e=>e.type==='action'&&e.phase==='start'&&e.moveId==='cinder_slash')).toBe(true);

   const view:UiState={...runtime.getSnapshot(),scene:'Dungeon',screen:'play',focused:true,campaign:pro.state,combat:sim.snapshot};
   const html=renderToStaticMarkup(createElement(CombatHotbar,{view}));
   expect(html).toContain('data-unlock-stage="prologue"');
   expect(html.match(/data-combat-slot="/g)).toHaveLength(3);
   expect(html).not.toContain('auxiliary-hotbar');
  }finally{runtime.combat=prev;sim.dispose();}

  // Completing prologue into Act 1 unlocks slots 0..4 (U/I/O/P/G); defeating Act 1 unlocks all 10.
  const story=Campaign.newGame('swordsman','standard',null);
  expect(skillUnlockProfile(story.state,false).stage).toBe('act1');
  expect(isSkillSlotUnlocked('act1',4)).toBe(true);
  expect(isSkillSlotUnlocked('act1',5)).toBe(false);
  story.state.defeated.push('rootwarden');
  expect(skillUnlockProfile(story.state,false).stage).toBe('full');
  expect(skillUnlockProfile(pro.state,true).stage).toBe('full');
 });

 it('phase-locks AwakeningCutin opacity/transform to simulation oath.age so band never renders without portrait',()=>{
  for(const age of [0,0.04,0.18,0.34,0.40]){
   const vars=awakeningCutinVars(age,false) as Record<string,string>;
   expect(Number(vars['--oath-alpha'])).toBeGreaterThan(0.1);
  }
  const midHtml=renderToStaticMarkup(createElement(AwakeningCutin,{
   oath:{id:'oath_wake',name:'烬誓觉醒',age:0.22},classId:'swordsman',path:'swordsman',reduced:false,
  }));
  expect(midHtml).toContain('data-awakening="oath_wake"');
  expect(midHtml).toContain('cutin-swordsman.webp');
  expect(midHtml).toContain('--oath-alpha:1.000');

  const goneHtml=renderToStaticMarkup(createElement(AwakeningCutin,{
   oath:{id:'oath_wake',name:'烬誓觉醒',age:AWAKENING_CUTIN_SECONDS},classId:'swordsman',path:'swordsman',reduced:false,
  }));
  expect(goneHtml).toBe('');
 });

 it('paints directional melee telegraphs as open ground fissures without closed debug rectangle wireframes',()=>{
  const p=actorBase('player',600,440),foe=actorBase('mob',690,440);
  p.team='player';p.dir=1;foe.team='enemy';foe.dir=-1;
  const zone:ZoneViewState={
   id:1,team:'enemy',kind:'tell-melee',owner:foe.uid,element:'physical',
   x:690,y:440,radius:80,depth:38,width:140,dir:-1,progress:0.5,active:false,
   color:'#ffdf8a',duration:1,life:0.5,delay:0.5,warningContact:'guard',
  };
  const snap={width:1280,time:5,player:p,enemies:[foe],zones:[zone],projectiles:[],combo:0,comboDamage:0,guardLead:0.24} as unknown as CombatSnapshot;
  const f=forecasts(snap)[0];
  const ops:string[]=[];
  const pen=new Proxy({},{get:(_,prop:string)=>(..._args:unknown[])=>{ops.push(prop);return pen;}}) as unknown as Phaser.GameObjects.Graphics;
  drawForecast(pen,f,false);
  expect(ops).not.toContain('strokeRect');
  expect(ops.filter(op=>op==='strokePath').length).toBeGreaterThan(5);
 });

 it('spawns vivid normal-attack VFX trails/shock-arcs across all melee classes and shows transparent heal callouts',()=>{
  const texts:string[]=[];
  const fakeLabel=()=>{
   const obj={text:'',visible:false,setOrigin(){return obj;},setDepth(){return obj;},setVisible(v:boolean){obj.visible=v;return obj;},setName(){return obj;},setText(t:string){obj.text=t;texts.push(t);return obj;},setFontSize(){return obj;},setPosition(){return obj;},setAlpha(){return obj;},setScale(){return obj;},setTint(){return obj;},setTintFill(){return obj;},setColor(){return obj;},setStroke(){return obj;},destroy(){}};
   return obj;
  };
  const scene={game:{renderer:{type:0}},cache:{bitmapFont:{exists:()=>false}},textures:{exists:()=>false},add:{text:fakeLabel,bitmapText:fakeLabel,image:fakeLabel,graphics:()=>({clear(){},lineStyle(){},fillStyle(){},lineBetween(){},setVisible(){},setDepth(){},destroy(){}})}} as unknown as Phaser.Scene;
  const pool=new ImpactVfxPool(scene);
  try{
   // Paladin & Assassin normal strikes now spawn lush crescent trails.
   for(const [cls,moveId] of [['paladin','paladin_normal_1'],['assassin','assassin_normal_1'],['swordsman','ground_1']] as const){
    pool.clearAll();
    const ev:CombatEvent={type:'action',id:1,time:1,actorId:'player',actorClass:cls,moveId,phase:'strike',kind:'cut',x:500,y:445,z:0,dir:1,element:'sword'};
    pool.consume(ev,true,true,true);
    expect(pool['trails'].some(t=>t.active),cls+' should spawn blade trail').toBe(true);
   }
   // Guardian & Priest normal strikes spawn bold blunt shock-arcs + rings without sword trails.
   for(const [cls,moveId] of [['guardian','guardian_normal_1'],['priest','priest_normal_1']] as const){
    pool.clearAll();
    const ev:CombatEvent={type:'action',id:2,time:1,actorId:'player',actorClass:cls,moveId,phase:'strike',kind:'bash',x:500,y:445,z:0,dir:1,element:'physical'};
    pool.consume(ev,true,true,true);
    expect(pool['rings'].some(r=>r.active),cls+' should spawn impact shock ring').toBe(true);
    expect(pool['sparks'].some(s=>s.active),cls+' should spawn impact sparks').toBe(true);
   }
   // Heal events emit clear green floating callouts with source label.
   pool.consume({type:'heal',id:3,time:1,actorId:'player',moveId:'leech',amount:18,x:500,y:445,z:0,dir:1,text:'血月吸血'},true,true,true);
   expect(texts.some(t=>t.includes('+18')&&t.includes('血月吸血'))).toBe(true);
  }finally{pool.destroy();}
 });
});
