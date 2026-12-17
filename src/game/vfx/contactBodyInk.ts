import type Phaser from 'phaser';
import type {CombatEvent,Direction,ShieldStroke,VisualSettings,ZoneViewState} from '../../shared/types';

type Pen=Phaser.GameObjects.Graphics;
type Role='edge'|'lance'|'dagger'|'shield'|'fist'|'hammer'|'spell'|'gravity'|'crystal';
interface Ink {
  x:number;y:number;floor:number;dir:Direction;role:Role;
  age:number;life:number;seed:number;color:number;heavy:boolean;guard:boolean;radius:number;stroke?:ShieldStroke;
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
    const bodyHit=e.type==='hit'&&(e.data?.bodyArt===true||!!e.shieldStroke||hasDisciplineNormal(e.moveId));
    // Even whiffs should not paint a full-size hitspark; the live hand
    // silhouette and authored movement already tell that an action started.
    const bodyCast=e.type==='action'&&(e.data?.bodyArt===true||!!e.shieldStroke||hasDisciplineNormal(e.moveId));
    if(e.actorId!=='player'||!(bodyHit||handBreak||bodyCast))return false;
    if(!(handBreak||bodyHit)||e.data?.secondary===true||e.x===undefined||e.y===undefined)return true;
    if(bodyHit&&((e.amount??0)<=0||e.data?.sharedImpact===true))return true;
    const heavy=e.heavy===true||e.data?.impact==='break'||e.data?.impact==='slam';
    const role=roleFor(e);
    if(this.particles.length>=26)this.particles.shift();
    this.particles.push({x:e.x,y:e.y-(e.z??0),floor:e.y,dir:e.dir??1,
      role,age:0,life:handBreak?.26:heavy?.19:.12,seed:e.id,
      color:palette[e.element??'physical']??palette.physical,heavy,guard:e.data?.blocked===true,radius:e.radius??85,stroke:e.shieldStroke});
    return true;
  }
  draw(air:Pen,ground:Pen,dt:number,settings:VisualSettings):void {
    for(let j=this.particles.length-1;j>=0;j--){
      const p=this.particles[j];
      p.age+=dt;
      if(p.age>=p.life){this.particles.splice(j,1);continue;}
      const u=clamp(p.age/p.life),decay=(1-u)**1.5,alpha=decay*(settings.reducedFlash?.53:.94);
      const {x,y,dir:d,role}=p,c=p.guard?0xabcfff:p.color,r=p.heavy?1.45:1;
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
      // A grounded hammer jolt and rectangular shield compression are
      // readable shapes; neither masquerades as the swordsman's slash.
      if(role==='shield'){
        const stroke=p.stroke??'brace',rise=stroke==='lift',slam=stroke==='drop';
        const w=(5+u*(stroke==='brace'?14:9))*r,h=(15+u*9)*r;
        const center=y+(rise?-u*36:slam?u*15:0);
        for(let i=0;i<(show?2:1);i++){
          const front=x+d*u*(stroke==='drive'?23:11+i*8)*r+i*d*6,col=p.guard?0xbde9ff:i===0?0xfff1cb:c;
          const hinge=(rise?.43:slam?-.20:.12)*d;
          const fade=alpha*(i?.55:1);
          light(air,front-d*w,center-h,front+hinge*h,center-h*.67,2.2,col,fade);
          light(air,front+hinge*h,center-h*.67,front-hinge*h,center+h*.67,2.7,col,fade);
          light(air,front-hinge*h,center+h*.67,front-d*w,center+h,1.9,col,fade);
        }
        if((slam||stroke==='brace')&&show){
          const z=(10+u*(slam?37:22))*r,floor=p.floor;
          const left=x-z,right=x+z,tip=floor+z*.22;
          light(ground,left,floor,left+z*.60,tip,2,c,alpha*.71);
          light(ground,left+z*.60,tip,right-z*.60,tip,2,c,alpha*.71);
          light(ground,right-z*.60,tip,right,floor,2,c,alpha*.71);
          if(slam){
            light(ground,x+d*z*.36,floor,x+d*z*.74,tip-3,1.4,0xffe0a9,alpha*.55);
            light(ground,x-d*z*.09,floor,x-d*z*.62,tip-5,1.4,0xffe0a9,alpha*.50);
          }
        }
      }else if(role==='fist'){
        air.fillStyle(c,alpha*.68).fillCircle(x+d*5*u,y-1,2+u*3);
        light(air,x-d*5,y+2,x+d*(9+16*u),y-2,1.7,c,alpha*.73);
      }else if(role==='hammer'){
        const height=(24+u*24)*r,w=(12+u*28)*r;
        light(air,x-w,y-4,x+w,y-4,2.5,c,alpha);
        light(air,x-d*w*.5,y-4,x-d*w*.72,y-height,2.3,0xffe5a4,alpha);
        light(air,x+d*w*.54,y-4,x+d*w*.35,y-height*.82,2.0,c,alpha);
        if(p.heavy&&show)ground.lineStyle(2,c,alpha*.72).strokeEllipse(x,p.floor,w*3.1,w*.76);
      }else if(role==='dagger'){
        const offset=d*(5+12*u);
        light(air,x-offset-12*d*r,y+10*r,x-offset+13*d*r,y-5*r,1.7,c,alpha);
        light(air,x+offset-13*d*r,y+5*r,x+offset+14*d*r,y-12*r,1.65,0xffebff,alpha);
      }else if(role==='spell'){
        const v=(7+u*16)*r;
        for(let i=0;i<4;i++){
          const a=i*Math.PI/2+Math.PI/4,dx=Math.cos(a),dy=Math.sin(a);
          const lx=x+dx*v,ly=y+dy*v;
          light(air,lx,ly,lx+dx*7*r,ly+dy*7*r,1.5,c,alpha);
        }
        air.fillStyle(0xfff4df,alpha).fillCircle(x,y,2.5*r*decay);
      }else{
        const length=(20+u*37)*r,vs=role==='lance'?-.53:-.29;
        light(air,x-d*length*.40,y-length*vs*.4,x+d*length*.60,y+length*vs*.6,3.5,c,alpha*.65);
        light(air,x-d*length*.35,y-length*vs*.35,x+d*length*.50,y+length*vs*.50,1.3,0xfff6d5,alpha);
      }
      if(!show)continue;
      const count=role==='fist'?2:settings.reducedFlash?3:p.heavy?7:4;
      for(let i=0;i<count;i++){
        const a=(p.seed%997)*.681+i*2.04,v=(19+(i*23%51))*u*r,dx=Math.cos(a),dy=Math.sin(a);
        const X=x+(dx*.78+d*.28)*v,Y=y+dy*v*.54+14*u*u;
        light(air,X,Y,X+(dx+d*.28)*8*r,Y+dy*6*r,1+i%2*.5,i%2?c:0xfff4de,alpha*.80);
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
  const width=(rail?11:19)*(.58+.42*a);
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
