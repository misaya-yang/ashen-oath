import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content,validateContent} from '../../src/data/content';
import {districtDesk,districtHostArt} from '../../src/data/districtDesks';
import {CARE,FIELD_MED,ROPE_COPY,REGIONAL_CHART,SLING,SOUNDING,withDistrictRoster} from '../../src/data/districtRoster';

const from=(file:string)=>new Campaign(JSON.parse(readFileSync(new URL('../v2/fixtures/'+file+'.raw.json',import.meta.url),'utf8')),null);
function desk(c:Campaign,id:string){const p=c.currentTown().peoplePositions[id];c.setTownPosition(p.x,p.y);}
function clear(c:Campaign){for(const e of c.spawns().sort((a,b)=>a.pack-b.pack))expect(c.recordKill(e.id,e.definition.id)).toBe(true);}
it('freezes the new regional ledger on true departure only; every existing in-flight save still uses its original roster',()=>{
 expect(validateContent()).toEqual([]);
 const old=from('first-sword-kiln-rise-retreat');
 expect(old.state.run?.events[REGIONAL_CHART]).not.toBe(true);expect(old.spawns().map(s=>s.definition.id)).toEqual(['ashbone','cinderbow','ashbone']);
 const towns=['greyharbor','moonquay','frostwatch'];
 const desks=towns.flatMap(t=>['smith','mentor','merchant'].map(n=>districtDesk(t,n)!));
 expect(new Set(desks.map(x=>x.texture)).size).toBe(9);expect(desks.filter(s=>s.service)).toHaveLength(3);
 expect(new Set(['scribe','pilot','standard'].map(k=>districtHostArt(k).texture)).size).toBe(3);
 const changed:string[]=[];let more=0;for(const d of Object.values(content.dungeons)){
   const chart=withDistrictRoster(d,{[REGIONAL_CHART]:true});for(let i=0;i<d.rooms.length;i++){
    const a=d.rooms[i],b=chart.rooms[i],roster=(x:typeof a)=>[...x.foes,...x.reinforcements??[]].map(f=>f.type);
    if(roster(a).join()===roster(b).join())continue;changed.push(d.id+'/'+b.key);more+=roster(b).length-roster(a).length;
    for(const f of b.reinforcements??[])expect(b.reinforcements!.filter(x=>x.pack===f.pack).length).toBeLessThanOrEqual(3);
   }
 }
 expect(changed).toHaveLength(12);expect(more).toBe(5);
});
it('quay rope is a physical, optional entrance after the first fight, not a replacement for the old route',()=>{
 const c=from('q1-native-mage-greyharbor');expect(c.districtService('rope')).toBe(false);
 desk(c,'smith');expect(c.districtService('rope')).toBe(true);desk(c,'scribe');expect(c.acceptQuest('bell_wax','scribe')).toBe(true);
 expect(c.enterDungeon('waxarchive')).toBe(true);expect(c.state.run?.events[SLING]).toBe(true);
 expect(c.currentRoom()?.exits).toEqual(['stack','chief']);expect(c.doorOpen('chief')).toBe(false);
 const resume=new Campaign(JSON.parse(JSON.stringify(c.state)),null);expect(resume.currentRoom()?.exits).toEqual(['stack','chief']);
 clear(resume);expect(resume.inspectObject(ROPE_COPY,{x:963,y:489})).toBe(false);expect(resume.inspectObject('stamp',{x:790,y:386})).toBe(true);
 expect(resume.doorOpen('stack')).toBe(true);expect(resume.doorOpen('chief')).toBe(false);expect(resume.inspectObject(ROPE_COPY,{x:963,y:489})).toBe(true);
 expect(resume.state.run?.events.deposition).toBe(true);expect(resume.enterRoom('chief')).toBe(true);
});
it('choosing a berth changes two actual encounters, but not total reward or participants',()=>{
 const route=(alternate:boolean)=>{
  const c=from('native-first-moonquay-mage-natural');desk(c,'merchant');if(alternate)expect(c.districtService('sounding')).toBe(true);
  desk(c,'pilot');expect(c.acceptQuest('lantern_book','pilot')).toBe(true);expect(c.enterDungeon('lastferry')).toBe(true);
  const enemies=c.spawns(),ids=enemies.map(e=>e.definition.id),first=enemies.filter(e=>e.pack===0).map(e=>e.definition.id);
  expect(!!c.state.run?.events[SOUNDING]).toBe(alternate);clear(c);return {ids:ids.sort(),first,reward:c.state.run!.earned};
 };
 const front=route(false),back=route(true);expect(front.first).toContain('brineknight');expect(back.first).toContain('moon_fork');
 expect(front.ids).toEqual(back.ids);expect(front.reward).toEqual(back.reward);
});
it('a single field dressing requires reaching the issued cache after defeating the trench; it survives reload but never pays twice',()=>{
 const c=from('ctq-swordsman-post-q4');desk(c,'mentor');expect(c.districtService('care')).toBe(true);expect(c.enterDungeon('bonepass')).toBe(true);
 expect(c.state.run!.events[CARE]).toBe(true);const at={x:802,y:510};expect(c.inspectObject(FIELD_MED,at)).toBe(false);
 clear(c);const n=c.state.inventory.ember_vial||0;expect(c.inspectObject(FIELD_MED,{x:44,y:412})).toBe(false);
 expect(c.inspectObject(FIELD_MED,at)).toBe(true);expect(c.state.inventory.ember_vial).toBe(n+1);
 const again=new Campaign(JSON.parse(JSON.stringify(c.state)),null);expect(again.inspectObject(FIELD_MED,at)).toBe(false);expect(again.state.claims['district:medicine']).toBe(true);
});
