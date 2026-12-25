import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {runtime} from '../../src/game/Runtime';
import {restoreCampaign} from '../../src/save/migrate';
import {nightEvidence,nightWitness} from '../../src/data/nightLegends';
import {nightHunt} from '../../src/data/nightHunts';
import {NightBoard} from '../../src/ui/NightBoard';
import {NightMemorial} from '../../src/ui/NightMemorial';
import {Results} from '../../src/ui/Results';

function advance(c:Campaign,rank:number,flag=false){
 const id='frontier_night0'+rank;
 expect(c.enterDungeon(id)).toBe(true);
 for(let i=0;i<10;i++){
  const room=c.currentRoom()!;
  for(const foe of c.spawns().sort((a,b)=>a.pack-b.pack))expect(c.recordKill(foe.id,foe.definition.id)).toBe(true);
  for(const mark of room.objects??[])expect(c.inspectObject(mark.id,mark)).toBe(true);
  if(room.chief)break;
  expect(c.enterRoom(flag&&room.exits.includes('ward')?'ward':room.exits[0])).toBe(true);
 }
 expect(c.finishRun('victory')?.reason).toBe('victory');
}

it('第一次翻册能辨认六名军主，点进封锁目标不会提前启动讨伐',()=>{
 const old=runtime.campaign;
 try{
  const c=runtime.campaign=Campaign.newGame('mage','standard',null);
  const before=JSON.stringify(c.state);
  const paint=(id:string)=>renderToStaticMarkup(createElement(NightBoard,{
   site:nightHunt(id)!,difficulty:'standard',choose:()=>{},setDifficulty:()=>{},
  }));
  const initial=paint('frontier_night00');
  expect(new Set(initial.match(/lord-\d\.webp/g)).size).toBe(6);
  expect(initial.match(/data-dungeon=/g)).toHaveLength(8);
  expect(initial).toContain('焰牙猎犬');
  expect(initial).toContain('引火弩手');
  expect(initial.match(/id="enterDungeon"[^>]*/)?.[0]).not.toContain('disabled');
  const locked=paint('frontier_night07');
  expect(locked).toContain('第一声乳名');
  expect(locked.match(/id="enterDungeon"[^>]*/)?.[0]).toContain('disabled');
  expect(JSON.stringify(c.state)).toBe(before);
 }finally{runtime.campaign=old;}
});

it('重刷先锋不能伪造情报，破六席后优先开放巢母，旧档恢复旗帜分支与公会见证',()=>{
 const old=runtime.campaign;
 try{
  let c=runtime.campaign=Campaign.newGame('swordsman','standard',null);
  const record=()=>renderToStaticMarkup(createElement(NightMemorial,{state:c.state}));
  expect(record()).toBe('');
  expect(nightWitness(c.state,'keeper')).toBeUndefined();
  for(const rank of [0,0,1,2,3,4,5]){
   advance(c,rank);
   const voice=nightWitness(c.state,'keeper')!;
   expect(nightWitness(c.state,'smith')).toBeUndefined();
   if(rank===0){expect(voice.seats).toBe(1);expect(voice.clue).toContain('翻过来');}
   if(rank===1)expect(voice.clue).toContain('爪印');
   if(rank===3)expect(voice.clue).toContain('童锁');
   if(rank===5){
    const receipt=renderToStaticMarkup(createElement(Results,{view:{...runtime.getSnapshot(),campaign:c.state}}));
    expect(receipt).toContain('data-scout="frontier_night07"');
    expect(receipt).not.toContain('data-scout="frontier_night06"');
   }
   expect(c.returnTown()).toBe(true);
  }
  expect(record()).toBe('');
  advance(c,7,true);
  const lord=nightHunt('frontier_night07')!;
  expect(nightEvidence(lord,'post5',!!c.state.run?.events.frontierRisk)?.line).not.toContain('亲卫还在');
  expect(c.returnTown()).toBe(true);
  c=runtime.campaign=new Campaign(restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!,null);
  expect(record()).toContain('寻家灯');
  expect(record()).toContain('追查余部 · 归巢道');
  expect(nightWitness(c.state,'keeper')?.clue).toContain('告示板');
  const seals=c.state.huntSeals;
  advance(c,7);
  expect(nightEvidence(lord,'post5',!!c.state.run?.events.frontierRisk)?.line).toContain('亲卫还在');
  expect(c.state.huntSeals).toBe(seals);
 }finally{runtime.campaign=old;}
});
