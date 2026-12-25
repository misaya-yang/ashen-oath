import {afterEach,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {SAVE_KEY} from '../../src/save/storage';
import {Campaign} from '../../src/domain/Campaign';
import {runtime} from '../../src/game/Runtime';
import {Results,WorldMapScene} from '../../src/game/scenes/Scenes';
import {Soundscape} from '../../src/game/audio/Soundscape';
import {audioProbe} from './support/offlineAudioProbe';
// Only Phaser's display lifecycle shell is replaced. Scene.create/update/exit, Campaign result,
// runtime pause reasons, music selection and gain envelopes are the production implementations.
vi.mock('phaser',()=>({default:{Scene:class{},Renderer:{WebGL:{RenderNodes:{RenderNode:class{},BatchHandlerQuadSingle:class{}}}},Loader:{File:class{}},WEBGL:2,BlendModes:{NORMAL:0,ADD:1},TintModes:{MULTIPLY:0,FILL:1}}}));
const load=(file:string)=>{
 const raw=readFileSync(new URL('../v2/fixtures/'+file,import.meta.url),'utf8');
 return Campaign.load({getItem:k=>k===SAVE_KEY?raw:null,setItem:()=>{throw Error('menu audio may not write a save');}})!;
};
afterEach(()=>{runtime.pause.clear();runtime.campaign=null;vi.unstubAllGlobals();});
it('the real WorldMap and Results scene hooks replace town by ending on a victory and release it on retreat; pause does not discard the saved sliders',async()=>{
 const p=audioProbe(),shell=()=>Object.assign({},p.scene as object,{textures:{getTextureKeys:()=>[]},cameras:{main:{setBackgroundColor:()=>{}}},scene:{start:()=>{}}});
 const map=Object.assign(new WorldMapScene(),shell()),result=Object.assign(new Results(),shell());
 let transport:Soundscape|undefined;
 try{
  const clock=(t:number,scene:Results|WorldMapScene)=>{p.advance(t);scene.update(1000*t,1000/60);};
  const town=load('ctq-mage-post-q4.raw.json');runtime.campaign=town;const original=structuredClone(town.state.settings);
  expect(original.muted).toBe(false);map.create();clock(0,map);transport=Soundscape.forGame(map);await transport.prepareScore();
  expect(runtime.getSnapshot().screen).toBe('map');expect(p.loops().map(n=>n.file)).toEqual(['assets/audio/bgm/bgm-town.ogg']);
  clock(.85,map);runtime.pause.add('focus');clock(1,map);clock(1.25,map);
  expect(p.loops()[0].ended).toBe(true);runtime.pause.remove('focus');clock(1.30,map);await transport.prepareScore();
  expect(p.loops().map(n=>n.file)).toEqual(Array(2).fill('assets/audio/bgm/bgm-town.ogg'));expect(town.state.settings).toEqual(original);
  const win=load('root-receipt-first-genuine.raw.json');expect(win.state.result?.reason).toBe('victory');runtime.campaign=win;
  result.create();clock(2,result);await transport.prepareScore();expect(runtime.getSnapshot().screen).toBe('results');
  expect(p.loops().at(-1)?.file).toBe('assets/audio/bgm/bgm-ending.ogg');expect(p.loops().filter(n=>n.file?.endsWith('bgm-ending.ogg'))).toHaveLength(1);
  const save=load('first-rootcourt-path-entry.raw.json');const ret=new Campaign(save.state,null);expect(ret.finishRun('retreat')?.reason).toBe('retreat');runtime.campaign=ret;
  result.create();clock(3,result);clock(3.85,result);
  expect(p.loops().filter(n=>!n.ended)).toEqual([]);expect(ret.state.result?.reason).toBe('retreat');
 }finally{transport?.destroy();p.cleanup();}
});
