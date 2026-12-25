import {brush,chain,point,shard,tau,type Dye,type Pen} from './BossBrush';

/** Weapon families act out the captain's attack pattern. Geometry follows
 * the live socket/front of the charge, never the defender's later position. */
export function captainArm(g:Pen,p:Dye,x:number,y:number,d:number,u:number,r:number,a:number){
  const at=(dx:number,dy:number)=>point(x+r*d*dx,y+r*dy);
  const bar=(x1:number,y1:number,x2:number,y2:number,w:number)=>{
    const from=at(x1,y1),to=at(x2,y2);
    g.lineStyle(w+3,p.shade,a*.86).lineBetween(from.x,from.y,to.x,to.y);
    g.lineStyle(w,p.body,a).lineBetween(from.x,from.y,to.x,to.y);
    g.lineStyle(1.4,p.edge,a).lineBetween(from.x,from.y,to.x,to.y);
  };
  switch(p.seal){
    case 'volley':{
      const n=p.volume===2?2:1;
      for(const sign of [-1,1]){
        const tip={x:.11-.36*u,y:sign*(.97-.12*u)};
        brush(g,p,a,6,at(.26,0),at(.6,sign*.41),at(-.1,sign*.52),at(tip.x,tip.y),7);
        bar(-.18-.59*u,0,tip.x,tip.y,1);
      }
      for(let i=-n;i<=n;i++){
        const height=i*(.14+.12*u);
        bar(-.18-.59*u,0,.37,height,2.5);
        shard(g,p,a,x+d*r*.21,y+height*r*.72,d*r*.51,r*height*.64,r*.096);
      }
      break;
    }
    case 'siege':{
      const lean=.38*(1-u);
      bar(-.66,.81,lean,-.62,8);
      bar(-.54+lean,-.56,.54+lean,-.34,r*.31);
      for(const sign of [-1,1]){
        const px=lean+sign*.52,py=-.45+sign*.10;
        bar(px+.05,py-.29,px-.05,py+.29,9);
        const b=at(px,py-.14);
        shard(g,p,a,b.x,b.y,r*sign*d*.19,-r*.37,r*.11);
      }
      const h=at(lean,-.45);
      g.fillStyle(p.edge,a).fillCircle(h.x,h.y,r*.09);
      break;
    }
    case 'fork':{
      // Counterweighted arms dip and level before the release.
      const dip=Math.cos(u*7)*(1-u)*.47;
      bar(0,.15,0,-.89,5);
      bar(-.72,-.42-dip,.72,-.42+dip,3);
      for(const sign of [-1,1]){
        const px=sign*.72,py=sign*dip-.42;
        for(const edge of [-1,1])bar(px,py,px+edge*.26,py+.69,1);
        brush(g,p,a,5,at(px-.34,py+.6),at(px-.23,py+.94),at(px+.23,py+.94),at(px+.34,py+.6),7);
        const b=at(px,py+.46);
        g.fillStyle(p.edge,a).fillCircle(b.x,b.y,r*(.054+.047*u));
      }
      break;
    }
    case 'reap':{
      const heading=u*tau*.52;
      const blade=(turn:number,k:number)=>at(Math.cos(heading+turn)*k,Math.sin(heading+turn)*k);
      const base=blade(0,.63),end=blade(Math.PI,.8);
      chain(g,p,a,end,base,r*.16*(1-u));
      brush(g,p,a,r*.16,base,blade(.81,1.48),blade(2.5,1.27),blade(3.61,1),10);
      brush(g,p,a,2.7,blade(.15,.44),blade(1.1,1.02),blade(1.85,1.27),blade(3.46,.98),7);
      break;
    }
    case 'pincer':{
      for(const sign of [-1,1]){
        const k=sign*(.68-.43*u),tip=at(.73,k*.44);
        brush(g,p,a,9,at(-.66,k),at(.31,k*1.8),at(.78,k+.17*sign),tip,9);
        shard(g,p,a,tip.x,tip.y,-r*.33*d,-sign*r*.11,r*.10);
        const joint=at(-.36,k*1.15);
        g.fillStyle(p.edge,a).fillCircle(joint.x,joint.y,r*.067);
      }
      break;
    }
    case 'surge':{
      for(let i=-1;i<=1;i++){
        const dx=i*.55,crest=-.77+Math.abs(i)*.27+.14*Math.sin(i+u*8);
        brush(g,p,a,9,at(dx-.68,.54),at(dx+.21,.67),at(dx-.12,crest),at(dx+.50,crest),9);
        brush(g,p,a,4.7,at(dx+.11,crest+.14),at(dx+.46,crest-.29),at(dx+.87,crest+.19),at(dx+.51,crest+.29),7);
        const drop=at(dx+.41,crest-u*.22);
        shard(g,p,a,drop.x,drop.y,r*.12*d,-r*.15,r*.04);
      }
    }
  }
}
