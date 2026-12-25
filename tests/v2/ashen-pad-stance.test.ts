import {describe,expect,it} from 'vitest';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {currentLoadout,freshState} from '../../src/domain/progression';

function apparatus(stance:()=>boolean){
 const target=new EventTarget(),buttons=Array.from({length:17},()=>({pressed:false}));
 Object.defineProperty(target,'navigator',{value:{getGamepads:()=>[{connected:true,mapping:'standard',buttons,axes:[0,0]}]}});
 return {buttons,input:new InputController(target as Window,undefined,undefined,stance)};
}
describe('现代手柄的普通按住就是蓄力；不借旧 View+X/RB 快拔',()=>{
 it('X 立即出普攻，随后蓄力，松开只出一次；手柄不再需要修饰键',()=>{
  const sim=new CombatSystem({player:currentLoadout(freshState('swordsman')),enemies:[],width:1280,difficulty:'standard'});
  const {buttons,input}=apparatus(()=>true);const tick=()=>sim.update(1/60,input.sample());
  try{
   buttons[2].pressed=true;for(let i=0;i<90;i++)tick();buttons[2].pressed=false;for(let i=0;i<48;i++)tick();
   expect(sim.drainEvents().filter(e=>e.type==='action'&&e.phase==='start').map(e=>e.moveId)).toEqual(['ground_1','sword_charge','sword_crescent']);
  }finally{input.dispose();sim.dispose();}
 });
 it('RB 固定至第二个主技能，View 与蓄力不会偷走技能键',()=>{
  for(const stance of [true,false]){const {buttons,input}=apparatus(()=>stance);
   try{
    for(const view of [false,true]){
     buttons[8].pressed=view;buttons[2].pressed=true;input.sample();buttons[5].pressed=true;
     const f=input.sample();expect(f).toMatchObject({skill:1,light:true,heavy:false});expect(f.events?.filter(e=>e.kind==='skill').map(e=>e.slot)).toEqual([1]);
     buttons[8].pressed=buttons[2].pressed=buttons[5].pressed=false;input.sample();
    }
   }finally{input.dispose();}
  }
 });
});
