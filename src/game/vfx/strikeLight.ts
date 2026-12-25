import type {CombatEvent} from '../../shared/types';
import {advancedWeapon} from './disciplineInk';
import {weaponMove} from './WeaponArtInk';
import {hasPlayerStroke} from './playerStroke';

export type Radiance=(x:number,y:number,width:number,height:number,color:number,alpha:number,
 duration:number,angle:number,dx:number,dy:number)=>void;

const colors={
 guardian:0xffab11,priest:0xff4510,swordsman:0x36e5c6,paladin:0xffb921,
 assassin:0xc15aff,mage:0x508fff,elementalist:0xa363ff
};

// Light stays on the scenery, underneath silhouettes, damage text and enemy
// warnings. A volley has one source regardless of how many enemies it hits.
export function strikeLight(e:CombatEvent,emit:Radiance){
 if(e.actorId!=='player'||e.x===undefined||e.y===undefined)return;
 const job=e.actorClass;
 if(!job)return;
 const x=e.x,y=e.y-(e.z??0),d=e.dir??1;
 const c=job==='elementalist'||job==='mage'
   ?e.element==='fire'?0xff5c13:e.element==='frost'||e.element==='ice'?0x43ceff:colors[job]
   :colors[job];
 if(e.type==='action'&&e.kind==='awakening'){
  const second=!!e.data?.ult2;
  if(e.phase==='formation'){
   emit(x,y-9,340,64,c,.58,.46,0,0,0);
   emit(x+d*25,y-61,131,195,c,.43,.48,-d*.17,d*20,-32);
  }else if(e.phase==='volley'){
   const sx=Number(e.data?.fromX??x),sy=Number(e.data?.fromY??y)-Number(e.data?.fromZ??0)-62;
   const dx=x-sx,dy=y-57-sy;
   emit(x-dx*.38,y-57-dy*.38,Math.min(506,147+Math.hypot(dx,dy)),second?108:84,c,.52,.24,Math.atan2(dy,dx),dx*.25,dy*.25);
   emit(x,y-10,Math.min(375,2*(e.radius??125)),60,c,.46,.28,0,0,0);
  }else if(e.phase==='finisher'){
   const r=Math.min(373,e.radius??236);
   emit(x,y-26,r*2.2,126,c,.85,.46,0,0,0);
   emit(x,y-75,second?320:238,second?388:281,c,.67,.35,-.12*d,0,-64);
   // Two receding lobes emerge from the floor on opposite sides.
   for(const side of [-1,1])emit(x+side*r*.24,y-24,r*.94,75,c,.55,.45,-side*.38,side*r*.63,-63);
  }
  return;
 }
 if(e.type!=='action'&&e.type!=='hit'&&e.type!=='zone')return;
 const id=e.moveId;
 if(!id)return;
 const shield=e.shieldStroke&&e.shieldStroke!=='fist';
 if(e.type==='hit'&&(e.amount??0)>0&&!e.data?.secondary&&!e.data?.blocked&&e.shieldStroke!=='fist'&&hasPlayerStroke(id)){
  // Bounce local colour off the scenery only on contact. The brighter lobe
  // travels with the impulse and the reflection stays on the lane below.
  const lift=e.data?.impact==='launch',slam=e.data?.impact==='slam';
  const w=e.heavy||lift||slam?204:shield?158:128;
  const angle=lift?-.86:slam?.77:-.21;
  const tint=job==='swordsman'&&!lift?0xff6e27:c;
  emit(x,y,w,w*.54,tint,.66,.16,d*angle,d*32,lift?-37:slam?23:-9);
  if(e.heavy||slam||shield)emit(x,e.targetY??e.y,w*1.36,49,tint,.51,.21,.02*d,13*d,1);
  return;
 }
 const weapon=weaponMove(id)||id.endsWith('_free')||advancedWeapon(id)||id==='assassin_backstab';
 if(!weapon&&!shield)return;
 if(e.type==='hit'){
  if(!e.amount||e.data?.secondary)return;
  emit(x,y,shield?159:127,shield?97:80,c,shield?.62:.47,.165,-.24*d,d*18,-8);
 }else if(e.type==='zone'&&(e.phase==='burst'||e.phase==='pulse')){
  emit(x,y-14,Math.min(360,(e.radius??95)*1.9),78,c,.54,.24,0,0,-12);
 }else if(e.type==='action'&&weapon){
  if(e.kind==='signature'&&e.phase==='finish'){
   emit(x,y-37,211,120,c,.66,.245,-d*.19,d*22,-12);
  }else if(e.phase==='strike'||e.phase==='release'||e.phase==='volley'){
   const low=job==='priest'||job==='guardian';
   emit(x+d*41,y-(low?46:68),low?125:168,low?154:77,c,.49,.20,-.27*d,d*33,-5);
  }
 }
}
