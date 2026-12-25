import type {ActorViewState} from '../../shared/types';
import type {FrameModel} from './frameModel';
import atlas from './officer-sockets.json';

const sockets:Record<string,readonly number[][]>=atlas;
const stature=[
 [164,177,167,162,193,185,137],
 [183,178,181,179,179,189,177],
 [175,170,184,158,192,177,170],
 [139,179,175,189,191,183,163],
 [180,179,183,190,193,172,173],
 [173,187,179,170,193,185,173]
];
export function officerFrame(a:ActorViewState,key:string):FrameModel{
 const id=key.slice(-2),book=sockets[id],act=a.action;
 let frame=0;
 if(a.dead||a.statuses.bossCollapse>0||a.pose==='knockdown'||a.pose==='rise'||a.pose==='hurt'&&a.stagger>.18)frame=3;
 else if(a.statuses.bossTransition>0)frame=1;
 else if(act){
  if(act.phase==='startup')frame=act.elapsed<Math.min(.085,act.startup*.18)?0:1;
  else if(act.phase==='active'){
   const age=act.elapsed-act.startup;
   if(act.repeatInterval)frame=age%act.repeatInterval<.22?2:1;
   else frame=age<.32||act.kind==='charge'||act.kind==='beam'?2:0;
  }else frame=(act.elapsed-act.startup-act.active)<Math.min(.095,act.recovery*.3)?2:0;
 }
 const [ax,ay,h,hx,hy,tx,ty]=book[frame];
 return {key,frame,layout:[320,320,ax,ay,h],origin:[ax,ay],facing:-1,
  scale:stature[+id[0]][+id[1]]/book[0][2],hand:[hx,hy],tip:[tx,ty],emit:[tx,ty]};
}
