import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {delveDungeon,deployDelve,newDelve,nextVaultPatrol,readDelve} from '../../src/data/delves';
import {SURVEY_EVIDENCE,SURVEY_ROOMS} from '../../src/data/expeditionSurvey';
import {CLOTH_WALKED,CLOTH_WORD} from '../../src/data/whiteClothPassage';
import {surveyTopics,xiaoheReply} from '../../src/domain/residentVoice';

const memory=()=>{const map=new Map<string,string>();return {
  getItem:(key:string)=>map.get(key)??null,setItem:(key:string,value:string)=>{map.set(key,value);},
};};
function clear(c:Campaign){
  for(const e of c.spawns())expect(c.recordKill(e.id,e.definition.id)).toBe(true);
}
function settleVault(c:Campaign){
  for(let i=0;i<7;i++){
    const r=c.currentRoom()!;
    clear(c);
    for(const o of r.objects??[]){
      expect(c.inspectObject(o.id,o)).toBe(true);
      clear(c);
    }
    if(!r.chief)expect(c.enterRoom(r.exits[0])).toBe(true);
  }
  expect(c.state.result?.reason).toBe('victory');
}

it('scouting becomes actual remembered evidence, not an auto-unlocked quest or additional payout',()=>{
  const store=memory();
  let c=Campaign.newGame('mage','standard',store);
  const desk=c.currentTown().peoplePositions.keeper;
  c.setTownPosition(desk.x,desk.y);
  expect(surveyTopics(c,'keeper').map(t=>t.title)).toEqual(['问路 · 沉炭旧道']);
  expect(surveyTopics(c,'smith')).toEqual([]);
  expect(c.acceptQuest('q1','keeper')).toBe(true);
  expect(c.enterDungeon('rootcourt')).toBe(true);
  clear(c);expect(c.enterRoom(SURVEY_ROOMS[0])).toBe(true);
  clear(c);expect(c.enterRoom(SURVEY_ROOMS[1])).toBe(true);
  const evidence=c.currentRoom()!.objects!.find(o=>o.id===SURVEY_EVIDENCE)!;
  expect(c.inspectObject(evidence.id,evidence)).toBe(false);
  clear(c);
  const money=c.state.runes,ledger=structuredClone(c.state.run!.earned);
  expect(c.inspectObject(evidence.id,{x:evidence.x+120,y:evidence.y})).toBe(false);
  expect(c.inspectObject(evidence.id)).toBe(false);
  expect(c.inspectObject(evidence.id,evidence)).toBe(true);
  expect(c.inspectObject(evidence.id,evidence)).toBe(false);
  expect(c.state.lore).toEqual([evidence.message]);
  expect(c.state.runes).toBe(money);
  expect(c.state.run!.earned).toEqual(ledger);
  c=Campaign.load(store)!;
  expect(c.state.lore).toEqual([evidence.message]);
  expect(c.inspectObject(evidence.id,evidence)).toBe(false);
  expect(c.finishRun('retreat')?.reason).toBe('retreat');
  expect(c.returnTown()).toBe(true);
  expect(c.missionStatus('q1')).toBe('active');
  expect(surveyTopics(c,'keeper')).toEqual([{title:'带回 · 送灯铜牌',text:expect.stringContaining('十二响')}]);
  expect(surveyTopics(c,'mentor')).toEqual([]);
});

it('小禾只为玩家已经完成的求助和改道回应，不替玩家完成委托',()=>{
  const c=Campaign.newGame('mage','standard',null);
  expect(xiaoheReply(c)).toBe('');
  c.state.flags.seventhLampHome=true;
  expect(xiaoheReply(c)).toContain('还记得树洞');
  c.state.quests.q1='complete';
  expect(xiaoheReply(c)).toContain('问问弦生');
  c.state.claims[CLOTH_WORD]=true;
  expect(xiaoheReply(c)).toContain('替我拉紧');
  c.state.flags[CLOTH_WALKED]=true;
  expect(xiaoheReply(c)).toContain('我自己系');
  c.state.ending='break';
  expect(xiaoheReply(c)).toContain('西桥灯不亮');
});

it('ordinary clears rotate the three regional units, while a retreat and a same-day challenge keep their declared patrols',()=>{
  const storage=memory();let c=Campaign.newGame('mage','standard',storage);
  expect(c.enterDelve('daily')).toBe(true);
  settleVault(c);
  expect(c.state.vaultPatrolClears).toBeUndefined();
  expect(c.returnTown()).toBe(true);
  expect(c.enterDelve('dungeon')).toBe(true);
  expect(c.currentDungeon()!.rooms[1].name).toBe('沉钟卫廊');
  settleVault(c);
  expect(c.state.vaultPatrolClears).toBe(1);
  c=Campaign.load(storage)!;
  expect(c.retryRun()).toBe(true);
  expect(c.currentDungeon()!.rooms[1].name).toBe('逆潮灯渠');
  expect(c.currentDungeon()!.rooms[3].name).toBe('熔角长庭');
  expect(c.currentDungeon()!.rooms[5].name).toBe('沉钟卫廊');
  const path=c.currentDungeon()!.rooms.map(r=>r.name);
  const original=c.state.run!.delve!;
  const initialRoster=c.roomBattle();
  c=Campaign.load(storage)!;
  expect(c.currentDungeon()!.rooms.map(r=>r.name)).toEqual(path);
  expect(c.state.run!.delve).toEqual(original);
  expect(c.roomBattle()).toEqual(initialRoster);
  expect(c.finishRun('retreat')?.reason).toBe('retreat');
  expect(c.retryRun()).toBe(true);
  expect(c.currentDungeon()!.rooms.map(r=>r.name)).toEqual(path);
  settleVault(c);
  expect(c.state.vaultPatrolClears).toBe(2);
  expect(c.retryRun()).toBe(true);
  expect(c.currentDungeon()!.rooms[1].name).toBe('熔角长庭');
});

it('on the exact same seed, the shifted chart changes reserve roles but not any credited enemy or boss',()=>{
  const run=newDelve('dungeon',31),shifted=nextVaultPatrol(run,1);
  const a=delveDungeon(run,'sanctuary'),b=delveDungeon(shifted,'sanctuary');
  const classify=(id:string)=>/\/reserve\d+-\d+$/.test(id);
  const paid=(spawns:ReturnType<typeof deployDelve>)=>spawns
    .filter(e=>!classify(e.id)).map(e=>[e.id,e.pack,e.definition]).sort((r,s)=>String(r[0]).localeCompare(String(s[0])));
  let different=0;
  for(const [i,ra] of a.rooms.entries()){
    const first=deployDelve(run,a,ra),next=deployDelve(shifted,b,b.rooms[i]);
    expect(next).toHaveLength(first.length);
    expect(paid(next)).toEqual(paid(first));
    expect(next.filter(e=>classify(e.id)).every(e=>!e.definition.reward&&!e.definition.xp)).toBe(true);
    if(next.some(e=>classify(e.id)&&first.find(r=>r.id===e.id)?.definition.id!==e.definition.id))different++;
  }
  expect(different).toBe(3);
  expect(readDelve(JSON.parse(JSON.stringify(run)))).toEqual(run);
  expect(readDelve(JSON.parse(JSON.stringify(shifted)))).toEqual(shifted);
  expect(readDelve({...shifted,patrol:7})).toEqual(run);
  const daily=newDelve('daily',31,'2026-12-17');
  expect(nextVaultPatrol(daily,9)).toBe(daily);
});

it('returns a rescued first-expedition hero to the Keeper, not Xiaohe’s reply',()=>{
 const c=Campaign.newGame('swordsman','explore',null);
 const keeper=c.currentTown().peoplePositions.keeper;
 c.setTownPosition(keeper.x,keeper.y);
 expect(c.acceptQuest('q1','keeper')).toBe(true);
 expect(c.enterDungeon('rootcourt')).toBe(true);
 c.state.flags.seventhLampHome=true;
 expect(c.finishRun('retreat')).toBeTruthy();
 expect(c.returnTown()).toBe(true);
 const p=c.state.townPosition;
 const distance=(x:number,y:number)=>Math.hypot(p.x-x,1.32*(p.y-y));
 expect(distance(keeper.x,keeper.y)).toBeLessThan(distance(keeper.x-62,keeper.y+2));
});

it('offers two distinct known guards on the second outing without changing its seed or paying twice',()=>{
 const source=Campaign.newGame('swordsman','standard',null);
 expect(source.enterDelve('dungeon')).toBe(true);
 settleVault(source);
 const old=structuredClone(source.state);
 const previews=source.vaultReplayScouts('standard');
 expect(new Set(previews.map(p=>p.title)).size).toBe(2);
 expect(previews.every(p=>p.hint.length>0)).toBe(true);
 expect(source.state).toEqual(old);
 const routes=previews.map(choice=>{
  const c=new Campaign(structuredClone(old),null);
  expect(c.retryRun('standard',undefined,choice.patrol)).toBe(true);
  const current=c.state.run!.delve!;
  expect(current).toMatchObject({patrol:choice.patrol});
  expect(c.currentDungeon()!.rooms[1].name).toEqual(choice.title);
  expect(c.state.runes).toEqual(old.runes);
  expect(c.state.run!.earned).toEqual({xp:0,runes:0,sp:0,drops:{}});
  expect(readDelve(current)).toEqual(current);
  return current.seed;
 });
 expect(routes[0]).toBe(routes[1]);
});
