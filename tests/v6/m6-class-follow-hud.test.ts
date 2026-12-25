import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {delveSceneSeed} from '../../src/data/delves';
import {chosenBoons} from '../../src/data/vaultBoons';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {runtime,type UiState} from '../../src/game/Runtime';
import {SAVE_KEY} from '../../src/save/storage';
import {HUD} from '../../src/ui/HUD';
import {CombatHotbar} from '../../src/ui/CombatHotbar';
import {TouchControls} from '../../src/ui/TouchControls';
import {PortraitBattle} from '../../src/ui/PortraitBattle';
import type {CombatEvent} from '../../src/shared/types';

const assets=new URL('../../design/playtest/v6/M6/',import.meta.url);
type Tape={role:string;edges:[number,string[]][];link:[number,number,string,string,string,string]};
const tapes=(JSON.parse(readFileSync(new URL('combat-tapes.json',assets),'utf8')) as {cases:Tape[]}).cases;
const render=renderToStaticMarkup;
// Cold read real pre-M6 saves. The public input edges and enemies are unmodified,
// and the truth for a receipt is the paid action's event, never the markup itself.
function replay(t:Tape,act:(battle:CombatSystem,v:()=>UiState,step:(f:number)=>CombatEvent[])=>void,setup?:(campaign:Campaign,input:InputController)=>Readonly<Record<string,string>>){
 const raw=readFileSync(new URL('from-town/'+t.role+'.json',assets),'utf8'),storage=new Map([[SAVE_KEY,raw]]);
 const c=Campaign.load({getItem:k=>storage.get(k)??null,setItem:(k,v)=>{storage.set(k,v);}})!;
 const win=new EventTarget(),held=new Set<string>(),moves=new Map(t.edges);let frame=0;
 Object.defineProperty(win,'performance',{value:{now:()=>frame*1000/60}});
 const input=new InputController(win as Window),aliases=setup?.(c,input)??{};
 const beforeFight=storage.get(SAVE_KEY);
 const r=c.state.run!,rm=c.currentRoom()!;
 const sim=new CombatSystem({...c.roomBattle(),roomTactic:c.currentRoomTactic(),autoExecute:c.state.settings.autoExecute,player:c.getLoadout(),
  boons:chosenBoons(r),width:rm.width||1280,difficulty:r.difficulty,spawn:{x:176,y:445},waves:rm.waves,seed:delveSceneSeed(r.delve!,r.room)});
 const saved=c.checkpoint();if(saved)sim.restore(saved);
 const old=[runtime.campaign,runtime.combat,runtime.input] as const;
 runtime.campaign=c;runtime.combat=sim;runtime.input=input;
 const view=():UiState=>({...runtime.getSnapshot(),campaign:c.state,combat:sim.snapshot,screen:'play',scene:'Dungeon',focused:true,panels:[],training:false});
 const step=(f:number)=>{
  const result:CombatEvent[]=[];
  while(frame<=f){const target=moves.get(frame)?.map(k=>aliases[k]??k);
   if(target){for(const k of [...held])if(!target.includes(k)){input.setKey(k,false);held.delete(k);}
    for(const k of target)if(!held.has(k)){held.add(k);input.setKey(k,true);}}
   sim.update(1/60,input.sample());result.push(...sim.drainEvents());frame++;
  }
  return result;
 };
 try{act(sim,view,step);expect(storage.get(SAVE_KEY)).toBe(beforeFight);if(!setup)expect(beforeFight).toBe(raw);}finally{
  [runtime.campaign,runtime.combat,runtime.input]=old;input.dispose();sim.dispose();
 }
}
function faces(html:string){return [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].flatMap(m=>{
 if(!m[1].includes('data-class-follow="true"'))return [];
 const id=m[1].match(/data-combat-skill="([^"]+)"/)?.[1];if(!id)return [];
 expect(m[2]).toContain('class-follow-rim');expect(m[2]).toContain('skill-icon');
 expect(m[1]).toContain('连携就绪');return [id];
});}

for(const t of tapes)it(t.role+' cold v2/real 10-enemy field: right skill before contact/after the paid follow, receipt expires',()=>{
 replay(t,(sim,view,step)=>{
  const expectedId=t.link[3],kind=t.link[2],execute=t.link[0];
  const bar=(v:UiState,touch=false)=>render(createElement(CombatHotbar,{view:v,touch}));
  expect(faces(bar(view()))).toEqual([]);expect(render(createElement(HUD,{view:view()}))).not.toContain('class-follow-confirm');
  let opportunity=false,actual:CombatEvent|undefined;
  for(let f=0;f<=execute+36;f++){
   const ev=step(f),b=sim.snapshot;
   if(!opportunity&&b.activeFollowSkillIds?.includes(expectedId)){
    expect(b.activeFollowRemainingMs?.[expectedId]).toBeGreaterThan(0);
    expect(faces(bar(view()))).toContain(expectedId);expect(faces(bar(view(),true))).toContain(expectedId);
    const v=view();
    for(const x of [{focused:false},{panels:[{id:1,kind:'pause' as const}]},{scene:'Town'},{screen:'results' as const},{message:'切换'}]){
     expect(faces(bar({...v,...x}))).toEqual([]);
    }
    expect(render(createElement(HUD,{view:v}))).not.toContain('class-follow-confirm');
    opportunity=true;
   }
   actual=ev.find(x=>x.type==='action'&&x.phase==='class-link'&&x.kind===kind);
   if(actual)break;
  }
  expect(opportunity).toBe(true);expect(actual?.targetId).toBe(t.link[4]);
  const v=view(),receipt=v.combat!.followConfirmation;
  expect(receipt?.id).toBe(actual!.id);expect(receipt?.name).toBe(actual!.text);
  const dom=render(createElement(HUD,{view:v}));
  expect(dom).toMatch(new RegExp('class="combo-counter"[\\s\\S]*?data-follow-id="'+actual!.id+'"[^>]*>[\\s\\S]*?连携 · '+actual!.text));
  const portrait=render(createElement(PortraitBattle,{s:v.campaign!,p:sim.player,place:'',task:'',brief:false,action:null,combo:sim.snapshot.combo,receipt}));
  expect(portrait).toContain('data-follow-id="'+actual!.id+'"');
  expect(render(createElement(HUD,{view:{...v,focused:false}}))).not.toContain('class-follow-confirm');
  step(execute+135);
  expect(sim.snapshot.followConfirmation?.id).not.toBe(actual!.id);
  expect(render(createElement(HUD,{view:view()}))).not.toContain('data-follow-id="'+actual!.id+'"');
 });
});
it('touch drawer and the true pin share one payable opportunity; no figure is announced just from a glowing icon',()=>{
 const t=tapes.find(c=>c.role==='guardian')!;
 replay(t,(sim,view,step)=>{
  for(let f=0;f<t.link[0];f++){
   step(f);if(!sim.snapshot.activeFollowSkillIds?.includes('guardian_boomerang'))continue;
   const v=view(),dom=render(createElement(TouchControls,{view:v}));expect(dom).toContain('aria-controls="touch-arts-drawer"');
   expect(dom).toMatch(/id="touch-arts-drawer"[^>]*hidden=""/);
   expect(faces(dom)).toContain('guardian_boomerang');expect(dom).toContain('data-follow-drawer="guardian_boomerang"');expect(dom).toContain('副栏·连携');expect(dom).not.toContain('class-follow-confirm');return;
  }
  throw new Error('the recorded guardian route did not reach an executable shield throw');
 });
});

it('a rebound career art lights its actual remapped main key, not the former number row',()=>{
 const t=tapes.find(c=>c.role==='assassin')!;
 replay(t,(sim,view,step)=>{
  expect(sim.auxiliaryArts.map(x=>x.id)).not.toContain('assassin_fan');
  let shown=false,paid:CombatEvent|undefined;
  for(let f=0;f<145;f++){
   const ev=step(f),v=view();
   if(!shown&&v.combat?.activeFollowSkillIds?.includes('assassin_fan')){
    const dom=render(createElement(CombatHotbar,{view:v}));
    const button=[...dom.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].find(x=>x[1].includes('data-combat-skill="assassin_fan"'))!;
    expect(button[1]).toContain('data-class-follow="true"');expect(button[1]).toContain('data-combat-slot="1"');
    expect(button[1]).toContain('aria-label="F ');expect(button[2]).toContain('<kbd>F</kbd>');
    expect(render(createElement(TouchControls,{view:v}))).not.toContain('data-follow-drawer="assassin_fan"');
    shown=true;
   }
   paid=ev.find(x=>x.phase==='class-link'&&x.kind==='turn-fan');if(paid)break;
  }
  expect(shown).toBe(true);expect(paid?.moveId).toBe('assassin_fan');
 },(c,input)=>{
  expect(c.bindProfessionSkill('assassin_fan',1)).toBe(true);
  expect(input.setKeyboard('slot1','KeyF',false)).toBe(true);
  return {Digit1:'Digit2',Digit2:'KeyF'};
 });
});

it('the same setup but a deliberate forward throw stays ordinary and never shows a success name',()=>{
 const t=tapes.find(c=>c.role==='assassin')!;
 const onward={...t,edges:t.edges.map(([f,keys])=>[f,keys.includes('Digit2')?['KeyD',...keys]:keys] as [number,string[]])};
 replay(onward,(sim,view,step)=>{
  let wasOffered=false,cast=false;let receipts=0;
  for(let f=0;f<t.link[0]+55;f++){
   const ev=step(f);if(sim.snapshot.activeFollowSkillIds?.includes('assassin_fan'))wasOffered=true;
   if(ev.some(e=>e.type==='projectile'&&e.moveId==='assassin_fan'))cast=true;
   receipts+=ev.filter(e=>e.phase==='class-link'&&e.kind==='turn-fan').length;
   expect(sim.snapshot.followConfirmation?.name).not.toBe('回身飞锋');
  }
  expect(wasOffered).toBe(true);expect(cast).toBe(true);expect(receipts).toBe(0);
  expect(render(createElement(HUD,{view:view()}))).not.toContain('class-follow-confirm');
 });
});
