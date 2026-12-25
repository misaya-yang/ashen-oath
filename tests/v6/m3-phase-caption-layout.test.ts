import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {phaseCaptionPosition,readCaptionSpace,type Box} from '../../src/game/vfx/phaseCaptionLayout';
import {bossPhaseCue} from '../../src/data/bossPhaseCues';
const box=(x:number,y:number,w:number,h:number):Box=>({left:x,top:y,right:x+w,bottom:y+h});
const width=(b:Box)=>b.right-b.left,height=(b:Box)=>b.bottom-b.top;
/** Rectangular disjointness with real CSS-pixel margins, not an assertion on
 * the solver's chosen side. No input or frame buffer is altered here. */
const gap=(a:Box,b:Box)=>Math.max(b.left-a.right,a.left-b.right,b.top-a.bottom,a.top-b.bottom);
type Actor={shape:{head:{x:number;y:number};foot:[number,number]}};
type Shot={boss:Actor&{id:string};player:Actor;left:number;top:number;width:number;height:number};
function shot(id:string):Shot{
 const path=new URL('../../design/playtest/v6/M3/candidate-frames-'+id+'.json',import.meta.url);
 const {frames}=JSON.parse(readFileSync(path,'utf8')) as {frames:{label:string;sample:Shot}[]};
 return frames.find(f=>f.label==='quote')!.sample;
}
const actor=(a:Actor)=>({head:a.shape.head,foot:{x:a.shape.foot[0],y:a.shape.foot[1]}});
function cssCaption(p:{x:number;y:number},a:Box,v:Box,w:number,h:number){
 const dx=width(a)/width(v),dy=height(a)/height(v),l=a.left+(p.x-w/2-v.left)*dx,b=a.top+(p.y-v.top)*dy;
 return box(l,b-h*dy,w*dx,h*dy);
}
function readViaDom(canvasBox:Box,stageBox:Box,slots:[string,Box][]){
 const node=(b:Box)=>({getBoundingClientRect:()=>b}),stage=node(stageBox),selector:string[]=[];
 const obj={...node(canvasBox),closest:(which:string)=>which==='#stage'?stage:null,ownerDocument:{querySelectorAll:(s:string)=>{
   selector.push(s);return slots.filter(([key])=>s.split(',').includes(key)).map(([,b])=>node(b));}}};
 return {space:readCaptionSpace(obj as unknown as HTMLCanvasElement)!,selector};
}
const solid:[string,Box][]=[['.player-hud',box(14,8,326,109)],['.boss-hud',box(435,13,410,100)],['.boss-callout',box(596,85,90,25)],
 ['.location-hud',box(884,15,295,72)],['.dungeon-minimap',box(1145,104,120,74)],['.combo-counter',box(24,142,225,54)]];
const furnace:[string,Box][]=[['.blood-moon-hud',box(443,96,394,69)],['.toast',box(540,172,199,30)]];
describe('M3 · the real speaker caption clears front-end HUD, camera, pan and crop',()=>{
 for(const id of ['frostking','marshal4'])for(const narrow of [false,true]){
  it(`${id} · ${narrow?'390×844 with horizontally cropped, panned phone canvas':'1280×720 with live boss / blood moon / toast'}`,()=>{
   const s=shot(id),v=box(s.left,s.top,s.width,s.height),b=actor(s.boss),p=actor(s.player);
   const text=bossPhaseCue(s.boss.id)!.line,w=Array.from(text).length*20+20,h=34;
   const cn=narrow?box(-198,211,720.2,405.109):box(0,0,1280,720),st=narrow?box(0,211,390,405.109):cn;
   const slots:[string,Box][]=narrow?[['.portrait-battle',box(0,15,390,196)],['.toast',box(0,211,230,37)],['.game-fullscreen-control button',box(330,6,53,45)],['.v6-actions',box(30,618,360,190)]]:
     id==='marshal4'?[...solid,...furnace]:solid;
   const {space}=readViaDom(cn,st,slots),pos=phaseCaptionPosition(space,v,b,p,w,h,14);
   expect(pos).toBeDefined();const r=cssCaption(pos!,cn,v,w,h);
   expect(r.left-st.left).toBeGreaterThanOrEqual(5.999);expect(st.right-r.right).toBeGreaterThanOrEqual(5.999);
   expect(r.top-st.top).toBeGreaterThanOrEqual(5.999);expect(st.bottom-r.bottom).toBeGreaterThanOrEqual(5.999);
   for(const [label,b] of slots)expect(gap(r,b),label).toBeGreaterThanOrEqual(5.999);
   // Confirm the raw archived desktop image had a real problem: the previous
   // clamp to worldView.top (not DOM) put the interior of both quotes inside the Boss bar.
   if(!narrow){const old=cssCaption({x:b.head.x,y:Math.max(v.top+h+18,b.head.y-14)},cn,v,w,h);
    expect(gap(old,solid[1][1])).toBeLessThan(0);}
  });
 }
 it('one side of the HUD can remain free; no unconditional fixed lower-third and no crop-edge wrap',()=>{
  const view=box(0,0,1280,720),side={head:{x:110,y:48},foot:{x:110,y:300}};
  const {space}=readViaDom(view,view,[['.boss-hud',box(435,13,410,105)]]);
  expect(phaseCaptionPosition(space,view,side,undefined,124,30,10)).toEqual({x:110,y:38});
  expect(phaseCaptionPosition(space,view,{head:{x:-130,y:90},foot:{x:-130,y:388}},undefined,120,30,10)).toBeUndefined();
 });
 it('never paints under a completely occupied aperture',()=>{
  const view=box(0,0,390,405),s={head:{x:220,y:60},foot:{x:220,y:320}};
  const {space}=readViaDom(view,view,[['.boss-hud',view]]);
  expect(phaseCaptionPosition(space,view,s,undefined,120,25,10)).toBeUndefined();
 });
});
