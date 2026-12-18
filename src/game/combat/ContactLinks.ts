import {linkFor} from '../../data/links';
import {GEAR_SET_IDS,type GearSetId} from '../../data/gearConfig';
import type {ActorViewState,Element,PlayerLoadout,SkillDefinition} from '../../shared/types';
import type {Action,Arena,Hit} from './model';

interface Contact {
 paid:boolean;back:boolean;counter:boolean;crit:boolean;
}
interface Accent {
 power:number;poise:number;burn?:number;slow?:number;link?:string;set?:GearSetId;
 arc?:ActorViewState;
}
const refund=(p:ActorViewState,amount:number)=>{
 p.mana=Math.min(p.maxMana,p.mana+amount);
 p.stamina=Math.min(p.maxStamina,p.stamina+amount);
};
function shield(p:ActorViewState,fraction:number){
 p.statuses.ward=Math.max(p.statuses.ward||0,Math.round(p.maxHp*fraction));
 p.statuses.wardTime=Math.max(p.statuses.wardTime||0,2.4);
}
export function buildKey(b:PlayerLoadout){
 return GEAR_SET_IDS.map(k=>b.setCounts?.[k]??0).join('/');
}

// A contact belongs to its original swing, even when pellets arrive late or
// hit several targets. This state lives only as long as the combat instance.
export class ContactLinks {
 private seen=new WeakSet<Action>();
 private hearth=0;
 private fireUntil=0;
 private step=-1;
 private precision=-1;
 private pursuit=-1;
 private marked?:ActorViewState;
 private markUntil=0;
 private spent=-1;
 private last?:Element;
 private starUntil=0;
 private nextStar=0;
 private nextWard=0;
 private nextStep=0;
 dodge(time:number){this.step=time;}
 perfect(time:number){this.precision=time;}

 land(arena:Arena,time:number,b:PlayerLoadout,library:ReadonlyMap<string,SkillDefinition>,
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
   if((counts.hearth??0)>=4){
     if(light){
       this.hearth=Math.min(3,(this.fireUntil>time?this.hearth:0)+1);this.fireUntil=time+4;
     }else if(skill&&this.hearth===3&&this.fireUntil>time){
       hit.burn=2.65;hit.poise+=28;hit.set='hearth';this.hearth=0;
     }
     s.hearthStacks=this.hearth;s.hearthWindow=Math.max(0,this.fireUntil-time);
   }else if((counts.vigil??0)>=4){
     if(this.precision>=0&&time-this.precision<=2&&a.startedAt>=this.precision&&time>=this.nextWard){
       shield(p,.16);this.precision=-1;this.nextWard=time+3;hit.set='vigil';
     }
   }else if((counts.gale??0)>=4){
     if(this.step>=0&&time-this.step<=1.15&&a.startedAt>=this.step&&time>=this.nextStep){
       p.stamina=Math.min(p.maxStamina,p.stamina+12);
       p.cooldowns.dodge=Math.max(0,(p.cooldowns.dodge||0)-.32);
       this.step=-1;this.nextStep=time+1.4;hit.set='gale';
     }
   }else if((counts.reliquary??0)>=4){
     if(light){this.marked=target;this.markUntil=time+3;}
     else if((h.heavy||skill)&&target===this.marked&&this.markUntil>time){
       hit.poise+=42;this.marked=undefined;hit.set='reliquary';
     }
   }else if((counts.astral??0)>=4){
     const element=h.element==='ice'?'frost':h.element;
     if(element!=='sword'&&element!=='physical'){
       if(this.last&&this.last!==element&&this.starUntil>=time&&time>=this.nextStar){
         for(const [id,art] of library)if(!art.ultimate&&p.cooldowns[id]>0)p.cooldowns[id]=Math.max(0,p.cooldowns[id]-.38);
         p.mana=Math.min(p.maxMana,p.mana+5);this.nextStar=time+1.25;hit.set='astral';
       }
       this.last=element;this.starUntil=time+2.8;
     }
   }else if((counts.breaker??0)>=4){
     if(this.pursuit>time&&(flags.crit||h.heavy)){hit.power+=.35;hit.set='breaker';this.pursuit=-1;}
     else if(flags.back||flags.counter)this.pursuit=time+3;
   }else if(GEAR_SET_IDS.filter(k=>(counts[k]??0)>=2).length>=2){
     if(skill)this.spent=time;
     if(light&&this.spent>=0&&a.startedAt>=this.spent&&time-this.spent<=2){
       refund(p,7);this.spent=-1;s.pairPulse=.58;
     }
   }
   return hit;
 }
}
