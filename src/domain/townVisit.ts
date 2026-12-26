import {content} from '../data/content';
import {townResidentName} from '../data/districtDesks';
import {frontier} from '../data/frontiers';
import {legends} from '../data/nightLegends';
import {nightHunt} from '../data/nightHunts';
import {bondVisit, CORE_TOWN_NPC_IDS, type CoreTownNpcId} from '../data/v7NarrativeCore';
import type {Campaign} from './Campaign';

export type TownVisit = {town:string; id:string; label:string};

// Route validation also runs in the roster's Runtime. Keep the full spoken
// directions on the journey side and share just this travel decision.
export function lampTravelTown(c:Campaign,quest:ReturnType<Campaign['trackedMission']>){
  const town=quest?.town??'sanctuary';
  return town!==c.state.town&&c.townUnlocked(town)?town:undefined;
}

/** Match the actual resident, not a desk with the same service ID in another district. */
export function residentPoint(town:string,id:string) {
  const city=content.towns[town];
  if(!city)return;
  if(id==='xiaohe'&&town==='sanctuary'){
    const keeper=city.peoplePositions.keeper;
    return {x:keeper.x-66,y:keeper.y+2};
  }
  if(city.people.includes(id))return city.peoplePositions[id];
}

export function questVisit(c:Campaign,questId:string):TownVisit|undefined {
  const q=content.quests[questId];
  if(!q||!c.townUnlocked(q.town)||!residentPoint(q.town,q.host))return;
  const state=c.missionStatus(questId);
  if(state!=='available'&&state!=='ready')return;
  const who=townResidentName(q.town,q.host).split('·').at(-1);
  return {town:q.town,id:q.host,label:'找'+who+(state==='ready'?'交付':'接取')+' · '+q.title};
}

export function heartVisit(c:Campaign,id:CoreTownNpcId):TownVisit|undefined {
  if(!CORE_TOWN_NPC_IDS.includes(id))return;
  const story=bondVisit(c.state,id);
  if(!story)return;
  const who=id==='xiaohe'?'小禾':townResidentName('sanctuary',id).split('·').at(-1);
  return {town:'sanctuary',id,label:'找'+who+' · '+story.title};
}

export function nextHeartVisit(c:Campaign) {
  // The scorched tag can only be handed over before defeating Mia.
  for(const id of ['wanderer','xiaohe','mentor','smith','keeper'] as const){
    const visit=heartVisit(c,id);
    if(visit)return {...visit,id};
  }
}

/** Never let a replay consume the wrong receipt or replace a tracked mission. */
export function resultVisit(c:Campaign):TownVisit|undefined {
  const {result:r,run,route}=c.state;
  if(route!=='results'||!r||r.delve||r.reason!=='victory'||r.runId!==run?.id||r.dungeon!==run.dungeon)return;
  const night=nightHunt(r.dungeon);
  if(night?.rank===7&&c.townUnlocked(night.town)){
    const {host,relic}=legends[night.army];
    return {town:night.town,id:host,label:'找'+townResidentName(night.town,host).split('·').at(-1)+' · '+relic};
  }
  // Frontiers have their own returning witness, next hunt and scouting controls.
  if(frontier(r.dungeon))return;
  const q=content.quests[r.mission];
  if(!q||q.dungeon!==r.dungeon)return;
  if(c.missionStatus(q.id)==='ready')return questVisit(c,q.id);
  const tracked=c.trackedMission();
  if(tracked&&c.missionStatus(tracked.id)==='ready')return questVisit(c,tracked.id);
  const personal=nextHeartVisit(c);
  if(personal)return personal;
  if(tracked)return questVisit(c,tracked.id);
  if(!c.state.ending&&c.missionStatus('q6')==='complete')return {town:'sanctuary',id:'keeper',label:'找璃灯 · 走向环心'};
}
