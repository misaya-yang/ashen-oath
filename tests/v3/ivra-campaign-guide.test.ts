import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {districtDesk,townResidentName} from '../../src/data/districtDesks';
import {Campaign} from '../../src/domain/Campaign';
import {campaignWaybill,lampDestination} from '../../src/domain/lamplighter';
import {runtime} from '../../src/game/Runtime';

const load=(file:string)=>new Campaign(JSON.parse(readFileSync(new URL('../v2/fixtures/'+file+'.raw.json',import.meta.url),'utf8')),null);
function walkTo(c:Campaign,stop:string){
 const p=lampDestination(c.currentTown(),stop)!;
 c.setTownPosition(p.x,p.y);
}

it('takes a prior save from a real receipt back to the original quest host and onward to greyharbor',()=>{
 const c=load('root-receipt-first-genuine');
 const before=c.state.runes;
 expect(c.returnTown()).toBe(true);
 const returned=campaignWaybill(c);
 expect(returned.task).toContain('交付委托');
 expect(returned.action).toEqual({kind:'trail',stop:'keeper',label:'照路去交根誓印'});
 expect(c.reportQuest('q1','ivra')).toBe(false);
 expect(c.state.runes).toBe(before);
 walkTo(c,'keeper');
 expect(c.reportQuest('q1','keeper')).toBe(true);
 const onward=campaignWaybill(c);
 expect(onward.line).toContain('小船');
 expect(onward.action).toMatchObject({kind:'travel',town:'greyharbor'});
 expect(c.travelTown('greyharbor')).toBe(true);
 expect(campaignWaybill(c).action).toMatchObject({kind:'trail',stop:'scribe'});
 walkTo(c,'scribe');
 expect(c.acceptQuest('q2','scribe')).toBe(true);
 expect(campaignWaybill(c).action).toMatchObject({kind:'expedition',dungeon:'belltower'});
 expect(c.canEnter('belltower')).toBe(true);
 expect(c.state.route).toBe('town');
});

it('offers distinct greetings in the four towns, returning to the final host after the furnace',()=>{
 const ports=[
  [Campaign.newGame('mage','standard',null),'sanctuary','keeper','靴扣'],
  [load('q1-native-mage-greyharbor'),'greyharbor','scribe','弦生'],
  [load('native-first-moonquay-mage-natural'),'moonquay','pilot','织沫'],
  [load('mi7-swordsman-post-q3'),'frostwatch','standard','赤穗']
 ] as const;
 for(const [c,town,host,word] of ports){
  if(c.state.town!==town)expect(c.travelTown(town)).toBe(true);
  expect(lampDestination(c.currentTown(),'ivra')).toBeDefined();
  const bill=campaignWaybill(c);
  expect(bill.line).toContain(word);
  expect(bill.action).toMatchObject({kind:'trail',stop:host});
 }
 const last=load('cxrp-swordsman-post-q5-ending-gate');
 expect(campaignWaybill(last).action).toMatchObject({kind:'travel',town:'sanctuary'});
 expect(last.travelTown('sanctuary')).toBe(true);
 expect(campaignWaybill(last).line).toContain('第一把椅子');
 expect(campaignWaybill(last).action).toMatchObject({kind:'trail',stop:'keeper'});
});

it('can read either the tracked local commission or the main turn without changing the save',()=>{
 const c=load('ctq-swordsman-post-q4');
 walkTo(c,'smith');
 expect(c.acceptQuest('gate_axle','smith')).toBe(true);
 const snapshot=JSON.stringify(c.state);
 expect(campaignWaybill(c).action).toMatchObject({kind:'expedition',dungeon:'axleworks'});
 expect(campaignWaybill(c,true).action).toMatchObject({kind:'trail',stop:'standard'});
 expect(JSON.stringify(c.state)).toBe(snapshot);
 expect(townResidentName('frostwatch','smith')).toContain('冬钉');
 expect(content.quests.gate_axle.report).toContain('冬钉');
});

it('greets a return to greyharbor and keeps the next destination locked until the bell is reported',()=>{
 const c=load('first-bell-for-delivery-focus');
 expect(c.returnTown()).toBe(true);
 expect(campaignWaybill(c).line).toContain('港簿');
 expect(campaignWaybill(c).action).toMatchObject({kind:'trail',stop:'scribe'});
 expect(c.townUnlocked('moonquay')).toBe(false);
 walkTo(c,'scribe');
 expect(c.reportQuest('q2','scribe')).toBe(true);
 expect(campaignWaybill(c).action).toMatchObject({kind:'travel',town:'moonquay'});
});

it('guides an old ending save to the original final decision, then to open routes after choosing',()=>{
 const c=load('earned-native-unselected-ending');
 expect(campaignWaybill(c).action).toMatchObject({kind:'trail',stop:'keeper'});
 expect(campaignWaybill(c).directions).toContain('誓言');
 expect(c.chooseEnding('break')).toBe(true);
 expect(campaignWaybill(c).action).toMatchObject({kind:'trail',stop:'gate'});
 expect(campaignWaybill(c).directions).toContain('回看结局');
});

it('only follows an actual guide trip from Ivra’s town dialogue and keeps the selected quest intact',()=>{
 const c=load('mi7-swordsman-post-q3'),paths:string[]=[];
 try{
  runtime.campaign=c;
  runtime.attachScene('Town',path=>paths.push(path));
  runtime.setScreen('play');
  runtime.followLampGuide('frostwatch',false);
  expect(paths).toEqual([]);
  runtime.openPanel('dialogue','ivra');
  runtime.followLampGuide('sanctuary',false);
  expect(paths).toEqual([]);
  expect(c.state.town).toBe('moonquay');
  runtime.followLampGuide('frostwatch',false);
  expect(paths).toEqual(['Town']);
  expect(c.state.town).toBe('frostwatch');
  expect(c.trackedMission()?.id).toBe('q4');
  expect(runtime.getSnapshot().panels).toEqual([]);
 }finally{
  runtime.attachScene('Town',()=>{});
  runtime.campaign=null;
  runtime.setScreen('title');
 }
});

it('keeps one shared forge ledger while the four smiths serve under different local names and art',()=>{
 const c=load('ctq-swordsman-post-q4');
 const roster=Object.values(content.towns).map(t=>townResidentName(t.id,'smith'));
 expect(new Set(roster).size).toBe(4);
 expect(['greyharbor','moonquay','frostwatch'].map(t=>districtDesk(t,'smith')?.texture)).toEqual([
  'npc:harbor-coiler','npc:moon-smith','npc:frost-smith'
 ]);
 for(const town of Object.keys(content.towns)){
  expect(c.travelTown(town)).toBe(true);
  walkTo(c,'smith');
  const old=c.state.forge.weapon,runes=c.state.runes,cost=c.forgeCost('weapon');
  expect(c.upgrade('weapon')).toBe(true);
  expect(c.state.forge.weapon).toBe(old+1);
  expect(c.state.runes).toBe(runes-cost);
 }
});

it('a recovered original and an issued dressing stay off the shopping list after retreat and reload',()=>{
 const page=load('sword-bell-chief-before-hook');
 expect(page.bellRollRecovered()).toBe(true);
 expect(page.finishRun('retreat')?.reason).toBe('retreat');
 expect(page.returnTown()).toBe(true);
 const back=new Campaign(JSON.parse(JSON.stringify(page.state)),null);
 expect(campaignWaybill(back,true).line).toContain('原页收好了');
 expect(campaignWaybill(back,true).line).not.toContain('想带回原页');
 const c=load('mi7-swordsman-post-q3');
 expect(c.travelTown('frostwatch')).toBe(true);
 walkTo(c,'standard');expect(c.acceptQuest('q4','standard')).toBe(true);
 walkTo(c,'mentor');expect(c.districtService('care')).toBe(true);
 expect(campaignWaybill(c,true).line).toContain('备好了');
 expect(c.enterDungeon('bonepass')).toBe(true);
 for(const foe of c.spawns())expect(c.recordKill(foe.id,foe.definition.id)).toBe(true);
 expect(c.inspectObject('field-dressing',{x:802,y:510})).toBe(true);
 expect(c.finishRun('retreat')?.reason).toBe('retreat');
 expect(c.returnTown()).toBe(true);
 const after=new Campaign(JSON.parse(JSON.stringify(c.state)),null);
 expect(after.missionStatus('q4')).toBe('active');
 expect(campaignWaybill(after,true).line).toContain('已经拿走');
 expect(after.districtService('care')).toBe(false);
});
