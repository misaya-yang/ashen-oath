import {describe,expect,it} from 'vitest';
import {BINDINGS,InputController,keyboardLabel,remappable} from '../../src/game/combat/bindings';

const id='ashen_oath_controls_v3';
function windowWith(init?:string){
 const storage=new Map<string,string>(init===undefined?[]:[[id,init]]);
 const writes:string[]=[];
 const w=Object.assign(new EventTarget(),{localStorage:{
  getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>{writes.push(k);storage.set(k,v);},
  removeItem:(k:string)=>{writes.push(k);storage.delete(k);},
 }}) as unknown as Window;
 return {w,storage,writes};
}
const tap=(input:InputController,code:string)=>{input.setKey(code,true);input.setKey(code,false);return input.sample().events;};

describe('deliberate awakening keyboard layout',()=>{
 it('each physical Shift dodges once; two held Shifts are one action until both release',()=>{
  const {w}=windowWith(),i=new InputController(w);
  try{
   for(const s of ['ShiftLeft','ShiftRight'])expect(tap(i,s)?.map(e=>e.kind)).toEqual(['dodge']);
   i.setKey('ShiftLeft',true);i.setKey('ShiftRight',true);expect(i.sample().events?.map(e=>e.kind)).toEqual(['dodge']);
   i.setKey('ShiftLeft',false);i.setKey('ShiftLeft',true);expect(i.sample().events).toBeUndefined();
   i.setKey('ShiftRight',false);i.setKey('ShiftLeft',false);
   expect(keyboardLabel('dodge',i)).toBe('Shift');
   expect(tap(i,'Space')?.map(e=>e.kind)).toEqual(['jump']);expect(tap(i,'KeyK')?.map(e=>e.kind)).toEqual(['parry']);
   expect(tap(i,'KeyG')).toEqual([{kind:'skill',x:0,y:0,slot:4}]);expect(tap(i,'KeyL')).toBeUndefined();
  }finally{i.dispose();}
 });
 it('reserves explicit v3 collisions before defaults, including a swap and a custom right Shift',()=>{
  const saved=JSON.stringify({light:'KeyG',jump:'KeyJ',heal:'ShiftRight',parry:'Digit1'});
  const {w,writes,storage}=windowWith(saved),i=new InputController(w);
  try{
   expect(writes).toEqual([]);expect(storage.get(id)).toBe(saved);
   expect(i.keyboardFor('light')).toBe('KeyG');expect(i.keyboardFor('jump')).toBe('KeyJ');
   expect(keyboardLabel('dodge',i)).toBe('左 Shift');expect(tap(i,'ShiftRight')?.[0].kind).toBe('heal');
   expect(i.keyboardFor('parry')).toBe('Digit1');expect(i.keyboardFor('slot5')).toBe('Digit4');
   expect(i.keyboardFor('slot4')).toBe('KeyY');expect(tap(i,'Space')).toBeUndefined();
   expect(new Set(remappable.map(c=>i.keyboardFor(c))).size).toBe(remappable.length);
   expect(i.setKeyboard('slot4','KeyF')).toBe(true);expect(writes).toEqual([id]);
   const next=new InputController(w);
   try{expect(remappable.map(c=>next.keyboardFor(c))).toEqual(remappable.map(c=>i.keyboardFor(c)));}
   finally{next.dispose();}
   i.resetKeyboard();expect(i.keyboardFor('slot4')).toBe('KeyG');expect(storage.has(id)).toBe(false);
  }finally{i.dispose();}
 });
 it('keeps an explicit legacy Space awakening rather than stealing it for the new jump default',()=>{
  const original=JSON.stringify({slot4:'Space'}),{w,writes,storage}=windowWith(original),i=new InputController(w);
  try{
   expect(tap(i,'Space')?.map(e=>[e.kind,e.slot])).toEqual([['skill',4]]);
   expect(tap(i,i.keyboardFor('jump'))?.[0].kind).toBe('jump');expect(i.keyboardFor('jump')).not.toBe('Space');
   expect(writes).toEqual([]);expect(storage.get(id)).toBe(original);
  }finally{i.dispose();}
 });
 it('allows deliberate right-Shift reassignment without stealing the left key and keeps non-keyboard edges',()=>{
  const {w}=windowWith(),i=new InputController(w);
  try{
   expect(i.setKeyboard('parry','ShiftRight')).toBe(true);
   expect(tap(i,'ShiftRight')?.[0].kind).toBe('parry');expect(tap(i,'ShiftLeft')?.[0].kind).toBe('dodge');
   for(const k of ['TouchJump','PadJump'])expect(tap(i,k)?.[0].kind).toBe('jump');
   for(const k of ['TouchDodge','PadDodge'])expect(tap(i,k)?.[0].kind).toBe('dodge');
   for(const k of ['TouchParry','PadParry'])expect(tap(i,k)?.[0].kind).toBe('parry');
   for(const k of ['TouchSlot4','PadSlot4'])expect(tap(i,k)?.[0].slot).toBe(4);
   expect(BINDINGS.heavy).toEqual(['MouseHeavy']);
  }finally{i.dispose();}
 });
 it('does not leak awakening from an unbound Space on a focused skill button; menu controls stay native',()=>{
  const {w}=windowWith(JSON.stringify({jump:'KeyH'})),i=new InputController(w);
  try{
   const evt=(hot:boolean)=>{
    const e=new Event('keydown',{cancelable:true});Object.defineProperties(e,{code:{value:'Space'},target:{value:{closest:(s:string)=>hot&&s==='.hotbar'?{}:null}}});return e;
   };
   const battle=evt(true);w.dispatchEvent(battle);expect(battle.defaultPrevented).toBe(true);expect(i.sample().events).toBeUndefined();
   const menu=evt(false);w.dispatchEvent(menu);expect(menu.defaultPrevented).toBe(false);
  }finally{i.dispose();}
 });
});
