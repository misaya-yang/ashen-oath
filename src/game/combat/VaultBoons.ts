import {BOON_RULES,VAULT_BOONS,BOON_PAIRS,type BoonPair,type VaultBoon} from '../../data/vaultBoons';
import type {CombatEvent,PlayerLoadout} from '../../shared/types';
import type {Arena} from './model';
import type {Effects} from './Effects';
import {GROUND_DEPTH_SCALE,laneDistance} from './groundGeometry';
import {clamp} from './motions';

/** Resolve only the primary events of one fixed step. A proc can never proc itself. */
export class VaultBoons {
  private strikes=0;
  private readonly pairs:readonly BoonPair[];
  constructor(private readonly chosen:readonly VaultBoon[]){
    this.pairs=BOON_PAIRS.filter(pair=>pair.parts.every(id=>chosen.includes(id)));
  }
  reset(){this.strikes=0;}
  dodge(arena:Arena,fx:Effects,book:PlayerLoadout){
    if(this.chosen.includes('rime')&&!arena.player.cooldowns['boon-rime']){
      this.burst('rime',arena,fx,book,arena.player.x,arena.player.y,arena.player.dir);
    }
  }
  resolve(arena:Arena,fx:Effects,book:PlayerLoadout,events:readonly CombatEvent[],start:number){
    const p=arena.player;
    if(p.dead)return;
    const end=events.length;
    for(let i=start;i<end;i++){
      const event=events[i];
      if(event.actorId!==p.uid||event.moveId?.startsWith('boon-'))continue;
      const direct=event.type==='hit'&&!event.data?.blocked&&!event.data?.secondary;
      if(direct)this.strikes++;
      for(const id of this.chosen){
        const key='boon-'+id;
        if(p.cooldowns[key]>0)continue;
        switch(id){
          case 'storm':if(!direct||this.strikes<VAULT_BOONS.storm.count)continue;
            this.strikes=0;break;
          case 'star':if(!direct||!event.heavy)continue;break;
          case 'cinder':if(event.type!=='kill')continue;break;
          case 'tide':if(!direct||!book.skillDefinitions.some(s=>s.kind==='active'&&s.id===event.moveId)&&!event.moveId?.startsWith('aux_'))continue;break;
          case 'rime':continue;
          case 'ward':if(event.type!=='parry'&&!(event.type==='action'&&event.phase==='evade'))continue;break;
        }
        const x=event.targetX??event.x??p.x,y=event.targetY??event.y??p.y;
        this.burst(id,arena,fx,book,x,y,event.dir??p.dir);
        for(const pair of this.pairs)if(id===pair.trigger)this.resonate(pair,arena,fx,book,event,x,y);
      }
    }
  }
  private resonate(pair:BoonPair,arena:Arena,fx:Effects,book:PlayerLoadout,event:CombatEvent,x:number,y:number){
    const p=arena.player,move='boon-link-'+pair.trigger;
    if(p.cooldowns[move]>0)return;
    let dir=event.dir??p.dir;
    if(pair.trigger==='ward'){
      const attacker=arena.enemies.find(e=>e.uid===event.targetId);
      if(!attacker)return;
      x=attacker.x;y=attacker.y;dir=x<p.x?-1:1;
    }
    p.cooldowns[move]=pair.cooldown;
    for(let i=0;i<pair.beats;i++){
      const cx=clamp(x+pair.step*(i+1)*dir,38,arena.width-38),delay=pair.delay+pair.interval*i;
      // Fixed ground commitments. A moving target can leave before a later pulse.
      fx.zone({owner:p,kind:move,move,element:pair.element,x:cx,y,dir,radius:pair.radius,depth:pair.radius/GROUND_DEPTH_SCALE,
        delay,duration:delay+.06,color:pair.color,pulse:()=>{
          fx.radial(cx,y,pair.radius,BOON_RULES.height,{attacker:p,move,dir,element:pair.element,
            amount:book.stats.attack*pair.power,poise:pair.poise,secondary:true,
            crowdControl:pair.slow>0,slow:pair.slow});
        }});
    }
  }
  private burst(id:VaultBoon,arena:Arena,fx:Effects,book:PlayerLoadout,x:number,y:number,dir:1|-1){
    const rule=VAULT_BOONS[id],key='boon-'+id,p=arena.player;
    p.cooldowns[key]=rule.cooldown;
    if(id==='ward'){
      p.stamina=Math.min(p.maxStamina,p.stamina+VAULT_BOONS.ward.refund);
      p.mana=Math.min(p.maxMana,p.mana+VAULT_BOONS.ward.refund);
    }
    if(id==='tide'){
      const center={x,y};
      for(const e of arena.enemies){
        if(e.dead||e.boss||e.elite||e.tier==='elite'||e.statuses.entering>0||laneDistance(e,center)>rule.radius)continue;
        e.x+=(x-e.x)*VAULT_BOONS.tide.pull;
        e.y+=(y-e.y)*VAULT_BOONS.tide.pull;
      }
    }
    arena.emit('zone',{actorId:p.uid,moveId:key,kind:key,phase:'burst',x,y,z:0,radius:rule.radius,
      dir,element:rule.element,color:rule.color,text:rule.name});
    fx.radial(x,y,rule.radius,BOON_RULES.height,{attacker:p,move:key,dir,element:rule.element,
      amount:book.stats.attack*rule.power,poise:rule.poise,secondary:true,
      crowdControl:id==='ward'||id==='rime',launch:id==='ward'?VAULT_BOONS.ward.launch:undefined,slow:id==='rime'?VAULT_BOONS.rime.slow:undefined});
  }
}
