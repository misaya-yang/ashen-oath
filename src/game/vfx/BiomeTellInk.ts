import type {BiomeTell} from '../combat/ArenaMechanics';
import {GROUND_DEPTH_SCALE} from '../combat/groundGeometry';
import {brush,point,shard,spray,type Pen} from './BossBrush';
import {cinders,type GroundEtching} from './GroundEtching';

const kiln={shade:0x631521,body:0xf14b21,edge:0xffdf91};
const tide={shade:0x164366,body:0x3599c7,edge:0xc7fff6};
const oath={shade:0x291539,body:0x924cbe,edge:0xf0caff};

/** World-space tells for the six room mechanics. Only the last second
 * before a periodic event carries a caption. Hazard shape and timing
 * always survive the effects toggle. */
export function biomeInk(g:Pen,v:BiomeTell,t:number,viewX:number,soft:boolean,wash?:GroundEtching){
 const {x,y,extent:r,side:d,kind,phase,progress:q}=v;
 const warn=phase==='warning',spent=phase==='spent';
 const heat=(soft?.78:1)*(warn?.58+.42*q:spent?1-q:.92);
 const lo=Math.max(0,viewX-810),hi=Math.min(x*2,viewX+810);
 if(kind==='kiln_fire'||kind==='tide_sluice'){
  const fire=kind==='kiln_fire',ink=fire?kiln:tide;
  // Only the shared bank is dangerous. The flow points into the wet or
  // burning half, never across the seam into the safe lane.
  cinders(g,lo,y,hi-lo,0,d*46,ink.body,ink.edge,heat,wash);
  for(let i=Math.floor(lo/83);i*83<hi;i++){
   const phase=t*(fire?4:2)+i*7.8,noise=Math.sin(phase),px=83*i+38+Math.cos(i*13)*15;
   const py=y+d*(49+20*noise),rise=warn?5+q*9:32+10*noise;
   if(fire){
    const drift=15*Math.cos(phase*.7);
    brush(g,ink,heat,rise*.17,point(px-22,py+6),point(px+17,py+4),
      point(px+drift-8,py-rise*.53),point(px+drift,py-rise),6);
    g.fillStyle(ink.edge,heat*.78).fillCircle(px+noise*10,py-rise-6,1.4);
    if(!warn&&wash)spray(g,ink,heat*.84,px,py,-1,(i+18+t*2)%1,23,3);
   }else{
    const run=warn?22+q*15:54;
    brush(g,ink,heat,rise*.16,point(px+run,py+6),point(px+19,py-12),
      point(px-8,py+5),point(px-run,py+noise*11),6);
    g.lineStyle(1.5,ink.edge,heat*.81).lineBetween(px-run+7,py+noise*11,px-run+15,py+noise*11-7);
   }
  }
  if(warn)return (d<0?'后道':'前道')+(fire?'将起火 · 换道或跳起':'将涨潮 · 向左推退');
 }else if(kind==='forge_hammer'){
  // The anvil is a vertical swath. Its two exposed sides stay fixed,
  // the converging embers are the hammer's descent, not a shrinking hitbox.
  for(const sign of [-1,1]){
   const edge=x+sign*r;
   cinders(g,edge,332,0,234,sign*47,kiln.body,kiln.edge,heat,wash);
   for(let i=0;i<5;i++){
    const py=354+i*47,px=x+sign*r*(spent?q:1-q*.8);
    if(!spent)shard(g,kiln,heat,px,py-46*(1-q),-sign*(20+12*q),7+9*Math.sin(i*3.7),5);
    else spray(g,kiln,heat,px,py,sign,q,67,6);
   }
  }
  if(warn)return '锻锤将落 · 引敌入中再跳起';
 }else if(kind==='frost_wind'){
  for(let i=0;i<14;i++){
   const speed=warn?.42:1.23,f=(t*speed+i*.618)%1;
   const px=lo+(hi-lo)*(d<0?1-f:f),py=345+(i*71)%206;
   const reach=d*(warn?64:163),h=Math.sin(t*4+i)*21;
   brush(g,tide,heat*Math.sin(f*Math.PI),2.7,point(px-reach,py),point(px-reach*.52,py+h),
    point(px-reach*.22,py-h),point(px,py),6);
   shard(g,tide,heat,px-9*d,py,14*d,-2,2.3);
  }
  if(warn)return (d<0?'向左':'向右')+'起风 · 跃起避风';
 }else{
  const bell=kind==='echo_bell',color=bell?0xffdf8a:oath.edge;
  const h=r/GROUND_DEPTH_SCALE;
  wash?.rim(x,y,r,h,color,heat*.68);
  g.lineStyle(1.25,color,heat*.59).strokeEllipse(x,y,r*2,h*2);
  if(bell){
   const k=warn?1-q:q;
   if(k>.01)g.lineStyle(warn?1.8:4,color,heat).strokeEllipse(x,y,r*2*k,h*2*k);
   if(warn)return '钟声将响 · 引敌入环破势';
  }else{
   // An actual solid source, with a diminishing crest bound to remaining HP.
   const high=45+43*q;
   g.fillStyle(oath.shade,.85).fillEllipse(x,y,56,16);
   shard(g,oath,heat,x,y,0,-high,21);
   shard(g,oath,heat,x,y-high-6,0,-19,8);
   for(const side of [-1,1]){
    const wave=Math.sin(t*2.7)*6;
    brush(g,oath,heat*.79,3,point(x+side*6,y-2),point(x+side*49,y-6),
      point(x+side*32,y-high*.56+wave),point(x+side*20,y-high*.81),7);
   }
  }
 }
}
