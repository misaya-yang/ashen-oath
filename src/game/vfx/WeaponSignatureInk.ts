import type {CombatEvent} from '../../shared/types';
import {coals,rime} from './spellLineInk';
import {arcBolt,chain,clamp,curve,ember,gold,ice,iris,ivory,mint,motes,rim,stroke,tine,
 type Pen,type WeaponSockets} from './weaponInkBrush';

// At launch the receiving end is fixed in combat space. Only the point
// still being held follows the current cel as the fighter plants a foot.
export function signatureInk(g:Pen,floor:Pen,e:CombatEvent,rig:WeaponSockets,u:number,a:number,shieldAway:boolean){
 const data=e.data,role=e.actorClass,d=e.dir??1,style=data?.variant;
 const x=e.x!,ground=e.y!,y=ground-(e.z??0),H=rig.hand,T=rig.tip;
 const ax=Number(data?.actorX??x),ay=Number(data?.actorY??ground);
 const sx=Number(data?.fromX??ax),sy=Number(data?.fromY??ay)-Number(data?.fromZ??56);
 const r=e.radius??118,depth=e.width??48,q=u*(2-u),fade=1-q;
 const c=role==='assassin'?iris:role==='priest'?ember:role==='mage'?ice:role==='swordsman'?mint:gold;
 if(e.phase==='prime'||e.phase==='catch'){
  const catchHit=e.phase==='catch';
  const light=catchHit?1:.3+q*.7;
  if(role==='guardian'&&rig.emit&&!shieldAway)rim(g,T,rig.emit,d,light,a*light);
  else if(role==='mage'||role==='elementalist'){
   const col=style==='fire'?ember:style==='lightning'?iris:ice;
   for(let i=0;i<5;i++){
    const b=i*1.25663+u*2,span=13+fade*35;
    tine(g,T.x+Math.cos(b)*span,T.y+Math.sin(b)*span,T.x,T.y,3.7,col,a*light);
   }
  }else if(role!=='guardian'){
   tine(g,H.x,H.y,T.x,T.y,6*light,c,a*.83);
   if(role==='priest')motes(g,T.x,T.y,47,52,u,c,a);
  }
  if(catchHit)motes(g,x,y,91,124,u,gold,a);
  return;
 }
 if(role==='swordsman'){
  const riposte=style==='riposte';
  // The retreat leaves a shallow horizontal cut; the counter cuts through
  // it in the opposite direction. The second edge terminates at the heel.
  curve(g,sx,sy,(x+sx)*.5,y+(riposte?83:-47)*fade,x,y,11,mint,a);
  tine(g,H.x,H.y,T.x,T.y,6,mint,a);
  if(riposte)curve(g,sx,sy-66,(x+sx)*.5,y-57,x,y+27,6,ember,a*.8);
  else tine(g,x-d*r*1.81,y+9*fade,x,y,4.7,gold,a*.83);
 }else if(role==='guardian'){
  if(!shieldAway&&rig.emit)rim(g,T,rig.emit,d,1-q*.65,a);
  const ram=style==='ram';
  const front=x+d*q*r*.73;
  for(let i=0;i<7;i++){
   const row=ground-16-i*14;
   tine(g,front-d*(39+((i*17)%47)),row+(i-3)*2,front,row,3.9,gold,a*.64);
  }
  curve(g,front-d*17,ground-127,front+d*27,ground-69,front-d*8,ground-4,ram?13:8,gold,a);
  if(style==='recall'&&e.phase==='strike')tine(g,sx,sy,H.x,H.y,8,ice,a);
  motes(g,x,ground,r,ram?192:114,u,gold,a);
 }else if(role==='paladin'){
  const down=style==='plunge';
  if(down){
   tine(g,sx,sy+73*q,x,ground-2,11,gold,a);
   for(const k of [-1,1]){
    curve(g,x+k*43,sy+23,x+k*24,y-51,x,y,5,ember,a*fade);
    tine(g,x,y-125,x+k*44,y-138,4.7,gold,a*fade);
   }
   for(const k of [-1,1])curve(floor,x,ground,x+k*r*.37,ground+depth*.41,x+k*r*(.53+q*.47),ground,8,gold,a);
   motes(g,x,ground,r,194,u,ember,a);
  }else{
   curve(g,H.x,H.y,x+d*67,ground-34,x,ground-172,10,gold,a);
   tine(g,T.x,T.y,x,y,5,ember,a);
  }
 }else if(role==='assassin'){
  const back=style==='return',tx=e.targetX??x,ty=(e.targetY??ground)-Number(data?.targetZ??0);
  for(const k of [-1,1]){
   const line=k*(back?1:-1);
   curve(g,sx,sy+line*28,sx+(tx-sx)*(k===1?.34:.68),y+line*(17+51*fade),tx,ty-line*24,k>0?6:3,back?0xff519c:iris,a);
   tine(g,H.x,H.y+k*9,T.x,T.y-k*25,4,k===1?iris:0xfe8ac9,a);
  }
 }else if(role==='priest'){
  const drop=style==='smash',hook=style==='hook';
  chain(g,hook?T:H,x,y,(hook?-21:19)*fade,a);
  curve(g,sx,sy,(x+sx)*.5+d*(drop?89:36),Math.min(y,sy)-(hook?-36:74),x,y,drop?10:6,ember,a*.7);
  if(drop)for(const k of [-1,1])tine(floor,x,ground,x+k*r*q,ground+11,7,ember,a);
  motes(g,x,y,drop?r:64,drop?237:68,u,ember,a);
 }else if(role==='mage'){
  const swap=style==='swap',R=Math.max(17,r*(1-.81*q));
  if(swap){
   const tx=e.targetX??x,ty=y;
   for(const k of [-1,1])curve(g,sx,sy,(sx+tx)*.5,(sy+ty)*.5+k*74*fade,tx,ty,5,k>0?ice:iris,a);
  }else{
   curve(g,sx,sy,(sx+x)*.5,Math.min(sy,y)-43,x,y,6,ice,a*.82);
   for(let i=0;i<3;i++)floor.fillStyle(i===2?ivory:iris,a*(.25+i*.28)).fillCircle(x,y,16-i*6);
  }
  for(let j=0;j<3;j++){
   const b=j*2.0944+u*3,X=x+R*Math.cos(b),Y=y+R*.38*Math.sin(b);
   curve(floor,X,Y,x+R*Math.cos(b+1),y+R*.57*Math.sin(b+1),x,y,5,j===0?ice:iris,a);
   g.fillStyle(ivory,a).fillCircle(X,Y,2.3);
  }
 }else if(role==='elementalist'){
  if(style==='frost'){
   // The leading lip opens to the same 29..122 depth as the contact
   // cone. A wave of hoarfrost breaks away along its curved leading edge.
   for(const k of [-1,1]){
    curve(g,sx,sy,x-d*116,y+k*depth*.84,x-d*7,y+k*depth*.85,5,ice,a);
   }
   for(let i=0;i<8;i++){
    const offset=(i+.34+.28*Math.sin(i*14.3))/4-1;
    const X=x-d*(34*offset*offset+23*fade),Y=ground+offset*depth;
    rime(floor,X,Y,22+10*Math.sin(i*5.2),-d,offset+.39,a);
   }
   motes(g,x,y,76,104,u,ice,a);
  }else if(style==='fire'){
   for(let i=0;i<7;i++){
    const b=i*2.39996+q*.7,R=.49+.51*q;
    const X=x+Math.cos(b)*r*R,Y=ground+Math.sin(b)*depth*R;
    coals(g,floor,X,Y,47+23*Math.cos(b*3),Math.cos(b)>0?-1:1,u,b,a,true);
   }
   motes(g,x,ground,r,163,u,gold,a);
  }else arcBolt(g,{x:sx,y:sy},x,y,u,a);
 }
}
