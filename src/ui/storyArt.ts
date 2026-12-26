import sanctuary from '../../assets/bg-sanctuary-hd.webp?url';
import type {PathId} from '../data/advancedArts';
import {company} from '../data/company';
import {districtHostArt} from '../data/districtDesks';
import {XIAOHE_ART} from '../data/prologue';
import {isCorePortrait,v7BossPortrait,v7ExpressionSheet,type StoryScene} from '../data/v7NarrativeCore';

// Match the hall's hashed URL so the prologue can reuse the scene already
// decoded for the roster. Authored scene data keeps its portable asset paths.
export function storyBackdrop(path:string){
 return path==='assets/bg-sanctuary-hd.webp'?sanctuary:path;
}

export interface StoryPortraitArt {
 kind:'expression'|'boss'|'bust'|'body';
 src:string;
 fallback?:string;
}

function npcArt(id:string){
 if(id==='xiaohe')return XIAOHE_ART;
 if(id==='ivra')return 'assets/world/ivra-lamplighter.webp';
 return districtHostArt(id)?.path??'assets/npcbody-'+id+'.png';
}

export function storyPortrait(speakerId:string,playerPath:PathId):StoryPortraitArt{
 const id=speakerId==='player'?playerPath:speakerId;
 if(Object.hasOwn(company,id))return {kind:'bust',src:'assets/vault/busts/'+id+'.webp'};
 if(id==='sangjiu')return {kind:'expression',src:'assets/v7/expr-sangjiu.webp'};
 if(isCorePortrait(id)){
  const fallback=id==='aether'?v7BossPortrait('ringless')??undefined:npcArt(id);
  return {kind:'expression',src:v7ExpressionSheet(id),fallback};
 }
 const boss=v7BossPortrait(id);
 return boss?{kind:'boss',src:boss}:{kind:'body',src:npcArt(id)};
}

// Keep only enough decoded art for a backdrop and a pair of speakers. The
// stage never awaits these hints. An image error falls back in the visible UI.
const recent=new Map<string,HTMLImageElement>();
function warmImage(src:string,priority:'high'|'low'){
 if(typeof Image==='undefined')return;
 const previous=recent.get(src);
 if(previous){
  if(priority==='high')previous.fetchPriority=priority;
  recent.delete(src);
  recent.set(src,previous);
  return;
 }
 const image=new Image();
 image.fetchPriority=priority;
 image.decoding='async';
 image.onerror=()=>{if(recent.get(src)===image)recent.delete(src);};
 image.src=src;
 recent.set(src,image);
 if(recent.size>3)recent.delete(recent.keys().next().value!);
 void image.decode?.().catch(()=>{});
}

export function warmStory(scene:StoryScene,playerPath:PathId){
 const first=scene.beats[0];
 if(!first)return;
 warmImage(storyPortrait(first.speakerId,playerPath).src,'high');
 if(scene.backdrop)warmImage(storyBackdrop(scene.backdrop),'low');
}

export function warmNextSpeaker(scene:StoryScene,step:number,playerPath:PathId){
 const current=scene.beats[step],next=scene.beats[step+1];
 if(!current||current.choices?.length||!next)return;
 const src=storyPortrait(next.speakerId,playerPath).src;
 if(src!==storyPortrait(current.speakerId,playerPath).src)warmImage(src,'low');
}
