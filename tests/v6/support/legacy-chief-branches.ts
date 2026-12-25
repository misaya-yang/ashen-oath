import {isolatedChief} from './legacy-chief-witness';
import {foeClip,foePresentationModel,nativeFoe,monsterId} from '../../../src/game/animation/foeRig';
export type Branch='still'|'side'|'gap'|'outside'|'guard'|'near'|'jump'|'late'|'away'|'pre'|'wrong';
export function chiefBranch(id:string,move:string,branch:Branch){
 const ring=move==='thorn_crown',bell=id==='bellsaint',last=id==='ringless',beam=id==='mute_bailiff',lunge=move==='root_lunge',crack=move==='spike_eruption';
 const f=isolatedChief(id,move,ring?165:bell||last?70:beam?120:crack?260:190,ring||last||bell?.45:.8);
 const {sim:s,boss:b}=f,p=s.player;let mark=-1,fire=-1,answer=-1,guard=-1;
 const zones:{t:number;kind:string;x:number;y:number;id:number;dir:number;r:number;depth:number;gap?:number;active?:boolean}[]=[],views:{frame:number;phase?:string;hitstop:number}[]=[];
 try{for(let n=0;n<(ring||bell||last?235:162);n++){
  let y=0,x=0,j=false,parry=false,jump=false;
  const a=b.action,age=a?a.elapsed-a.startup:-100,addr=mark>=0?n-mark:-100;
  // Controlled placement is used only for measuring two sides of an integrated hitbox after it is locked.
  if(beam&&addr===79){p.x=b.x+b.dir*(branch==='near'?-17:branch==='outside'?-23:56);p.y=b.y+(branch==='side'?27:0);}
  if(ring&&fire>=0&&n===fire+1){
   const z=s.snapshot.zones.find(z=>z.kind==='graph-crown')!,h=z.crownGapHeading!+(branch==='gap'?0:branch==='near'?.25:branch==='outside'?.45:1.1);
   p.x=z.x+Math.cos(h)*150;p.y=z.y+Math.sin(h)*150*.61;
  }
  if(ring&&branch==='jump'&&mark>=0&&n===mark+43)jump=true;
  if(crack||lunge){if(branch==='side'&&mark>=0)y=n-mark<38?1:0;
   if(crack&&branch==='away'&&addr>20)x=-1;
   if(crack&&branch==='late'&&addr===43)y=1;
   if(branch==='guard'&&((crack&&addr===45)||(lunge&&addr===34)))parry=true;
  }
  if(bell&&a?.id===move){
   if(branch==='side'&&a.phase==='startup')y=-1;
   if(branch==='gap'||branch==='late'){if(a.phase==='startup')p.y=b.y-89;
    if(a.phase==='active')p.y=b.y-((age>=.17&&age<(branch==='gap'?.25:.34))?10:89);
    
    if(a.phase==='recovery'){p.y=b.y;if(n%12===0)j=true;}}
   if(branch==='guard'&&guard<0&&a.phase==='startup'&&-age<.09){parry=true;guard=n;}
  }
  if(last){if(mark>=0&&n===mark+36){p.x=b.x+(branch==='near'?-28:28);p.dir=1;}
   if(mark>=0&&n===mark+(branch==='late'?48:39)&&branch!=='still')parry=true;
   if(branch==='pre'&&addr===40)j=true;
   if(answer>=0&&n===answer+(branch==='away'?50:4)&&branch!=='pre'){j=true;x=branch==='wrong'?1:0;}
  }
  const events=f.step({y,x,parry,light:j,lightPressed:j,jump});
  if(mark<0&&events.some(e=>e.moveId===move&&e.phase==='windup'))mark=n;
  if(fire<0&&events.some(e=>e.moveId===move&&e.phase==='strike'))fire=n;
  if(answer<0&&events.some(e=>e.type==='parry'&&e.moveId===move))answer=n;
  for(const z of s.snapshot.zones.filter(z=>['tell-beam','graph-crack','graph-crown','tell-charge','tell-ring'].includes(z.kind)))
   zones.push({t:n,kind:z.kind,id:z.id,x:z.x,y:z.y,dir:z.dir,r:z.radius,depth:z.depth,gap:z.crownGapHeading,active:z.active});
  const rig=nativeFoe(b)||monsterId(b);views.push({frame:foePresentationModel(b,foeClip(b,rig),0).frame,phase:b.action?.phase,hitstop:s.snapshot.hitstop});
 }
 return {mark,fire,answer,guard,zones,views,frames:f.frames,events:f.tape,
 hits:f.tape.filter(x=>x.e.moveId===move&&x.e.type==='hit'&&x.e.targetId===p.uid).map(v=>[v.tick,v.e.amount]),
 dealt:f.tape.filter(x=>x.e.type==='hit'&&x.e.actorId===p.uid).map(x=>[x.tick,x.e.moveId,x.e.amount,x.e.dir,!!x.e.data?.opening])};
 }finally{s.dispose();}
}
