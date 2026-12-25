import {marshalFooting,paintedOfficer} from './MarshalArts';
import type {ActorGeometry} from '../animation/ActorView';
import type {ActorViewState} from '../../shared/types';
import {brush,chain,point,shard,unit,type Dye,type Pen} from './BossBrush';

/** A double-faced ceremonial wing behind each shoulder. Its outer edge
 * stays visible behind the painted weapon even when the actor turns.
 * This uses the same interpolated footing and time as the combat scene. */
export function mantle(g:Pen,p:Dye,actor:ActorViewState,rig:Readonly<ActorGeometry>|undefined,time:number,
                       detail:boolean,soft:boolean){
  if(!p.night||actor.dead||actor.statuses.entering>0)return;
  const {army,rank}=p.night,act=actor.action;
  if(rank===7||paintedOfficer(rig)){marshalFooting(g,army,actor,rig,time,detail,soft);return;}
  const down=actor.statuses.bossCollapse>0||actor.pose==='knockdown';
  const h=rig?.bodyHeight??229*actor.scale,stance=down?.48:1;
  const k=Math.min(1.16,Math.max(.71,h/235))*stance;
  const phase2=actor.phase===2,t=time*2.3+rank*.72;
  const draw=!act||down?0:act.phase==='startup'?unit(act.elapsed/Math.max(.01,act.startup)):
    act.phase==='active'?1:unit(1-(act.elapsed-act.startup-act.active)/Math.max(.01,act.recovery));
  const lean=(rig?.rotation??0)*h*.55;
  const x=(rig?.footX??actor.x)+lean,y=(rig?.footY??actor.y-actor.z)-h*.65*stance;
  const opening=(phase2?9:0)+draw*14;
  const alpha=(down?.5:.93)*(soft?.81:1);
  for(const d of [-1,1]){
    const breath=detail?Math.sin(t+d*.43):0;
    const span=77+opening+3*breath;
    const X=(dx:number)=>x+d*dx*k,Y=(dy:number)=>y+k*dy;
    const at=(dx:number,dy:number)=>point(X(dx),Y(dy));
    const bar=(a:number,b:number,c:number,e:number,w:number)=>{
      g.lineStyle((w+3)*k,p.shade,alpha).lineBetween(X(a),Y(b),X(c),Y(e));
      g.lineStyle(w*k,p.body,alpha).lineBetween(X(a),Y(b),X(c),Y(e));
      g.lineStyle(1.2,p.edge,alpha*.89).lineBetween(X(a),Y(b),X(c),Y(e));
    };
    const gem=(dx:number,dy:number,r:number)=>{
      g.fillStyle(p.shade,alpha).fillCircle(X(dx),Y(dy),(r+2)*k);
      g.fillStyle(p.body,alpha).fillCircle(X(dx),Y(dy),r*k);
      g.fillStyle(p.edge,alpha).fillCircle(X(dx-1.5),Y(dy-2),r*k*.55);
    };
    const fin=(sx:number,sy:number,dx:number,dy:number,w:number)=>
      shard(g,p,alpha,X(sx),Y(sy),k*d*dx,k*dy,w*k);
    const stroke=(a:number,b:number,c:number,e:number,f:number,h:number,i:number,j:number,w:number)=>
      brush(g,p,alpha,w*k,at(a,b),at(c,e),at(f,h),at(i,j),detail?12:6);
    switch(rank){
      case 0:{ // A barred gate fans open.
        for(let i=0;i<3;i++){
          const dx=34+i*20+opening*i*.56,tip=-108+i*19+breath*2;
          fin(dx-9,22,10+i*5,tip-22,14-i);
          bar(dx-9,20,dx+i*5,tip+27,3);
        }
        bar(14,-36,span+12,-20,7);
        bar(26,-25,span,-10,3);
        gem(span,-21,6);
        break;
      }
      case 1:{ // Two fork-tailed standards over the shoulder.
        const tx=span-6,ty=-91+breath*3;
        bar(19,48,tx,ty,5);
        fin(tx,ty+9,8,-26,6);
        const ex=tx+19+breath*8;
        g.fillStyle(p.shade,alpha).beginPath().moveTo(X(tx),Y(ty)).lineTo(X(tx+27),Y(ty+11))
          .lineTo(X(ex+16),Y(35+9*breath)).lineTo(X(ex-2),Y(9)).lineTo(X(ex-18),Y(47))
          .lineTo(X(tx-3),Y(ty+41)).closePath().fillPath();
        g.fillStyle(p.body,alpha*.77).fillTriangle(X(tx),Y(ty),X(tx+27),Y(ty+11),X(ex+9),Y(17));
        stroke(tx+3,ty+4,tx+21,ty+33,ex-13,-10,ex-15,39,4);
        bar(tx+1,ty+2,tx+26,ty+12,2);
        gem(tx+12,ty+25,6);
        break;
      }
      case 2:{ // Shattered reflector.
        const r=span+13;
        for(let i=0;i<5;i++){
          const angle=-1.21+i*.48+.065*breath,dx=Math.cos(angle),dy=Math.sin(angle);
          const len=r+(i%2?0:14);
          fin(57*dx,57*dy,(len-57)*dx,(len-57)*dy,13);
          if(i%2===0)gem(len*dx,len*dy,3.6);
        }
        stroke(21,-79,94,-74,101,39,39,72,6);
        break;
      }
      case 3:{ // Twin locks hang from two weighted chains.
        const u=span+5,v=32+6*breath;
        bar(22,12,span-12,-72,8);fin(span-15,-67,17,-29,11);
        chain(g,p,alpha,at(span-11,-65),at(u,v),9*k);
        chain(g,p,alpha,at(u,v),at(24,13),28*k);
        bar(u-10,v+2,u+10,v+2,19);
        gem(u,v+1,6);fin(u,v+12,1,23,6);
        break;
      }
      case 4:{ // A pair of wave crests.
        for(let i=0;i<2;i++){
          const u=span+17*i,v=-63+36*i+breath*5;
          stroke(21,43+i*15,u+14,37,u-37,v-4,u+9,v,13-i*3);
          stroke(u-19,v+16,u-1,v-18,u+41,v+7,u+17,v+24,6);
          fin(u+17,v+24,-9,-13,5);
        }
        break;
      }
      case 5:{ // Censers swing under a split antler.
        const u=span+7*breath,v=9+3*breath;
        stroke(15,16,72,38,32,-84,span+27,-77,11);
        fin(53,-33,-2,-48,6);
        for(const s of [-1,1])bar(span,-68,u+13*s,v,1.6);
        bar(u-15,v,u+15,v,6);fin(u,v,2,32,14);
        gem(u,v+6,5);
        for(let i=0;i<3;i++)fin(u+i*6-6,v,breath*6,-21-12*(i%2)-7*breath,5);
        break;
      }
      case 6:{ // Opposed hooked blades fold as the attack draws in.
        const u=span+11;
        bar(12,38,u,-64,5);
        stroke(30,-96,u+24,-88,u+55,17,u-13,53,13);
        stroke(48,-84,u+13,-60,u+11,-14,u+1,11,4);
        gem(u-7,-54,7);fin(u-4,-51,-21,-1,7);
        break;
      }
    }
    // Hook the insignia into the shoulder. Small chips of the enamel
    // pick up the moving light as the plate opens.
    stroke(13,7,25,-59,43,-41,51,-78,5.1);
    if(detail)for(let i=0;i<5;i++){
      const u=(i*.293+time*.39)%1,bend=Math.cos(i*17+u*3.3);
      const dx=42+u*39+bend*11,dy=-39-u*52;
      g.lineStyle(1.3,p.edge,alpha*(1-u)).lineBetween(X(dx),Y(dy),X(dx+bend*3),Y(dy-4));
    }
    switch(army){
      case 0: fin(41,-46,9,-66,8);fin(47,-66,23,-32,5);break;
      case 1: bar(49,-61,53,-85,3);bar(42,-60,57,-60,8);gem(49,-52,3);break;
      case 2: stroke(24,-50,45,-89,65,-43,74,-99,5);break;
      case 3: for(const s of [-1,0,1])fin(41,-53,10+s*16,-38-Math.abs(1-s*s)*16,5);break;
      case 4:
        stroke(35,-68,57,-50,71,-83,53,-89,5);
        stroke(57,-76,61,-92,42,-94,52,-109,4);
        gem(51,-78,6);
        break;
      case 5: stroke(69,-56,28,-47,29,-106,65,-96,7);gem(52,-75,5);break;
    }
  }
}
