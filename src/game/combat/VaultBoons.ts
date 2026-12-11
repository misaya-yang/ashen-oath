import {BOON_RULES,VAULT_BOONS,type VaultBoon} from '../../data/vaultBoons';
import type {CombatEvent,PlayerLoadout} from '../../shared/types';
import type {Arena} from './model';
import type {Effects} from './Effects';
import {laneDistance} from './groundGeometry';

/** Resolve only the primary events of one fixed step. A proc can never proc itself. */
export class VaultBoons {
  private strikes=0;
  constructor(private readonly chosen:readonly VaultBoon[]){}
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
      }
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
