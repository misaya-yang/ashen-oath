import type {BiomeHazardKind} from '../../data/v7ArenaMechanics';
import {
  BOSS_REMIX_TABLE,
  TRUE_AETHER_ECHO_CYCLE,
  bossRemixFor,
  vowRank,
  type BossRemixProfile,
} from '../../data/v7Endgame';
import type {ActorViewState,CombatConfig,CombatEvent,CombatSnapshot} from '../../shared/types';
import {foot} from './model';

export interface AshenVowsHost {
  readonly width:number;
  readonly player:ActorViewState;
  readonly enemies:readonly ActorViewState[];
  readonly complete:boolean;
  readonly activeHazard?:BiomeHazardKind;
  activateHazard(kind:BiomeHazardKind,resetTimer?:boolean):void;
  emit(type:CombatEvent['type'],data:Omit<CombatEvent,'type'|'id'|'time'>):void;
}

export class AshenVowsRuntime {
  bossRemixProfile?:BossRemixProfile;
  bossRemixTriggered=false;
  trueAetherCycleIdx=-1;
  trueAetherCycleTimer=0;
  ashenTimerElapsed=0;
  ashenTimerBurnTick=0;
  ashenTimerWarned=false;

  constructor(private readonly host:AshenVowsHost,private readonly config:CombatConfig){
    const vows=config.ashenVows;
    if(vowRank(vows,'fortified_ranks')>0){
      for(const foe of host.enemies){
        const spawnKind=config.enemies.find(s=>s.id===foe.uid)?.definition.kind;
        if(!foe.dead&&(foe.elite||foe.boss||foe.enemyRole==='shield'||spawnKind==='shield')){
          foe.maxPoise=Math.round(foe.maxPoise*1.18);
          foe.poise=foe.maxPoise;
          foe.statuses.fortifiedVow=1;
        }
      }
    }
    if(vowRank(vows,'elite_escalation')>0&&!config.training){
      const hasBossOrElite=host.enemies.some(e=>!e.dead&&(e.boss||e.elite));
      if(!hasBossOrElite){
        const lead=host.enemies.filter(e=>!e.dead&&!e.statuses.anchor).sort((a,b)=>b.maxHp-a.maxHp)[0];
        if(lead){
          lead.elite=true;
          lead.routRole='core';
          lead.maxPoise=Math.round(lead.maxPoise*1.25);
          lead.poise=lead.maxPoise;
          if(!lead.name.startsWith('巡界'))lead.name='巡界 · '+lead.name;
        }
      }
    }
    if(config.bossRemix||config.trueAether){
      const chief=host.enemies.find(e=>!e.dead&&e.boss);
      const profile=bossRemixFor(chief?.definitionId,true)
        ??(config.trueAether?BOSS_REMIX_TABLE.ringless:undefined);
      if(profile){
        this.bossRemixProfile=profile;
        if(chief&&config.trueAether&&chief.definitionId==='ringless'){
          chief.name=profile.remixTitle;
        }
      }
    }
  }

  tick(dt:number){
    const host=this.host;
    if(host.complete||host.player.dead||this.config.training)return;
    const p=host.player,vows=this.config.ashenVows;
    const cadenceVow=vowRank(vows,'relentless_cadence')>0;
    if(cadenceVow||this.bossRemixTriggered){
      for(const foe of host.enemies){
        if(foe.dead||(!foe.elite&&!foe.boss))continue;
        const mult=(cadenceVow?.15:0)+(this.bossRemixTriggered&&foe.boss&&foe.phase>=2?(this.bossRemixProfile?.cadenceBoost??1.14)-1:0);
        if(mult<=0)continue;
        for(const k of Object.keys(foe.cooldowns)){
          if(foe.cooldowns[k]>0)foe.cooldowns[k]=Math.max(0,foe.cooldowns[k]-dt*mult);
        }
      }
    }
    if(vowRank(vows,'ashen_timer')>0&&host.enemies.some(e=>!e.dead)){
      this.ashenTimerElapsed+=dt;
      if(this.ashenTimerElapsed>=45){
        if(!this.ashenTimerWarned){
          this.ashenTimerWarned=true;
          host.emit('message',{...foot(p),actorId:p.uid,kind:'ashen-timer',text:'速战焦域激活 · 边缘焦土向内合拢！',color:'#fb7185'});
        }
        const inset=Math.min(220,(this.ashenTimerElapsed-45)*7);
        if(p.x<inset||p.x>host.width-inset){
          this.ashenTimerBurnTick+=dt;
          if(this.ashenTimerBurnTick>=1.0){
            this.ashenTimerBurnTick-=1.0;
            const dmg=Math.max(8,Math.round(p.maxHp*.03));
            p.hp=Math.max(1,p.hp-dmg);
            host.emit('action',{...foot(p),actorId:p.uid,kind:'ashen-timer-burn',amount:dmg,color:'#fb7185'});
          }
        }
      }
    }
    if(this.bossRemixProfile){
      const boss=host.enemies.find(e=>!e.dead&&e.boss);
      if(boss&&boss.phase>=2){
        if(!this.bossRemixTriggered){
          this.bossRemixTriggered=true;
          const prof=this.bossRemixProfile;
          if(!host.activeHazard)host.activateHazard(prof.borrowedHazard,false);
          host.emit('message',{...foot(boss),actorId:boss.uid,kind:'boss-remix',
            text:`${prof.remixTitle}：${prof.bannerLine}`,color:'#fbbf24',
            data:{bossId:boss.definitionId,remixTitle:prof.remixTitle,borrowedHazard:prof.borrowedHazard}});
        }
        if(this.config.trueAether&&boss.definitionId==='ringless'){
          this.trueAetherCycleTimer-=dt;
          if(this.trueAetherCycleTimer<=0){
            this.trueAetherCycleIdx=(this.trueAetherCycleIdx+1)%TRUE_AETHER_ECHO_CYCLE.length;
            this.trueAetherCycleTimer=14;
            const echo=TRUE_AETHER_ECHO_CYCLE[this.trueAetherCycleIdx];
            host.activateHazard(echo.id,true);
            host.emit('message',{...foot(boss),actorId:boss.uid,kind:'true-aether-echo',
              text:`双誓回响 · ${echo.oathbearer}${echo.callout}`,color:'#e879f9',
              data:{echoId:echo.id,oathbearer:echo.oathbearer}});
          }
        }
      }
    }
  }

  snapshotFields():Partial<Pick<CombatSnapshot,'bossRemixTitle'|'trueAetherEcho'|'ashenTimer'>>{
    return {
      ...(this.bossRemixProfile?{bossRemixTitle:this.bossRemixProfile.remixTitle}:{}),
      ...(this.trueAetherCycleIdx>=0?{trueAetherEcho:TRUE_AETHER_ECHO_CYCLE[this.trueAetherCycleIdx]}:{}),
      ...(vowRank(this.config.ashenVows,'ashen_timer')>0?{
        ashenTimer:{
          elapsed:Number(this.ashenTimerElapsed.toFixed(1)),
          threshold:45,
          active:this.ashenTimerElapsed>=45,
          inset:this.ashenTimerElapsed>=45?Math.min(220,Math.round((this.ashenTimerElapsed-45)*7)):0,
        },
      }:{}),
    };
  }
}
