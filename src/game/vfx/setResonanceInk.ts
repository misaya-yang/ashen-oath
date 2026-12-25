import type Phaser from 'phaser';
import type {ProjectileViewState,VisualSettings,ZoneViewState} from '../../shared/types';

type Ink=Phaser.GameObjects.Graphics;
type Settings=Pick<VisualSettings,'effects'|'reducedFlash'>;
const dark=0x261f28;
function path(g:Ink,points:readonly number[],width:number,tint:number,alpha:number){
  g.lineStyle(width,tint,alpha).beginPath().moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
  g.strokePath();
}
/** Paint only active, projected world objects; do not invent a screenwide flash or subclass the warning layer. */
export function drawResonanceField(g:Ink,z:ZoneViewState,s:Settings):boolean{
  if(z.team!=='player'||!z.sourceMove?.startsWith('set-'))return false;
  const x=z.x,y=z.y,r=z.radius,d=z.depth,t=z.progress,q=s.reducedFlash?.72:1,detail=s.effects&&!s.reducedFlash,dir=z.dir;
  const edge=(points:number[],color:number,width=2,alpha=.84)=>{
    path(g,points,width+2,dark,alpha*.76);path(g,points,width,color,alpha*q);
  };
  if(z.kind==='set-hearth-trail'){
    const fade=Math.min(1,z.life/.3)*q,embers=0xf9b47c;
    // Broken scorch on uneven rock; a low seam is distinct from a hostile red warning disk.
    for(let k=-1;k<=1;k++){
      const ox=x+(k===0?0:k*10),oy=y+k*d*.29;
      const v=[ox-r*.74,oy+3,ox-r*.41,oy-3,ox-r*.24,oy+1,ox+r*.02,oy-5,ox+r*.39,oy+2,ox+r*.67,oy-3];
      path(g,v,k===0?9:5,0x372625,fade*.91);path(g,v,k===0?3.3:1.8,k===0?0xf08a55:0xc65d45,fade*.82);
      if(!detail)continue;
      for(let i=0;i<4;i++){const u=(2+i*7+k*3+28)%19/19,px=ox-r*.58+u*r*1.2,py=oy+2,h=4+7*(.5+.5*Math.sin((t*4+u+.2*k)*Math.PI*2));
        path(g,[px-2,py,px+1,py-h*.45,px,py-h],1.7,embers,fade*.70);}
    }
  }else if(z.kind==='set-vigil-wave'){
    const u=Math.min(1,t/.79),a=(1-t)*q,wr=r*(.14+.86*u),wd=wr/1.65;
    g.lineStyle(5,0x4c3931,.75*a).strokeEllipse(x,y,2*wr,2*wd);
    g.lineStyle(2.3,0xe5bd81,.97*a).strokeEllipse(x,y,2*wr,2*wd);
    if(detail)g.lineStyle(1.1,0xf6e3ad,.67*a).strokeEllipse(x,y,2*wr*.87,2*wd*.87);
    for(const side of [-1,1])path(g,[x+side*wr*.97,y,x+side*(wr+5),y-4],2.2,0xf8db9c,a);
  }else if(z.kind==='set-gale-echo'){
    // Inclined torso, trailing hem and two interlaced wind strands stand at the dodge's *old* feet.
    const a=.52+.31*t,c=0x96e4c8,ox=x-dir*8;
    edge([ox-dir*9,y-4,ox-dir*15,y-11,ox-dir*3,y-29,ox+dir*4,y-47,ox+dir*15,y-53,ox+dir*16,y-43,ox+dir*9,y-35,ox+dir*13,y-24,ox+dir*4,y-15,ox+dir*6,y-5],c,2.2,a);
    edge([ox-dir*17,y-7,ox-dir*28,y-6,ox-dir*11,y-17,ox-dir*2,y-28],0x6aa59f,1.6,a);
    g.lineStyle(1.9,c,q*a).strokeEllipse(x,y,26+t*16,8+t*8);
    if(detail)for(let i=0;i<3;i++){const w=.4+.6*((t+i/3)%1);path(g,[x-dir*(15+w*25),y-16-i*5,x-dir*(8+w*13),y-18-i*6],1.2,c,a*(1.2-w));}
  }else if(z.kind==='set-reliquary-seal'){
    const a=Math.sin(Math.PI*t**.67)*q,c=0xdccefa,v=r*(.55+.42*t);
    edge([x-v,y,x,y-v*.44,x+v,y,x,y+v*.44,x-v,y],0xb39ccf,1.8,a);
    edge([x-4,y-7,x,y-13,x+4,y-7,x,y-2,x-4,y-7],c,1.6,a);
    if(detail)g.lineStyle(1,c,.54*a).strokeEllipse(x,y,v*1.42,v*.55);
  }else if(z.kind==='set-breaker-echo'){
    const a=.35+.54*t;
    edge([x-dir*23,y-60,x-dir*11,y-53,x+dir*3,y-40,x+dir*16,y-27],0xca758f,1.7,a);
    if(detail)path(g,[x-dir*15,y-59,x+dir*1,y-45,x+dir*13,y-31],1.25,0xf8c5c7,q*t*.65);
  }else return false;
  return true;
}
/** Star's forked fins and pale core rotate around its *actual* homing velocity. */
export function drawResonanceStar(g:Ink,b:ProjectileViewState,s:Settings):boolean{
  if(b.kind!=='star-arrow'||b.sourceMove!=='set-astral-bolt'||b.team!=='player')return false;
  const a=b.rotation??Math.atan2(b.vy,b.vx),c=Math.cos(a),w=Math.sin(a),x=b.x,y=b.y-b.z;
  const point=(u:number,v:number)=>[x+u*c-v*w,y+u*w+v*c];
  const shape=[...point(-11,-6),...point(-3,-2.5),...point(9,0),...point(-3,2.5),...point(-11,6),...point(-7,0),...point(-11,-6)];
  const col=b.element==='fire'?0xffa764:b.element==='frost'?0x9adcf6:0xcbaff3,q=s.reducedFlash?.78:1;
  path(g,shape,4,dark,q*.82);path(g,shape,1.85,col,q*.98);
  path(g,[...point(-7,0),...point(7,0)],1.65,0xfff4d8,q);
  if(s.effects&&!s.reducedFlash)path(g,[...point(-19,0),...point(-9,0)],1.55,col,.61);
  return true;
}

export interface ResonanceImpact{x:number;y:number;dir:number;time:number;kind:'wind'|'echo'}
/** The paid wind burst and landed echo get a short terminal mark, not an extra speculative geometric hit. */
export function drawResonanceImpact(g:Ink,h:ResonanceImpact,now:number,s:Settings){
  const u=Math.min(1,Math.max(0,(now-h.time)/.22)),a=(1-u)*(s.reducedFlash?.65:.93);
  if(u>=1)return false;
  const {x,y,dir}=h;
  if(h.kind==='wind'){
    const r=15+69*(1-(1-u)**2);
    for(const k of [0,1,2,3]){
      const points:number[]=[];
      for(let i=0;i<5;i++){const t=k*Math.PI/2+.15+i*.22+u*.4;points.push(x+Math.cos(t)*r,y+Math.sin(t)*r*.43);}
      path(g,points,3.4,0x293f41,a);path(g,points,1.65,0xb4f1d3,a*.91);
    }
  }else{
    const len=12+21*u;
    path(g,[x-dir*len,y-len*.57,x-dir*3,y+3,x+dir*len,y+len*.47],3.1,0x563443,a);
    path(g,[x-dir*len,y-len*.57,x-dir*3,y+3,x+dir*len,y+len*.47],1.55,0xf0a3ad,a);
  }
  return true;
}
