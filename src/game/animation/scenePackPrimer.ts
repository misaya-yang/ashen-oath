import type {PathId} from '../../data/advancedArts';
import {PROLOGUE_SCENE_ID} from '../../data/prologue';
import type {Campaign} from '../../domain/Campaign';
import {firstExpedition,VAULT_FOE_IDS,VAULT_ROOM} from './assetFamilies';
import {loadPack} from './packTransport';

// This module can be imported by the roster. Keep the Phaser graph and the
// full scene inventory out of it. Nothing is requested before a real choice.
type Packs=Record<string,[path:string,bytes:number]>;
const packs:Packs|undefined=import.meta.env.ASHEN_START_PACKS;
export function entryPacks(scene:string,path:PathId,campaign?:Campaign){
  if(scene!=='Dungeon'&&scene!=='Town'&&scene!=='Training')return [];
  const battle=scene!=='Town';
  const names=new Set<string>();
  if(path==='swordsman'){
    if(battle)names.add('v3_hero_sword');
  }else if(path==='mage')names.add('mage');
  else names.add('job-'+path).add('movement');
  names.add('magic').add('contact');
  if(battle)names.add('omens');
  if(scene==='Town'){
    names.add('surface').add('town').add('doors');
    if(campaign?.state.town==='sanctuary')names.add('sanctuary');
  }else if(scene==='Training'){
    names.add('surface').add('doors').add('loot').add('sanctuary');
  }else if(campaign){
    const room=campaign.currentRoom();
    if(room){
      if(room.sceneId!==VAULT_ROOM)names.add('surface');
      if(room.sceneId!==PROLOGUE_SCENE_ID)names.add('doors').add('loot');
      // Inspect the same surviving roster as preloadCombatActors, including
      // ambushes. Do not roll encounters or advance the room on a preload.
      for(const {definition:foe} of [...campaign.spawns(),...campaign.pillarSpawns()]){
        if(VAULT_FOE_IDS.has(foe.visualId)||foe.visualId==='votive')names.add('movement');
        const family=firstExpedition[foe.id];
        if(family&&!foe.visualId.startsWith('actor:'))names.add(family);
      }
    }
  }
  return [...names];
}

let generation=0;
export function stopPriming(){generation++;}

export function primeJourney(scene:string,path:PathId,campaign?:Campaign){
  if(!packs)return;
  // Leave room for the engine and its imports, including on browsers that
  // ignore Fetch Priority. Only the prefetch is capped. Once the real scene
  // takes over its own queue decides which outstanding transfers to start.
  const turn=++generation;
  // Start the largest families first so the last slot is a small transfer.
  const queue=entryPacks(scene,path,campaign).map(name=>packs[name]).filter(Boolean).sort((a,b)=>b[1]-a[1]);
  const next=()=>{
    if(turn!==generation)return;
    const pack=queue.shift();
    if(pack)void loadPack(...pack,'low').then(next);
  };
  for(let i=0;i<8;i++)next();
}
