import {BOON_RULES,VAULT_BOONS,BOON_PAIRS,type BoonPair,type VaultBoon} from '../../data/vaultBoons';
import type {CombatEvent,PlayerLoadout} from '../../shared/types';
import type {Arena} from './model';
import type {Effects} from './Effects';
import {GROUND_DEPTH_SCALE,laneDistance} from './groundGeometry';
import {clamp} from './motions';

/** Resolve only the primary events of one fixed step. A proc can never proc itself. */
export class VaultBoons {
  private strikes=0;
  private cometStrikes=0;
  private readonly pairs:readonly BoonPair[];
  constructor(private readonly chosen:readonly VaultBoon[]){
    this.pairs=BOON_PAIRS.filter(pair=>pair.parts.every(id=>chosen.includes(id as VaultBoon)));
  }
  reset(){this.strikes=0;this.cometStrikes=0;}
  dodge(arena:Arena,fx:Effects,book:PlayerLoadout){
    const p=arena.player;
    if(this.chosen.includes('rime')&&!p.cooldowns['boon-rime']){
      this.burst('rime',arena,fx,book,p.x,p.y,p.dir);
    }
    if(this.chosen.includes('gale_step')&&!p.cooldowns['boon-gale_step']){
      this.burst('gale_step',arena,fx,book,p.x,p.y,p.dir);
      for(const pair of this.pairs)if(pair.trigger==='gale_step')this.resonate(pair,arena,fx,book,undefined,p.x,p.y,p.dir);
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
      if(direct){this.strikes++;this.cometStrikes++;}
      const isSkill=direct&&(book.skillDefinitions.some(s=>s.kind==='active'&&s.id===event.moveId)||!!event.moveId?.startsWith('aux_'));
      const isCrit=direct&&event.data?.crit===true;
      const isCounter=direct&&event.data?.counterHit===true;
      const isBack=direct&&(event.data?.backAttack===true||event.data?.crit===true);
      for(const id of this.chosen){
        const key='boon-'+id;
        if(p.cooldowns[key]>0)continue;
        switch(id){
          case 'storm':if(!direct||this.strikes<VAULT_BOONS.storm.count)continue;this.strikes=0;break;
          case 'comet':if(!direct||this.cometStrikes<VAULT_BOONS.comet.count)continue;this.cometStrikes=0;break;
          case 'star':case 'iron_bell':case 'quake':if(!direct||!event.heavy)continue;break;
          case 'cinder':case 'blood_scythe':if(event.type!=='kill')continue;break;
          case 'tide':case 'ember_nova':case 'mist_veil':if(!isSkill)continue;break;
          case 'volt':case 'tempest':if(!isCrit)continue;break;
          case 'glacier':case 'sol_lance':if(!isCounter)continue;break;
          case 'shadow_fang':if(!isBack)continue;break;
          case 'rime':case 'gale_step':continue;
          case 'ward':if(event.type!=='parry'&&!(event.type==='action'&&event.phase==='evade'))continue;break;
        }
        const x=event.targetX??event.x??p.x,y=event.targetY??event.y??p.y;
        this.burst(id,arena,fx,book,x,y,event.dir??p.dir);
        for(const pair of this.pairs)if(id===pair.trigger)this.resonate(pair,arena,fx,book,event,x,y,event.dir??p.dir);
      }
    }
  }
  private resonate(pair:BoonPair,arena:Arena,fx:Effects,book:PlayerLoadout,event:CombatEvent|undefined,x:number,y:number,dir:1|-1){
    const p=arena.player,move='boon-link-'+pair.trigger;
    if(p.cooldowns[move]>0)return;
    if(pair.trigger==='ward'&&event){
      const attacker=arena.enemies.find(e=>e.uid===event.targetId);
      if(!attacker)return;
      x=attacker.x;y=attacker.y;dir=x<p.x?-1:1;
    }
    p.cooldowns[move]=pair.cooldown;
    for(let i=0;i<pair.beats;i++){
      const cx=clamp(x+pair.step*(i+1)*dir,38,arena.width-38),delay=pair.delay+pair.interval*i;
      fx.zone({owner:p,kind:move,move,element:pair.element,x:cx,y,dir,radius:pair.radius,depth:pair.radius/GROUND_DEPTH_SCALE,
        delay,duration:delay+.06,color:pair.color,pulse:()=>{
          fx.radial(cx,y,pair.radius,BOON_RULES.height,{attacker:p,move,dir,element:pair.element,
            amount:book.stats.attack*pair.power,poise:pair.poise,secondary:true,
            crowdControl:pair.slow>0,slow:pair.slow});
        }});
    }
  }
  private burst(id:VaultBoon,arena:Arena,fx:Effects,book:PlayerLoadout,x:number,y:number,dir:1|-1){
    const rule=VAULT_BOONS[id] as {
      name:string;element:'physical'|'fire'|'frost'|'ice'|'lightning'|'arcane'|'sword';color:string;
      radius:number;power:number;poise:number;cooldown:number;pull?:number;slow?:number;refund?:number;launch?:number;healPct?:number;
    };
    const key='boon-'+id,p=arena.player;
    p.cooldowns[key]=rule.cooldown;
    if(rule.refund){
      p.stamina=Math.min(p.maxStamina,p.stamina+rule.refund);
      p.mana=Math.min(p.maxMana,p.mana+rule.refund);
    }
    if(rule.healPct){
      const gain=Math.min(p.maxHp-p.hp,Math.round(p.maxHp*rule.healPct));
      if(gain>0)p.hp+=gain;
    }
    if(rule.pull){
      const center={x,y};
      for(const e of arena.enemies){
        if(e.dead||e.boss||e.elite||e.tier==='elite'||e.statuses.entering>0||laneDistance(e,center)>rule.radius)continue;
        e.x+=(x-e.x)*rule.pull;
        e.y+=(y-e.y)*rule.pull;
      }
    }
    arena.emit('zone',{actorId:p.uid,moveId:key,kind:key,phase:'burst',x,y,z:0,radius:rule.radius,
      dir,element:rule.element,color:rule.color,text:rule.name});
    fx.radial(x,y,rule.radius,BOON_RULES.height,{attacker:p,move:key,dir,element:rule.element,
      amount:book.stats.attack*rule.power,poise:rule.poise,secondary:true,
      crowdControl:!!rule.launch||!!rule.slow,launch:rule.launch,slow:rule.slow});
  }
}
