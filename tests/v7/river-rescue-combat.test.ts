import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {RIVER_STOPS,type RiverReply} from '../../src/domain/riverWatch';
import {riverRoomKey,riverGift} from '../../src/data/riverRescue';
import {content} from '../../src/data/content';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT} from '../../src/shared/types';
import {executionTarget} from '../../src/game/combat/execution';
import {SAVE_KEY} from '../../src/save/storage';

const bellPath=[['kiln'],[],['sluice'],['ribs','camp'],['crucible','chain'],['court','axis']];
const afterBell=[['chief'],['script','choir','chief'],['mirror','chief'],['chief'],['chief'],['chief']];
const fixture=readFileSync(new URL('../v2/fixtures/cxrp-mage-native-ending.raw.json',import.meta.url),'utf8');

/** Real waves/AI/skills/hits in all 24 variant rooms, no HP writes or forced damage.
 * Two runs start with an actual cleared save; the mixed run starts on the title screen at Lv1.
 * HP and flasks carry into the landing. The old main path is staged
 * with its domain kill receipts; field progress is not. This is an engine replay,
 * not a substitute for observing rendering, feedback and controls in the browser. */
for(const mode of ['answer','divert','fresh-mixed'] as const)it('physically fights, escorts and uses its six rescue episodes: '+mode,()=>{
 const fresh=mode==='fresh-mixed';
 const c=fresh?Campaign.newGame('mage','standard',null):Campaign.load({getItem:key=>key===SAVE_KEY?fixture:null,setItem(){}})!;
 if(fresh)expect(c.state.level).toBe(1);
 const markCleared=()=>{for(const f of c.spawns().sort((a,b)=>a.pack-b.pack))expect(c.recordKill(f.id)).toBe(true);};
 const ledger=(room:string)=>{markCleared();for(const o of c.currentRoom()!.objects??[])if(!o.optional&&!c.state.run!.events[o.id])expect(c.inspectObject(o.id,o)).toBe(true);expect(c.enterRoom(room)).toBe(true);};
 const results=[];
 for(const [index,s] of RIVER_STOPS.entries()){
  const reply:RiverReply=mode==='fresh-mixed'?(index%2?'answer':'divert'):mode;
  const quest=content.quests['q'+(index+1)];
  const atHost=()=>{const spot=c.currentTown().peoplePositions[quest.host];c.setTownPosition(spot.x,spot.y);};
  if(fresh){expect(c.travelTown(quest.town)).toBe(true);atHost();expect(c.acceptQuest(quest.id,quest.host)).toBe(true);}
  expect(c.enterDungeon(s.dungeon,'standard')).toBe(true);
  for(const room of bellPath[index])ledger(room);
  for(const f of c.spawns().sort((a,b)=>a.pack-b.pack))expect(c.recordKill(f.id)).toBe(true);
  expect(c.answerRiver(index,reply)).toBe(true);expect(c.enterRiverRescue(index)).toBe(true);
  for(const stage of ['approach','landing'] as const){
   const room=c.currentRoom()!,fight=c.roomBattle(),book=c.getLoadout();
   const sim=new CombatSystem({player:book,difficulty:'standard',enemies:fight.enemies,width:room.width??1280,waves:room.waves,
    wavePacks:fight.wavePacks,announceOpeningPack:fight.announceOpeningPack,spawn:{x:176,y:445},seed:1001+index});
   if(c.state.run?.checkpoint)sim.restore(c.state.run.checkpoint);
   const startHP=sim.player.hp,entryLevel=c.state.level,xpBefore=c.state.run!.earned.xp;
   let n=0,receipts=0,hits=0,interactions=0,hold={...EMPTY_INPUT};
   try{
    // Prefer the visible live attacker over the lever. After the fight, walk
    // to the live target; keep a waiting escort beside the hero, not at the dock.
    for(;n<60*140&&!sim.player.dead;n++){
     const r=c.state.run!,p=sim.player;
     const distance=(t:{x:number;y:number})=>Math.hypot(p.x-t.x,(p.y-t.y)*1.5);
     const target=sim.enemies.filter(e=>!e.dead).sort((a,b)=>distance(a)-distance(b))[0];
     const o=room.objects!.find(o=>!r.events[o.id]);
     const escort=room.escort&&r.events[room.key+'-1']&&!c.currentEscortDone()?room.escort:undefined;
     const mark=target??(escort?{x:Math.min(escort.end,(c.currentEscortX()??escort.start)+70),y:escort.y}:o);
     if(!mark){if(c.roomClear())break;}
     const dx=mark?mark.x-p.x:0,dy=mark?mark.y-p.y:0,reach=target?97:15;
     if(n%5===0){
      hold={...EMPTY_INPUT,x:Math.abs(dx)>reach||target&&dx*p.dir<0&&Math.abs(dx)>15?Math.sign(dx):0,y:Math.abs(dy)>14?Math.sign(dy):0};
      if(target&&executionTarget(p,sim.enemies))hold.execute=true;
      else if(target&&Math.abs(dx)<reach+115&&Math.abs(dy)<65){
       const slot=[3,1,0,2].find(i=>book.equipped[i]&&!p.cooldowns[book.equipped[i]!]);
       if(slot!==undefined&&n%3)hold.skill=slot;else hold.light=hold.lightPressed=true;
      }
      if(p.hp/p.maxHp<.30&&p.flasks>0)hold.heal=true;
     }
     sim.update(1/60,n%5===0?hold:{...EMPTY_INPUT,x:hold.x,y:hold.y});
     for(const ev of sim.drainEvents()){
      if(ev.type==='hit'&&ev.targetId!==p.uid)hits++;
      if(ev.type==='kill'&&ev.targetId&&fight.enemies.some(e=>e.id===ev.targetId)){
       expect(c.recordKill(ev.targetId)).toBe(true);receipts++;
      }
     }
     c.updateMetrics(1/60,0);
     c.advanceEscort(1/60,p.x,p.y,sim.enemies.some(e=>!e.dead&&Math.abs(e.x-p.x)<380));
     if(!target&&!escort&&o&&Math.hypot(o.x-p.x,(o.y-p.y)*1.5)<85&&c.inspectObject(o.id,p))interactions++;
    }
    results.push({act:index+1,reply,stage,room:room.key,name:room.name,entryLevel,exitLevel:c.state.level,startHP,heroHP:sim.player.hp,frames:n,kills:receipts,physicalHits:hits,actions:interactions,xp:c.state.run!.earned.xp-xpBefore,charm:stage==='landing'&&c.state.inventory[riverGift(index)]===1?riverGift(index):undefined});
    expect({done:c.roomClear(),kills:receipts,role:room.key,action:c.riverObjective()?.hint,player:[sim.player.x,sim.player.y,sim.player.hp]}).toMatchObject({done:true,kills:fight.enemies.length});
    expect(hits).toBeGreaterThan(0);expect(interactions).toBe(room.objects!.length);
    expect(c.enterRoom(stage==='approach'?riverRoomKey(index,'landing'):s.room,sim.checkpoint())).toBe(true);
   }finally{sim.dispose();}
  }
  expect(c.riverRescueStatus(index)).toBe('rescued');
  if(fresh){
   for(const room of afterBell[index])ledger(room);markCleared();
   expect(c.state.result?.reason).toBe('victory');expect(c.returnTown()).toBe(true);
   atHost();expect(c.reportQuest(quest.id,quest.host)).toBe(true);
   expect(c.equipItem(riverGift(index))).toBe(true);
  }else{c.finishRun('retreat');expect(c.returnTown()).toBe(true);}
 }
 if(fresh){expect(c.state.level).toBeGreaterThan(6);expect(c.state.defeated).toEqual(RIVER_STOPS.map(v=>v.boss));expect(c.chooseEnding('break')).toBe(true);}
 expect(results.length).toBe(12);expect(results.reduce((n,r)=>n+r.kills,0)).toBe(36);
 const reports=process.env.ASHEN_RIVER_QA_DIR;if(reports)writeFileSync(join(reports,mode+'.json'),JSON.stringify({mode,scope:'60 Hz local CombatSystem: genuine field inputs and kill receipts; parent-road combat is staged through the campaign ledger.',rooms:results,finalLevel:c.state.level,ending:c.state.ending},null,2));
},25000);
