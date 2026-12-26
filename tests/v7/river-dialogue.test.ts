import {readFileSync} from 'node:fs';
import {afterEach,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {runtime} from '../../src/game/Runtime';
import {SAVE_KEY} from '../../src/save/storage';
import {riverScene} from '../../src/data/riverScript';
import {riverCount} from '../../src/domain/riverWatch';
import type {PathId} from '../../src/data/advancedArts';

const old=readFileSync(new URL('../v2/fixtures/cxrp-mage-native-ending.raw.json',import.meta.url),'utf8');
function visit(){
 let saved=old;
 const c=Campaign.load({getItem:key=>key===SAVE_KEY?saved:null,setItem(key,value){if(key===SAVE_KEY)saved=value;}})!;
 runtime.campaign=c;
 runtime.attachScene('Town',()=>{});
 runtime.setScreen('play');
 return c;
}
afterEach(()=>{
 runtime.deferRiverStory();
 runtime.skipStoryStage();
 runtime.clearPanels();
 runtime.campaign=null;
 runtime.setScreen('title');
});
it('closing the desk before a lazy scene arrives or postponing a call cannot answer it',async()=>{
 const c=visit(),before=structuredClone(c.state);
 await runtime.openRiverStory(0);
 expect(runtime.getSnapshot().storyStage).toBeUndefined();
 runtime.openPanel('pause');
 runtime.openPanel('lore');
 const opening=runtime.openRiverStory(0);
 runtime.closePanel();
 await opening;
 expect(runtime.getSnapshot().storyStage).toBeUndefined();
 runtime.openPanel('journal');
 await runtime.openRiverStory(4);
 expect(runtime.getSnapshot().storyStage).toBeUndefined();
 await runtime.openRiverStory(0);
 runtime.skipStoryStage();
 runtime.skipStoryStage();
 expect(runtime.getSnapshot().storyStage?.scene.beats[runtime.getSnapshot().storyStage!.step].choices).toHaveLength(2);
 runtime.deferRiverStory();
 expect(c.state).toEqual(before);
 expect(runtime.getSnapshot().panels.map(p=>p.kind)).toEqual(['pause','journal']);
 runtime.closePanel();
 expect(runtime.paused).toBe(true);
 runtime.closePanel();
 expect(runtime.paused).toBe(false);
});
it('commits only a current button and replays its actual callback with the same hero',async()=>{
 const c=visit();
 runtime.openPanel('journal');
 await runtime.openRiverStory(0);
 runtime.skipStoryStage();
 const stage=runtime.getSnapshot().storyStage!;
 const wrongScene=riverScene(c.state,0)!;
 runtime.chooseStoryOption(wrongScene.beats.at(-1)!.choices![0]);
 expect(riverCount(c.state)).toBe(0);
 const [first,second]=stage.scene.beats[stage.step].choices!;
 runtime.chooseStoryOption(second);
 runtime.chooseStoryOption(first);
 const answer=runtime.getSnapshot().storyStage!;
 expect(riverCount(c.state)).toBe(1);
 expect(answer.scene.beats[answer.step].text).toContain('卸棚顶');
 const words=answer.scene.beats.map(beat=>[beat.speakerId,beat.text]);
 runtime.skipStoryStage();
 expect(c.switchProfession('guardian')).toBe(true);
 const before=structuredClone(c.state);
 await runtime.openRiverStory(0);
 const replay=runtime.getSnapshot().storyStage!.scene;
 expect(replay.beats.some(line=>line.choices)).toBe(false);
 expect(replay.beats.map(beat=>[beat.speakerId,beat.text])).toEqual(words);
 runtime.skipStoryStage();
 expect(c.state).toEqual(before);
 runtime.closePanel();
 expect(runtime.paused).toBe(false);
});
it('seven leads notice different signs at each bell and neither path exceeds a six-beat scene',()=>{
 const roles:PathId[]=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'];
 const clues=Array.from({length:6},()=>new Set<string>());
 for(const role of roles){
  const c=Campaign.load({getItem:()=>old,setItem(){}})!;
  if(role==='mage'||role==='swordsman'){
   c.state.classId=role;
   delete c.state.profession;
  }else expect(c.switchProfession(role)).toBe(true);
  for(let i=0;i<6;i++){
   const scene=riverScene(c.state,i)!;
   const lead=scene.beats.find(b=>b.speakerId===role)!;
   clues[i].add(lead.text);
   for(const choice of scene.beats.at(-1)!.choices!){
    const lines=[...scene.beats,...choice.river!.response];
    expect(lines).toHaveLength(6);
    for(const b of lines)expect([...b.text].length,b.text).toBeLessThanOrEqual(45);
   }
   expect(c.answerRiver(i,i%2?'answer':'divert')).toBe(true);
  }
 }
 expect(clues.map(s=>s.size)).toEqual([7,7,7,7,7,7]);
});
