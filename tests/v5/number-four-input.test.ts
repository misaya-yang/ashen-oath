import {expect,it} from 'vitest';
import {InputController,keyboardLabel,remappable} from '../../src/game/combat/bindings';

function keyboard(saved?:Record<string,string>){
  const storage=new Map<string,string>(),writes:string[]=[];
  if(saved)storage.set('ashen_oath_controls_v3',JSON.stringify(saved));
  const target=Object.assign(new EventTarget(),{localStorage:{
    getItem:(k:string)=>storage.get(k)??null,
    setItem:(k:string,v:string)=>{storage.set(k,v);writes.push(k);},
    removeItem:(k:string)=>storage.delete(k),
  }}) as unknown as Window;
  const send=(code:string,down=true,repeat=false)=>{
    const event=new Event(down?'keydown':'keyup',{cancelable:true});
    Object.assign(event,{code,repeat});
    target.dispatchEvent(event);
  };
  return {target,send,writes};
}

it('数字 4 常驻，翻页只切换 U/I/O/P，按压、蓄力与预输入均不占用后备栏',()=>{
  const {target,send}=keyboard(),input=new InputController(target);
  try{
    expect(keyboardLabel('slot8',input)).toBe('4');
    send('Digit4');
    expect(input.sample()).toMatchObject({skill:20,heldSlots:1<<20});
    for(const [page,first] of [0,8,12,16].entries()){
      expect(input.selectPage(page)).toBe(true);
      for(const key of ['KeyU','KeyI','KeyO','KeyP','KeyG','Digit1','Digit2','Digit3']){
        send(key);send(key,false);
      }
      send('Digit4',true,true);
      const frame=input.sample();
      expect(frame.events?.map(e=>e.slot)).toEqual([first,first+1,first+2,first+3,4,5,6,7]);
      expect(frame.heldSlots).toBe(1<<20);
    }
    send('Digit4',false);
    send('KeyP');send('KeyP',false);send('Digit4');send('Digit4',false);
    expect(input.selectPage(1)).toBe(true);
    const buffer=input.sample();
    expect(buffer.events?.map(e=>e.slot)).toEqual([19,20]);
    expect(buffer.heldSlots).toBeUndefined();
  }finally{input.dispose();}
});

it('手指和键盘同时压同一招只起手一次，取消指针和过门可干净释放',()=>{
  const {target,send}=keyboard(),input=new InputController(target);
  try{
    input.selectPage(1);
    input.setKey('TouchSlot8',true);send('Digit4');
    expect(input.sample().events?.map(e=>e.slot)).toEqual([20]);
    input.cancelPointerKey('TouchSlot8');
    expect(input.sample().heldSlots).toBe(1<<20);
    send('Digit4',false);
    input.trigger('slot8');
    expect(input.sample().skill).toBe(20);
    input.setKey('TouchSlot8',true);
    input.clearRoomActions();
    const next=input.sample();
    expect(next.heldSlots).toBeUndefined();
    expect(next.events).toBeUndefined();
  }finally{input.dispose();}
});

it('老存档的 4 键和旧数字副栏的顺延键先保留，新招仍能独立改键且可重载',()=>{
  const {target,send,writes}=keyboard({light:'Digit1',slot0:'Digit2',jump:'Digit4'});
  const input=new InputController(target);
  try{
    expect(writes).toHaveLength(0);
    for(const key of ['Digit4','Digit5','Digit6','Digit3','Digit7']){
      send(key);send(key,false);
    }
    expect(input.sample().events?.map(e=>e.kind==='skill'?e.slot:e.kind)).toEqual(['jump',5,6,7,20]);
    expect(new Set(remappable.map(c=>input.keyboardFor(c))).size).toBe(remappable.length);
    expect(input.setKeyboard('slot8','Digit4')).toBe(false);
    expect(input.setKeyboard('slot8','KeyF')).toBe(true);
    expect(writes).toEqual(['ashen_oath_controls_v3']);
  }finally{input.dispose();}
  const next=new InputController(target);
  try{
    send('KeyF');send('KeyF',false);
    expect(next.sample().skill).toBe(20);
    next.resetKeyboard();
    send('Digit4');send('Digit4',false);
    expect(next.sample().skill).toBe(20);
  }finally{next.dispose();}
});

it('右摇杆上推一次只释放一次，过门、插拔和摇杆抖动均不重复，R3 和 L3 保持原招',()=>{
  const pad={index:0,id:'player',connected:true,mapping:'standard',axes:[0,0,0,0],
    buttons:Array.from({length:17},()=>({pressed:false}))};
  const target=Object.assign(new EventTarget(),{navigator:{getGamepads:()=>[pad]}});
  const input=new InputController(target as unknown as Window);
  const stick=(y:number)=>{pad.axes[3]=y;return input.sample();};
  try{
    expect(stick(-.25).skill).toBeNull();
    expect(stick(-1)).toMatchObject({skill:20,heldSlots:1<<20});
    expect(stick(-.55).heldSlots).toBe(1<<20);
    expect(stick(-.9).events).toBeUndefined();
    input.clearRoomActions();
    expect(stick(-1).events).toBeUndefined();
    expect(stick(0).heldSlots).toBeUndefined();
    expect(stick(-1).skill).toBe(20);
    pad.connected=false;
    expect(input.sample().heldSlots).toBeUndefined();
    pad.connected=true;
    expect(stick(-1).skill).toBeNull();
    stick(0);expect(stick(-1).skill).toBe(20);stick(0);
    for(const [button,slot] of [[10,7],[11,4]]){
      pad.buttons[button].pressed=true;
      expect(input.sample().skill).toBe(slot);
      pad.buttons[button].pressed=false;input.sample();
    }
  }finally{input.dispose();}
});

it('Y 与 4 可同时压住，翻页、触屏和右摇杆下推不挤占后备技能',()=>{
  const pad={index:0,id:'player',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:[]};
  const target=Object.assign(new EventTarget(),{navigator:{getGamepads:()=>[pad]}});
  const input=new InputController(target as unknown as Window);
  try{
    input.selectPage(3);input.setKey('KeyY',true);input.setKey('Digit4',true);
    const both=input.sample();
    expect(both.events?.map(e=>e.slot)).toEqual([21,20]);
    expect(both.heldSlots).toBe((1<<21)|(1<<20));
    input.setKey('Digit4',false);input.setKey('KeyY',false);
    input.setKey('TouchSlot9',true);input.selectPage(0);
    expect(input.sample()).toMatchObject({skill:21,heldSlots:1<<21});
    input.cancelPointerKey('TouchSlot9');
    pad.axes[3]=.99;
    expect(input.sample()).toMatchObject({skill:21,heldSlots:1<<21});
    pad.axes[3]=.51;expect(input.sample().events).toBeUndefined();
    pad.axes[3]=-.97;
    expect(input.sample()).toMatchObject({skill:20,heldSlots:1<<20});
    input.clear();pad.axes[3]=1;expect(input.sample().skill).toBeNull();
    pad.axes[3]=0;input.sample();
    pad.axes[3]=1;expect(input.sample().skill).toBe(21);
  }finally{input.dispose();}
});

it('Y 已是旧觉醒的顺延键或显式绑定时，自由槽用其他空闲键',()=>{
  const layouts:Record<string,string>[]=[{light:'KeyG'},{slot4:'KeyY'}];
  for(const saved of layouts){
    const {target,send,writes}=keyboard(saved),input=new InputController(target);
    try{
      send('KeyY');send('KeyY',false);expect(input.sample().skill).toBe(4);
      const free=input.keyboardFor('slot9');
      expect(free).not.toBe('KeyY');
      send(free);send(free,false);expect(input.sample().skill).toBe(21);
      expect(writes).toHaveLength(0);
      expect(input.setKeyboard('slot9','KeyF')).toBe(true);
      send('KeyF');send('KeyF',false);expect(input.sample().skill).toBe(21);
    }finally{input.dispose();}
  }
});
