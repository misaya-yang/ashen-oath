import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {boonOffers} from '../../src/data/vaultBoons';
import {roomEvidence,vaultEnding} from '../../src/ui/journeyStory';
import {InputController} from '../../src/game/combat/bindings';

it('skipping a blessing still allows progress, but only three real choices light the entire way home',()=>{
 for(const skip of [false,true]){
  const c=Campaign.newVaultGame('swordsman','standard',null)!;
  const d=c.currentDungeon()!,run=c.state.run!;
  for(const [index,room] of d.rooms.entries()){
   expect(c.currentRoom()?.key).toBe(room.key);
   c.recordKills(c.spawns().map(f=>({uid:f.id,definitionId:f.definition.id})));
   if(room.chief)break;
   for(const o of room.objects??[])if(!o.optional)expect(c.inspectObject(o.id,o)).toBe(true);
   const offers=boonOffers(run);
   if(offers.length&&(!skip||index!==2))expect(c.chooseBoon(offers[0])).toBe(true);
   expect(roomEvidence(c.state,d.boss)?.line).toBeTruthy();
   expect(c.enterRoom(d.rooms[index+1].key)).toBe(true);
  }
  expect(c.state.route).toBe('results');
  expect(vaultEnding(run,d.boss)?.line.includes('三盏灯')).toBe(!skip);
 }
});

it('a player taking H for a skill keeps an independent key for the companion after reload',()=>{
 const target=new EventTarget() as Window,store=new Map<string,string>();
 Object.defineProperty(target,'localStorage',{value:{setItem:(k:string,v:string)=>store.set(k,v),getItem:(k:string)=>store.get(k)}});
 const first=new InputController(target);
 try{expect(first.setKeyboard('slot0','KeyH')).toBe(true);}finally{first.dispose();}
 const commands:string[]=[];
 const restored=new InputController(target,command=>commands.push(command));
 try{
  restored.setKey('KeyH',true);expect(restored.sample().events?.[0].slot).toBe(0);
  expect(commands).toEqual([]);
  restored.setKey('KeyU',true);
  expect(commands).toEqual(['assist']);
 }finally{restored.dispose();}
});
