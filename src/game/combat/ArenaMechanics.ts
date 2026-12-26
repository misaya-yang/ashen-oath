import type {BiomeHazardKind,CombatBarricade,TacticalPropKind} from '../../data/v7ArenaMechanics';
import type {CrossingSlug} from '../../data/crossings';
import type {ActorViewState,CombatEvent,Direction,PlayerLoadout} from '../../shared/types';
import {laneDistance} from './collision';
import {CrossingFloor,type FloorAnswer} from './CrossingFloor';
import type {Effects} from './Effects';
import type {Foes} from './Foes';
import {direction,type Hit} from './model';
import {clamp} from './motions';

export interface ArenaMechanicsHost {
  readonly width:number;
  readonly time:number;
  readonly player:ActorViewState;
  readonly enemies:readonly ActorViewState[];
  readonly book:PlayerLoadout;
  readonly fx:Effects;
  readonly foes:Foes;
  readonly burns:Map<string,{hit:Hit;next:number}>;
  readonly complete:boolean;
  readonly stopped:boolean;
  readonly defaultHazard?:BiomeHazardKind;
  emit(type:CombatEvent['type'],data:Omit<CombatEvent,'type'|'id'|'time'>):void;
  hit(target:ActorViewState,h:Hit):boolean;
  applyFrost(target:ActorViewState,strength:number,skill:boolean):void;
  bumpFreezeFrames(frames:number):void;
}

const STEP=1/60;
const SEAM=448, BELL_REACH=320, OBELISK_REACH=220;
const periods={kiln_fire:3.6,echo_bell:4.8,tide_sluice:4,frost_wind:4.2,forge_hammer:4};
const durations={kiln_fire:1.4,tide_sluice:1.2,frost_wind:1.8};
const warningLead=.96,afterglow=.34;
export interface BiomeTell{
  kind:BiomeHazardKind;
  phase:'warning'|'live'|'spent';
  progress:number;
  x:number;y:number;
  extent:number;
  side:Direction;
  crossing?:CrossingSlug;
  answer?:FloorAnswer;
  used?:boolean;
}

export class ArenaMechanicsRuntime {
  barricades:CombatBarricade[]=[];
  activeHazard?:BiomeHazardKind;
  hazardTimer=0;
  hazardActive=0;
  hazardFar=false;
  hazardWindDir:Direction=1;
  private pulseAt?:number;
  private floor?:CrossingFloor;
  obeliskHp=0;
  obeliskPos:{x:number;y:number}|null=null;

  constructor(private readonly host:ArenaMechanicsHost,initialBarricades?:readonly CombatBarricade[],initialHazard?:BiomeHazardKind,private readonly crossing?:CrossingSlug){
    if(initialBarricades?.length)this.barricades=initialBarricades.map(b=>({...b}));
    if(initialHazard)this.activateHazard(initialHazard);
  }

  setBarricades(barricades:CombatBarricade[]){
    this.barricades=barricades.map(b=>({...b}));
  }

  activateHazard(kind:BiomeHazardKind,resetTimer=false){
    // A new echo owns its complete windup. Retire a previous shrine
    // silently, without granting a shatter or keeping an invisible wall.
    if(resetTimer||kind!==this.activeHazard){
      this.hazardTimer=0;
      this.hazardActive=0;
      this.hazardFar=false;
      this.hazardWindDir=1;
      if(this.crossing)this.floor=new CrossingFloor(this.host,this.crossing);
      if(this.obeliskPos){
        this.obeliskHp=0;
        this.obeliskPos=null;
        for(const foe of this.host.enemies)foe.statuses.obeliskShield=0;
      }
    }
    this.pulseAt=undefined;
    this.activeHazard=kind;
    if(kind==='oath_obelisk'){
      this.obeliskHp=100;
      this.obeliskPos={x:Math.round(this.host.width*.62),y:SEAM};
    }
  }

  findWallSlamBarricade(rawX:number,beforeX:number,y:number,vx:number):CombatBarricade|undefined{
    return this.barricades.find(b=>b.intact&&Math.abs(rawX-b.x)<=34&&Math.abs(y-b.y)<=46&&(b.x-beforeX)*vx>0);
  }

  hitsWallSlamObelisk(rawX:number,beforeX:number,y:number,vx:number):boolean{
    return this.obeliskHp>0&&!!this.obeliskPos&&Math.abs(rawX-this.obeliskPos.x)<=36&&Math.abs(y-this.obeliskPos.y)<=48&&(this.obeliskPos.x-beforeX)*vx>0;
  }

  onPlayerStrike(target:ActorViewState,poiseDamage:number){
    if(this.floor?.slug==='comb'&&this.activeHazard==='kiln_fire'&&this.hazardActive>0&&(target.y<=SEAM)===this.hazardFar){
      this.floor.scatter(target);
    }
    if(this.floor?.slug==='pendulum'&&this.activeHazard==='echo_bell'&&this.hazardTimer>=periods.echo_bell-warningLead){
      this.floor.toll(target,BELL_REACH);
    }
    if(this.obeliskHp<=0||!this.obeliskPos||laneDistance(target,this.obeliskPos)>140)return;
    const damage=Math.max(25,Math.round(poiseDamage));
    const mirror=this.floor?.slug==='masque'&&this.floor.pierces(this.obeliskPos,target);
    // The shatter owns the live -> spent transition, including on a lethal chip.
    if(mirror||damage>=this.obeliskHp){
      this.shatterOathObelisk();
      if(mirror)this.floor?.gather(this.obeliskPos);
    }else this.obeliskHp-=damage;
  }

  /** Released cables sweep the work lane. A furnace vents on both sides of
   * its mouth. Resolve through ordinary hits so parries, deaths and loot agree. */
  releaseRig(kind:'cable'|'vent',x:number,y:number):boolean{
    const h=this.host,p=h.player,fire=kind==='vent';
    if(h.stopped||p.dead||!Number.isFinite(x+y)||Math.hypot(p.x-x,(p.y-y)*1.5)>115)return false;
    let contact=false;
    for(const enemy of h.enemies){
      if(enemy.dead)continue;
      const dx=enemy.x-x;
      if(fire?laneDistance(enemy,{x,y})>186:Math.abs(dx)>278||Math.abs(enemy.y-y)>68)continue;
      const dir=direction(dx,p.dir);
      const hit=h.hit(enemy,{attacker:p,dir,move:fire?'prop-furnace-vent':'prop-taut-cable',
        element:fire?'fire':'physical',amount:h.book.stats.attack*(fire?.62:.38),poise:fire?18:28,
        knock:fire?38:104,launch:fire?212:undefined,heavy:true,secondary:true,crowdControl:true,
        point:{x:enemy.x,y:enemy.y,z:enemy.z+(fire?21:38)}});
      if(hit)contact=true;
    }
    if(contact){
      h.bumpFreezeFrames(3);
      h.emit('shake',{x,y,z:0,actorId:p.uid,dir:p.dir,amount:6,duration:.13});
    }
    return contact;
  }
  triggerTacticalProp(kind:TacticalPropKind,x:number,y:number,dir:Direction=this.host.player.dir):boolean{
    const host=this.host;
    if(host.stopped||host.player.dead)return false;
    const p=host.player,atk=host.book.stats.attack;
    if(host.book.npcBlessing==='xiaohe'){
      p.stamina=Math.min(p.maxStamina,p.stamina+8);
      p.statuses.pickupHaste=Math.max(p.statuses.pickupHaste||0,1.5);
    }
    if(kind==='cask'){
      const radius=165;
      host.emit('action',{x,y,z:0,actorId:p.uid,kind:'prop-cask',dir,element:'fire',radius,color:'#fb923c',text:'爆炭引爆'});
      host.bumpFreezeFrames(Math.max(1,Math.round(.045/STEP)));
      host.emit('shake',{x,y,z:0,actorId:p.uid,dir,amount:7,duration:.16});
      for(const foe of host.enemies){
        if(foe.dead||laneDistance(foe,{x,y})>radius)continue;
        const pushDir=direction(foe.x-x,dir);
        host.hit(foe,{attacker:p,move:'prop-cask',dir:pushDir,element:'fire',amount:atk*.85,poise:26,knock:78,
          burn:3,launch:foe.boss?undefined:290,heavy:true,crowdControl:true,secondary:true,point:{x:foe.x,y:foe.y,z:foe.z+40}});
        if(!foe.dead){
          foe.statuses.burn=Math.max(foe.statuses.burn||0,3.0);
          host.burns.set(foe.uid,{next:host.time+.52,hit:{attacker:p,move:'prop-cask',dir:pushDir,element:'fire',amount:atk*.16,poise:0,knock:0,secondary:true,heavy:false}});
          if(!foe.boss&&!foe.statuses.anchor){
            foe.z=Math.max(foe.z,12);
            foe.vz=Math.max(foe.vz,260);
            foe.stagger=Math.max(foe.stagger,.42);
          }
        }
      }
      if(laneDistance(p,{x,y})<=140&&p.invulnerable<=0&&!(p.statuses.guard>0)){
        const chip=Math.max(1,Math.round(p.maxHp*.06));
        p.hp=Math.max(1,p.hp-chip);
        p.hitFlash=.14;
      }
      return true;
    }
    if(kind==='frost_pillar'){
      const range=240,depth=95;
      host.emit('action',{x,y,z:0,actorId:p.uid,kind:'prop-frost-pillar',dir,element:'frost',radius:range,color:'#67e8f9',text:'霜柱碎裂'});
      for(const foe of host.enemies){
        if(foe.dead)continue;
        const dx=(foe.x-x)*dir,dy=Math.abs(foe.y-y);
        if(dx<-18||dx>range||dy>depth)continue;
        host.hit(foe,{attacker:p,move:'prop-frost-pillar',dir,element:'frost',amount:atk*.55,poise:18,knock:28,
          slow:.55,crowdControl:true,secondary:true,point:{x:foe.x,y:foe.y,z:foe.z+40}});
        if(!foe.dead){
          host.applyFrost(foe,foe.boss?.18:.55,true);
          foe.statuses.slow=Math.max(foe.statuses.slow||0,2.4);
        }
      }
      return true;
    }
    if(kind==='bell_post'){
      const radius=260;
      host.emit('action',{x,y,z:0,actorId:p.uid,kind:'prop-bell-post',dir,element:'physical',radius,color:'#fbbf24',text:'钟波震溃'});
      host.emit('shake',{x,y,z:0,actorId:p.uid,dir,amount:6,duration:.14});
      for(const foe of host.enemies){
        if(foe.dead||laneDistance(foe,{x,y})>radius)continue;
        if(!foe.boss)host.foes.interrupt(foe);
        foe.poise=Math.max(0,foe.poise-25);
        foe.stagger=Math.max(foe.stagger,.45);
        foe.statuses.opening=Math.max(foe.statuses.opening||0,2.0);
        host.hit(foe,{attacker:p,move:'prop-bell-post',dir:direction(foe.x-x,dir),element:'physical',amount:atk*.35,
          poise:0,knock:32,crowdControl:true,secondary:true,point:{x:foe.x,y:foe.y,z:foe.z+44}});
      }
      return true;
    }
    if(kind==='barricade'){
      for(const bar of this.barricades){
        if(bar.intact&&Math.hypot(bar.x-x,bar.y-y)<=72)bar.intact=false;
      }
      host.emit('action',{x,y,z:0,actorId:p.uid,kind:'prop-barricade',dir,element:'physical',radius:96,color:'#cbd5e1',text:'盾障碎裂'});
      for(const foe of host.enemies){
        if(foe.dead||laneDistance(foe,{x,y})>96)continue;
        foe.poise=Math.max(0,foe.poise-12);
      }
      return true;
    }
    return false;
  }

  blockBarricadeProjectiles(dt:number){
    if(!this.barricades.length)return;
    const intact=this.barricades.filter(b=>b.intact);
    if(!intact.length)return;
    for(const proj of this.host.fx.projectiles){
      if(proj.team!=='enemy'||proj.life<=0)continue;
      const flight=Math.max(0,Math.min(dt,proj.life));
      const x0=proj.x,x1=proj.x+proj.vx*flight;
      const lo=Math.min(x0,x1),hi=Math.max(x0,x1);
      for(const bar of intact){
        if(Math.abs(proj.y-bar.y)>44)continue;
        if(hi<bar.x-28||lo>bar.x+28)continue;
        proj.life=0;
        this.host.emit('action',{x:bar.x,y:bar.y,z:proj.z,actorId:bar.id,targetId:proj.owner,kind:'barricade-block',moveId:proj.sourceMove,dir:proj.dir});
        break;
      }
    }
  }

  shatterOathObelisk(){
    if(this.obeliskHp<=0||!this.obeliskPos)return;
    const {x,y}=this.obeliskPos,p=this.host.player;
    this.obeliskHp=0;
    p.stamina=Math.min(p.maxStamina,p.stamina+p.maxStamina*.2);
    p.mana=Math.min(p.maxMana,p.mana+p.maxMana*.2);
    this.host.emit('action',{x,y,z:0,actorId:p.uid,kind:'biome-hazard',moveId:'oath_obelisk',phase:'shatter',radius:240,color:'#c084fc',text:'誓碎震晕'});
    for(const foe of this.host.enemies){
      if(foe.dead||laneDistance(foe,{x,y})>240)continue;
      foe.statuses.obeliskShield=0;
      foe.poise=Math.max(0,foe.poise-Math.max(40,Math.round(foe.maxPoise*.35)));
      if(!foe.boss){this.host.foes.interrupt(foe);foe.stagger=Math.max(foe.stagger,1.2);}
    }
  }

  /** A read-only view of the actual timer, including borrowed boss hazards.
   * Instant attacks have a short, non-threatening residue after contact. */
  get biomeTell():BiomeTell|undefined{
    const host=this.host,kind=this.activeHazard??host.defaultHazard;
    if(!kind||host.complete||host.player.dead)return;
    const mark=this.hazardMark(kind);
    if(!this.floor)return mark;
    const answer=this.floor.signal;
    if(mark)return {...mark,crossing:this.floor.slug,answer,used:this.floor.used};
    if(answer)return {kind,phase:'spent',progress:1,x:answer.x,y:answer.y,extent:0,side:1,crossing:this.floor.slug,answer};
  }

  private hazardMark(kind:BiomeHazardKind):BiomeTell|undefined{
    const host=this.host;
    if(kind==='oath_obelisk'){
      if(this.obeliskPos&&this.obeliskHp>0)return {kind,phase:'live',progress:this.obeliskHp/100,
        ...this.obeliskPos,extent:OBELISK_REACH,side:1};
      return;
    }
    const remaining=periods[kind]-this.hazardTimer;
    const duration=kind==='forge_hammer'||kind==='echo_bell'?0:durations[kind];
    const live=duration>0&&this.hazardActive>0;
    const sincePulse=this.pulseAt===undefined?Infinity:host.time-this.pulseAt;
    if(!live&&remaining>warningLead&&sincePulse>=afterglow)return;
    const side=kind==='frost_wind'?this.hazardWindDir:this.hazardFar?-1:1;
    const bell=kind==='echo_bell'?this.floor?.bell:undefined;
    return {kind,x:bell?.x??host.width*.5,y:bell?.y??SEAM,extent:kind==='echo_bell'?BELL_REACH:kind==='forge_hammer'?host.width*.1:host.width*.5,
      side:live?side:side===1?-1:1,phase:live?'live':sincePulse<afterglow?'spent':'warning',
      progress:live?1-this.hazardActive/duration:sincePulse<afterglow?sincePulse/afterglow:1-remaining/warningLead};
  }

  tickBiomeHazard(dt:number){
    const host=this.host;
    const kind=this.activeHazard??host.defaultHazard;
    if(!kind||host.complete||host.player.dead)return;
    const p=host.player,seam=SEAM;
    if(kind==='oath_obelisk'){
      if(this.obeliskHp>0&&this.obeliskPos){
        for(const foe of host.enemies){
          if(!foe.dead&&laneDistance(foe,this.obeliskPos)<=OBELISK_REACH)foe.statuses.obeliskShield=.5;
        }
      }
      return;
    }
    this.hazardTimer+=dt;
    if(kind==='kiln_fire'){
      if(this.hazardActive>0){
        this.hazardActive=Math.max(0,this.hazardActive-dt);
        const inLane=(y:number)=>this.hazardFar?y<=seam:y>seam;
        for(const foe of host.enemies){
          if(foe.dead||foe.z>28||!inLane(foe.y))continue;
          if(!(foe.statuses.burn>1.2)){
            foe.statuses.burn=2.5;
            foe.poise=Math.max(0,foe.poise-22);
            host.burns.set(foe.uid,{next:host.time+.52,hit:{attacker:p,move:'hazard-kiln-fire',dir:p.dir,element:'fire',amount:host.book.stats.attack*.16,poise:0,knock:0,secondary:true,heavy:false}});
          }
        }
        if(p.z<=28&&inLane(p.y)&&p.invulnerable<=0&&!(p.statuses.guard>0)&&!(p.statuses.burn>0)){
          p.statuses.burn=1.5;
          p.hp=Math.max(1,p.hp-Math.max(1,Math.round(p.maxHp*.04)));
        }
      }else if(this.hazardTimer>=periods[kind]){
        this.floor?.open();
        this.hazardTimer=0;this.hazardActive=durations[kind];this.hazardFar=!this.hazardFar;
        host.emit('action',{x:host.width*.5,y:this.hazardFar?390:506,z:0,actorId:'hazard',kind:'biome-hazard',moveId:kind,phase:'surge',color:'#fb923c',data:{far:this.hazardFar}});
      }
      return;
    }
    if(kind==='echo_bell'){
      if(this.floor?.slug==='pendulum'&&this.hazardTimer>=periods[kind]-warningLead&&this.hazardTimer-dt<periods[kind]-warningLead){
        this.floor.hangBell(seam);
      }
      if(this.hazardTimer>=periods[kind]){
        this.hazardTimer=0;this.pulseAt=host.time;
        const cx=this.floor?.bell?.x??host.width*.5,cy=this.floor?.bell?.y??seam;
        host.emit('action',{x:cx,y:cy,z:0,actorId:'hazard',kind:'biome-hazard',moveId:kind,phase:'chime',radius:BELL_REACH,color:'#fbbf24'});
        for(const foe of host.enemies){
          if(foe.dead||laneDistance(foe,{x:cx,y:cy})>BELL_REACH)continue;
          if(!foe.boss)host.foes.interrupt(foe);
          foe.poise=Math.max(0,foe.poise-18);
          foe.statuses.opening=Math.max(foe.statuses.opening||0,1.8);
        }
      }
      return;
    }
    if(kind==='tide_sluice'){
      if(this.hazardActive>0){
        this.hazardActive=Math.max(0,this.hazardActive-dt);
        const inLane=(y:number)=>this.hazardFar?y<=seam:y>seam;
        const reel=this.floor?.slug==='keel'&&p.z<=24&&!inLane(p.y)?this.floor:undefined;
        for(const foe of host.enemies){
          if(foe.dead||foe.z>24)continue;
          const wet=inLane(foe.y);
          if(wet){
            foe.statuses.wet=4.0;
            foe.statuses.slow=Math.max(foe.statuses.slow||0,1.5);
          }
          if(reel?.reel(foe,wet,dt))continue;
          if(wet&&!foe.boss&&!foe.statuses.anchor)foe.x=clamp(foe.x-135*dt,38,host.width-38);
        }
        if(p.z<=24&&inLane(p.y)){
          p.statuses.wet=4.0;
          if(p.invulnerable<=0&&!(p.statuses.guard>0))p.x=clamp(p.x-120*dt,38,host.width-38);
        }
      }else if(this.hazardTimer>=periods[kind]){
        this.floor?.open();
        this.hazardTimer=0;this.hazardActive=durations[kind];this.hazardFar=!this.hazardFar;
        host.emit('action',{x:host.width*.5,y:this.hazardFar?390:506,z:0,actorId:'hazard',kind:'biome-hazard',moveId:kind,phase:'surge',color:'#38bdf8',data:{far:this.hazardFar}});
      }
      return;
    }
    if(kind==='frost_wind'){
      if(this.hazardActive>0){
        this.hazardActive=Math.max(0,this.hazardActive-dt);
        const shift=this.hazardWindDir*72*dt;
        if(p.z<=12)p.x=clamp(p.x+shift,38,host.width-38);
        for(const foe of host.enemies){
          if(foe.dead||foe.boss||foe.statuses.anchor||foe.z>12)continue;
          foe.x=clamp(foe.x+shift,38,host.width-38);
          foe.statuses.slow=Math.max(foe.statuses.slow||0,1.2);
        }
      }else if(this.hazardTimer>=periods[kind]){
        this.floor?.open();
        this.hazardTimer=0;this.hazardActive=durations[kind];this.hazardWindDir=this.hazardWindDir===1?-1:1;
        host.emit('action',{x:host.width*.5,y:seam,z:0,actorId:'hazard',kind:'biome-hazard',moveId:kind,phase:'gust',dir:this.hazardWindDir,color:'#67e8f9'});
      }
      if(this.floor?.slug==='whiteout')this.floor.snowStep(this.hazardActive>0);
      return;
    }
    if(kind==='forge_hammer'){
      if(this.hazardTimer>=periods[kind]){
        this.floor?.open();
        this.hazardTimer=0;this.pulseAt=host.time;
        const left=host.width*.40,right=host.width*.60,cx=host.width*.5;
        host.emit('action',{x:cx,y:seam,z:0,actorId:'hazard',kind:'biome-hazard',moveId:kind,phase:'slam',radius:Math.round((right-left)/2),color:'#f97316'});
        for(const foe of host.enemies){
          if(foe.dead||foe.z>36||foe.x<left||foe.x>right)continue;
          const crush=Math.max(45,Math.round(foe.maxPoise*.65));
          foe.poise=Math.max(0,foe.poise-crush);
          if(!foe.boss){host.foes.interrupt(foe);foe.stagger=Math.max(foe.stagger,.65);}
          if(this.floor?.slug==='sluice'&&p.x>=left&&p.x<=right&&p.z>36&&p.stagger<=0)this.floor.launch(foe);
        }
        if(p.z<=36&&p.x>=left&&p.x<=right&&p.invulnerable<=0&&!(p.statuses.guard>0)){
          p.stagger=Math.max(p.stagger,.35);
          p.hp=Math.max(1,p.hp-Math.max(1,Math.round(p.maxHp*.08)));
        }
      }
    }
  }
}
