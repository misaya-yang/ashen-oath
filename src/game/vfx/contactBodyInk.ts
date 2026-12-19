import type Phaser from 'phaser';
import type {CombatEvent,Direction,ShieldStroke,VisualSettings,ZoneViewState} from '../../shared/types';

type Pen=Phaser.GameObjects.Graphics;
type Role='edge'|'lance'|'dagger'|'shield'|'fist'|'hammer'|'spell'|'gravity'|'crystal';
interface Ink {
  x:number;y:number;floor:number;dir:Direction;role:Role;
  enhanced:boolean;stage:number;age:number;life:number;seed:number;color:number;heavy:boolean;guard:boolean;radius:number;stroke?:ShieldStroke;
}
const palette:Record<string,number>={sword:0xd6e8cf,physical:0xffd493,fire:0xff9d5d,
  frost:0xa8f1ff,lightning:0xe5b1ff,arcane:0xc5b8ff};
const clamp=(n:number,min=0,max=1)=>Math.max(min,Math.min(max,n));
const light=(g:Pen,x:number,y:number,X:number,Y:number,w:number,c:number,a:number)=>{
  g.lineStyle(w,c,a).lineBetween(x,y,X,Y);
};
const roleFor=(e:CombatEvent):Role=>
  e.kind==='gravity'?'gravity':e.kind==='crystal-lock'?'crystal':(e.actorClass==='mage'||e.actorClass==='elementalist')?'spell':
  e.shieldStroke==='fist'?'fist':e.shieldStroke||e.moveId?.startsWith('guardian_')?'shield':e.moveId?.startsWith('priest_')?'hammer':
  e.moveId?.startsWith('assassin_')?'dagger':e.moveId?.startsWith('paladin_')?'lance':'edge';

/** Broad swing art used to duplicate a generic crescent, even on a shield.
 * Render this layer only from physical hit receipts or a completed target
 * lock. One world-space point is authoritative, not the screen center. */
export function hasDisciplineNormal(id:string|undefined):boolean{
  return !!id&&/^(?:paladin|assassin|priest)_(?:(?:normal|air|run)_\d+|short_charge)$/.test(id);
}
export class ContactBodyInk {
  private readonly particles:Ink[]=[];
  clear(){this.particles.length=0;}
  consume(e:CombatEvent):boolean {
    const handBreak=(e.kind==='crystal-lock'||e.kind==='gravity')&&e.type==='action'&&e.phase==='strike';
    const enhanced=!!e.data?.link;
    const bodyHit=e.type==='hit'&&(enhanced||e.data?.normalStage!==undefined||e.data?.bodyArt===true||!!e.shieldStroke||hasDisciplineNormal(e.moveId));
    // Even whiffs should not paint a full-size hitspark; the live hand
    // silhouette and authored movement already tell that an action started.
    const bodyCast=e.type==='action'&&(e.data?.bodyArt===true||!!e.shieldStroke||hasDisciplineNormal(e.moveId));
    if(e.actorId!=='player'||!(bodyHit||handBreak||bodyCast))return false;
    if(!(handBreak||bodyHit)||e.data?.secondary===true||e.x===undefined||e.y===undefined)return true;
    if(bodyHit&&((e.amount??0)<=0||e.data?.sharedImpact===true))return true;
    const heavy=e.heavy===true||e.data?.impact==='break'||e.data?.impact==='slam';
    const role=enhanced&&e.actorClass==='assassin'?'dagger':enhanced&&e.actorClass==='priest'?'hammer':
      enhanced&&e.actorClass==='guardian'?'shield':roleFor(e);
    if(this.particles.length>=26)this.particles.shift();
    this.particles.push({x:e.x,y:e.y-(e.z??0),floor:e.y,dir:e.dir??1,
      role,enhanced,stage:Number(e.data?.normalStage??0),age:0,life:handBreak?.26:enhanced?.24:role==='shield'?(e.shieldStroke==='drop'?.24:.205):heavy?.19:role==='lance'?.12:.165,seed:e.id,
      color:palette[e.element??'physical']??palette.physical,heavy,guard:e.data?.blocked===true,radius:e.radius??85,stroke:e.shieldStroke});
    return true;
  }
  draw(air:Pen,ground:Pen,dt:number,settings:VisualSettings):void {
    for(let j=this.particles.length-1;j>=0;j--){
      const p=this.particles[j];
      p.age+=dt;
      if(p.age>=p.life){this.particles.splice(j,1);continue;}
      const u=clamp(p.age/p.life),decay=(1-u)**1.5,alpha=decay*(settings.reducedFlash?.53:.94);
      const {x,y,dir:d,role}=p,c=p.guard?0xabcfff:p.color,r=p.enhanced?1.52:p.heavy?1.45:1;
      if(role==='gravity'||role==='crystal'){
        const spread=p.radius*(.18+u*.82),depth=spread*.60;
        const n=role==='crystal'?9:7;
        const ink=(settings.effects?1:.68)*alpha;
        for(let i=0;i<n;i++){
          const a=i*Math.PI*2/n+p.seed*.28,dx=Math.cos(a),dy=Math.sin(a);
          const lx=x+dx*spread,ly=p.floor+dy*depth;
          const span=(role==='gravity'?14:23)*(1+.32*(i%3));
          light(ground,lx,ly,lx+dx*span,ly+dy*span*.63,role==='gravity'?2.6:1.6,c,ink*.76);
          if(role==='crystal'){
            const lift=10+24*Math.sin(u*Math.PI),tip=lx+dx*(4+8*u);
            light(air,lx,ly,tip,ly-lift,1.5,0xd8ffff,ink);
            light(air,tip,ly-lift,lx+dx*7,ly-5,1.05,0x6fc3dd,ink*.70);
          }
        }
        if(role==='gravity')ground.lineStyle(1.5,c,ink*.70).strokeEllipse(x,p.floor,2*spread,2*depth);
        continue;
      }
      const show=settings.effects;
      // Bold, weapon-specific impact silhouettes (exaggeration > realism) so blunt
      // shields, hammers, daggers and lances each hit like a truck without sharing a sword arc.
      if(p.enhanced&&show){
        const w=(22+67*u);
        ground.lineStyle(2.3,c,alpha*.88).strokeEllipse(x,p.floor,w*2.6,w*.66);
        ground.lineStyle(1.25,0xffedd2,alpha*.85).strokeEllipse(x,p.floor,w*2.25,w*.52);
      }
      if(role==='shield'){
        const stroke=p.stroke??'brace',rise=stroke==='lift',slam=stroke==='drop';
        // A compression front travels out of the actual contact, even
        // when the target has been lifted away from the shield socket.
        const brace=stroke==='brace',angle=rise?-1.03:slam?1.15:brace?-.12:0;
        const cos=Math.cos(angle),sin=Math.sin(angle),travel=1-(1-u)**2;
        const extent=(brace?35:25)+travel*26;
        const reach=(brace?21:slam?39:48)*travel;
        const gold=0xffb416,core=0xfff8b6,edge=p.guard?0x93d9ff:gold;
        for(let layer=0;layer<(show?2:1);layer++){
          let px=x,py=y;
          for(let i=-6;i<=6;i++){
            const k=i/6,side=extent*k*r,front=(reach+9+layer*(brace?16:10)-k*k*(brace?12:23))*r;
            const X=x+d*(front*cos-side*sin),Y=y+front*sin+side*cos;
            if(i>-6){
              const weight=1-((i-.5)/6)**2;
              if(!layer&&show)light(air,px,py,X,Y,4+weight*10,0xff8b07,.29*alpha);
              light(air,px,py,X,Y,1+weight*(layer?2:6),edge,alpha*(layer?.70:1));
              if(!layer)light(air,px,py,X,Y,weight*3.2,core,alpha);
            }
            px=X;py=Y;
          }
        }
        if(!show)continue;
        for(let i=0;i<9;i++){
          const theta=angle+(i-4)*.29+.09*Math.sin(p.seed+i*3);
          const length=(34+(i*31+p.seed)%47)*r;
          const at=length*(.45+travel),tail=at-length*.39*(1-u);
          const dx=Math.cos(theta)*d,dy=Math.sin(theta),fall=24*u*u;
          light(air,x+dx*tail,y+dy*tail+fall,x+dx*at,y+dy*at+fall,i%3?1.65:3.2,i%2?core:gold,alpha);
        }
        if(slam||brace||p.heavy){
          const z=(15+travel*(slam?88:48))*r;
          ground.lineStyle(3.5,edge,alpha*.91).strokeEllipse(x,p.floor,z*2,z*.57);
          if(slam)for(const side of [-1,1])for(let k=1;k<=4;k++){
            const offset=side*z*(.22*k+.15),height=(6+13*(5-k))*Math.sin(travel*Math.PI);
            light(air,x+offset,p.floor-height,x+offset*1.14,p.floor-height-13,5-k,k%2?core:gold,alpha);
          }
        }
      }else if(role==='fist'){
        air.fillStyle(c,alpha*.80).fillCircle(x+d*8*u,y-1,4+u*5);
        light(air,x-d*10,y+3,x+d*(18+28*u),y-3,3.2,c,alpha*.88);
      }else if(role==='hammer'){
        const height=(38+u*40)*r,w=(24+u*48)*r;
        if(show){
          for(const side of [-1,1])for(let k=0;k<3;k++){
            const dx=side*(25+k*15)*(u+.35)*r;
            const dy=(26+k*11)*Math.sin(u*2.9)*r;
            light(air,x+dx,p.floor-dy,x+dx+side*6,p.floor-dy-9,3+k,0xe48740,alpha*.94);
          }
        }
        light(air,x-w,y-4,x+w,y-4,5.4,c,alpha);
        light(air,x-d*w*.5,y-4,x-d*w*.78,y-height,4.8,0xffebb0,alpha);
        light(air,x+d*w*.54,y-4,x+d*w*.35,y-height*.85,4.2,c,alpha);
        if(show)ground.lineStyle(p.heavy?3.8:2.4,c,alpha*(p.heavy?.88:.62)).strokeEllipse(x,p.floor,w*3.4,w*.86);
      }else if(role==='dagger'){
        const slope=p.stage%2?.54:-.47;
        for(const side of [-1,1]){
          const dist=(14+u*42)*r;
          const l=x-d*dist,h=y+side*slope*dist+side*5;
          light(air,l,h,x+d*dist,y-side*dist*slope,5.8,0xaa65f1,alpha*.67);
          light(air,l,h,x+d*dist,y-side*dist*slope,1.9,0xfff7fe,alpha);
        }
        const offset=d*(10+22*u);
        light(air,x-offset-24*d*r,y+18*r,x-offset+26*d*r,y-10*r,3.4,c,alpha);
        light(air,x+offset-26*d*r,y+10*r,x+offset+28*d*r,y-22*r,3.2,0xfff2ff,alpha);
      }else if(role==='spell'){
        const v=(13+u*28)*r;
        for(let side=0;side<3;side++){
          const a=side*2*Math.PI/3+p.stage+u*.8;
          const dx=Math.cos(a),dy=Math.sin(a);
          const len=(18+u*23)*r;
          const X=x+dx*len,Y=y+dy*len;
          light(air,X-dy*6,Y+dx*6,X+dx*19,Y+dy*19,2,c,alpha);
          light(air,X+dy*6,Y-dx*6,X+dx*19,Y+dy*19,1.3,0xfff7ee,alpha);
        }
        for(let i=0;i<4;i++){
          const a=i*Math.PI/2+Math.PI/4,dx=Math.cos(a),dy=Math.sin(a);
          const lx=x+dx*v,ly=y+dy*v;
          light(air,lx,ly,lx+dx*14*r,ly+dy*14*r,2.8,c,alpha);
        }
        air.fillStyle(0xfff4df,alpha).fillCircle(x,y,5*r*decay);
      }else{
        const length=(38+u*64)*r,vs=role==='lance'?-.45:-.29;
        light(air,x-d*length*.42,y-length*vs*.4,x+d*length*.68,y+length*vs*.6,6.8,c,alpha*.76);
        light(air,x-d*length*.36,y-length*vs*.35,x+d*length*.56,y+length*vs*.5,2.6,0xfff9e2,alpha);
      }
      if(!show)continue;
      const count=role==='fist'?4:settings.reducedFlash?5:p.heavy?11:7;
      for(let i=0;i<count;i++){
        const a=(p.seed%997)*.681+i*2.04,v=(32+(i*29%72))*u*r,dx=Math.cos(a),dy=Math.sin(a);
        const X=x+(dx*.78+d*.28)*v,Y=y+dy*v*.54+18*u*u;
        light(air,X,Y,X+(dx+d*.28)*14*r,Y+dy*10*r,1.8+i%2*.8,i%2?c:0xfff6e5,alpha*.88);
      }
    }
  }
}

export function isBodyBeam(zone:ZoneViewState):boolean{return zone.kind==='body-beam'||zone.kind==='rail-arc';}

/** Pulses remain on the exact release track through hit-stop and recoil. */
export function drawBodyBeam(g:Pen,z:ZoneViewState,settings:VisualSettings,tip?:{x:number;y:number}):void {
  const a=clamp(z.life/z.duration),alpha=(settings.reducedFlash?.63:.94)*a;
  const from={x:z.x,y:z.y-(z.originZ??0)},to={x:z.targetX??z.x,y:(z.targetY??z.y)-(z.originZ??0)};
  const dx=to.x-from.x,dy=to.y-from.y,span=Math.hypot(dx,dy);
  if(span<1)return;
  const nx=-dy/span,ny=dx/span,rail=z.kind==='rail-arc',color=rail?0xd29aff:0x9dcaff;
  const at=(t:number,offset=0)=>({x:from.x+dx*t+nx*offset,y:from.y+dy*t+ny*offset});
  const width=(rail?13:22)*(.58+.42*a);
  if(settings.effects){
    const fade=alpha*(settings.reducedFlash?.48:1);
    const head=at(.05),tail=at(.95);
    light(g,head.x,head.y,tail.x,tail.y,width*1.42,color,.12*fade);
    // Rail fire runs along two broken conductors. The mage's single
    // discharge sheds a broad spiral and leaves the centreline clear.
    for(const sign of [-1,1]){
      for(let i=0;i<9;i++){
        const t=(i+1-a)/10,u=t+(rail?.061:.098);
        const edge=(q:number)=>width*sign*(rail?.77:Math.sin(q*10+6*a)*.85);
        const A=at(t,edge(t)),B=at(u,edge(u));
        light(g,A.x,A.y,B.x,B.y,rail?2.5:2,rail&&sign===1?0x66eeff:color,.86*fade);
      }
    }
    g.fillStyle(color,fade*.19).fillCircle(from.x,from.y,width*1.16);
    g.fillStyle(0xf4fdff,fade*.85).fillCircle(from.x,from.y,width*.38);
  }
  light(g,from.x,from.y,to.x,to.y,width*.95,0x262341,alpha*.65);
  light(g,from.x,from.y,to.x,to.y,width*.48,color,alpha*.72);
  light(g,from.x,from.y,to.x,to.y,width*.17,0xf3f3ff,alpha);
  if(!settings.effects)return;
  for(let i=0;i<6;i++){
    const l=(i+.15)/6,m=l+.105,r=m+.06,side=i%2===0?1:-1,w=side*(rail?12:8)*(1-a*.32);
    const A=at(l),B=at(m,w),C=at(r);
    light(g,A.x,A.y,B.x,B.y,1.4,color,alpha*.80);
    light(g,B.x,B.y,C.x,C.y,1.4,color,alpha*.80);
  }
  g.fillStyle(0xfff1ff,alpha).fillCircle(from.x,from.y,rail?3.3:5.2);
  // The last sparkle connecting the painted tip fades before the body
  // recoils away. It does not pull the paid beam or extend its hit volume.
  if(tip&&a>.55&&Math.hypot(tip.x-from.x,tip.y-from.y)<80){
    light(g,tip.x,tip.y,from.x,from.y,3.1,color,alpha*(a-.48));
    light(g,tip.x,tip.y,from.x,from.y,1.15,0xf9efff,alpha*(a-.42));
  }
}
