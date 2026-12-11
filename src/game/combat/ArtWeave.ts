import {BRIDGE_LEVEL,REVERSE_LEVEL,WEAVE_COOLDOWN,WEAVE_LEVEL,WEAVE_WINDOW} from '../../data/artWeaveRules';
import type {ActorViewState,ArtWeave,SkillDefinition} from '../../shared/types';

type Receipt={text:string;amount:number};
// One pending pair per simulation, never per target or hit. Time here is fixed-step combat time.
// A completed pair spends its opener; the same cast cannot both finish and start a new pair.
export class ArtWeaveRhythm{
  private pending?:{opener:string;at:number;skipped:boolean};
  clear(){this.pending=undefined;}
  paid(weave:ArtWeave,level:number,time:number,s:SkillDefinition,p:ActorViewState,cost:{kind:'mana'|'stamina';amount:number}):Receipt|undefined{
    if(level<WEAVE_LEVEL||s.ultimate){this.clear();return;}
    const pending=this.pending;
    if(pending&&time-pending.at<=WEAVE_WINDOW){
      const needed=pending.opener===weave.lead?weave.finish:weave.lead;
      if(s.id===needed){
        this.clear();
        if(weave.style==='breath'){
          const actual=Math.min(p[cost.kind==='mana'?'maxMana':'maxStamina']-p[cost.kind],Math.floor(cost.amount/2));
          p[cost.kind]+=actual;
          return {amount:actual,text:'连契 · 回息　+'+actual+(cost.kind==='mana'?' 星辉':' 气力')};
        }
        const old=Math.max(0,p.cooldowns[pending.opener]??0),amount=Math.min(WEAVE_COOLDOWN,old);
        p.cooldowns[pending.opener]=old-amount;
        return {amount,text:amount<.05?'连契 · 回锋　起手已就绪':'连契 · 回锋　起手冷却 −'+Number(amount.toFixed(1))+' 秒'};
      }
      if(s.id!==weave.lead&&s.id!==weave.finish&&level>=BRIDGE_LEVEL&&!pending.skipped){
        pending.skipped=true;return;
      }
    }
    this.clear();
    if(s.id===weave.lead||(level>=REVERSE_LEVEL&&s.id===weave.finish))
      this.pending={opener:s.id,at:time,skipped:false};
  }
}
