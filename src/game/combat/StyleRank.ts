import {combatBalance} from '../../data/combatBalance';
import type {CombatCheckpoint} from '../../shared/types';
import type {Hit} from './model';

const rules=combatBalance.style;

/** An attack earns style once, not once per victim or per projectile. */
export class StyleRank {
  private credited=new WeakSet<object>();
  private lastMove='';
  private repeats=0;
  score=0;
  peak=0;
  timeSPlus=0;
  get tier(){
    for(let i=rules.thresholds.length-1;i>0;i--)if(this.score>=rules.thresholds[i])return i;
    return 0;
  }
  get rank(){return rules.grades[this.tier];}
  get speed(){return rules.speed[this.tier];}
  get cooldown(){return rules.cooldown[this.tier];}
  get damage(){return rules.damage[this.tier];}
  get crit(){return this.rank==='SSS'?rules.topCrit:0;}

  contact(hit:Hit){
    const action=hit.sourceAction;
    if(!action||hit.secondary||this.credited.has(action))return;
    this.credited.add(action);
    this.repeats=hit.move===this.lastMove?Math.min(this.repeats+1,rules.repeat.length-1):0;
    this.lastMove=hit.move;
    this.score=Math.min(rules.max,this.score+rules.repeat[this.repeats]);
    this.peak=Math.max(this.peak,this.score);
  }
  /** Reward skillful combat beats (counter-hit, kill, parry, evade, poise break) without inflating base repeat values. */
  bonus(amount:number){
    if(amount<=0)return;
    this.score=Math.min(rules.max,this.score+amount);
    this.peak=Math.max(this.peak,this.score);
  }
  tick(dt:number,linked:boolean){
    if(this.tier>=4)this.timeSPlus+=dt;
    if(linked)return;
    this.score=Math.max(0,this.score-dt*rules.decay);
    if(!this.score)this.lastMove='';
  }
  restore(saved?:CombatCheckpoint['rhythm']){
    this.credited=new WeakSet<object>();this.lastMove='';this.repeats=0;
    this.score=saved?.styleScore??0;this.peak=saved?.peakStyleScore??0;
    this.timeSPlus=saved?.styleTimeSPlus??0;
  }
}
