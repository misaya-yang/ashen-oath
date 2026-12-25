import {grantWard} from './wardDiscipline';
import {linkFor} from '../../data/links';
import {GEAR_SET_IDS} from '../../data/gearConfig';
import type {ActorViewState,PlayerLoadout} from '../../shared/types';
import type {Action,Arena,Hit} from './model';

interface Contact {
 paid:boolean;back:boolean;
}
interface Accent {
 power:number;poise:number;slow?:number;link?:string;
 arc?:ActorViewState;
}
const refund=(p:ActorViewState,amount:number)=>{
 p.mana=Math.min(p.maxMana,p.mana+amount);
 p.stamina=Math.min(p.maxStamina,p.stamina+amount);
};
function shield(p:ActorViewState,fraction:number){
 grantWard(p,Math.round(p.maxHp*fraction),2.4,'trigger');
}
export function buildKey(b:PlayerLoadout){
 return GEAR_SET_IDS.map(k=>b.setCounts?.[k]??0).join('/');
}

// A contact belongs to its original swing, even when pellets arrive late or
// hit several targets. This state lives only as long as the combat instance.
export class ContactLinks {
 private seen=new WeakSet<Action>();
 private spent=-1;

 land(arena:Arena,time:number,b:PlayerLoadout,
      target:ActorViewState,h:Hit,flags:Contact):Accent|undefined{
   const a=h.sourceAction;
   if(!a||this.seen.has(a))return;
   this.seen.add(a);
   const p=arena.player,s=p.statuses,job=b.profession??b.classId;
   const light=a.normalStage!==undefined,skill=flags.paid&&!a.spell?.ultimate;
   const hit:Accent={power:0,poise:0};
   const link=linkFor(job);
   if(link&&light){
     if(!(s.linkWindow>0))s.linkCount=0;
     s.linkWindow=2.6;s.linkCount=Math.min(2,(s.linkCount||0)+1);
   }else if(link&&skill&&s.linkWindow>0&&s.linkCount===2&&a.startedAt>=s.linkStart){
     hit.link=link.name;s.linkCount=s.linkWindow=0;
     if(job==='assassin'){
       hit.power=flags.back?.54:.31;
       p.cooldowns.dodge=Math.max(0,(p.cooldowns.dodge||0)-.35);
       p.stamina=Math.min(p.maxStamina,p.stamina+8);
     }else if(job==='guardian'){
       hit.poise=34;shield(p,.095);
     }else if(job==='priest'){
       hit.poise=31;hit.power=.14;
       for(const e of arena.enemies){
         if(e===target||e.dead||e.boss||e.elite||e.statuses.anchor||e.z>65||e.invulnerable>0)continue;
         const dx=target.x-e.x,dy=target.y-e.y;
         if(Math.hypot(dx,dy*1.6)>174)continue;
         e.vx=dx*4;e.vy=dy*4;
       }
     }else if(job==='mage'){
       hit.slow=.54;hit.poise=16;p.mana=Math.min(p.maxMana,p.mana+11);
     }else{
       let distance=224;
       for(const e of arena.enemies){
         if(e===target||e.dead||e.statuses.anchor||e.invulnerable>0||Math.abs(e.z-target.z)>80)continue;
         const d=Math.hypot(e.x-target.x,(e.y-target.y)*1.55);
         if(d<distance){hit.arc=e;distance=d;}
       }
       if(!hit.arc){hit.power=.22;hit.poise=12;}
     }
   }
   if(link&&light&&s.linkCount===2)s.linkStart=time;
   const counts=b.setCounts;
   if(!counts)return hit;
   if(GEAR_SET_IDS.filter(k=>(counts[k]??0)>=2).length>=2&&!GEAR_SET_IDS.some(k=>(counts[k]??0)>=4)){
     if(skill)this.spent=time;
     if(light&&this.spent>=0&&a.startedAt>=this.spent&&time-this.spent<=2){
       refund(p,7);this.spent=-1;s.pairPulse=.58;
     }
   }
   return hit;
 }
}
