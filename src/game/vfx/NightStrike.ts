import {brush,point,shard,tau,type Dye,type Pen} from './BossBrush';

/** Each regiment carries a different moving weapon through charge, release
 * and phase transition. The eight mantles identify its counter mechanic. */
export function nightWeapon(g:Pen,p:Dye,x:number,y:number,d:number,u:number,r:number,a:number){
  const at=(dx:number,dy:number)=>point(x+d*dx*r,y+dy*r);
  const tooth=(sx:number,sy:number,dx:number,dy:number,w:number)=>
    shard(g,p,a,x+d*r*sx,y+r*sy,d*r*dx,r*dy,w*r);
  const sweep=(a0:number,b:number,c:number,e:number,f:number,h:number,i:number,j:number,w:number)=>
    brush(g,p,a,w*r,at(a0,b),at(c,e),at(f,h),at(i,j),p.night!.army===5?15:9);
  switch(p.night!.army){
    case 0:
      for(let i=-1;i<=1;i++){
        const v=i*(.64-.31*u),leading=1-i*i*.21;
        sweep(-.93,v,-.05,v-.48,.27+u*.44,v-.58,leading,v+.21,.13);
        tooth(-.34,v-.11,.16,-.34,.061);
      }
      break;
    case 1:{
      const turn=Math.sin(u*11)*.39;
      sweep(-.75,.49,-.12,.41,-.7,-.77,0,-.65,.12);
      sweep(.75,.49,.12,.41,.7,-.77,0,-.65,.12);
      for(let i=0;i<3;i++){
        const v=.44-i*.14;
        sweep(-.76+i*.14,v,-.31,v+.17,.31,v+.17,.76-i*.14,v,.045);
      }
      const head=at(turn,.68),root=at(0,-.27);
      g.lineStyle(3,p.body,a).lineBetween(root.x,root.y,head.x,head.y);
      g.fillStyle(p.edge,a).fillCircle(head.x,head.y,r*.088);
      break;
    }
    case 2:
      for(let i=-1;i<=1;i++){
        const v=i*(.66-.35*u);
        sweep(-1,v*1.25,-.22,v+.21,.23,-v-.33,.64,-v,.088);
        tooth(.47,-v,.52,v*.19,.10);
        tooth(-.68,v,.31,-.23,.047);
      }
      break;
    case 3:{
      const shift=.25*(1-u);
      sweep(-1.47,.22,-.68,.34,-.33,-.11,.73,-.12,.084);
      tooth(.11,-.061,1.23,-.11,.179);
      for(const s of [-1,1]){
        tooth(-.42,s*(.37+shift),.69,-s*.28,.078);
        tooth(-.14,-.02,-.27,s*.47,.071);
      }
      break;
    }
    case 4:{
      const anvil=1-u;
      sweep(-1,.73,-.62,.63,-.12,-.10,.24,-.96,.125);
      for(const s of [-1,1]){
        tooth(s*.25,.41,-s*.5,-1.27,.39);
        tooth(s*.39,-.53,s*.15,.93,.15);
      }
      for(let i=0;i<5;i++)tooth(i*.17-.32,-.41,.12*anvil,-.26-.43*Math.abs(Math.sin(i*.93+u*4)),.055);
      break;
    }
    case 5:{
      const a=u*3;
      for(const k of [-1,1]){
        const dx=Math.cos(a)*k,dy=Math.sin(a)*k;
        sweep(-dx,-dy,-dx+.9*dy,-dy-.9*dx,.73*dx+1.39*dy,.73*dy-1.39*dx,dx,dy,.12);
        tooth(-dx*.1+dy*.52,-dy*.1-dx*.52,dx*.36,dy*.36,.045);
      }
      break;
    }
  }
}

/** The six different materials disperse from the actual point of force.
 * No other part of the room is lit when the player dodges away. */
export function nightDebris(g:Pen,p:Dye,x:number,y:number,d:number,u:number,r:number,a:number){
  const army=p.night!.army;
  if(army===1||army===2){
    for(const k of [-1,1]){
      const s=r*(.22+u*.77),rise=army===1?s*.38:s*.74;
      brush(g,p,a*.78,5,point(x-s,y),point(x-s*.4,y+rise*k),
        point(x+s*.4,y+(army===1?rise:-rise)*k),point(x+s,y),7);
    }
  }else for(let i=0;i<7;i++){
    const v=i*tau/7,dx=Math.cos(v),dy=Math.sin(v);
    const px=x+r*u*dx*.61,py=y+r*u*(dy-.31)*.41;
    if(army===5)shard(g,p,a,px,py,-dy*25,dx*27,4);
    else if(army===4)shard(g,p,a,px,py,dx*19,-34+dy*17,6);
    else if(army===3)shard(g,p,a,px,py,d*27+dx*26,dy*22-6,4);
    else shard(g,p,a,px,py,dx*17+d*18,dy*12-13,3);
  }
}
