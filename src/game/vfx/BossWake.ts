import type {CombatEvent,CombatSnapshot} from '../../shared/types';
import type {Radiance} from './strikeLight';
import {bossDyes,brush,point,spray,unit,type Dye,type Pen} from './BossBrush';

// Reuse the bounded combat light pool. Both the floor wash and the short
// reflected light on airborne dust originate at the committed impact.
export function bossLight(e:CombatEvent,frame:CombatSnapshot,emit:Radiance){
  const crack=e.type==='zone'&&e.phase==='pulse'&&(e.kind==='graph-crack'||e.kind==='ritual-circle');
  if(!crack&&!(e.type==='action'&&e.phase==='strike'&&(e.kind==='beam'||e.kind==='slam')))return;
  const boss=frame.enemies.find(v=>v.uid===e.actorId&&v.boss&&!v.dead);
  const dye=boss&&bossDyes[boss.definitionId];
  if(!dye||e.kind==='ritual-circle'&&!dye.night)return;
  const zone=crack?undefined:frame.zones.find(z=>z.owner===e.actorId&&z.sourceMove===e.moveId&&z.kind==='tell-'+e.kind);
  if(!crack&&!zone)return;
  const x=zone?.x??e.x,y=zone?.y??e.y;
  if(x===undefined||y===undefined)return;
  if(zone?.kind==='tell-beam'){
    const d=zone.dir;
    emit(x+zone.width*d*.54,y-72,zone.width*1.23,102,dye.body,.83,.23,0,0,0);
    emit(x+85*d,y-72,192,182,dye.body,.81,.25,0,15*d,0);
  }else{
    const r=Math.min(178,zone?.radius??e.radius??93);
    emit(x,y-6,r*2.55,81,dye.body,.87,.32,0,0,-6);
    emit(x,y-42,r*1.36,164,dye.body,.63,.25,.05,0,-29);
  }
}

/** Irregular lobes fold around a bright core. The seed depends on the
 * committed foot point, never the animation frame or camera position. */
export function eruption(g:Pen,floor:Pen,p:Dye,x:number,y:number,r:number,u:number,a:number){
  const heat=p.night?.army===4||p.night?.army===0;
  const core={shade:p.body,body:p.edge,edge:heat?0xfff2bd:0xf5fcff};
  const swell=Math.sin(Math.PI*unit(.18+u*.82)),phase=x*.027+y*.043;
  const drift=13*Math.cos(phase),spread=1-(1-u)**3;
  const reach=r*(.3+.58*spread);
  for(let i=0;i<5;i++){
    const n=Math.sin(phase+i*23.1),s=(i-2)*.48;
    const px=x+reach*s,py=y+9*n;
    const height=(97+27*n-40*Math.abs(s))*swell;
    const curl=18*Math.cos(i*7.2+phase+u*3.9),wind=drift+reach*s*.52;
    const end=point(px+wind+curl*.42,py-height);
    const lobe=point(px+wind*.31-curl,py-height*.37),crest=point(px+wind*.78+curl,py-height*.69);
    const w=(13+4*n)*swell;
    const root=point(x+reach*s*.67,py+2);
    brush(g,p,a*.92,w,root,lobe,crest,end,11);
    if(i%2===0)brush(g,core,a*.83,w*.51,root,point(px-curl,py-height*.2),lobe,
      point(px+wind*.77+curl*.51,py-height*.77),8);
    brush(floor,p,a*.83,4,point(x,y),point(px-curl,y+16),point(px+n*6,y-8),point(x+r*s,y+n*14),6);
  }
  for(let i=0;i<15;i++){
    const n=Math.sin(phase+i*13.62),t=unit(u*(1.3+.26*n)),c=Math.cos(i*53.1+phase);
    const px=x+reach*c*(.85+t*.41),py=y-(68+57*n)*Math.sin(t*2.83)+11*c;
    const width=i%4?1.6:3.2;
    g.lineStyle(width+1,p.shade,a*.84*(1-t)).lineBetween(px,py,px-6*c,py+4+2*n);
    g.lineStyle(width,i%3?p.edge:p.body,a*(1-t)).lineBetween(px,py,px-3*c,py+3+n);
  }
}

/** A tight spine defines the ray. The wider filaments have independent
 * lengths and bend back toward it, so there is no row of repeated teeth. */
export function ribbonBeam(g:Pen,floor:Pen,p:Dye,x:number,y:number,d:number,reach:number,u:number,a:number){
  const phase=(1-u)**2,spread=9+phase*21;
  const at=(f:number,h:number)=>point(x+reach*d*f,y+h);
  const core={shade:p.body,body:p.edge,edge:0xfff9fa};
  brush(g,p,a*.65,17+phase*9,at(.03,0),at(.35,2),at(.68,-3),at(1,0),13);
  for(const k of [-1,1]){
    const high=k*spread;
    const to=k===1?.97:.74+.17*u;
    brush(g,p,a*.77,7,at(.045,k*3),at(.20,high*1.91),at(.52,-high*1.68),at(to,0),18);
    const bend=(k===1?1.38:2.2)*high;
    brush(g,core,a*.69,2.7,at(.065,k*2),at(.22+u*.13,-bend),at(.63,high),at(.78+u*.17,0),16);
    brush(floor,p,a*.34,6,at(.09,72),at(.19,72+high*.49),at(.63,72-high*.66),at(.87,72),10);
  }
  brush(g,core,a,4+phase*3,at(.03,0),at(.24,1),at(.52,-2),at(1,0),13);
  for(let j=0;j<16;j++){
    const n=Math.cos(47*j+3),v=Math.sin(7.793*j+1),f=.13+.68*((j*37%17)/17)+u*(.08+n*.05);
    const t=(u+j*.37)%1,dx=12+n*8,dy=v*spread*(.39+t);
    const P=at(f,dy);
    g.lineStyle(1.3,t<.47?p.edge:p.body,a*(1-t*t)).lineBetween(P.x,P.y,P.x+d*dx,P.y+v*2);
  }
  spray(g,p,a,x+d*51,y,d,u,104,8);
}

/** Hairline tributaries merge at a dark buried seam. Keep each fissure
 * stationary. A hot edge travels along it as the delayed impact approaches. */
export function smoulder(g:Pen,x:number,y:number,rx:number,ry:number,p:Dye,q:number,a:number){
  const seed=x*.038+y*.071,base=.32+.68*q;
  for(let i=0;i<8;i++){
    const theta=seed+i*.785+.21*Math.sin(seed+i*9.31),dx=Math.cos(theta),dy=Math.sin(theta);
    const length=(.7+.14*Math.sin(i*4.33)+.14*q);
    let px=x+dx*rx*.097,py=y+dy*ry*.097;
    for(let j=1;j<=5;j++){
      const f=j*.2,angle=Math.sin(seed*11+i*5.83+j*1.62),bend=angle*(.15-.042*f);
      const X=x+rx*(dx*f*length+dy*bend),Y=y+ry*(dy*f*length-dx*bend);
      const weight=a*(1-.46*f),w=1+(1-f)*(1+q*3.7);
      g.lineStyle(w+3.6,0x261417,weight).lineBetween(px,py,X,Y);
      g.lineStyle(w,p.body,base*weight).lineBetween(px,py,X,Y);
      if(q>.7*f)g.lineStyle(1.2,p.edge,weight*base).lineBetween(px,py-.7,X,Y-.7);
      if((i+j)%5===1&&j<5){
        const bx=X+13*dx-9*dy,by=Y+6*dy+9*dx;
        g.lineStyle(1.8,p.shade,.81*a).lineBetween(X,Y,bx,by);
        g.lineStyle(.9,p.body,base*a).lineBetween(bx,by,bx+17*dx,by+11*dy);
      }
      px=X;py=Y;
    }
    const f=(q*1.7+i*.387)%1,offset=.42+.17*Math.cos(i*3);
    const ex=x+rx*offset*dx,ey=y+ry*offset*dy-31*f;
    g.lineStyle(1.4,p.edge,base*a*(1-f)).lineBetween(ex,ey,ex+dx*2,ey-5);
  }
}
