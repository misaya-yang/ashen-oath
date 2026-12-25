import type {CombatEvent,CombatSnapshot,VisualSettings,ZoneViewState} from '../../shared/types';
import {isSignatureArt} from '../../data/signatureArts';
import {censerOrbit} from '../animation/skillVaultArt';
import {signatureInk} from './WeaponSignatureInk';
import {arcBolt,chain,clamp,curve,ember,gold,ice,iris,ivory,mint,motes,rim,stroke,tine,
 type Pen,type WeaponSockets} from './weaponInkBrush';

// Exact equipped IDs, not the atlas a learned variant happens to share.
const auxiliary=new Set([
 'aux_coal_hook','aux_heel_quake','aux_wandering_edges','aux_brazier_fan','aux_frost_shell','aux_frost_sink',
 'paladin_fall','paladin_cross','paladin_blessing','assassin_flurry','assassin_fan','assassin_cross',
 'guardian_reflect','guardian_boomerang','guardian_drop','priest_meteor','priest_rage','priest_spin',
 'elementalist_meteor','elementalist_lance','elementalist_blink',
 'swordsman_free','assassin_free','paladin_free',
]);
export const weaponMove=(id:string|undefined)=>!!id&&(auxiliary.has(id)||isSignatureArt(id));
type Mark={e:CombatEvent;age:number;life:number;rig?:WeaponSockets};
const follow=new Set(['hook-lift','well-lead','turn-fan','shield-mark','frost-arc','cross-brand','fury-wheel','frost-fan','counter-disc']);

function shock(g:Pen,floor:Pen,x:number,y:number,r:number,u:number,c:number,a:number){
 const h=r*(.33+.67*u*(2-u));
 for(const side of [-1,1]){
  curve(floor,x+side*h*.37,y-17,x+side*h*1.34,y,x+side*h*.47,y+32,5,c,a);
  for(let i=0;i<5;i++){
   const X=x+side*(h*(.43+i*.14)),Y=y+(i%3-1)*5;
   const v=(1-u)*(17+i*15%27);
   tine(floor,X,Y,X+side*v*.44,Y-v,4.7,c,a);
  }
 }
 motes(g,x,y,r*.74,167,u,c,a);
}
function reserve(g:Pen,floor:Pen,e:CombatEvent,rig:WeaponSockets,u:number,a:number){
 const x=e.x!,y=e.y!,z=e.z??0,d=e.dir??1,H=rig.hand,T=rig.tip;
 const tx=e.targetX??x,ty=e.targetY??y,id=e.moveId;
 const r=e.radius??130,fade=1-u;
 if(e.phase==='class-link'){
  const c=e.kind==='turn-fan'?iris:e.kind==='frost-arc'?ice:e.kind==='well-lead'?mint:gold;
  if(e.kind==='frost-arc')arcBolt(g,T,tx,ty-49,u,a);
  else if(e.kind==='shield-mark'||e.kind==='fury-wheel')shock(g,floor,tx,ty,89,u,e.kind==='fury-wheel'?ember:c,a);
  else if(e.kind==='counter-disc')curve(g,T.x,T.y,tx-d*29,ty-123,tx,ty-52,6,gold,a);
  else if(e.kind==='frost-fan')tine(g,T.x,T.y,tx,ty-48,7,ice,a);
  else curve(g,T.x,T.y,tx+d*76,ty-137,tx,ty-34,7,c,a);
  return;
 }
 if(e.type==='zone'){
  if(id==='aux_frost_sink'||id==='aux_frost_shell'){
   const n=id==='aux_frost_sink'?7:4;
   for(let i=0;i<n;i++){
    const b=i*6.283/n+u,dist=r*(1-.78*u);
    const X=x+Math.cos(b)*dist,Y=y+Math.sin(b)*dist*.36;
    tine(floor,X,Y,X-d*7,Y-28*fade,4,ice,a);
   }
  }else if(id==='priest_rage'){
   for(let i=0;i<9;i++){
    const theta=i*2.4+u*3,h=38+(i*23%83),X=x+Math.cos(theta)*(43+u*17);
    const pen=Math.sin(theta)>0?g:floor;
    curve(pen,X,y-7,X-d*27,y-h*.65,X+d*11,y-h*(.6+u),4,0xec482f,a*.8);
   }
   motes(g,T.x,T.y,63,118,u,ember,a);
   tine(g,H.x,H.y,T.x,T.y,7,ember,a);
  }else if(id==='priest_spin'){
   const sign=(e.id%2?1:-1)*d;
   curve(floor,x-sign*r,y,x,y+74,x+sign*r,y,6,ember,a*.87);
  }else if(id==='paladin_blessing'){
   for(let i=0;i<6;i++){
    const ang=i*1.0472;
    const X=x+Math.cos(ang)*r*.75,Y=y+Math.sin(ang)*r*.44;
    stroke(floor,X,Y-65*u,X,Y-65*u-19,2,gold,a);
   }
  }else if(id==='guardian_drop'||id==='priest_meteor'||id==='aux_heel_quake'||id==='elementalist_meteor'||id==='paladin_fall'){
   const c=id==='guardian_drop'||id==='paladin_fall'?gold:id==='aux_heel_quake'?mint:ember;
   shock(g,floor,x,y,r,u,c,a);
  }
  return;
 }
 if(id==='paladin_free'){
  const X=x+d*196;
  tine(g,H.x,H.y,X,y-62,8,gold,a);
  for(const k of [-1,1])tine(g,X-d*43,y-62+k*17,X,y-62,4,gold,a*.87);
 }else if(id==='swordsman_free'||id==='assassin_free'){
  for(const k of [-1,1])tine(g,H.x,H.y,T.x,T.y+k*21,5,id==='swordsman_free'?mint:iris,a);
 }else if(id==='assassin_flurry'){
  const side=Number(e.data?.beat??0)%2?-1:1;
  for(const k of [-1,1])curve(g,x-d*73,y-52+k*24,H.x,y-63+k*side*47,T.x+d*59,T.y-k*17,5,k<0?iris:0xef83ce,a);
 }else if(id==='assassin_cross'||id==='assassin_fan'||id==='aux_brazier_fan'||id==='elementalist_lance'){
  // The missiles themselves are live projectiles. Accent the short hand
  // motion only; a second spray would advertise imaginary collision lanes.
  const c=id==='aux_brazier_fan'?ember:id==='elementalist_lance'?ice:iris;
  const socket=rig.emit??T;
  tine(g,H.x,H.y,socket.x,socket.y,6,c,a);
  motes(g,socket.x,socket.y,52,69,u,c,a);
 }else if(id==='aux_wandering_edges'||id==='aux_coal_hook'){
  tine(g,H.x,H.y,T.x,T.y,7,mint,a);
  if(id==='aux_wandering_edges')curve(g,x+d*18,y-128,x+d*159,y-122,x+d*112,y-18-u*34,7,mint,a);
 }else if(id==='guardian_boomerang'){
  motes(g,H.x,H.y,54,78,u,gold,a);
 }else if(id==='paladin_fall'||id==='paladin_cross'||id==='aux_heel_quake'||id==='priest_meteor'){
  tine(g,H.x,H.y,T.x,T.y,8,id==='aux_heel_quake'?mint:gold,a);
  if(id==='paladin_fall')tine(g,x-d*37,y-181,x+d*34,y-3,11,gold,a);
 }else if(id==='elementalist_blink'){
  arcBolt(g,{x,y:y-z-62},tx,ty-42,u,a);
  motes(g,tx,ty,95,174,u,iris,a);
 }else if(id==='guardian_drop'||id==='elementalist_meteor'||id==='aux_frost_sink'){
  const c=id==='guardian_drop'?gold:id==='elementalist_meteor'?ember:ice;
  curve(floor,T.x,T.y,(T.x+tx)/2,Math.min(T.y,ty)-97,tx,ty-18,4,c,a*.63);
 }
}

export class WeaponArtInk {
 private readonly live:Mark[]=[];
 private link?:CombatEvent;
 clear(){this.live.length=0;this.link=undefined;}
 needsSocket(id?:string){
  return !!id&&(id==='guardian_reflect'||id==='priest_spin'||this.live.some(m=>
   m.e.type==='action'&&m.e.moveId===id&&
   (!m.rig||m.e.phase==='prime'||m.e.actorClass==='guardian'||m.e.actorClass==='priest')));
 }
 consume(e:CombatEvent){
  if(e.actorId!=='player'||e.x===undefined||e.y===undefined)return false;
  const link=e.phase==='class-link'&&follow.has(e.kind??'');
  if(!link&&!weaponMove(e.moveId))return false;
  if(e.type==='hit'||e.type==='projectile')return true;
  const signature=e.kind==='signature';
  if(signature){
   if(e.phase==='strike'&&['pass','well','rise'].includes(String(e.data?.variant)))this.link=e;
   if(e.phase==='prime'||e.phase==='finish')this.link=undefined;
  }
  const cross=e.type==='zone'&&e.phase==='mark'&&e.moveId==='paladin_cross'&&e.kind==='beam';
  if(e.type==='action'){
   if(!signature&&!link&&!['strike','volley','blink'].includes(e.phase??''))return false;
   if(e.phase==='strike'&&(e.moveId==='assassin_flurry'||e.moveId==='elementalist_blink'))return true;
  }else if(e.type==='zone'){
   if(!cross&&!['pulse','burst'].includes(e.phase??''))return true;
  }else return false;
  if(signature&&e.phase!=='prime'){
   const prior=this.live.findIndex(m=>m.e.moveId===e.moveId&&m.e.phase==='prime');
   if(prior>=0)this.live.splice(prior,1);
  }
  if(this.live.length>=16)this.live.shift();
  this.live.push({e,age:0,life:signature?Math.max(.08,e.duration??.22):cross?(e.duration??0)+.12:e.type==='zone'?.32:.23});
  return true;
 }
 draw(g:Pen,floor:Pen,frame:CombatSnapshot,dt:number,settings:VisualSettings,socket?:WeaponSockets){
  const p=frame.player,id=p.action?.id;
  const a=settings.reducedFlash?.48:settings.effects?1:.45;
  if(this.link){
   const e=this.link,window=frame.chainWindow;
   if(!window||window.skillId!==e.moveId||window.remaining<=0)this.link=undefined;
   else{
    const shadow=e.data?.variant==='pass',well=e.data?.variant==='well';
    const x=shadow?Number(e.data!.fromX):e.x!,y=shadow?Number(e.data!.fromY):e.y!;
    const fraction=clamp(window.remaining/1.05),c=shadow?iris:well?ice:gold;
    floor.lineStyle(2.6,c,a*.91).beginPath().arc(x,y,24,-Math.PI*.5,(2*fraction-.5)*Math.PI).strokePath();
    if(well){
     const span=77+13*Math.cos(frame.time*5);
     for(let i=0;i<3;i++){
      const b=i*2.0944+frame.time*4;
      const X=x+span*Math.cos(b),Y=y+span*.36*Math.sin(b);
      curve(floor,X,Y,x+span*Math.cos(b+1.6),y+span*.45*Math.sin(b+1.6),x,y-44,4.3,c,a*.83);
      floor.fillStyle(ivory,a*.86).fillCircle(X,Y,2.6);
     }
     floor.fillStyle(iris,a*.39).fillCircle(x,y-44,8);
     floor.fillStyle(ivory,a).fillCircle(x,y-44,3.4);
    }
    if(shadow)for(const k of [-1,1]){
     const v=Math.sin(frame.time*6+k);
     curve(floor,x+k*14,y,x-k*14*(1.5+v),y-58,x-k*9,y-93,3.1,c,.73*a);
    }
   }
  }
  if(id==='guardian_reflect'&&socket?.emit&&!p.statuses.shieldAway)
   rim(g,socket.tip,socket.emit,p.dir,p.statuses.guardCatch>0?1:.69,a);
  if(id==='priest_spin'&&socket&&p.action?.phase==='active'){
   const arc=censerOrbit(p.action.elapsed,p.dir);
   const X=p.x+145*arc.x,Y=p.y-p.z-51+43*arc.y;
   const pen=arc.y>0?g:floor;
   chain(pen,socket.hand,X,Y,8,.92*a);
   const prev=censerOrbit(Math.max(0,p.action.elapsed-.075),p.dir);
   const ox=p.x+145*prev.x,oy=p.y-p.z-51+43*prev.y;
   curve(pen,ox,oy,p.x+88*(prev.x+arc.x),p.y-p.z-51+28*(prev.y+arc.y),X,Y,9,ember,.94*a);
   tine(pen,X-6,Y-7,X+6,Y+9,12,gold,a);
  }
  for(let i=this.live.length-1;i>=0;i--){
   const m=this.live[i],e=m.e,u=clamp(m.age/m.life);
   if(u>=1||e.phase==='prime'&&id!==e.moveId){this.live.splice(i,1);continue;}
   // The first cut expires as the second one strikes. Use the fixed
   // endpoints of the spent beam for a brief afterglow at the crossing.
   if(e.phase==='mark'&&e.kind==='beam'){
    const age=m.age-(e.duration??0);
    if(settings.effects&&age>=0&&e.targetX!==undefined&&e.targetY!==undefined){
     const h=e.z??72;
     stroke(g,e.x!,e.y!-h,e.targetX,e.targetY-h,3.4,gold,a*.57*(1-age/.12));
    }
    m.age+=dt;
    continue;
   }
   const actorX=Number(e.data?.actorX??p.x),actorY=Number(e.data?.actorY??p.y)-Number(e.data?.actorZ??p.z);
   if(socket&&id===e.moveId&&(u===0||e.phase==='prime'||e.actorClass==='guardian'||e.actorClass==='priest'))m.rig=socket;
   const rig=m.rig??{hand:{x:actorX+p.dir*28,y:actorY-69},tip:{x:actorX+p.dir*62,y:actorY-59}};
   const alpha=a*(e.phase==='prime'?1:1-u*u);
   if(e.kind==='signature')signatureInk(g,floor,e,rig,u,alpha,!!p.statuses.shieldAway);
   else if(settings.effects)reserve(g,floor,e,rig,u,alpha);
   m.age+=dt;
  }
 }
}

export function weaponField(g:Pen,floor:Pen,z:ZoneViewState,time:number,settings:VisualSettings){
 const id=z.sourceMove,x=z.x,y=z.y,r=z.radius,d=z.dir;
 const a=(settings.reducedFlash?.52:1)*clamp(z.life/.12);
 if(id==='paladin_cross'&&z.kind==='beam'){
  if(!z.active)return true;
  const height=z.originZ??72,X=z.targetX??x+d*z.width,Y=(z.targetY??y)-height;
  tine(g,x,y-height,X,Y,10,gold,a);
  stroke(g,x,y-height+5,X,Y,1.8,ember,.75*a);
 }else if(id==='aux_frost_sink'||id==='aux_frost_shell'){
  const well=id==='aux_frost_sink';
  for(let i=0;i<5;i++){
   const b=i*1.25664+time*(well?4.6:2.8),X=x+r*Math.cos(b),Y=y+z.depth*Math.sin(b);
   if(well)curve(floor,X,Y,x+r*Math.cos(b+1.1),y+z.depth*Math.sin(b+1.1),x,y,3.1,ice,a*.76);
   else{
    const pen=Math.sin(b)>0?g:floor;
    tine(pen,X,Y-10,X+8*Math.cos(b),Y-54,6,ice,a*.71);
   }
  }
 }else if(id==='priest_spin'&&z.kind==='spin'){
  stroke(floor,x-r*.5,y+2,x+r*.5,y+2,2,ember,a*.36);
 }else if(id==='aux_heel_quake'&&z.kind==='rupture'){
  if(!z.active)floor.lineStyle(1.8,mint,a*.54).strokeEllipse(x,y,r*2,z.depth*2);
 }else if(z.kind==='meteor'&&(id==='guardian_drop'||id==='priest_meteor'||id==='elementalist_meteor')){
  const c=id==='guardian_drop'?gold:id==='priest_meteor'?ember:0xff8848;
  floor.lineStyle(1.6,c,a*.57).strokeEllipse(x,y,r*2,z.depth*2);
  if(z.delay>0){
   const t=clamp(z.delay/.36),X=x-d*67*t,Y=y-t*t*227;
   if(id==='guardian_drop')rim(floor,{x:X-d*7,y:Y-79},{x:X,y:Y},d,1-t,a);
   else{
    for(let j=0;j<3;j++)floor.fillStyle(j===2?ivory:c,a*(.23+j*.16)).fillCircle(X,Y-8,20-j*7);
    tine(floor,X-d*51,Y-117,X,Y-8,11,c,a);
   }
  }
 }else return false;
 return true;
}
