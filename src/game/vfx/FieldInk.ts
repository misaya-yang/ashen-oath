import {cinders,rakeContour,type GroundEtching} from './GroundEtching';
import {boltGroundClip} from './boltWarning';
import type {FieldMark} from '../combat/EncounterField';
import {bossDyes,chain,point,shard,type Pen,type Point} from './BossBrush';

/** Broken edge light and a wash that drains toward the hot side. The two
 * endpoints and every bright edge sit on the true contact boundary. The
 * grain is indexed in world space, so a moving camera cannot tow it. */
export function bank(g:Pen,from:number,to:number,edge:number,inward:number,
                     vertical:boolean,color:number,light:number,heat:number,wash?:GroundEtching){
  if(to<=from)return;
  const x=vertical?edge:from,y=vertical?from:edge;
  const endX=vertical?edge:to,endY=vertical?to:edge;
  g.lineStyle(1.08,color,.41*heat).lineBetween(x,y,endX,endY);
  cinders(g,x,y,endX-x,endY-y,(vertical?-1:1)*Math.sign(inward)*Math.min(68,Math.abs(inward)),color,light,heat,wash);
}

// A column of illusory spearheads converges onto the lane before release.
// While the line is armed, only its two fixed edges describe the hit test.
export function volley(g:Pen,l:Pen,m:FieldMark,left:number,right:number,color:number,alpha:number,customImpact:boolean,wash?:GroundEtching){
  const {x,y,rx,ry,progress:q,live}=m,across=rx<ry;
  const from=across?y-ry:left,to=across?y+ry:right,center=across?x:y,half=across?rx:ry;
  const heat=alpha*(live?1:.63+.35*q),glint=m.turned?0xd4ffec:0xffe7ad;
  const step=across?43:102;
  for(const d of [-1,1]){
    const edge=center+d*half,tip=center+d*(1-q)*half*.9;
    bank(g,from,to,edge,-d*half,across,color,glint,heat,wash);
    if(live)continue;
    for(let i=Math.ceil((from+10)/step);i*step<to-10;i++){
      const lean=Math.cos(i*9.73),a=(i+lean*.15)*step;
      const tail=tip+d*Math.min(half*(.42+.2*lean),Math.abs(edge-tip));
      const along=lean*11;
      if(across)shard(g,{shade:0x30191c,body:color,edge:glint},heat,tail,a,tip-tail,along,3);
      else shard(g,{shade:0x30191c,body:color,edge:glint},heat,a,tail,along,tip-tail,3);
    }
  }
  if(!live||m.turned||customImpact)return;
  const dye=across?bossDyes['vault-beast']:bossDyes['vault-castellan'];
  for(let i=Math.ceil(from/step);i*step<=to;i++){
    const n=Math.cos(i*34),a=i*step,v=center+n*half*.38;
    const px=across?v:a,py=across?a:v;
    const dx=across?Math.sign(n)*42:22,dy=-71+n*23;
    g.fillStyle(color,alpha*.32).fillEllipse(px,py,47,13);
    shard(l,dye,alpha*.95,px+dx,py+dy,-dx,-dy,7);
    l.lineStyle(1.8,glint,alpha*.73).lineBetween(px,py,px-dx*.35,py-17);
  }
}

const tether={shade:0x291c40,body:0xa382dd,edge:0xfaceff};
export function snare(g:Pen,m:FieldMark,heat:number,wash?:GroundEtching){
  const {x,y,rx,ry,progress:q,live}=m;
  const left=x-rx,right=x+rx;
  for(const d of [-1,1]){
    bank(g,left,right,y+d*ry,-d*ry,false,tether.body,tether.edge,heat,wash);
    const pin=x+d*rx;
    shard(g,tether,heat,pin,y,d*5,-(8+q*23),8);
    // Slack links tighten inwards from both hooks. A live chain always
    // spans the full committed interval, including both anchor points.
    const end=pin-d*rx*(.15+.85*q);
    chain(g,tether,heat,point(pin,y),point(end,y-(live?7:4*q)),9*(1-q));
    if(!live)shard(g,tether,heat,end,y-4*q,-d*9,-2,4);
  }
}

/** Brine runs parallel to the actual bank. No foam is cast on the dry side. */
export function surf(g:Pen,left:number,right:number,seam:number,wet:number,t:number,heat:number,wash?:GroundEtching){
  bank(g,left,right,seam,wet,false,0x62cdd2,0xcdfffc,heat,wash);
  const d=Math.sign(wet);
  for(let i=Math.ceil(left/93);i*93+77<right;i++){
    const f=Math.cos(4*t+i*8.3),x=i*93+8*f;
    const y=seam+wet*(.42+.17*f);
    const dy=d*(4+f*3);
    let px=x,py=y;
    for(let j=1;j<=6;j++){
      const u=j/6,X=x+u*(67+8*f),Y=y+dy*Math.sin(5*u+t*1.94+i*14);
      g.lineStyle(1+1.14*Math.sin(Math.PI*u),0xb6e7e8,heat*(.2+.61*Math.sin(Math.PI*u))).lineBetween(px,py,X,Y);
      px=X;py=Y;
    }
    g.fillStyle(0xd0ffff,heat*.72).fillCircle(px-7,py+d*5,1.75).fillCircle(px+6,py+d*2,1);
  }
}

/** Draw a pair of molten crescents on the edge of an elliptical contact.
 * The clock runs around the outside, leaving the player's feet unobscured. */
export function halo(g:Pen,m:FieldMark,color:number,alpha:number,wash?:GroundEtching){
  const {x,y,rx,ry,live,progress:q}=m;
  wash?.rim(x,y,rx,ry,color,alpha*(live?.88:.5+.4*q));
  g.fillStyle(color,alpha*(live?.13:.036+.026*q)).fillEllipse(x,y,rx*2,ry*2);
  g.lineStyle(2.8,0x26151d,.49).strokeEllipse(x,y,rx*2,ry*2);
  g.lineStyle(1.28,color,.83).strokeEllipse(x,y,rx*2,ry*2);
  for(const d of [-1,1]){
    const sweep=Math.PI*q,step=Math.PI/16,steps=Math.ceil(sweep/step);
    let px=x,py=y-ry;
    for(let i=1;i<=steps;i++){
      const a=Math.min(sweep,i*step),dx=d*Math.sin(a),dy=-Math.cos(a);
      const X=x+rx*dx,Y=y+ry*dy,u=a/sweep;
      g.lineStyle(live?4.3:1.5+2.2*u,live?color:0xffefbd,alpha*(.42+.55*u)).lineBetween(px,py,X,Y);
      px=X;py=Y;
    }
    if(!live)g.fillStyle(0xfff1cc,alpha).fillCircle(px,py,3.1);
  }
}

const ember={shade:0x61231d,body:0xff571a,edge:0xffe198};
export function volatileCore(g:Pen,m:FieldMark,t:number,alpha:number){
  const {x,y,progress:q,live}=m,dye=m.element==='ice'?bossDyes.frostking:ember;
  const r=6+q*10;
  if(!live){
    const lift=y-19-q*18;
    g.fillStyle(dye.body,alpha*.22).fillCircle(x,lift,r*1.4);
    shard(g,dye,alpha,x-3,lift+r,6,-r*2.1,r*.8);
    for(let i=0;i<4;i++){
      const a=t*4+i*Math.PI*.5,dx=Math.cos(a),dy=Math.sin(a);
      const distance=11+31*(1-q);
      shard(g,dye,alpha*.86,x+dx*distance,lift+dy*distance*.56,-dy*r,dx*r*.65,3);
    }
    return;
  }
  for(let i=0;i<9;i++){
    const a=i*2.4,dx=Math.cos(a),dy=Math.sin(a),h=31+41*Math.abs(dx);
    shard(g,dye,alpha*.86,x+dx*44,y+dy*33,dx*42,-h,10);
  }
}

/** All contacted edges retain a high-contrast marker in danger assist. */
export function outline(g:Pen,points:Point[],color:number,alpha:number,width:number,wash?:GroundEtching){
  rakeContour(g,points,color,0xffebb5,alpha,37,wash,boltGroundClip(width),true);
}

// The diagonal furnace tether can still turn before the commitment tick.
// Interpolate the visible links over the current ray, never over a player
// coordinate. The frost rank projects its teeth along one fixed line.
export function ritualSeam(g:Pen,start:Point,end:Point,frost:boolean,q:number,live:boolean,alpha:number){
  if(!frost){
    chain(g,bossDyes['vault-castellan'],alpha,point(start.x,start.y-3),point(end.x,end.y-3),0);
    return;
  }
  const p=bossDyes.frostking;
  const count=Math.min(18,Math.max(1,Math.floor(Math.abs(end.x-start.x)/98)));
  for(let i=0;i<count;i++){
    // Offset crests and splinters follow the committed seam even if it
    // is oblique. A broken ridge replaces the regular row of teeth.
    const noise=Math.cos(i*17.81+start.x*.07),t=(i+.5+.22*noise)/count;
    const x=start.x+(end.x-start.x)*t,y=start.y+(end.y-start.y)*t+noise*5;
    const h=(live?57:6+15*q)*(.97+.39*noise),lean=21*Math.sin(7.5*i+start.y*.04);
    shard(g,p,alpha,x,y+4,lean,-h,live?8:4);
    if(live)shard(g,p,alpha*.85,x+7,y+7,-lean*.48+8,-h*.58,4);
    g.lineStyle(1.3,p.edge,alpha*.67).lineBetween(x-22,y+4,x-5,y+1);
  }
}
