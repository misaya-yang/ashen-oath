import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {runtime} from '../../src/game/Runtime';
import {InputController} from '../../src/game/combat/bindings';
import {SAVE_KEY} from '../../src/save/storage';
import {Results} from '../../src/ui/Results';

describe('room movement',()=>{
  it('carries held remapped and touch directions across loading, discards actions, and observes releases',()=>{
    const input=new InputController(new EventTarget() as Window);
    try{
      expect(input.setKeyboard('right','ArrowRight',false)).toBe(true);
      input.setKey('ArrowRight',true);
      input.setKey('TouchUp',true);
      input.setKey('KeyJ',true);
      input.clearRoomActions();
      expect(input.sample()).toMatchObject({x:1,y:-1,light:false,lightPressed:false});
      input.setKey('ArrowRight',false);
      input.setKey('MouseHeavy',true);
      input.clearRoomActions();
      expect(input.sample()).toMatchObject({x:0,y:-1,heavy:false,heavyPressed:false});
      input.clear();
      expect(input.sample()).toMatchObject({x:0,y:0});
    }finally{input.dispose();}
  });

  it('keeps a held stick moving without replaying a held pad button in the next room',()=>{
    const pad={index:0,id:'test',connected:true,mapping:'standard',axes:[1,0],
      buttons:Array.from({length:16},(_,i)=>({pressed:i===2}))};
    const target=Object.assign(new EventTarget(),{navigator:{getGamepads:()=>[pad]}});
    const input=new InputController(target as unknown as Window);
    try{
      expect(input.sample()).toMatchObject({x:1,light:true,lightPressed:true});
      input.clearRoomActions();
      expect(input.sample()).toMatchObject({x:1,light:false,lightPressed:false});
      pad.axes[0]=0;pad.buttons[2].pressed=false;
      expect(input.sample()).toMatchObject({x:0,lightPressed:false});
      pad.buttons[2].pressed=true;
      expect(input.sample()).toMatchObject({x:0,light:true,lightPressed:true});
    }finally{input.dispose();}
  });
});

const chapters=[
  ['q1','rootcourt','sanctuary','keeper',['kiln','chief']],
  ['q2','belltower','greyharbor','scribe',['vestry','choir','chief']],
  ['q3','tidalwell','moonquay','pilot',['sluice','jetty','chief']],
  ['q4','bonepass','frostwatch','standard',['ribs','camp','chief']],
  ['q5','sunworks','frostwatch','standard',['crucible','store','chain','chief']],
  ['q6','hollowthrone','sanctuary','keeper',['gallery','axis','chief']]
] as const;

it.each(['break','rekindle'] as const)('keeps six commissions, evidence, travel and the %s ending connected after reload',ending=>{
  const entries=new Map<string,string>();
  const disk={getItem:(key:string)=>entries.get(key)??null,setItem:(key:string,value:string)=>{entries.set(key,value);}};
  let c=Campaign.newGame('mage','standard',disk);
  for(const [i,[id,dungeon,town,host,rooms]] of chapters.entries()){
    const previous=chapters[i-1];
    if(previous&&previous[2]!==town){
      const lead=c.chapterDialogue(previous[3]);
      expect(lead.destination?.id).toBe(id);
      expect(c.acceptQuest(id,host)).toBe(false);
      if(id==='q3')expect(lead.greeting).toContain('二十九个名字都抄好了');
      if(id==='q4')expect(lead.greeting).toContain('无名小码头的灯');
      expect(c.travelTown(town)).toBe(true);
    }
    expect(c.chapterDialogue(host).destination).toBeUndefined();
    expect(c.canEnter(dungeon)).toBe(false);
    if(id==='q3')expect(c.chapterDialogue(host).greeting).toContain('名字抄下来了');
    if(id==='q4')expect(c.chapterDialogue(host).greeting).toContain('南岸那盏灯是你点的');
    if(id==='q5')expect(c.chapterDialogue(host).greeting).toContain('绕过断门下山');
    if(id==='q6')expect(c.chapterDialogue(host).greeting).toContain('下过山的人又回去撑了门');
    expect(c.acceptQuest(id,host)).toBe(true);
    expect(c.enterDungeon(dungeon)).toBe(true);
    for(const next of [...rooms,null]){
      for(const enemy of c.spawns())expect(c.recordKill(enemy.id,enemy.definition.id)).toBe(true);
      const obj=c.currentRoom()?.objects?.[0];
      if(obj)expect(c.inspectObject(obj.id,obj)).toBe(true);
      if(next)expect(c.enterRoom(next)).toBe(true);
    }
    expect(c.state.result?.reason).toBe('victory');
    if(id==='q1')expect(c.chapterWitness()?.detail).toContain('炭窑下还挂着半截白布');
    if(id==='q2')expect(c.chapterWitness()?.detail).toContain('二十九个名字还在');
    if(id==='q3')expect(c.chapterWitness()?.detail).toContain('循着引渡灯');
    if(id==='q4')expect(c.chapterWitness()?.title).toBe('归令终于送到了');
    if(id==='q5')expect(c.chapterWitness()?.detail).toContain('炉门里的人还在敲门');
    if(id==='q6')expect(c.chapterWitness()?.title).toBe('两岸终于可以见面');
    expect(c.returnTown()).toBe(true);
    expect(c.chapterWitness()).toBeNull();
    expect(c.chapterDialogue(host).destination).toBeUndefined();
    if(id==='q6')expect(c.chapterDialogue(host).greeting).toContain('照着二十九个名字');
    expect(c.reportQuest(id,host)).toBe(true);
    expect(c.reportQuest(id,host)).toBe(false);
    c=Campaign.load(disk)!;
    expect(c.missionStatus(id)).toBe('complete');
  }
  expect(c.chooseEnding(ending)).toBe(true);
  const cold=Campaign.load(disk)!;
  expect(cold.chapterDialogue('keeper').greeting).toContain(ending==='break'?'早船回来了':'值夜簿');
  expect(cold.epilogue()[2]).toContain(ending==='break'?'弦生的抄本带上了早船':'弦生的抄本摊在膝上');
  expect(cold.nextMainQuest()).toBeNull();
});

it('shows a first return without names, and keeps evidence found on a later visit out of the original handoff',()=>{
  let raw=readFileSync(new URL('../v2/fixtures/first-bell-for-delivery-focus.raw.json',import.meta.url),'utf8');
  const disk={getItem:(k:string)=>k===SAVE_KEY?raw:null,setItem:(k:string,v:string)=>{if(k===SAVE_KEY)raw=v;}};
  const c=Campaign.load(disk)!;
  const previous=runtime.campaign;
  try{
    runtime.campaign=c;
    const markup=renderToStaticMarkup(createElement(Results,{view:{...runtime.getSnapshot(),campaign:c.state}}));
    expect(markup).toContain('data-chapter-witness="q2"');
    expect(markup).toContain('东岸的渡位仍是空的');
    expect(markup).toContain('id="returnTown"');
  }finally{runtime.campaign=previous;}
  expect(c.returnTown()).toBe(true);
  expect(c.reportQuest('q2','scribe')).toBe(true);
  expect(c.chapterDialogue('scribe').greeting).toContain('船钱却一天也没停过');
  expect(c.enterDungeon('belltower')).toBe(true);
  for(const next of ['vestry','choir','chief',null]){
    for(const enemy of c.spawns())expect(c.recordKill(enemy.id,enemy.definition.id)).toBe(true);
    const proof=c.currentRoom()?.objects?.find(o=>o.id==='bell_roll_note');
    if(proof)expect(c.inspectObject(proof.id,proof)).toBe(true);
    if(next)expect(c.enterRoom(next)).toBe(true);
  }
  expect(c.state.result).toMatchObject({first:false,reason:'victory'});
  expect(c.chapterWitness()).toBeNull();
  expect(c.bellRollRecovered()).toBe(true);
  expect(c.returnTown()).toBe(true);
  expect(c.travelTown('moonquay')).toBe(true);
  const cold=Campaign.load(disk)!;
  expect(cold.chapterDialogue('pilot').greeting).toContain('盐契院照着空渡位收钱');
  expect(cold.chapterDialogue('pilot').greeting).not.toContain('名字抄下来了');
});

it('acknowledges the repaired mountain gate while the foundry rescue stays available',()=>{
  let raw=readFileSync(new URL('../v2/fixtures/ctq-mage-post-q4.raw.json',import.meta.url),'utf8');
  const disk={getItem:(k:string)=>k===SAVE_KEY?raw:null,setItem:(k:string,v:string)=>{if(k===SAVE_KEY)raw=v;}};
  const c=Campaign.load(disk)!;
  expect(c.chapterDialogue('standard').greeting).toContain('第一队伤兵绕过断门下山');
  const smith=c.currentTown().peoplePositions.smith;
  c.setTownPosition(smith.x,smith.y);
  expect(c.acceptQuest('gate_axle','smith')).toBe(true);
  expect(c.enterDungeon('axleworks')).toBe(true);
  for(const next of ['quench','chief',null]){
    for(const enemy of c.spawns())expect(c.recordKill(enemy.id,enemy.definition.id)).toBe(true);
    for(const obj of c.currentRoom()?.objects??[])expect(c.inspectObject(obj.id,obj)).toBe(true);
    if(next)expect(c.enterRoom(next)).toBe(true);
  }
  expect(c.chapterWitness()).toBeNull();
  expect(c.returnTown()).toBe(true);
  expect(c.reportQuest('gate_axle','smith')).toBe(true);
  const cold=Campaign.load(disk)!;
  expect(cold.chapterDialogue('standard').greeting).toContain('冬钉照着旧门轴装好了下山门');
  expect(cold.chapterDialogue('standard').greeting).toContain('冶场的人还困在另一扇门后头');
  const host=cold.currentTown().peoplePositions.standard;
  cold.setTownPosition(host.x,host.y);
  expect(cold.acceptQuest('q5','standard')).toBe(true);
});
