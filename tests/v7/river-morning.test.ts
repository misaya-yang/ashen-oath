import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {crossings,type Crossing} from '../../src/data/crossings';
import {dayOff,shiftLetter} from '../../src/data/riverMorning';
import {RIVER_STOPS,riverFieldClaim} from '../../src/domain/riverWatch';
import {restoreCampaign} from '../../src/save/migrate';
import {SAVE_KEY} from '../../src/save/storage';

function home(){
 const raw=readFileSync(new URL('../v2/fixtures/cxrp-mage-native-ending.raw.json',import.meta.url),'utf8');
 return Campaign.load({getItem:k=>k===SAVE_KEY?raw:null,setItem(){}})!;
}
function travel(c:Campaign,site:Crossing,side:'road'|'risk',turnBack=false){
 expect(c.travelTown(site.town)).toBe(true);
 expect(c.enterDungeon(site.id,'explore')).toBe(true);
 for(let i=0;i<10;i++){
  const room=c.currentRoom()!;
  if(turnBack&&room.chief){expect(c.finishRun('retreat')).toBeTruthy();break;}
  for(const m of c.spawns().sort((a,b)=>a.pack-b.pack))expect(c.recordKill(m.id)).toBe(true);
  if(room.chief)break;
  for(const obj of room.objects??[])if(!c.state.run!.events[obj.id])expect(c.inspectObject(obj.id,obj)).toBe(true);
  if(room.escort)for(let j=0;j<250&&!c.roomClear();j++)c.advanceEscort(.1,c.state.run!.escortX??room.escort.start,room.escort.y,false);
  expect(c.enterRoom(room.exits.length===2?side:room.exits[0])).toBe(true);
 }
 expect(c.state.result?.reason).toBe(turnBack?'retreat':'victory');
 expect(c.returnTown()).toBe(true);
}
it('a rescued crew signs in on victory, independently of unspent stamps or repeat attempts',()=>{
 const c=home(),site=crossings[0];
 expect(dayOff(c.state)).toBeUndefined();
 for(let i=0;i<6;i++)expect(c.answerRiver(i,'answer')).toBe(true);
 expect(dayOff(c.state)).toBeUndefined();
 for(const [i] of RIVER_STOPS.entries())c.state.claims[riverFieldClaim(i)]=true; // This test tracks district receipts after the played rescue.
 expect(dayOff(c.state)?.lines.join('')).toContain('一文钱');
 travel(c,site,'risk',true);
 expect(shiftLetter(c.state,site)).toBeUndefined();
 travel(c,site,'road');
 const before=shiftLetter(c.state,site)!;
 expect(before.lines.join('')).toContain('隔着院墙');
 expect(before.lines.join('')).not.toContain('掌心飞出去');
 expect(before.lines.join('')).toContain('三队');
 travel(c,site,'road');
 expect(shiftLetter(c.state,site)).toEqual(before);
 travel(c,site,'risk');
 const s=restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!;
 expect(shiftLetter(s,site)?.lines.join('')).toContain('掌心飞出去');
 expect(shiftLetter(s,site)?.lines.join('')).toContain('隔着院墙');
 expect(dayOff(s)?.help).toBe(1);
 for(const other of crossings.slice(1))travel(c,other,'risk');
 expect(dayOff(c.state)?.lines.join('')).toContain('六班人齐了');
 expect(c.state.ending).toBe('break');
});
it('an older completed crossing does not falsely remember an unwitnessed branch',()=>{
 const c=home();
 c.state.clears[crossings[0].id]=5;
 for(let i=0;i<6;i++)c.answerRiver(i,'divert');
 for(const [i] of RIVER_STOPS.entries())c.state.claims[riverFieldClaim(i)]=true;
 const before=structuredClone(c.state);
 expect(shiftLetter(c.state,crossings[0])?.lines.join('')).toContain('晒炭');
 expect(shiftLetter(c.state,crossings[0])?.lines.join('')).not.toMatch(/隔着院墙|掌心飞出去/);
 expect(c.state).toEqual(before);
 c.state.ending=null;
 expect(dayOff(c.state)).toBeUndefined();
 expect(shiftLetter(c.state,crossings[0])).toBeUndefined();
});
