// Capture handlers from the actual server-rendered buttons, not a guessed
// React child index. Drive the same InputController that the game samples.
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {freshState} from '../../src/domain/progression';
import {runtime,type UiState} from '../../src/game/Runtime';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {Campaign} from '../../src/domain/Campaign';
import {CombatHotbar} from '../../src/ui/CombatHotbar';

type Handlers={onPointerDown?:(e:unknown)=>void;onLostPointerCapture?:()=>void;onClick:(e?:unknown)=>void};
const probe=vi.hoisted(()=>{
 const buttons=new Map<string,Handlers>();
 const tap=<T extends unknown[],R>(fn:(...args:T)=>R)=>(...args:T):R=>{
   const [type,props]=args;
   if(type==='button'&&props&&typeof props==='object'){
     const p=props as Record<string,unknown>,key=p['data-combat-slot']??p['aria-label'];
     if(key!==undefined)buttons.set(String(key),props as Handlers);
   }
   return fn(...args);
 };
 return {buttons,tap};
});
vi.mock('react/jsx-runtime',async imported=>{const m=await imported<typeof import('react/jsx-runtime')>();return {...m,jsx:probe.tap(m.jsx),jsxs:probe.tap(m.jsxs)};});
vi.mock('react/jsx-dev-runtime',async imported=>{const m=await imported<typeof import('react/jsx-dev-runtime')>();return {...m,jsxDEV:probe.tap(m.jsxDEV)};});
let input:InputController;
function bar(scene='Dungeon',touch=true){
 const campaign=freshState();campaign.books.swordsman.equipped=['cinder_slash','sky_break',null,null,null];
 const sim=new CombatSystem({player:Campaign.newGame('swordsman','standard',null).getLoadout(),enemies:[],width:1280,difficulty:'standard'});
 const view:UiState={...runtime.getSnapshot(),scene,campaign,combat:sim.snapshot};
 probe.buttons.clear();
 try{renderToStaticMarkup(createElement(CombatHotbar,{view,touch}));}finally{sim.dispose();}
 const button=(name:string)=>{const b=probe.buttons.get(name);expect(b,`button ${name} was rendered`).toBeDefined();return b!;};
 return {q:button('0'),e:button('1'),empty:button('2'),flask:button('使用圣露瓶')};
}
const pointer=(pointerType:string,button=0,isPrimary=true)=>({pointerType,button,isPrimary,pointerId:2,currentTarget:{setPointerCapture:vi.fn()},preventDefault:vi.fn()});
const click=(pointerType:string|undefined,detail=1,firesTouchEvents?:boolean)=>({detail,nativeEvent:{pointerType,sourceCapabilities:firesTouchEvents===undefined?undefined:{firesTouchEvents}}});
const skills=()=>input.sample().events?.filter(edge=>edge.kind==='skill').map(edge=>edge.slot)??[];
beforeEach(()=>{input=new InputController(new EventTarget() as Window);runtime.input=input;vi.spyOn(runtime,'openPanel').mockImplementation(()=>{});});
afterEach(()=>{runtime.input=null;input.dispose();vi.restoreAllMocks();});

describe('native combat hotbar input semantics',()=>{
 it('queues one edge at physical second-finger press, not at modern or older touch click',()=>{
  const {e}=bar(),touch=pointer('touch',0,false);e.onPointerDown!(touch);
  expect(touch.preventDefault).toHaveBeenCalledTimes(1);expect(touch.currentTarget.setPointerCapture).toHaveBeenCalledWith(2);
  const pressed=input.sample();expect(pressed.events?.map(ev=>ev.slot)).toEqual([1]);expect(pressed.heldSlots).toBe(2);
  e.onLostPointerCapture!();expect(input.sample().heldSlots??0).toBe(0);
  e.onClick(click('touch'));e.onClick(click('mouse',1,true));e.onClick(click(undefined));expect(skills()).toEqual([]);
 });
 it('keeps mouse/pen release and keyboard-AT click, even after a cancelled touch',()=>{
  const {e}=bar();e.onPointerDown!(pointer('touch'));expect(skills()).toEqual([1]);e.onLostPointerCapture!();
  e.onClick(click(undefined,0));e.onClick(click('',0));expect(skills()).toEqual([1,1]);
  const mouse=pointer('mouse');e.onPointerDown!(mouse);expect(mouse.preventDefault).not.toHaveBeenCalled();expect(skills()).toEqual([]);
  e.onClick(click('mouse'));const pen=pointer('pen');e.onPointerDown!(pen);e.onClick(click('pen'));expect(skills()).toEqual([1,1]);
 });
 it('does not install press activation for empty slots, potions, town or desktop hotbars',()=>{
  const live=bar(),town=bar('Town'),desktop=bar('Dungeon',false);
  expect([live.empty.onPointerDown,live.flask.onPointerDown,town.e.onPointerDown,desktop.e.onPointerDown]).toEqual([undefined,undefined,undefined,undefined]);
  live.empty.onClick(click('touch'));expect(runtime.openPanel).toHaveBeenCalledExactlyOnceWith('skills');
  live.flask.onClick();expect(input.sample().events?.map(e=>e.kind)).toEqual(['heal']);
  town.e.onClick(click('touch'));desktop.e.onClick(click('mouse'));expect(skills()).toEqual([1,1]);
 });
 it('ignores non-contact touch buttons and does not share legacy state across slots',()=>{
  const {q,e}=bar('Training');q.onPointerDown!(pointer('touch',2,false));expect(skills()).toEqual([]);
  q.onPointerDown!(pointer('touch',0,false));q.onLostPointerCapture!();e.onPointerDown!(pointer('mouse'));
  q.onClick(click(undefined));e.onClick(click(undefined));expect(skills()).toEqual([0,1]);
 });
});
