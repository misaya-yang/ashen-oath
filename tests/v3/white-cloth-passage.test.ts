import {describe,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {CLOTH_CHART,CLOTH_WALKED,CLOTH_WORD,withWhiteClothStair} from '../../src/data/whiteClothPassage';
import {HUNT_EDITION,HUNT_ROOM,storyRoute} from '../../src/data/returnHunts';
import {SAVE_KEY} from '../../src/save/storage';
import rescued from '../v2/fixtures/equip-growth-sword-greyharbor.raw.json';
import noRescue from '../v2/fixtures/q1-native-sword-greyharbor.raw.json';
import underway from '../v2/fixtures/first-sword-bell-vestry-natural-cpu.raw.json';
import ending from '../v2/fixtures/cxrp-swordsman-post-q5-ending-gate.raw.json';

function disk(data:unknown){
 const entries=new Map([[SAVE_KEY,JSON.stringify(data)]]);
 return {getItem:(k:string)=>entries.get(k)??null,setItem:(k:string,v:string)=>{entries.set(k,v);}};
}
function clear(c:Campaign){
 for(const e of c.spawns())expect(c.recordKill(e.id,e.definition.id)).toBe(true);
}
function begin(){
 const d=disk(rescued),c=Campaign.load(d)!;expect(c.acceptQuest('q2','scribe')).toBe(true);
 expect(c.deliverClothWord()).toBe(true);expect(c.enterDungeon('belltower')).toBe(true);
 clear(c);expect(c.enterRoom('vestry')).toBe(true);return {d,c};
}
describe('小禾的口信：救援、传话、取证和走过侧梯是四件不同的事',()=>{
 it('不替未救女孩传话；已救也必须亲至弦生案边，回信不动钱、等级、主线状态，重载不再发',()=>{
  const normal=Campaign.load(disk(noRescue))!;expect(normal.deliverClothWord()).toBe(false);
  expect(normal.acceptQuest('q2','scribe')).toBe(true);expect(normal.enterDungeon('belltower')).toBe(true);
  expect(normal.currentDungeon()?.rooms.find(r=>r.key==='vestry')?.exits).toEqual(['choir']);
  const d=disk(rescued),c=Campaign.load(d)!;c.setTownPosition(1000,510);expect(c.deliverClothWord()).toBe(false);
  const desk=content.towns.greyharbor.peoplePositions.scribe;c.setTownPosition(desk.x,desk.y);
  const prior=[c.state.xp,c.state.runes,c.state.level,c.missionStatus('q2'),c.state.trackedQuest];
  expect(c.deliverClothWord()).toBe(true);expect(c.state.claims[CLOTH_WORD]).toBe(true);
  expect([c.state.xp,c.state.runes,c.state.level,c.missionStatus('q2'),c.state.trackedQuest]).toEqual(prior);
  const reload=Campaign.load(d)!;expect(reload.deliverClothWord()).toBe(false);expect(reload.canEnter('belltower')).toBe(false);
 });
 it('清场和取真原页前两扇门都不开；之后原路线与近路均可选，不替玩家领取原唱席掉落或首领任务',()=>{
  const {d,c}=begin();
  expect(c.state.run?.events[CLOTH_CHART]).toBe(true);expect(c.currentRoom()?.exits).toEqual(['choir','chief']);
  expect(c.enterRoom('chief')).toBe(false);expect(c.inspectObject('bell_roll_note',{x:890,y:466})).toBe(false);
  clear(c);expect(c.doorOpen('choir')).toBe(false);expect(c.doorOpen('chief')).toBe(false);
  expect(c.inspectObject('bell_roll_note',{x:890,y:466})).toBe(true);
  const saved=d.getItem(SAVE_KEY)!;
  let r=Campaign.load(d)!;expect(r.questText('q2')).toContain('白布搬钟梯');
  expect(r.enterRoom('choir')).toBe(true);expect(r.state.flags[CLOTH_WALKED]).not.toBe(true);
  d.setItem(SAVE_KEY,saved);r=Campaign.load(d)!;
  const earned=structuredClone(r.state.run!.earned);expect(r.enterRoom('chief')).toBe(true);
  expect(r.state.run!.earned).toEqual(earned);
  expect(r.state.run!.visited).not.toContain('choir');expect(r.missionStatus('q2')).toBe('active');
  r=Campaign.load(d)!;expect(r.state.flags[CLOTH_WALKED]).toBe(true);expect(r.spawns().some(e=>e.definition.boss)).toBe(true);
  expect(r.state.run!.path).toEqual(['market','vestry','chief']);expect(r.state.claims['quest:q2']).not.toBe(true);
 });
 it('旧衣室中途档只保留原门，读取不重写；已完成回城追猎仍在原有岔门上',()=>{
  const d=disk(underway),raw=d.getItem(SAVE_KEY),c=Campaign.load(d)!;
  expect(c.seventhLampHome()).toBe(true);expect(c.currentRoom()?.key).toBe('vestry');
  expect(c.currentRoom()?.exits).toEqual(['choir']);expect(d.getItem(SAVE_KEY)).toBe(raw);
  const base=content.dungeons.belltower,hunt=storyRoute(base,HUNT_EDITION);
  const both=withWhiteClothStair(hunt,true);expect(both.rooms.find(r=>r.key==='script')?.exits).toContain(HUNT_ROOM);
  expect(both.rooms.find(r=>r.key==='vestry')?.exits).toEqual(['choir','chief']);
  expect(base.rooms.find(r=>r.key==='vestry')?.exits).toEqual(['choir']);
 });
 it.each(['break','rekindle'])('只在真正走过之后给 %s 结尾加一段，不修改选择或普通结尾',choice=>{
  const arrived=begin();clear(arrived.c);expect(arrived.c.inspectObject('bell_roll_note',{x:890,y:466})).toBe(true);
  expect(arrived.c.enterRoom('chief')).toBe(true);
  // Endgame fixture supplies unrelated chapter IV–VI state; branch receipts above were earned through real commands.
  const ordinary=Campaign.load(disk(ending))!,original=ordinary.epilogue();
  ordinary.state.ending=choice;const before=ordinary.epilogue();
  ordinary.state.flags.seventhLampHome=true;ordinary.state.claims[CLOTH_WORD]=true;
  expect(ordinary.epilogue()).toEqual(before);
  ordinary.state.flags[CLOTH_WALKED]=arrived.c.state.flags[CLOTH_WALKED];
  const after=ordinary.epilogue();expect(after).toHaveLength(before.length+1);
  expect(after.find(s=>s.includes('搬钟梯'))).toContain(choice==='break'?'西桥灯熄':'换班');
  expect(original).toEqual([]);
 });
});
