import type Phaser from 'phaser';
import type {ActorViewState,CombatEvent,VisualSettings,ZoneViewState} from '../../shared/types';

type Pen=Phaser.GameObjects.Graphics;
type Point={x:number;y:number};
export interface CastSockets {hand:Point;tip:Point;emit:Point}
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const tau=2*Math.PI;
const at=(x:number,y:number):Point=>({x,y});
export function drawnCarrierEvent(e:CombatEvent):boolean{
  if(e.actorId!=='player')return false;
  const cast=e.type==='action'&&e.phase==='strike';
  if(e.moveId==='reed_wave')return cast||e.type==='projectile'&&e.kind==='wave'&&e.phase==='release';
  return e.moveId==='hearth_pillar'&&(cast||e.type==='zone'&&e.kind==='pillar'&&(e.phase==='mark'||e.phase==='pulse'));
}
function path(g:Pen,points:readonly Point[]){
  g.beginPath().moveTo(points[0].x,points[0].y);
  for(let i=1;i<points.length;i++)g.lineTo(points[i].x,points[i].y);
}
function stroke(g:Pen,points:readonly Point[],width:number,color:number,alpha:number){
  g.lineStyle(width,color,clamp(alpha));path(g,points);g.strokePath();
}
function fill(g:Pen,points:readonly Point[],color:number,alpha:number){
  g.fillStyle(color,clamp(alpha));path(g,points);g.closePath().fillPath();
}
function curve(steps:number,point:(t:number)=>Point){
  return Array.from({length:steps+1},(_,i)=>point(i/steps));
}

/** The draw follows the actual changing cel. Clearing the action removes it immediately. */
export function drawCastSource(g:Pen,actor:ActorViewState,sockets:CastSockets|undefined,settings:VisualSettings):void{
  const a=actor.action;
  if(!sockets||!a||a.phase!=='startup'||actor.dead||actor.stagger>0)return;
  const t=clamp(a.elapsed/Math.max(.001,a.startup)),alpha=(settings.reducedFlash||!settings.effects) ? .63 : .97;
  const {hand,tip}=sockets;
  if(a.id==='reed_wave'){
    const dx=tip.x-hand.x,dy=tip.y-hand.y,length=Math.hypot(dx,dy);
    if(length<2)return;
    const width=(3+7*t)*a.dir,front=.40+.60*t;
    const edge=(u:number,n:number)=>at(hand.x+dx*u-dy/length*n,hand.y+dy*u+dx/length*n);
    const top=curve(10,u=>edge(.22+(front-.22)*u,width*Math.sin(Math.PI*u)));
    const bottom=curve(10,u=>edge(.22+(front-.22)*u,-.26*width*Math.sin(Math.PI*u)));
    fill(g,[...top,...bottom.reverse()],0x347b83,alpha*.80);
    stroke(g,top,1.85,0xc0eee0,alpha);
  }else if(a.id==='hearth_pillar'){
    const orbit=22-15*t,d=a.dir;
    for(let k=0;k<3;k++){
      const pts=curve(8,u=>{
        const spin=k*tau/3+t*2+u*.98,rad=orbit*(1-.59*u);
        return at(tip.x+d*Math.cos(spin)*rad,tip.y+Math.sin(spin)*rad*.53-5*u);
      });
      stroke(g,pts,3.5,0x6b3229,alpha*.86);
      stroke(g,pts,1.5,k===1?0xffe0a2:0xfc9260,alpha);
    }
    const r=2+3*t;
    fill(g,[at(tip.x-r,tip.y),at(tip.x,tip.y-r*1.8),at(tip.x+r,tip.y),at(tip.x,tip.y+r)],0xffcf80,alpha);
  }
}

const hearthJets=[
  {offset:-.47,width:.15,height:.77,bend:-.12,lag:.08},
  {offset:.39,width:.19,height:1.04,bend:.20,lag:.05},
  {offset:-.19,width:.25,height:1.61,bend:-.25,lag:.025},
  {offset:.075,width:.27,height:1.96,bend:.18,lag:0},
  {offset:.27,width:.11,height:.69,bend:-.10,lag:.13},
] as const;

/** Dark coal at the field's real fixed foot. Only a live, active pulse opens the jets. */
export function drawHearthField(g:Pen,z:ZoneViewState,settings:VisualSettings):void{
  const spent=Math.max(0,z.duration-z.life),lead=z.active?1:clamp(spent/Math.max(.001,spent+z.delay));
  const active=z.active?clamp(z.progress):0,soft=(settings.reducedFlash||!settings.effects) ? .65 : 1;
  const {x,y,radius:r,depth}=z;
  // One cinder descends from the staff that actually released this field.
  // Once cast, the player's next step or facing change cannot drag it along.
  if(!z.active&&z.ignitionFrom){
    const start=z.ignitionFrom,u=clamp(lead/.59);
    if(u<1){
      const bend=Math.min(36,Math.abs(x-start.x)*.13);
      const along=(q:number)=>at(start.x+(x-start.x)*q,(start.y-start.z)*(1-q)+y*q-bend*Math.sin(Math.PI*q));
      const head=along(u),tail=curve(5,k=>along(Math.max(0,u-.16*(1-k))));
      stroke(g,tail,3.7,0xad633d,.82*soft);stroke(g,tail,1.45,0xffdba0,soft);
      fill(g,[at(head.x-3,head.y),at(head.x,head.y-4),at(head.x+3.5,head.y),at(head.x,head.y+3)],0xffc780,soft);
    }
  }
  const floor=(u:number,v:number)=>at(x+u*r,y+v*depth);
  for(let i=0;i<6;i++){
    const angle=i*tau/6+.19,reach=.33+.65*lead;
    const crack=curve(5,t=>{
      const angleAt=angle+Math.sin(t*8+i)*.105,rad=(.05+.88*t)*reach;
      return floor(Math.cos(angleAt)*rad,Math.sin(angleAt)*rad*.87);
    });
    const dim=(.46+.42*lead)*(1-.78*active)*soft;
    stroke(g,crack,4.4,0x38221f,dim);
    stroke(g,crack.slice(1),1.45,active>0?0xffae68:0xbe6445,dim);
  }
  if(!z.active){
    const embers=1+Math.floor(lead*4);
    for(let i=0;i<embers;i++){
      const n=lead*1.5+i*.37,px=x+Math.sin(i*8.2+lead)*r*.37,py=y-3-12*(n%1);
      fill(g,[at(px-2,py),at(px+1,py-4),at(px+2,py+1)],0xde8758,soft*.79);
    }
    return;
  }
  for(const jet of hearthJets){
    // At the first real damage tick show the opening roots, not one more
    // empty forecast frame while hitstop holds a struck enemy in midair.
    const plume=.085+.915*active;
    const u=clamp((plume-jet.lag)/(1-jet.lag));
    if(u<=0||u>=1)continue;
    const lift=1-(1-clamp(u/.38))**3,dissolve=clamp((u-.45)/.55);
    const base=x+r*jet.offset,sole=y+depth*(.12-Math.abs(jet.offset)*.43);
    const top=r*jet.height*lift,hole=.58*dissolve*dissolve;
    const edge=(t:number,side:number,inner=false)=>{
      const level=hole+(1-hole)*t,lean=r*jet.bend*level*level;
      const curl=Math.sin(level*8-u*4+jet.offset*3)*r*.077*level;
      const belly=r*jet.width*Math.sin(Math.PI*(.11+.89*t))*(1-.43*t)*(1-.45*dissolve);
      return at(base+lean+curl+side*belly*(inner?.44:1),sole-top*level*(inner?.81:1));
    };
    const opacity=(1-dissolve*.84)*soft;
    const outer=curve(11,t=>edge(t,-1)),lip=curve(11,t=>edge(t,1));
    fill(g,[...outer,...lip.slice().reverse()],0x9d442f,opacity*.86);
    fill(g,[...curve(9,t=>edge(t,-1,true)),...curve(9,t=>edge(t,1,true)).reverse()],0xef9656,opacity);
    stroke(g,outer.slice(2,9),1.9,0xffc780,opacity*.88);
    if(settings.effects&&!settings.reducedFlash){
      // The hotter core folds up through the darker shell; a traveling
      // filament and a lifted coal reveal the ascent during the same pulse.
      const wick=curve(8,t=>edge(.07+.67*t,.58*Math.sin(t*7.8-u*8+jet.offset),true));
      stroke(g,wick,jet.width*12,0xffcc73,opacity*.89);
      stroke(g,wick.slice(2,6),1.65,0xfff0aa,opacity*.92);
      const t=(u*2.3+jet.lag*4)%1,coal=edge(.38+.43*t,Math.sin(8*jet.offset+u*4)*1.16);
      const lift=3+12*t;
      stroke(g,[coal,at(coal.x+4*t,coal.y-lift)],1.6,0xffc06c,opacity*(1-t*.5));
    }
    if(u>.38){
      const c=edge(.81,.25),h=(6+12*dissolve)*(1-dissolve*.38),w=2+.8*lift;
      fill(g,[at(c.x-w,c.y),at(c.x+w*2,c.y-h),at(c.x+w,c.y+h*.29)],0xffbd73,opacity);
    }
  }
}
