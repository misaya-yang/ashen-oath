import {BOON_RULES,VAULT_BOONS,BOON_PAIRS,type BoonArchetype,type BoonPair,type VaultBoon} from '../../data/vaultBoons';
import type {ActorViewState,CombatEvent,Direction,Element,PlayerLoadout} from '../../shared/types';
import type {Arena,Hit} from './model';
import type {Effects} from './Effects';
import {GROUND_DEPTH_SCALE,laneDistance} from './groundGeometry';
import {clamp} from './motions';
import {inflict} from './StatusBuildup';
import {grantWard} from './wardDiscipline';

interface ComboCapableArena extends Arena {
  addCombo?(count:number,damage?:number):void;
  recordCombo?(damage:number):void;
  combo?:number;
  comboTime?:number;
}

type BoonRule = {
  name:string;
  archetype:BoonArchetype;
  element:'physical'|'fire'|'frost'|'ice'|'lightning'|'arcane'|'sword';
  color:string;
  radius:number;
  power:number;
  poise:number;
  cooldown:number;
  pull?:number;
  slow?:number;
  refund?:number;
  launch?:number;
  healPct?:number;
};

function grantBonusCombo(arena:Arena,count:number){
  const a=arena as ComboCapableArena;
  if(typeof a.addCombo==='function'){a.addCombo(count,0);return;}
  if(typeof a.recordCombo==='function'){
    for(let i=0;i<count;i++)a.recordCombo(0);
    return;
  }
  if(typeof a.combo==='number')a.combo+=count;
}

/** Resolve only the primary events of one fixed step. A proc can never proc itself. */
export class VaultBoons {
  private strikes=0;
  private cometStrikes=0;
  private readonly pairs:readonly BoonPair[];
  private tiers:Partial<Record<VaultBoon,number>>;
  constructor(private readonly chosen:readonly VaultBoon[],tiers:Partial<Record<VaultBoon,number>>={}){
    this.pairs=BOON_PAIRS.filter(pair=>pair.parts.every(id=>chosen.includes(id as VaultBoon)));
    this.tiers={...tiers};
  }
  setTiers(tiers:Partial<Record<VaultBoon,number>>){this.tiers={...tiers};}
  tierOf(id:VaultBoon):number{
    const t=this.tiers[id];
    return typeof t==='number'&&Number.isFinite(t)&&t>=1?Math.floor(t):1;
  }
  private powerScale(id:VaultBoon):number{return 1+(this.tierOf(id)-1)*.22;}
  private poiseScale(id:VaultBoon):number{return 1+(this.tierOf(id)-1)*.18;}
  reset(){this.strikes=0;this.cometStrikes=0;}

  private applyBoonElement(arena:Arena,target:ActorViewState,hit:Hit,tier:number){
    if(target.dead)return;
    const el:Element=hit.element==='ice'?'frost':hit.element;
    if(el==='fire'||el==='frost'||el==='lightning'){
      const proc=inflict(target,hit,true);
      if(tier>=2)inflict(target,{...hit,heavy:false},false);
      if(el==='fire')target.statuses.burn=Math.max(target.statuses.burn||0,2+(tier-1)*.5);
      else if(el==='frost')target.statuses.slow=Math.max(target.statuses.slow||0,1.4+(tier-1)*.3);
      const hasOther=
        (el!=='fire'&&((target.statuses.ignited||0)>0||(target.statuses.burn||0)>0||(target.statuses.fireBuildup||0)>=.35))||
        (el!=='frost'&&((target.statuses.frozen||0)>0||(target.statuses.slow||0)>0||(target.statuses.frostBuildup||0)>=.35))||
        (el!=='lightning'&&((target.statuses.shocked||0)>0||(target.statuses.lightningBuildup||0)>=.35));
      if(proc||hasOther)arena.elementalReaction?.(target,el,hit.move);
    }else if(el==='arcane'){
      target.statuses.arcaneMark=Math.max(target.statuses.arcaneMark||0,3+(tier-1)*.6);
      target.statuses.arcaneBuildup=Math.min(1,(target.statuses.arcaneBuildup||0)+.45*tier);
      const hasAny=(target.statuses.ignited||0)>0||(target.statuses.burn||0)>0||
        (target.statuses.frozen||0)>0||(target.statuses.slow||0)>0||
        (target.statuses.shocked||0)>0||(target.statuses.lightningBuildup||0)>=.35;
      if(hasAny)arena.elementalReaction?.(target,'arcane',hit.move);
    }
  }

  private reflectNearbyProjectiles(arena:Arena,fx:Effects,book:PlayerLoadout,cx:number,cy:number,tier:number){
    const p=arena.player;
    const radius=260+(tier-1)*40;
    const pScale=1+(tier-1)*.22,poiseScale=1+(tier-1)*.18;
    let reflected=0;
    for(const proj of fx.projectiles){
      if(proj.team!=='enemy'||proj.life<=0)continue;
      const nearPlayer=Math.hypot(proj.x-p.x,proj.y-p.y)<=radius;
      const nearCenter=Math.hypot(proj.x-cx,proj.y-cy)<=radius;
      if(!nearPlayer&&!nearCenter)continue;
      proj.life=0;
      reflected++;
      const face:Direction=proj.dir===1?-1:1;
      const target=arena.enemies.find(e=>!e.dead&&e.uid===proj.owner)??fx.nearest(p,460,180,{x:proj.x,y:proj.y,z:proj.z},face);
      const hit:Hit={
        attacker:p,move:'boon-iron_bell-reflect',dir:face,element:'physical',
        amount:book.stats.attack*.95*pScale,poise:24*poiseScale,secondary:true,crowdControl:true,
      };
      fx.shoot({
        kind:'bolt',origin:{x:proj.x,y:proj.y,z:Math.max(36,proj.z)},face,speed:680,range:440,radius:22,
        pierce:1,target,color:VAULT_BOONS.iron_bell.color,hit,
      });
    }
    if(reflected>0){
      arena.emit('action',{
        x:cx,y:cy,z:0,actorId:p.uid,moveId:'boon-iron_bell-reflect',kind:'boon-rule-flip',
        phase:'reflect',amount:reflected,dir:p.dir,element:'physical',color:VAULT_BOONS.iron_bell.color,
        text:'镇钟 · 弹幕反震',
      });
    }
    return reflected;
  }

  private trimShortestCooldown(arena:Arena,book:PlayerLoadout,tier:number){
    const p=arena.player;
    let shortestId:string|undefined;
    let shortestCd=Infinity;
    for(const def of book.skillDefinitions){
      if(def.kind!=='active'||def.ultimate)continue;
      const cd=p.cooldowns[def.id];
      if(cd>0&&cd<shortestCd){shortestCd=cd;shortestId=def.id;}
    }
    if(!shortestId)return;
    const trim=1.6+(tier-1)*.45;
    p.cooldowns[shortestId]=Math.max(0,p.cooldowns[shortestId]-trim);
    arena.emit('action',{
      x:p.x,y:p.y,z:0,actorId:p.uid,moveId:'boon-shadow_fang-cd',kind:'boon-rule-flip',
      phase:'cd-trim',amount:trim,dir:p.dir,element:'arcane',color:VAULT_BOONS.shadow_fang.color,
      text:'影牙 · 冷却缩减',data:{trimmedSkill:shortestId,remaining:p.cooldowns[shortestId]},
    });
  }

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
      if(event.moveId?.startsWith('boon-'))continue;

      // Rule-flip: iron_bell cancels & reflects nearby enemy projectiles on poise-break / stagger
      if(event.type==='message'&&(event.kind==='poise-break'||event.kind==='stagger')){
        if(this.chosen.includes('iron_bell')&&!(p.cooldowns['boon-iron_bell-flip']>0)){
          const target=arena.enemies.find(e=>e.uid===event.targetId);
          if(target){
            p.cooldowns['boon-iron_bell-flip']=.35;
            this.reflectNearbyProjectiles(arena,fx,book,event.x??target.x,event.y??target.y,this.tierOf('iron_bell'));
          }
        }
        continue;
      }

      if(event.actorId!==p.uid)continue;

      // Rule-flip: rime perfect dodge grants +8 combo accelerating Blood Moon
      if(event.type==='action'&&event.phase==='evade'&&this.chosen.includes('rime')&&!(p.cooldowns['boon-rime-flip']>0)){
        const tier=this.tierOf('rime');
        const bonus=8+(tier-1)*2;
        p.cooldowns['boon-rime-flip']=.45;
        grantBonusCombo(arena,bonus);
        p.statuses.rimeComboPulse=(p.statuses.rimeComboPulse||0)+bonus;
        arena.emit('action',{
          x:p.x,y:p.y,z:0,actorId:p.uid,moveId:'boon-rime-flip',kind:'boon-rule-flip',
          phase:'combo',amount:bonus,dir:p.dir,element:'frost',color:VAULT_BOONS.rime.color,
          text:`寒径 · 连击 +${bonus}`,
        });
      }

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
          case 'star':if(!direct||(!event.heavy&&!isCounter))continue;break;
          case 'iron_bell':case 'quake':if(!direct||!event.heavy)continue;break;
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

  private resonate(pair:BoonPair,arena:Arena,fx:Effects,book:PlayerLoadout,event:CombatEvent|undefined,x:number,y:number,dir:Direction){
    const p=arena.player,move='boon-link-'+pair.trigger;
    if(p.cooldowns[move]>0)return;
    if(pair.trigger==='ward'&&event){
      const attacker=arena.enemies.find(e=>e.uid===event.targetId);
      if(!attacker)return;
      x=attacker.x;y=attacker.y;dir=x<p.x?-1:1;
    }
    const pairTier=Math.max(this.tierOf(pair.parts[0] as VaultBoon),this.tierOf(pair.parts[1] as VaultBoon));
    const pScale=1+(pairTier-1)*.22,poiseScale=1+(pairTier-1)*.18;
    p.cooldowns[move]=pair.cooldown;
    for(let i=0;i<pair.beats;i++){
      const cx=clamp(x+pair.step*(i+1)*dir,38,arena.width-38),delay=pair.delay+pair.interval*i;
      fx.zone({owner:p,kind:move,move,element:pair.element,x:cx,y,dir,radius:pair.radius,depth:pair.radius/GROUND_DEPTH_SCALE,
        delay,duration:delay+.06,color:pair.color,pulse:()=>{
          const hit:Hit={attacker:p,move,dir,element:pair.element,
            amount:book.stats.attack*pair.power*pScale,poise:pair.poise*poiseScale,secondary:true,
            crowdControl:pair.slow>0,slow:pair.slow};
          fx.radial(cx,y,pair.radius,BOON_RULES.height,{...hit,
            onHit:target=>this.applyBoonElement(arena,target,hit,pairTier)});
        }});
    }
  }

  private burst(id:VaultBoon,arena:Arena,fx:Effects,book:PlayerLoadout,x:number,y:number,dir:Direction){
    const rule=VAULT_BOONS[id] as BoonRule;
    const key='boon-'+id,p=arena.player;
    const tier=this.tierOf(id);
    const pScale=this.powerScale(id),poiseScale=this.poiseScale(id);
    p.cooldowns[key]=rule.cooldown;

    if(rule.refund){
      const gain=Math.round(rule.refund*(1+(tier-1)*.15));
      p.stamina=Math.min(p.maxStamina,p.stamina+gain);
      p.mana=Math.min(p.maxMana,p.mana+gain);
    }

    // Rule-flip: blood_scythe converts overheal to temporary thunder shield capped inside 35% shield ceiling
    if(id==='blood_scythe'&&rule.healPct){
      const totalHeal=Math.round(p.maxHp*rule.healPct*pScale);
      const missing=Math.max(0,p.maxHp-p.hp);
      const directHeal=Math.min(missing,totalHeal);
      const overheal=Math.max(0,totalHeal-directHeal);
      if(directHeal>0)p.hp+=directHeal;
      if(overheal>0){
        const shieldReq=Math.max(overheal,Math.round(p.maxHp*.08*pScale));
        grantWard(p,shieldReq,5,'trigger');
        p.statuses.bloodScytheThunderShield=5;
        arena.emit('action',{
          x:p.x,y:p.y,z:0,actorId:p.uid,moveId:'boon-blood_scythe-shield',kind:'boon-rule-flip',
          phase:'overheal-shield',amount:Math.round(p.statuses.ward||0),dir:p.dir,
          element:'lightning',color:'#c084fc',text:'血镰 · 溢疗雷盾',
        });
      }
    }else if(rule.healPct){
      const gain=Math.min(p.maxHp-p.hp,Math.round(p.maxHp*rule.healPct*pScale));
      if(gain>0)p.hp+=gain;
    }

    // Archetype 1: skill_mod distinct spatial/projectile behaviors
    if(id==='ember_nova'){
      arena.emit('zone',{actorId:p.uid,moveId:key,kind:key,phase:'burst',x,y,z:0,radius:rule.radius,
        dir,element:rule.element,color:rule.color,text:rule.name});
      const wakeHit:Hit={attacker:p,move:key,dir,element:'fire',
        amount:book.stats.attack*rule.power*.48*pScale,poise:rule.poise*.5*poiseScale,secondary:true,burn:2.2};
      fx.beam({x:clamp(x-dir*18,38,arena.width-38),y,z:0},dir,210,56,{...wakeHit,
        onHit:target=>this.applyBoonElement(arena,target,wakeHit,tier)});
      const beats=3+(tier>=2?1:0);
      for(let seg=0;seg<3;seg++){
        const sx=clamp(x+dir*(38+seg*72),38,arena.width-38);
        fx.zone({owner:p,kind:'boon-ember-wake',move:'boon-ember_nova-wake',element:'fire',x:sx,y,dir,
          radius:56,depth:44,delay:.45+seg*.06,duration:2.5,count:beats,interval:.55,color:rule.color,
          pulse:()=>{
            const tick:Hit={attacker:p,move:'boon-ember_nova-wake',dir,element:'fire',
              amount:book.stats.attack*rule.power*.32*pScale,poise:rule.poise*.35*poiseScale,secondary:true,burn:2.0};
            fx.radial(sx,y,58,BOON_RULES.height,{...tick,
              onHit:target=>this.applyBoonElement(arena,target,tick,tier)});
          }});
      }
      return;
    }

    if(id==='glacier'){
      arena.emit('zone',{actorId:p.uid,moveId:key,kind:key,phase:'burst',x,y,z:0,radius:rule.radius,
        dir,element:rule.element,color:rule.color,text:rule.name});
      const steps=3+(tier>=2?1:0);
      for(let s=0;s<steps;s++){
        const sx=clamp(x+dir*(s*84),38,arena.width-38);
        const delay=.04+s*.10;
        fx.zone({owner:p,kind:'boon-glacier-spike',move:'boon-glacier-spike',element:'frost',x:sx,y,dir,
          radius:68,depth:48,delay,duration:delay+.16,color:rule.color,pulse:()=>{
            const spikeHit:Hit={attacker:p,move:key,dir,element:'frost',
              amount:book.stats.attack*rule.power*.55*pScale,poise:rule.poise*.58*poiseScale,
              secondary:true,crowdControl:true,slow:rule.slow,launch:140};
            fx.radial(sx,y,68,BOON_RULES.height,{...spikeHit,
              onHit:target=>this.applyBoonElement(arena,target,spikeHit,tier)});
          }});
      }
      return;
    }

    if(id==='comet'){
      arena.emit('zone',{actorId:p.uid,moveId:key,kind:key,phase:'burst',x,y,z:0,radius:rule.radius,
        dir,element:rule.element,color:rule.color,text:rule.name});
      const spreads=tier>=2?[-175,-90,0,90,175]:[-115,0,115];
      const origin={x:clamp(p.x+dir*24,38,arena.width-38),y:p.y,z:48};
      for(const spread of spreads){
        const shotHit:Hit={attacker:p,move:key,dir,element:'arcane',
          amount:book.stats.attack*rule.power*.62*pScale,poise:rule.poise*.6*poiseScale,secondary:true};
        fx.shoot({kind:'bolt',origin:{...origin},face:dir,speed:620,range:380,radius:24,pierce:2,spread,
          color:rule.color,hit:{...shotHit,onHit:target=>this.applyBoonElement(arena,target,shotHit,tier)}});
      }
      return;
    }

    if(id==='gale_step'){
      p.statuses.pickupHaste=Math.max(p.statuses.pickupHaste||0,1.2+(tier-1)*.3);
      arena.emit('zone',{actorId:p.uid,moveId:key,kind:key,phase:'burst',x,y,z:0,radius:rule.radius,
        dir,element:rule.element,color:rule.color,text:rule.name});
      const slashHit:Hit={attacker:p,move:key,dir,element:'arcane',
        amount:book.stats.attack*rule.power*pScale,poise:rule.poise*poiseScale,secondary:true};
      fx.beam({x,y,z:0},dir,210,64,{...slashHit,
        onHit:target=>this.applyBoonElement(arena,target,slashHit,tier)});
      fx.shoot({kind:'wave',origin:{x:clamp(x+dir*18,38,arena.width-38),y,z:44},face:dir,speed:740,
        range:260+(tier-1)*40,radius:26,pierce:3,color:rule.color,hit:slashHit});
      return;
    }

    if(id==='quake'){
      arena.emit('zone',{actorId:p.uid,moveId:key,kind:key,phase:'burst',x,y,z:0,radius:rule.radius,
        dir,element:rule.element,color:rule.color,text:rule.name});
      const quakeHit:Hit={attacker:p,move:key,dir,element:rule.element,
        amount:book.stats.attack*rule.power*pScale,poise:rule.poise*poiseScale,
        secondary:true,crowdControl:true,launch:(rule.launch??240)+(tier-1)*24};
      fx.radial(x,y,rule.radius,BOON_RULES.height,quakeHit);
      const nextX=clamp(x+dir*112,38,arena.width-38);
      fx.zone({owner:p,kind:'boon-quake-aftershock',move:'boon-quake-aftershock',element:'physical',x:nextX,y,dir,
        radius:Math.round(rule.radius*.82),depth:Math.round(rule.radius*.82/GROUND_DEPTH_SCALE),
        delay:.15,duration:.32,color:rule.color,pulse:()=>{
          fx.radial(nextX,y,Math.round(rule.radius*.82),BOON_RULES.height,{...quakeHit,
            amount:book.stats.attack*rule.power*.62*pScale,poise:rule.poise*.72*poiseScale,launch:220});
        }});
      return;
    }

    // Wider vortex lift for tide + shared pull handling for tempest
    const effectiveRadius=id==='tide'?rule.radius+22+(tier-1)*18:rule.radius+(tier-1)*10;
    if(rule.pull){
      const center={x,y};
      for(const e of arena.enemies){
        if(e.dead||e.boss||e.elite||e.tier==='elite'||e.statuses.entering>0||laneDistance(e,center)>effectiveRadius)continue;
        e.x+=(x-e.x)*rule.pull;
        e.y+=(y-e.y)*rule.pull;
      }
    }

    // Rule-flip: shadow_fang trims shortest active skill cooldown
    if(id==='shadow_fang')this.trimShortestCooldown(arena,book,tier);
    // Rule-flip: iron_bell heavy hit also clears close projectiles
    if(id==='iron_bell')this.reflectNearbyProjectiles(arena,fx,book,x,y,tier);
    // Rule-flip: ward grants brief counter ward inside 35% cap
    if(id==='ward')grantWard(p,Math.round(p.maxHp*.10*pScale),3,'trigger');

    arena.emit('zone',{actorId:p.uid,moveId:key,kind:key,phase:'burst',x,y,z:0,radius:effectiveRadius,
      dir,element:rule.element,color:rule.color,text:rule.name});

    const hit:Hit={
      attacker:p,move:key,dir,element:rule.element,
      amount:book.stats.attack*rule.power*pScale,
      poise:rule.poise*poiseScale,
      secondary:true,
      crowdControl:!!rule.launch||!!rule.slow,
      launch:rule.launch,
      slow:rule.slow,
    };

    const onHit=(target:ActorViewState)=>{
      if(id==='star'){
        target.statuses.shatterMark=Math.max(target.statuses.shatterMark||0,4.5+(tier-1));
        target.statuses.opening=Math.max(target.statuses.opening||0,2.5);
      }
      if(id==='ward'){
        target.statuses.opening=Math.max(target.statuses.opening||0,1.5);
      }
      if(rule.archetype==='resonance'||id==='tide'||id==='star'||id==='rime'){
        this.applyBoonElement(arena,target,hit,tier);
      }
    };

    fx.radial(x,y,effectiveRadius,BOON_RULES.height,{...hit,onHit});
  }
}
