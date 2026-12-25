import type {ActorViewState,CombatSnapshot,ProjectileViewState,ZoneViewState} from '../../shared/types';
import {combatBalance} from '../../data/combatBalance';
import {laneRushContact,laneRushETA} from '../ai/charges';
import {patrolStrokes} from '../ai/nightSignal';
import {body,shotEntry} from '../combat/collision';
import {expandingNovaWarningAxes,GROUND_DEPTH_SCALE,slamWarningAxes} from '../combat/groundGeometry';
import {awaitingBellTail,currentBellDanger,isBellDanger} from './bellWarning';
import {boltGroundClip,clipBoltPolygon} from './boltWarning';
import {committedLane} from './enemyTellPresentation';
import {isRinglessEcho,ringlessEchoInk} from './ringlessEchoInk';
import {trenchIceCharge} from './iceChargeWarning';
import {contains,ellipse,rect,ritualLineOutline,type Footprint,type Pt} from './forecastFootprint';

export const HOSTILE_FORECAST_DEPTH=4210,DANGER_LAST=.180;
export type Cue='prepare'|'parry'|'danger';
export type Forecast={id:string;shape:Footprint;holes:Pt[][];progress:number;due:number;cue:Cue;motion?:'sweep'|'rush'|'flight'|'field'};
const clamp01=(v:number)=>Math.max(0,Math.min(1,v));
const stripKinds=new Set(['chain','salvo','pincer','judgment','sunder','quake','tide','thorns','frost']);
const orderKinds=new Set(['salvo','pincer','judgment']);
const inRectOrEllipse=(s:Footprint,p:Pt)=>contains(s.edge,p)&&(!s.center||!(s.inner&&Math.hypot((p.x-s.center.x)/(s.to.x-s.center.x),(p.y-s.center.y)/(s.edge[8].y-s.center.y))<s.inner));
type Guard='danger'|'guard'|'brace'|'neutral';
function cue(frame:CombatSnapshot,g:Guard,source:ActorViewState|undefined,shape:Footprint,holes:Pt[][],due:number):Cue{
 if(due<=0||!Number.isFinite(due))return 'prepare';
 // Keep the footprint; don't tell the player to evade a contact already covered by the
 // director. A pulse due AFTER the real unlock still announces danger during the recovery.
 if(frame.bossTransition&&due<=frame.bossTransition.remainingProtectedWorld+1e-8)return 'prepare';
 if(g==='danger')return due<=DANGER_LAST+1e-8?'danger':'prepare';
 if(g!=='guard'&&g!=='brace')return 'prepare';
 const p=frame.player;
 const facing=g==='brace'||source&&(source.x-p.x)*p.dir>=-48;
 return facing&&p.invulnerable<due&&due<=(frame.guardLead??0)+1e-8&&inRectOrEllipse(shape,p)&&!holes.some(h=>contains(h,p))?'parry':'prepare';
}
function flight(x:number,y:number,z:number,v:{vx:number;vy:number;vz:number;seconds:number},p:ActorViewState,r:number){
 const {vx,vy,vz,seconds}=v;return shotEntry({x,y,z},{x:x+vx*seconds,y:y+vy*seconds,z:z+vz*seconds},p,r)*seconds;
}
function footprints(z:ZoneViewState,owner:ActorViewState,frame:CombatSnapshot):Footprint[]{
 const end={x:z.targetX??z.x+z.dir*z.width,y:z.targetY??z.y};
 if(z.kind.startsWith('file-'))return patrolStrokes(z).map(s=>s.a.x===s.b.x&&s.a.y===s.b.y?
    ellipse(s.a,s.r,s.r/GROUND_DEPTH_SCALE,s.inner/s.r):{edge:ritualLineOutline(s.a,s.b,s.r,true,GROUND_DEPTH_SCALE),from:s.a,to:s.b});
 const lane=trenchIceCharge(z,owner,frame.width)?.path??committedLane(z,frame.width,body(frame.player).x);
 if(lane){
  // Melee cuts and a beam always advance along the committed facing, even where
  // the player was standing inside the attacker's root at the mark (target == root).
  const straight=['tell-melee','tell-combo','tell-beam'].includes(z.kind);
  return lane.length>=3?[{edge:lane,from:z,to:straight?{x:z.x+z.dir*Math.max(1,z.width),y:z.y}:end}]:[];
 }
 if(z.kind==='ritual-line'){const edge=clipBoltPolygon(ritualLineOutline(z,end,z.depth,z.warningLineProjected===true),boltGroundClip(frame.width));return edge.length>=3?[{edge,from:z,to:end}]:[];}
 if(z.kind==='ritual-ring')return [ellipse(z,z.radius*1.12,z.depth*1.12,.88/1.12)];
 if(z.kind==='tell-slam'||z.kind==='graph-crack'||z.groundContactAxes){const a=z.groundContactAxes??slamWarningAxes(z.radius);return [ellipse(z,a.x,a.y)];}
 if(z.kind==='tell-ring'){const a=expandingNovaWarningAxes(z.radius).outer;return [ellipse(z,a.x,a.y)];}
 return [ellipse(z,z.radius,z.depth)];
}
// Intersection against the moving legacy body (x front/rear and lane width). Never use
// straight-line distance from the painted caster to start a far charge's guard early.
function chargeArrival(z:ZoneViewState,p:Pt){
 if(z.warningRush)return laneRushETA(z.warningRush,p);
 if(!z.warningCharge)return 0;
 const m=z.warningCharge,dx=(m.toX-z.x)*z.dir,dy=m.toY-z.y;let lo=0,hi=1;
 for(const [value,v,a,b] of [[(p.x-z.x)*z.dir,-dx,-28,78],[p.y-z.y,-dy,-m.depth,m.depth]]){
  if(Math.abs(v)<1e-8){if(value<a||value>b)return Infinity;continue;}
  const q=(a-value)/v,r=(b-value)/v;lo=Math.max(lo,Math.min(q,r));hi=Math.min(hi,Math.max(q,r));
 }
 return lo>hi?Infinity:m.seconds*lo;
}
// When a defender can press K in the air, the relevant deadline isn't always
// windup-end. A planted bite keeps testing the feet throughout its live sweep.
// Project the same semi-implicit gravity substeps as combat (including slowmo),
// not the sprite's head or a blanket ‘airborne = immune’ rule.
function firstMeleeHeight(f:CombatSnapshot,owner:ActorViewState,z:ZoneViewState,start:number,end:number){
 const m=z.warningMelee;if(!m||!Number.isFinite(start))return start;
 const p=f.player,a=owner.action;
 const elapsed=z.active&&a?a.elapsed-a.startup:-z.delay;
 if(p.z<=0&&p.vz<=0)return start;
 let h=p.z,v=p.vz,t=0;const guard=f.guardLead??0,slow=f.guardSlow,step=combatBalance.fixedStep;
 if(start>guard||guard<=0)return Infinity;
 for(let n=0;t<guard+1e-8;n++){
  const dt=slow&&n<slow.steps?step*slow.scale:step;
  v-=combatBalance.playerGravity*dt;h=Math.max(0,h+v*dt);if(h===0)v=0;t+=dt;
  if(t>=end-1e-7||t>guard+1e-7)break;
  if(t+1e-7<start)continue;
  const age=elapsed+t,r=z.warningRush,c=z.warningCharge;
  // The travelling body may already have gone past before the feet descend.
  if(r&&!laneRushContact(r,p,age-dt,age))continue;
  if(c){const u=clamp01(age/c.seconds),dx=(p.x-z.x-(c.toX-z.x)*u)*z.dir,dy=p.y-z.y-(c.toY-z.y)*u;
   if(dx< -28||dx>78||Math.abs(dy)>c.depth)continue;}
  const casterZ=z.sourceMove==='moth-0'&&r&&z.originZ!==undefined?z.originZ*(1-clamp01(age/r.duration)):owner.z;
  const top=m.top==='caster'?casterZ+body(owner).height:m.top;
  if(h<top)return t;
 }
 return Infinity;
}
function forShot(b:ProjectileViewState,frame:CombatSnapshot):Forecast|undefined{
 const v=b.warningVelocityZ;if(b.team!=='enemy'||v===undefined||!b.warningContact||b.life<=0)return;
 const due=flight(b.x,b.y,b.z,{vx:b.vx,vy:b.vy,vz:v,seconds:b.life},frame.player,b.radius);
 if(!Number.isFinite(due)||due>.35||due<=0||b.committedReturn&&!b.returning)return;
 const owner=frame.enemies.find(e=>e.uid===b.owner),p=frame.player;
 const shape=ellipse(p,body(p).x+b.radius,body(p).y+b.radius*.55);
 return {id:'shot:'+b.id,shape,holes:[],progress:clamp01(1-due/.35),due,cue:cue(frame,b.warningContact,owner,shape,[],due)};
}
export function forecasts(frame:CombatSnapshot):Forecast[]{
 const list:Forecast[]=[];if(frame.player.dead)return list;
 const source=(id:string)=>frame.enemies.find(a=>a.uid===id);
 const bell=frame.enemies.find(a=>!a.dead&&a.definitionId==='bellsaint'),bellNext=bell&&currentBellDanger(frame.zones,bell.uid);
 const ringless=frame.enemies.some(a=>a.definitionId==='ringless')?ringlessEchoInk(frame).find(c=>c.role==='next')?.zone.id:undefined;
 for(const z of frame.zones){
   if(z.team!=='enemy'||z.life<=0||z.safe||z.warningContact==='none')continue;
   const owner=source(z.owner);
   if(!owner||owner.dead||awaitingBellTail(z)||bell&&isBellDanger(z,bell.uid)&&z.id!==bellNext||isRinglessEcho(z,owner)&&z.id!==ringless)continue;
   const player=frame.player;
   if((z.kind==='ring'||z.kind==='graph-crown')&&z.active){
    // A real, released ring must finish travelling to distant feet. Do not turn a
    // safe crown notch or already passed ring front into another attack.
    const angle=Math.atan2((player.y-z.y)/.61,player.x-z.x);
    const sheltered=z.crownGapHeading!==undefined&&Math.abs(Math.sin(angle-z.crownGapHeading))<Math.sin(.29);
    const foot=Math.hypot(player.x-z.x,(player.y-z.y)*GROUND_DEPTH_SCALE);
    const due=(foot-30-z.progress*z.radius)/Math.max(.01,z.radius)*z.duration;
    if(!sheltered&&player.z<43&&foot<=z.radius+30&&due>0&&due<=DANGER_LAST){
      const shape=ellipse(player,17,8);list.push({id:'front:'+z.id,shape,holes:[],progress:clamp01(1-due/DANGER_LAST),due,cue:cue(frame,z.warningContact==='guard'?'guard':'danger',owner,shape,[],due)});
    }continue;
   }
   const charging=z.kind==='tell-charge'&&!!(z.warningRush||z.warningCharge)&&z.active&&owner.action?.phase==='active'&&!owner.action.hit;
   const chain=z.warningBeat,act=owner.action,activeAge=act?act.elapsed-act.startup:0;
   const beat=chain&&act?.phase==='active'&&z.active?Math.floor((activeAge+1e-7)/chain.interval)+1:0;
   const following=chain&&beat>0&&beat<chain.count?beat*chain.interval-activeAge:undefined;
   // An airborne defender can still fall into a live bite before it retracts.
   // Keep that upcoming contact actionable; never resurrect a hit already paid.
   const tail=z.warningMelee&&z.kind==='tell-melee'&&z.warningContact==='guard'&&z.active&&player.z>0&&act?.phase==='active'&&!act.hit&&z.life>0;
   if((z.active||z.delay<=0)&&!z.nextWarning&&!charging&&following===undefined&&!tail)continue;
   if(z.ranksCue===1&&frame.zones.some(v=>v.owner===z.owner&&v.ranksCue===0&&v.life>0)||
      z.tideCue==='surge'&&frame.zones.some(v=>v.owner===z.owner&&v.tideCue==='lead'&&v.life>0))continue;
   if(!z.warningContact&&!z.kind.startsWith('file-')&&!['ritual-ring','ritual-circle','ritual-line','graph-crack'].includes(z.kind))continue;
   // Long-scripted ceremonies can schedule an entire sequence at once; retain the authored horizon.
   if(z.kind.startsWith('ritual-')&&z.delay>1.65)continue;
   const age=Math.max(0,z.duration-z.life),progress=age/(z.delay+age),p=frame.player;
   const holes=(z.warningRefuges??[]).map(a=>(a.rect?rect(a,a.radius,a.depth):ellipse(a,a.radius,a.depth)).edge);
   const flightTime=z.warningFlight?flight(z.x,z.y,z.originZ??0,z.warningFlight,p,z.warningFlight.radius):0;
   const moving=chargeArrival(z,p),chargeAge=charging?Math.max(0,owner.action!.elapsed-owner.action!.startup):0;
   const due=z.nextWarning?.due??following??(tail?0:z.delay+flightTime+moving-chargeAge);
   if(charging&&due<=0)continue;
   for(const shape of footprints(z,owner,frame)){
    // A released nova propagates outwards, so a far-away body is not already in its guard window at ignition.
    const impactDue=z.kind==='tell-ring'&&z.warningNovaLife?due+Math.max(0,Math.hypot(p.x-z.x,(p.y-z.y)*GROUND_DEPTH_SCALE)-30)/z.radius*z.warningNovaLife:due;
    const motionProgress=z.nextWarning?1-z.nextWarning.due/z.nextWarning.interval:following!==undefined?1-following/chain!.interval:charging&&moving>0&&Number.isFinite(moving)?clamp01(chargeAge/moving):progress;
    const sweep=z.warningMelee?.sweep??0;
    const guardDue=z.warningContact==='guard'&&z.warningMelee?
      firstMeleeHeight(frame,owner,z,impactDue,Math.min(z.life,tail?z.life:impactDue+sweep)):impactDue;
    if(tail&&!Number.isFinite(guardDue))continue;
    const motion=z.kind==='tell-melee'||z.kind==='tell-combo'?'sweep':
      z.kind==='tell-bolt'||z.kind==='tell-beam'?'flight':z.kind==='tell-charge'?'rush':'field';
    list.push({id:'zone:'+z.id,shape,holes,progress:tail?1:motionProgress,due:guardDue,motion,
      cue:cue(frame,z.warningContact==='guard'?'guard':'danger',owner,shape,holes,guardDue)});
   }
 }
 for(const m of frame.field?.marks??[]){
   if(m.live||m.turned||m.spent||!(m.due&&m.due>0))continue;
   const shape=stripKinds.has(m.kind)?rect(m,m.rx,m.ry):ellipse(m,m.rx,m.ry);
   if(!shape.center&&m.ry>m.rx){
    shape.from={x:m.x,y:m.y-m.ry};shape.to={x:m.x,y:m.y+m.ry};
   }
   const guard:Guard=m.kind==='gate'?'brace':m.kind==='frost'?'neutral':m.kind==='reprisal'||m.kind==='order'&&m.element==='physical'||orderKinds.has(m.kind)&&m.rx>=m.ry?'guard':'danger';
   list.push({id:'mark:'+m.owner+':'+m.kind,shape,holes:[],progress:clamp01(m.progress),due:m.due,cue:cue(frame,guard,source(m.owner),shape,[],m.due)});
 }
 const water=frame.roomPressure;if(water?.kind==='salt-sluice'&&water.stage==='tell'&&water.due){
  const shape=rect({x:(water.left+water.right)/2,y:(water.top+water.bottom)/2},(water.right-water.left)/2,(water.bottom-water.top)/2);
  list.push({id:'water',shape,holes:[],progress:water.progress,due:water.due,cue:cue(frame,'brace',undefined,shape,[],water.due)});
 }
 for(const shot of frame.projectiles){const f=forShot(shot,frame);if(f)list.push(f);}
 return list;
}
