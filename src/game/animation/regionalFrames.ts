import registration from './regional-frames.json';
import type {ActorViewState} from '../../shared/types';
import type {FrameModel} from './frameModel';
import type Phaser from 'phaser';

// Left/top/right/bottom in the source atlas, planted root, grip and emitter
// relative to that crop, then pixels of world height per source pixel.
const cells=registration;
const models:Record<string,FrameModel[]>=Object.fromEntries(Object.entries(cells).map(([key,grid])=>[
 key,grid.map(([l,t,r,b,x,y,hx,hy,tx,ty,scale],frame):FrameModel=>({
   key,frame,layout:[r-l,b-t,x,y,y],origin:[x,y],scale,facing:1,hand:[hx,hy],tip:[tx,ty],emit:[tx,ty],
 })),
]));
const aligned=new WeakSet<Phaser.Textures.Texture>();
export function registerRegionalFrames(scene:Phaser.Scene){
 for(const [key,grid] of Object.entries(cells)){
   if(!scene.textures.exists(key))continue;
   const texture=scene.textures.get(key);if(aligned.has(texture))continue;
   grid.forEach(([l,t,r,b],i)=>texture.get(i).setSize(r-l,b-t,l,t));
   aligned.add(texture);
 }
}
export function regionalFrame(actor:ActorViewState,phase:number){
 const frames=models[actor.visualId];if(!frames)return;
 const action=actor.action;
 if(actor.dead||actor.stagger>0||actor.pose==='hurt'||actor.pose==='knockdown')return frames[5];
 if(action){
   if(action.phase==='startup')return frames[3];
   if(action.phase==='active'||action.elapsed-action.startup-action.active<.10)return frames[4];
   if(actor.statuses.opening>0)return frames[5];
 }
 if(actor.pose==='run'){
   const t=phase%1;
   return frames[t<.37?1:t<.50?0:t<.87?2:0];
 }
 return frames[0];
}
