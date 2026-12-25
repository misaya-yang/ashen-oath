import type Phaser from 'phaser';
import type {ActorViewState,CombatEvent} from '../../shared/types';
import {drawSecondFinale} from './AwakeningFinale';

type Pen=Phaser.GameObjects.Graphics;
type Point={x:number;y:number};
type Stroke={e:CombatEvent;role:string;source:Point;dir:number;where:Point;color:number};
type Socket={hand:Point;tip:Point};
const clamp=(v:number)=>Math.min(1,Math.max(0,v));
const ivory=0xfff4cf;

function ray(g:Pen,x:number,y:number,X:number,Y:number,width:number,color:number,alpha:number){
 if(alpha>.012&&width>.06)g.lineStyle(width,color,alpha).lineBetween(x,y,X,Y);
}

// A single, tapered stroke in weapon space. Peel away the tail, then let
// the sharp leading edge linger through the contact pause.
function sweep(g:Pen,x:number,y:number,mx:number,my:number,X:number,Y:number,u:number,w:number,c:number,a:number){
 const head=clamp(.88+u*1.5),tail=clamp((u-.1)*1.15);
 let px=x,py=y;
 for(let i=0;i<=14;i++){
  const t=tail+(head-tail)*i/14,k=1-t;
  const bx=x*k*k+2*mx*k*t+X*t*t,by=y*k*k+2*my*k*t+Y*t*t;
  if(i){
   const size=(.09+.91*Math.sin(Math.PI*(i-.5)/14))*(1-u*.65)*w;
   ray(g,px,py,bx,by,size*2.8,c,.25*a);
   ray(g,px,py,bx,by,size*1.15,c,.86*a);
   ray(g,px,py,bx,by,size*.36,ivory,.96*a);
  }
  px=bx;py=by;
 }
}

function embers(g:Pen,x:number,y:number,d:number,u:number,c:number,a:number,width:number,lift:number,count:number){
 for(let i=0;i<count;i++){
  const rise=lift*(.4+((i*31)%17)/16),v=width*d*Math.sin(i*2.39),f=clamp(u*1.25-(i%3)*.04);
  const xx=x+v*f,yy=y-rise*f+lift*f*f*.71;
  ray(g,xx,yy,xx-v*(1-f)*.09,yy+(rise-1.42*lift*f)*(1-f)*.09,1+i%3,i%3?c:ivory,a);
 }
}

// Tapered, faceted iron head. The illuminated edge is always the outside
// of the arc. Chain and head use the same centre, even on direction changes.
function weight(g:Pen,x:number,y:number,angle:number,size:number,a:number){
 const dx=Math.cos(angle),dy=Math.sin(angle);
 const point=(f:number,h:number)=>({x:x+(dx*f-dy*h)*size,y:y+(dy*f+dx*h)*size});
 const ring=[point(-.9,-.32),point(-.32,-.73),point(.61,-.72),point(.98,-.46),
  point(.98,.48),point(.61,.72),point(-.32,.73),point(-.9,.32)];
 const hub=point(-.19,-.08);
 for(let i=0;i<ring.length;i++){
  const p=ring[i],q=ring[(i+1)%ring.length];
  g.fillStyle([0x723224,0xbc6835,0xffc34c,0x772410,0xf79030,0x402522,0x562d20,0x30202a][i],a)
   .fillTriangle(hub.x,hub.y,p.x,p.y,q.x,q.y);
  ray(g,p.x,p.y,q.x,q.y,2,i<4?ivory:0xe76513,a);
 }
 for(const f of [-.31,.5,.9]){
  const p=point(f,-.64),q=point(f,.64);
  ray(g,p.x,p.y,q.x,q.y,5,0x43201c,a);
  ray(g,p.x,p.y,q.x,q.y,2,f>.8?ivory:0xff9c2e,a);
 }
}

// Rims are foreshortened toward the rear rank. Back plates carry dark
// enamel, while the thin moving flange catches the warm reflected light.
function shieldEdge(g:Pen,x:number,y:number,d:number,h:number,c:number,a:number){
 const points=[[-.39,-.94],[.02,-1],[.28,-.72],[.24,.31],[.07,.76],[-.18,1],[-.4,.43],[-.44,-.54]];
 for(let i=0;i<points.length;i++){
  const p=points[i],q=points[(i+1)%points.length];
  const lx=x+d*h*p[0],ly=y+h*p[1],rx=x+d*h*q[0],ry=y+h*q[1];
  g.fillStyle(i<2?0xd39936:i<5?0x4c84ac:0x122a43,a*(i<2?.34:.22)).fillTriangle(x,y,lx,ly,rx,ry);
  ray(g,lx,ly,rx,ry,7,c,.21*a);ray(g,lx,ly,rx,ry,i<5?2.8:1.3,i<4?ivory:c,a);
  if(i<5)ray(g,x,y,lx,ly,1.5,c,.52*a);
 }
 ray(g,x-d*5,y-h*.86,x-d*12,y+h*.82,3,c,a);
}

// Three stone piers recede along the same ground plane as the shield user.
// Keep the rampart below the actors. Only the chips thrown off the plinth
// pass the foreground, so a closing wall cannot erase the bearer's armour.
function rampart(floor:Pen,g:Pen,x:number,y:number,d:number,u:number,a:number,h:number){
 const t=u*(2-u);
 const glow=0xffb72d;
 for(let j=2;j>=0;j--){
  const X=x-d*j*31,Y=y+15-j*21;
  const w=24-j*2,H=h*(j===1?.83:j===2?.91:1)*(1-.37*t);
  const b=a*(1-.17*j);
  const shoulder=X-d*w,top=Y-H;
  floor.fillStyle(0x342b25,b*.55).fillTriangle(X,Y,shoulder,Y-14,shoulder,top-8);
  floor.fillStyle(0x91643b,b*.41).fillTriangle(X,Y,X,top,shoulder,top-8);
  floor.fillStyle(0xf2bd65,b*.30).fillTriangle(X,top,shoulder,top-8,X-d*9,top-13);
  ray(floor,X,Y,X,top,12,glow,b*.20);
  ray(floor,X,Y,X,top,2.7,glow,b*.93);
  ray(floor,X,top,shoulder,top-8,2.8,ivory,b);
  ray(floor,shoulder,top-8,shoulder,top+15,2.5,glow,b*.75);
  // Split courses recede in perspective. Slits remain dark in their centre.
  for(let i=0;i<4;i++){
   const yy=Y-H*(.16+i*.2);
   ray(floor,X,yy,shoulder,yy-9,1.4,i%2?glow:ivory,.39*b);
  }
  ray(floor,X-d*9,top+12,X-d*9,top+35,4,0x201b19,.9*b);
  ray(floor,X-d*6,top+13,X-d*6,top+32,1.3,glow,.8*b);
  ray(floor,shoulder,Y-14,X+d*35,Y+5,8,glow,b*.23);
  ray(floor,shoulder,Y-14,X+d*35,Y+5,2,ivory,b*.86);
 }
 for(let j=0;j<13;j++){
  const f=clamp(t*1.08-j%3*.042),v=(j%4+2)*(1-.62*f);
  const X=x+d*((j*23%47)-25+f*(j*19%87-41)),Y=y+13-j%4*11-(j*17%72+18)*4*f*(1-f);
  g.fillStyle(j%2?0x433733:0x76624a,a*.85).fillTriangle(X-v,Y,X+v,Y+v*.4,X,Y-1.6*v);
  ray(g,X-v,Y,X,Y-1.6*v,1.6,j%2?ivory:glow,a);
  ray(g,X,Y-1.6*v,X+d*f*9,Y-1.6*v-8,1.3,glow,a*.73);
 }
}

/** Loaded poses use the live hand. No release flash or target mark before a strike. */
export function drawAwakeningLoad(g:Pen,p:ActorViewState,socket:Socket,progress:number,c:number,a:number){
 const role=p.profession??p.classId,d=p.dir;
 const tip=socket.tip,hand=socket.hand;
 const q=clamp(progress),energy=q*q;
 if(role==='assassin'){
  for(const k of [-1,1]){
   ray(g,hand.x,hand.y,hand.x+d*q*68,hand.y+k*q*29,2.7,c,a*q);
   sweep(g,p.x-d*141,p.y-61+k*42,p.x-d*101,p.y-81+k*127,hand.x,hand.y,1-q,5,c,a*q);
  }
 }else if(role==='guardian'){
  const xx=p.x+d*55;
  if(!p.action?.id.endsWith('_ult2'))shieldEdge(g,xx,p.y-79,d,55+energy*46,c,a*energy);
  sweep(g,xx-d*26,p.y-6,xx+d*27,p.y-48,xx-d*12,p.y-138,0,4+5*q,c,a*q);
 }else if(role==='priest'){
  const r=23+energy*118,theta=-Math.PI*1.4+q*3.96;
  const x=hand.x+d*Math.cos(theta)*r,y=hand.y+Math.sin(theta)*r*.65;
  chain(g,hand,x,y,10,c,a*energy);
  weight(g,x,y,d>0?theta:Math.PI-theta,12+9*q,a*energy);
 }else if(role==='swordsman'||role==='paladin'){
  ray(g,hand.x,hand.y,tip.x,tip.y,9,c,.41*a*q);
  ray(g,hand.x,hand.y,tip.x,tip.y,2.7,ivory,a*q);
 }
 const x=tip.x,y=tip.y;
 for(let i=0;i<9;i++){
  const t=i*2.39+q*2,dx=Math.cos(t),dy=Math.sin(t),r=(1-energy)*(58+(i*17)%55);
  ray(g,x+dx*r,y+dy*r,x+dx*(r+14),y+dy*(r+14),1+i%2,i%3?c:ivory,a*q);
 }
}

function chain(g:Pen,hand:Point,x:number,y:number,sag:number,c:number,a:number){
 const n=Math.max(2,Math.min(26,Math.round(Math.hypot(x-hand.x,y-hand.y)/13)));
 let px=hand.x,py=hand.y;
 for(let i=1;i<=n;i++){
  const t=i/n,X=hand.x+(x-hand.x)*t,Y=hand.y+(y-hand.y)*t+4*t*(1-t)*sag;
  const k=(i%2?3.6:1.35)/Math.max(1,Math.hypot(X-px,Y-py));
  const nx=(Y-py)*k,ny=(px-X)*k;
  ray(g,px,py,X,Y,6,0x34160c,a);
  for(const side of [-1,1]){
   const mx=(px+X)*.5+side*nx,my=(py+Y)*.5+side*ny,col=side<0?ivory:c;
   ray(g,px,py,mx,my,1.8,col,a);ray(g,mx,my,X,Y,1.8,col,a);
  }
  px=X;py=Y;
 }
}

/** Draw from the actual route recorded on each attack, independent of
 * target count. Strokes are short-lived even when the victim is destroyed. */
export function drawAwakeningStrike(g:Pen,floor:Pen,s:Stroke,u:number,a:number){
 const {e,role,source,where,dir:d}=s,data=e.data;
 const last=e.phase==='finisher',second=!!data?.ult2,beat=Number(data?.beat??0),sign=beat%2?-1:1;
 const ax=Number(data?.actorX??source.x),ay=Number(data?.actorY??where.y),az=Number(data?.actorZ??0);
 const bodyY=ay-az-68;
 const fromX=Number(data?.fromX??ax),fromY=Number(data?.fromY??ay)-Number(data?.fromZ??0);
 const x=where.x,y=where.y,lead=u*(2-u),gain=second?1.2:1;
 const c=s.color;
 if(second&&last){
  if(role==='priest'){
   chain(g,source,x,y-11,11*lead,0xf09e42,a);
   sweep(g,fromX-d*77,fromY-60,x+d*159,y-267,x,y-12,u,18,0xff7914,a);
  }
  drawSecondFinale(g,floor,s,u,a);
  return;
 }
 if(role==='assassin'){
  // Each cut crosses the line just travelled; the final pair folds inwards.
  const tx=ax+d*72,ty=bodyY+13,ink=second?0xff509c:0xb16aff;
  for(const side of [-1,1]){
   const bend=side*sign*(last?175:105);
   sweep(g,fromX-d*84,fromY-85-side*26,(ax+fromX)/2,ty+bend*1.48,tx+d*62,ty-side*37,u,4*gain,0xe592ff,a*.69);
   sweep(g,fromX-d*22,fromY-64+side*23,(ax+fromX)/2,ty+bend,tx,ty-side*34,u,side>0?7:4,ink,a);
  }
  if(last||second){
   sweep(g,ax-d*13,bodyY+57,x+d*48,bodyY-111,x+d*126,y-38,u,last?11:5,0xe49cff,a);
   if(last)sweep(g,fromX,fromY-154,x-d*74,y+12,x+d*124,y-129,u,8,0xff527e,a);
  }
 }else if(role==='guardian'){
  // A moving shield edge, a wake pointing backwards and a low pressure lip.
  if(second&&beat===0){
   for(const side of [-1,1]){
    const edge=ax+side*(206-136*lead);
    rampart(floor,g,edge,ay,-side,u,a,161);
    sweep(floor,ax+side*219,ay-24,edge+side*51,ay+58,edge-side*42,ay+7,u,9,c,a);
   }
   return;
  }
  if(second){
   const edge=x+d*lead*53;
   rampart(floor,g,edge,y,d,u,a,125+beat*12);
   sweep(g,edge-d*15,y-143,edge+d*17,y-70,edge-d*7,y-7,.14+u*.75,9,0xffbf3b,a);
   embers(g,edge,y,d,u,c,a,97,159,11);
   return;
  }
  const xx=ax+d*(48+lead*(last?117:32)),yy=bodyY+11;
  const h=(last?108:76)*gain;
  const rank=last?2:1;
  for(let i=rank;i>=0;i--){
   const scale=i===0?1:.80;
   shieldEdge(g,x+d*(lead*(last?118:42)+i*43),y-82-i*18,d,h*scale,c,a*(i===0?.86:.45));
  }
  sweep(g,xx-d*30,yy-h,xx+d*48,yy,xx-d*15,yy+h,.21+u*.68,14*gain,0xffa72b,a);
  sweep(g,xx-d*43,yy-h+11,xx+d*29,yy,xx-d*29,yy+h-8,.22+u*.60,5,0xffdd71,a*.8);
  for(let i=0;i<6;i++){
   const Y=yy-h*.61+i*17;
   ray(g,xx-d*6,Y,fromX-d*(16+13*(i%4)),Y+Math.sin(i)*8,i%2?1.3:3.2,c,a*.57);
  }
  const toe=ax+d*(54+lead*(last?242:87));
  sweep(floor,toe-d*74,ay-41,toe+d*97,ay,toe-d*70,ay+38,.18+u*.77,last?12:6,c,a);
  embers(g,toe,ay,d,u,c,a,93,last?179:76,last?17:7);
 }else if(role==='priest'){
  // A chain sags between grip and weight. A falling hammer sheds hot
  // slag outwards from the impact, never from an unconnected sky sprite.
  const lift=second&&(beat===1||beat===2),down=last||beat===2&&!second;
  const tipX=x+d*(down?9:sign*(1-lead)*104),tipY=lift?y-82-lead*(beat===2?129:81):down?y-17:y-64-sign*(1-lead)*57;
  chain(g,source,tipX,tipY,down?5:sign*(1-lead)*42,0xe28a36,a);
  if(down){
   sweep(g,fromX-d*47,fromY-102,tipX+d*86,tipY-218,tipX,tipY,.17+u*.81,18*gain,0xf75013,a);
   for(const side of [-1,1]){
    const X=tipX+side*lead*(last?264:135);
    sweep(floor,tipX,y,X,y-26,X+side*34,y+5,u,10,0xff7b19,a);
    embers(g,tipX+side*14,y,side,lead,0xff7532,a,last?202:93,last?249:121,12);
   }
  }else{
   const arc=lift||sign===1?-1:1;
   sweep(g,ax-d*133,bodyY+arc*51,ax+d*117,bodyY+arc*188,tipX,tipY,u,16,0xff8128,a);
   sweep(g,ax-d*110,bodyY+arc*45,ax+d*112,bodyY+arc*148,tipX,tipY,u,5,0xff4328,a);
  }
  if(second){
   for(let j=0;j<4;j++)g.fillStyle(j<2?0xff5118:ivory,a*(.15+.15*j)).fillCircle(tipX,tipY,26-7*j);
   embers(g,tipX,tipY,d,u,c,a,62,103,8);
  }else weight(g,tipX,tipY,down?Math.PI*.5:Math.atan2(tipY-source.y,tipX-source.x),down?26:20,a);
 }else if(role==='paladin'){
  // Spear thrusts carry their angle upwards. The long descending edge
  // converges on the point where the fighter lands.
  const X=last?x:ax+d*(152+lead*51),Y=last?y-3:bodyY-74+beat*16;
  const sx=last?fromX-d*40:ax-d*54,sy=last?fromY-158:bodyY+36;
  for(const k of [-1,1]){
   const span=k*(last?133:48)*gain;
   sweep(g,sx,sy,(X+sx)*.5+span*.47,(Y+sy)*.5+span,X,Y,.15+u*.74,last?10:5,0xffbd44,a);
  }
  ray(g,sx,sy,X,Y,4,ivory,a);
  if(last)embers(g,X,Y,d,u,c,a,179,306,21);
 }else if(role==='swordsman'){
  if(second)sweep(g,fromX,fromY-63,x,y-sign*179,ax,bodyY,u,9,0xd7fffd,a);
  else if(e.moveId==='oath_wake'&&e.phase==='volley'&&typeof data?.swordWaveX==='number'){
   // The ranged edge strikes on this tick. Leave its tip at the actual
   // wall-clipped endpoint and let the trailing edge peel off the steel.
   const to=data.swordWaveX,span=(to-source.x)*d,depth=Number(data.swordWaveDepth);
   if(span>0&&depth>0){
    const Y=y-58,join=source.x+d*span*.34,fade=a*(1-u);
    sweep(g,source.x,source.y,join,Y-sign*depth*.6,to,Y,.10+u*.90,6,0x4ce6dd,fade);
    const wing=Math.min(span*.45,93)*(1-u);
    for(const k of [-1,1]){
     const X=to-d*wing*(k===sign?1:.68);
     ray(g,X,Y+k*depth*.40*(1-u),to,Y,2.3,k===sign?0x9affff:0xffba55,fade);
    }
   }
  }
  const high=bodyY-(last?218:sign*81);
  const endY=last?y+9:bodyY+sign*58;
  const X=last?x:ax+d*127;
  sweep(g,ax-d*44,high,ax+d*(last?246:193),bodyY-sign*54,X,endY,u,15*gain,0x42e3d7,a);
  sweep(g,ax-d*29,high+15,ax+d*159,bodyY-sign*23,X-d*16,endY,u,5,0xff9c49,a);
  if(last)for(const side of [-1,1]){
    sweep(floor,X,y,X+side*193,y+36,X+side*286,y-13,u,9,0x96ffe2,a);
    embers(g,X,y,side,u,c,a,142,145,12);
  }
 }else if(role==='mage'){
  // Slingshot a comet out of the staff. Its falling tail ends at the
  // locked target; the charge never floats at arena centre.
  const dx=source.x-x;
  sweep(g,source.x,source.y,x+dx*.27,y-(last?330:204),x,y-32,.16+u*.78,8*gain,0x70eafe,a);
  if(last||second)sweep(g,x-d*146,y-343,x-d*82,y-175,x,y-15,u,16,0xff8d2a,a);
  embers(g,x,y-21,d,u,0xffb649,a,last?226:85,192,16);
 }else if(role==='elementalist'){
  const heat=e.element==='fire',ice=e.element==='frost'||e.element==='ice';
  const hue=heat?0xff7826:ice?0x72e4ff:0xb9a0ff;
  if(!heat&&!ice){
   let px=source.x,py=source.y;
   for(let i=1;i<=9;i++){
    const t=i/9,X=source.x+(x-source.x)*t,Y=source.y+(y-46-source.y)*t-75*Math.sin(t*Math.PI)+Math.sin(t*Math.PI)*Math.sin(i*12.1+u*23)*33;
    ray(g,px,py,X,Y,8,hue,a*.38);ray(g,px,py,X,Y,2,ivory,a);px=X;py=Y;
   }
  }
  for(const k of [-1,1]){
   const r=(last?162:83)*gain*(1-lead*.7);
   sweep(g,source.x,source.y,x+k*r,y-(ice?155:93),x,y-28,u,ice?6:9,hue,a);
   if(last)sweep(g,x+k*181,y-186,x-k*37,y-156,x,y-12,u,13,k<0?0xff5a17:0x82c7ff,a);
  }
 }
}

/** Preserve the authored full-screen flash envelope at the periphery.
 * The fighters remain visible in the central impact frame. */
export function awakeningFlash(g:Pen,alpha:number){
 g.fillStyle(0xffedbc,alpha*.14).fillRect(-18,-18,1316,756);
 for(let i=0;i<12;i++){
  const offset=i*13;
  g.lineStyle(14,0xffd790,alpha*(1-i/12)**2).strokeRect(offset,offset,1280-offset*2,720-offset*2);
 }
}
