import {readFileSync} from 'node:fs';
import {createElement as h} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it} from 'vitest';
import {nightCommand,nightHunts,nightRole,preferNight,type NightHunt} from '../../src/data/nightHunts';
import {Campaign} from '../../src/domain/Campaign';
import {restoreCampaign} from '../../src/save/migrate';
import {runtime} from '../../src/game/Runtime';
import {NightBoard} from '../../src/ui/NightBoard';
const raw=readFileSync(new URL('../../design/playtest/v6/M7/earned/warehouse.json',import.meta.url),'utf8');
function recovered(c?:Campaign){return new Campaign(restoreCampaign(JSON.parse(c?JSON.stringify(c.state):raw),null)!,null);}
function complete(c:Campaign,hunt:NightHunt){
 expect(c.enterDungeon(hunt.id,'standard')).toBe(true);
 for(let n=0;n<12;n++){
  const room=c.currentRoom()!;
  for(const foe of c.spawns().sort((a,b)=>a.pack-b.pack))expect(c.recordKill(foe.id,foe.definition.id)).toBe(true);
  if(room.chief)break;
  expect(c.enterRoom(room.exits[0])).toBe(true);
 }
 expect(c.finishRun('victory')?.reason).toBe('victory');expect(c.returnTown()).toBe(true);
}
it.each([0,1,2,3,4,5])('军 %i：旧档只击破两名有名核心即可进军主，途中无须代打悬赏；首胜不重领、旧六席仍可进',army=>{
 let c=recovered();const group=nightHunts.filter(h=>h.army===army),[first,second]=nightCommand(army),lord=group[7],bounties=group.filter(h=>nightRole(h)==='bounty');
 expect(bounties).toHaveLength(5);expect(c.travelTown(lord.town)).toBe(true);
 const next=()=>preferNight(group.filter(h=>!c.state.clears[h.id]&&c.canEnter(h.id)))?.id;
 const seals=c.state.huntSeals??0;
 expect(next()).toBe(first.id);expect(c.canEnter(lord.id)).toBe(false);expect(c.canEnter(second.id)).toBe(false);
 complete(c,first);complete(c,first);c=recovered(c);
 expect(c.state.huntSeals).toBe(seals+1);expect(c.canEnter(lord.id)).toBe(false);expect(next()).toBe(second.id);
 complete(c,second);c=recovered(c);
 expect(next()).toBe(lord.id);expect(bounties.every(h=>c.canEnter(h.id)&&!c.state.clears[h.id])).toBe(true);
 complete(c,lord);complete(c,lord);expect(c.state.huntSeals).toBe(seals+5);expect(c.state.clears[lord.id]).toBe(2);
 const legacy=recovered();legacy.travelTown(lord.town);
 for(const x of group.filter(x=>x.rank<7&&x.id!==second.id))complete(legacy,x);
 const restored=recovered(legacy);expect(restored.state.clears[second.id]).toBeUndefined();expect(restored.canEnter(lord.id)).toBe(true);
 expect(restored.state.huntSeals).toBe(seals+6);
});
it('战册分组为12核心／6军主／30可选；48枚真实按钮可达，深链展开正确，翻阅绝不改档',()=>{
 const before=runtime.campaign,c=runtime.campaign=recovered();
 try{
 const state=JSON.stringify(c.state),roles=nightHunts.map(nightRole);
 expect(['captain','marshal','bounty'].map(r=>roles.filter(t=>t===r).length)).toEqual([12,6,30]);
 for(const army of [0,1,2,3,4,5]){
  const posts=nightHunts.filter(p=>p.army===army);
  for(const site of posts){
   const html=renderToStaticMarkup(h(NightBoard,{site,choose:()=>{},difficulty:'standard',setDifficulty:()=>{}}));
   expect(html.match(/data-dungeon=/g)).toHaveLength(8);
   for(const post of posts)expect(html).toContain('data-dungeon="'+post.id+'" data-night-role="'+nightRole(post)+'"');
   expect(/<details[^>]+ open/.test(html)).toBe(nightRole(site)==='bounty');
   expect(html).toContain('不影响追击军主');expect(html).toContain('首胜猎印');
  }
 }
 expect(JSON.stringify(c.state)).toBe(state);
 }finally{runtime.campaign=before;}
});
