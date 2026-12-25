import type {ActorViewState, Direction, Element, PlayerLoadout, SkillDefinition, Vec3} from '../../shared/types';
import {direction, foot, type Action, type Arena, type Hit} from './model';
import {clamp} from './motions';
import {isBodyArt, type BodyArtEffect} from '../../data/advancedArts';
import {skillHit} from './Arts';
import type {Effects} from './Effects';
import {mageReleaseSocket} from '../animation/mageRig';
import {lessonSource} from '../../data/lessons';
import {ShieldDrive} from './ShieldDrive';
import {isSignatureArt} from '../../data/signatureArts';
import {SignatureRun,type SignatureLink} from './SignatureArts';
import {resonanceBeat,bindOrbit,spellLine} from './SpellLines';
import {chainHammerPath} from './chainHammer';
import {body,shotEntry,between} from './collision';
import {professionSocket} from '../animation/skillVaultArt';

const TRI_ELEMENTS: readonly Element[] = ['fire', 'frost', 'lightning'];
const crystalline=(skill:SkillDefinition)=>skill.style==='crystal-lock';
const holdingTime=(skill:SkillDefinition)=>crystalline(skill)?.42:skill.id==='guardian_adv_2'?.32:.28;
const readCastSocket=(p:ActorViewState,dir:Direction,stage:'star'|'beam'|'lane'|'rail'):Vec3=>{
  const fields=stage==='lane'||stage==='rail'?professionSocket(stage==='rail'?'elementalist_adv_3':'elementalist_adv_1'):
    stage==='beam'?mageReleaseSocket('mage_prism','compact'):mageReleaseSocket('mage_spark','compact');
  return {x:p.x+dir*(fields?.x??39),y:p.y,z:p.z+(fields?.z??61)};
};

interface BodyState {
  action: Action;
  skill: SkillDefinition;
  effect: BodyArtEffect;
  elapsed: number;
  duration: number;
  beat: number;
  totalBeats: number;
  released: boolean;
  fullCharged: boolean;
  counterBoost: number;
  counterRelease?: true;
  shield?:ShieldDrive;
  signature?:SignatureRun;
  train?:{start:number;distance:number;hit:Hit};
  pressedDown?:boolean;
  grabUid?: string;
  focusUid?: string;
  returnTo?: Vec3;
  release?: {at:number;hit:Hit;beat:number;depthAim:number};
  grabSlammed?: boolean;
  plungeSlammed?: boolean;
  recoil?: {start:number;distance:number;duration:number};
  hitUids: Set<string>;
}

export interface ChainWindow {
  skillId: string;
  remaining: number;
  segmentsLeft: number;
  segmentIndex: number;
}

/** Data-driven executor for the 5 body-committed fighting-game skill archetypes:
 * body-flurry, steerable-chain, hold-release, body-grab, stance-counter / air-plunge-combo. */
export class BodyArtRunner {
  private active?: BodyState;
  private link?:SignatureLink;
  private pathStart?:Vec3;
  chain?: ChainWindow;

  get isActive(): boolean {
    return !!this.active;
  }

  get moveId(): string | undefined {
    return this.active?.skill.id;
  }

  get currentEffect(): BodyArtEffect | undefined {
    return this.active?.effect;
  }

  get isHolding(): boolean {
    return !!this.active && this.active.effect === 'hold-release' && !this.active.released;
  }

  get isSpinMoving(): boolean {
    return !!this.active && this.active.skill.style === 'spin-move' && !this.active.released;
  }

  get isCounterStance(): boolean {
    return !!this.active && (
      (this.active.effect === 'stance-counter' && !this.active.released) ||
      (this.active.effect === 'hold-release' && this.active.skill.style === 'counter-charge' && !this.active.released)
    );
  }

  cancel(action:Action):void{
    if(this.active?.action===action)this.active=undefined;
  }

  clear(): void {
    this.active = undefined;
    this.link=undefined;
    this.pathStart=undefined;
    this.chain = undefined;
  }

  consumeChainSegment(skillId: string): number {
    if (!this.chain || this.chain.skillId !== skillId || this.chain.remaining <= 0 || this.chain.segmentsLeft <= 0) return 0;
    const idx = this.chain.segmentIndex;
    this.chain.segmentsLeft--;
    this.chain.segmentIndex++;
    if (this.chain.segmentsLeft <= 0) this.chain = undefined;
    return idx;
  }

  start(arena: Arena, action: Action, skill: SkillDefinition, inputX: number, inputY: number, chainIndex = 0): boolean {
    if (!isBodyArt(skill.effect)) return false;
    const p = arena.player;
    const effect = skill.effect;
    if(!chainIndex)this.pathStart=skill.style==='fold'||skill.style==='close-orbit'?action.start:undefined;
    const anchor=skill.style==='fold'&&chainIndex?this.pathStart:undefined;
    const dir: Direction = anchor?direction(anchor.x-p.x,action.direction):inputX ? (inputX > 0 ? 1 : -1) : action.direction;
    p.dir = action.direction = dir;
    if(effect!=='steerable-chain')this.chain=undefined;
    const duration =
      effect === 'body-flurry' ? (skill.duration ?? 0.65)
      : effect === 'steerable-chain' ? 0.22
      : effect === 'hold-release' ? (skill.duration ?? 0.65) + 0.24
      : effect === 'body-grab' ? 0.56
      : effect === 'stance-counter' ? (skill.duration ?? 0.90)
      : 0.68;

    const source=lessonSource(skill.id);
    const shield=source==='guardian_adv_3'&&effect==='body-flurry'||
      source==='guardian_adv_1'&&skill.style==='counter-charge'&&effect==='hold-release';
    p.statuses.swingIndex=0;
    this.active = {
      action,
      skill,
      effect,
      elapsed: 0,
      duration,
      beat: 0,
      totalBeats: Math.max(1, skill.hits ?? (effect === 'body-flurry' ? 5 : 1)),
      released: false,
      fullCharged: false,
      counterBoost: 1,
      hitUids: new Set(),
      ...(shield?{shield:new ShieldDrive(dir)}:{}),
      ...(anchor?{returnTo:{...anchor,y:clamp(anchor.y+inputY*62,332,566)}}:{}),
    };
    if(isSignatureArt(skill.id)){
      this.active.signature=new SignatureRun(arena,action,skill,inputY,chainIndex?this.link:undefined);
      this.link=undefined;
      return true;
    }

    if (skill.superArmor) {
      p.statuses.armor = Math.max(p.statuses.armor || 0, skill.superArmor);
    }

    if (effect === 'steerable-chain') {
      const maxSegs = Math.max(2, skill.hits ?? 3);
      if (chainIndex === 0) {
        this.chain = {skillId: skill.id, remaining: 0.48, segmentsLeft: maxSegs - 1, segmentIndex: 1};
      } else if (this.chain) {
        this.chain.remaining = 0.48;
      }
      p.statuses.armor = Math.max(p.statuses.armor || 0, 0.24);
      action.chargeX = inputX || (inputY ? 0 : dir);
      action.chargeY = inputY;
      this.active.beat = chainIndex;
      p.statuses.swingIndex = chainIndex;
      arena.emit('action', {
        ...foot(p), actorId: p.uid, moveId: skill.id, phase: 'volley', kind: 'steerable-chain',
        dir, element: skill.element, heavy: chainIndex >= maxSegs - 1, data: {beat: chainIndex,bodyArt:true},
      });
      if(p.classId!=='mage')arena.emit('sound', {...foot(p), actorId: p.uid, moveId:skill.id,kind: 'flurry-beat', data: {beat: chainIndex, final: chainIndex >= maxSegs - 1}});
    } else if (effect === 'hold-release') {
      p.statuses.armor = Math.max(p.statuses.armor || 0, skill.duration ?? 0.65);
      p.pose = 'charge';
      p.charge = 0;
      arena.emit('sound', {...foot(p),actorId:p.uid,kind:'charge-rise',duration:skill.duration??.65});
    } else if (effect === 'air-plunge-combo') {
      p.vz = Math.max(p.vz, 620);
      p.statuses.armor = Math.max(p.statuses.armor || 0, 0.55);
      p.z=Math.max(1,p.z);
    } else if (effect === 'stance-counter') {
      p.statuses.armor = Math.max(p.statuses.armor || 0, skill.duration ?? 0.9);
      p.statuses.guard = Math.max(p.statuses.guard || 0, skill.duration ?? 0.9);
      p.pose = 'guard';
    }
    return true;
  }

  /** Called when the player receives a hit while a counter-charge or stance-counter is active. */
  onPlayerStruck(arena: Arena, book: PlayerLoadout, incoming?:Hit, breakLateBrace?:()=>boolean): boolean {
    const st = this.active;
    if (!st || st.released) return false;
    if(st.signature)return !!incoming&&st.signature.catchBlow(arena,incoming);
    const p = arena.player;
    if (st.effect === 'stance-counter') {
      if(breakLateBrace?.())return false;
      st.released = true;
      st.counterBoost = 1.4;
      p.invulnerable = Math.max(p.invulnerable, 0.35);
      p.statuses.guardCatch = 0.25;
      arena.emit('parry', {...foot(p), actorId: p.uid, moveId: st.skill.id, dir: p.dir});
      this.releaseCounterRush(arena, st, book);
      return true;
    }
    if (st.effect === 'hold-release' && st.skill.style === 'counter-charge') {
      if(st.counterRelease)return false;
      // Iron Mountain may catch one actual frontal blow. A holy blade
      // instead takes the incoming damage to prime its counter-cut.
      if(st.shield){
        if(!incoming||incoming.attacker.team!=='enemy'||incoming.secondary||incoming.parryable===false||
           incoming.amount<=0||(incoming.attacker.x-p.x)*st.action.direction<0)return false;
        if(breakLateBrace?.())return false;
        p.statuses.guardCatch=.17;
        p.invulnerable=Math.max(p.invulnerable,.14);
        arena.emit('parry',{...foot(p),actorId:p.uid,targetId:incoming.attacker.uid,moveId:st.skill.id,dir:p.dir});
      }
      st.fullCharged = true;
      st.counterRelease=true;
      p.statuses.fullFlash=.16;
      st.counterBoost = 1.35;
      p.charge = 1;
      arena.emit('sound', {...foot(p), actorId: p.uid, kind: 'charge-full'});
      return !!st.shield;
    }
    return false;
  }

  update(arena: Arena, book: PlayerLoadout, dt: number, currentAction: Action | undefined, moveX: number, moveY: number, skillHeld: boolean, fx: Effects): void {
    if (this.chain && (!this.active || this.active.skill.id !== this.chain.skillId)) {
      this.chain.remaining -= dt;
      if (this.chain.remaining <= 0){this.chain=undefined;this.link=undefined;}
    }
    const st = this.active;
    if (!st) return;
    if (currentAction !== st.action || arena.player.dead) {
      this.active = undefined;
      return;
    }
    // Share the motion clock: a blood moon used to cut off the tail of a
    // flurry (or the entire release) by speeding only the character up.
    const previous=st.elapsed;
    st.elapsed=st.action.age+dt;
    dt=st.elapsed-previous;
    const p = arena.player;
    const dir = st.action.direction;
    const caster=book.classId==='mage';
    if(st.signature){
      const follow=st.signature.update(arena,fx,skillHit(arena,st.action,book),st.elapsed,dt,moveY);
      if(follow){
        this.link=follow;
        this.chain={skillId:st.skill.id,remaining:1.05,segmentsLeft:1,segmentIndex:1};
      }
      return;
    }
    if(st.recoil){
      const {start,duration,distance}=st.recoil;
      const travel=(t:number)=>1-(1-clamp((t-start)/duration,0,1))**2;
      p.x=clamp(p.x-dir*distance*(travel(st.elapsed)-travel(previous)),38,arena.width-38);
    }

    if (st.effect === 'body-flurry') {
      const interval = (st.skill.duration ?? 0.65) / st.totalBeats;
      const hammer=st.skill.id==='priest_adv_3',knife=st.skill.id==='assassin_adv_1';
      const due=()=>{
        const u=st.beat/st.totalBeats;
        return .05+st.beat*interval*(hammer?1+.48*(.75-u):1);
      };
      if(st.shield&&st.totalBeats>1&&st.beat<st.totalBeats){
        // Keep weight on the rim between beats, with a short shove as
        // each planted step lands. Release it only on the closing stroke.
        const step=(t:number)=>{
          const u=Math.min(st.totalBeats-1,t/interval);
          return (u+.14*Math.sin(u*Math.PI*2))/(st.totalBeats-1);
        };
        const drive=st.skill.id==='guardian_adv_3'?1.5:1;
        st.shield.move(arena,(st.skill.distance??110)*drive*(step(st.elapsed)-step(previous)));
      }
      while (st.beat < st.totalBeats && st.elapsed >= due()) {
        const idx = st.beat++;
        const final = idx === st.totalBeats - 1;
        const stepDist = (st.skill.distance ?? 100) / st.totalBeats * (final ? 1.55 : 0.9);
        const seeking=st.skill.style==='seeking-stars',casting=seeking||st.skill.style==='element-lanes';
        if (!casting&&!st.shield&&!hammer)this.advance(arena,dir,stepDist);
        if(knife&&moveY)p.y=clamp(p.y+moveY*9,332,566);
        p.pose = casting ? 'cast' : final ? 'heavy' : (idx % 2 === 0 ? 'attack' : 'cast');
        p.poseTime = 0;
        p.statuses.swingIndex=idx;
        p.statuses.bodyBeat=.075;
        if (!casting&&!st.shield&&!hammer&&!(knife&&moveY)) this.snapLane(arena, st.skill.range ?? 175);
        const wall=st.shield?.supported(arena);
        const front=st.shield?65:hammer?96:0;
        const elem = casting ? TRI_ELEMENTS[idx % 3] : (st.skill.element ?? 'sword');
        arena.emit('action', {
          ...foot(p), actorId: p.uid, moveId: st.skill.id, phase: 'volley', kind: st.skill.id==='elementalist_adv_1'?'resonance':casting ? 'bolt' : 'body-flurry',
          dir, element: elem, heavy: final, data: {beat: idx, final, bodyArt:true,...(st.shield?{wall:!!wall}:{})},
          ...(front?{targetX:clamp(p.x+dir*front,38,arena.width-38),targetY:p.y}:{}),
        });
        if(!casting)arena.emit('sound',{...foot(p),actorId:p.uid,moveId:st.skill.id,kind:'flurry-beat',data:{beat:idx,final}});
        const base = skillHit(arena, st.action, book);
        const share = final ? (0.34 / Math.max(1, st.totalBeats === 3 ? 0.8 : 1)) : (0.66 / Math.max(1, st.totalBeats - 1));
        if(st.shield){
          if(st.skill.id==='guardian_free'&&!final)p.statuses.guard=.15;
          if(!final&&st.skill.pull)st.shield.gather(arena,st.skill.range??134,st.skill.pull);
          const portion=st.totalBeats===1?1:final?.45:.55/(st.totalBeats-1);
          st.shield.contact(arena,{...base,amount:base.amount*share,poise:base.poise*portion,
            heavy:final,secondary:false,slam:final&&!st.skill.launch,launch:final?st.skill.launch:undefined},final);
          if(final&&st.action.hit)p.statuses.bodySlam=.15;
          continue;
        }
        if(hammer){
          p.statuses.bodySlam=final?.19:.088;
          const x=clamp(p.x+dir*front,38,arena.width-38);
          this.strikeRadius(arena,x,p.y,(st.skill.range??195)-front+(final?36:0),{
            ...base,amount:base.amount*share,poise:base.poise*(final?.45:.55/(st.totalBeats-1)),
            heavy:final,slam:true,secondary:false
          });
          continue;
        }
        if (casting) {
          const hit={...base,element:elem,amount:base.amount*(final?.42:.29),poise:base.poise*(final?.50:.25),
            heavy:final,knock:final?85:14,slow:elem==='frost'?.60:undefined,secondary:false};
          if(seeking)bindOrbit(arena,fx,hit);
          if(st.skill.id==='elementalist_adv_1'){
            resonanceBeat(arena,fx,hit,idx,readCastSocket(p,dir,'lane'));
            continue;
          }
          const range=st.skill.range??510;
          // The star mage stays on one target. An elementalist's lance is an
          // authored, non-homing line chosen at the paid edge.
          const target=seeking?(arena.enemies.find(e=>e.uid===st.focusUid&&!e.dead&&(e.x-p.x)*dir>=0)??
            fx.nearest(p,range,128,p,dir,e=>(e.x-p.x)*dir>=0)):undefined;
          if(target)st.focusUid=target.uid;
          const origin=readCastSocket(p,dir,seeking?'star':'lane');
          if(target)origin.x=p.x+dir*clamp((origin.x-p.x)*dir,0,Math.max(0,(target.x-p.x)*dir-12));
          const aim=seeking?undefined:{x:origin.x+dir*range,y:clamp(origin.y+st.action.chargeY*range*.24,332,566),
            z:origin.z};
          fx.shoot({
            kind:'bolt',face:dir,origin,range,speed:st.skill.speed??880,radius:12,target,aim,
            ...(seeking?{homing:true,retainForward:true as const}:{pitchToAim:true as const}),
            pierce:Number(st.skill.pierce??(final?3:1)),splash:st.skill.splash,
            hit
          });
          continue;
        }
        if (!final && st.skill.pull) {
          const reach = st.skill.range ?? 175;
          for (const foe of arena.enemies) {
            const gap = (foe.x - p.x) * dir;
            if (foe.dead || foe.boss || foe.elite || foe.statuses.anchor || foe.invulnerable > 0 ||
                gap < 0 || gap > reach + st.skill.pull || Math.abs(foe.y - p.y) > 78 || foe.z > 110) continue;
            foe.x -= dir * clamp(gap - 60, 0, st.skill.pull);
            foe.y += clamp(p.y - foe.y, -10, 10);
          }
        }
        const verdict=st.skill.id==='paladin_adv_1';
        this.strikeArc(arena, p, dir, st.skill.range ?? 175, knife?43:58, {
          ...base, element: elem, amount: base.amount * share, poise: base.poise * (final ? 0.45 : 0.6 / Math.max(1, st.totalBeats - 1)),
          heavy: final, secondary: false, knock: final ? 115 : 22, slam: final && !st.skill.launch,
          launch: final ? st.skill.launch ?? (st.totalBeats >= 7 ? 210 : undefined) : undefined,
        },e=>{
          if(verdict&&idx===1&&!e.dead&&!e.boss&&!e.elite&&!e.statuses.anchor){
            e.vx=clamp((p.x+dir*74-e.x)*8,-420,420);
            e.vy=clamp((p.y-e.y)*8,-225,225);
          }
          if(knife&&final&&!st.recoil)st.recoil={start:st.elapsed,duration:.064,distance:37};
        });
      }
      if (st.elapsed >= st.duration) this.active = undefined;
      return;
    }

    if (st.effect === 'steerable-chain') {
      const dashDur = 0.17;
      const leap=st.skill.id==='paladin_adv_4',shadow=st.skill.id==='assassin_adv_3';
      if (previous < dashDur) {
        const vy = st.action.chargeY || 0;
        const vx = st.action.chargeX || (vy ? 0 : dir);
        dt = Math.min(st.elapsed,dashDur)-previous;
        const norm = Math.hypot(vx, vy) || 1;
        const speed = (st.skill.distance ?? 210) / dashDur;
        if(st.returnTo){
          const tx=st.returnTo.x-st.action.start.x,ty=st.returnTo.y-st.action.start.y;
          const step=Math.min(1,229/Math.max(1,Math.hypot(tx,ty*1.5)))*dt/dashDur;
          p.x=clamp(p.x+tx*step,38,arena.width-38);
          p.y=clamp(p.y+ty*step,332,566);
        }else{
          p.x = clamp(p.x + (vx / norm) * speed * dt, 38, arena.width - 38);
          p.y = clamp(p.y + (vy / norm) * speed * 0.62 * dt, 332, 566);
        }
        const maxSegs = Math.max(2, st.skill.hits ?? 3);
        const final = st.beat >= maxSegs - 1;
        if(leap){
          const arc=clamp(st.elapsed/dashDur,0,1);
          p.z=4*arc*(1-arc)*(final?77:49);
          p.vz=0;
          if(arc===1)p.statuses.land=.095;
        }
        if(shadow&&vx&&!vy){
          const bend=(st.beat%2?-1:1)*(st.action.start.y>530?-1:1);
          const t=clamp(st.elapsed/dashDur,0,1);
          p.y=clamp(st.action.start.y+bend*42*Math.sin(Math.PI*t),332,566);
        }
        const base = skillHit(arena, st.action, book);
        if(st.skill.style==='ice-track'){
          // Ice lingers behind the caster. It cannot freeze someone the
          // skater has not reached or cross a corner the player never took.
          if(st.elapsed>=dashDur)spellLine(arena,fx,{
            ...base,amount:base.amount*(final?.46:.27),poise:base.poise/maxSegs,
            heavy:final,launch:final?267:undefined
          },final?'ice-ridge':'frost-gate',st.action.start,foot(p),42,final?.36:.78);
          return;
        }
        if(st.elapsed>=dashDur&&final&&st.skill.style==='close-orbit'&&this.pathStart){
          spellLine(arena,fx,{...base,amount:base.amount*.28,poise:base.poise*.28,heavy:true},
            'star-trace',foot(p),this.pathStart,37,.40);
        }
        for (const foe of arena.enemies) {
          if (foe.dead || st.hitUids.has(foe.uid)) continue;
          if (Math.hypot(foe.x - p.x, (foe.y - p.y) * 1.45) <= (st.skill.range ?? 165) * 0.68 && Math.abs(foe.z - p.z) <= 95) {
            if(shadow&&vx&&(foe.x-p.x)*dir>14)continue;
            if(leap&&final&&st.elapsed<dashDur*.54)continue;
            st.hitUids.add(foe.uid);
            const share = (final ? 1.25 : 0.9) / maxSegs;
            if (st.skill.pull && !foe.boss && !foe.statuses.anchor) {
              foe.x = clamp(foe.x + (p.x + dir * 48 - foe.x) * 0.52, 42, arena.width - 42);
            }
            const glacial=st.skill.style==='snap-shatter';
            const shatterBonus = final && glacial && (foe.statuses.frozen > 0 || foe.statuses.slow > 0) ? 1.4 : 1;
            const landed=arena.hit(foe, {
              ...base, amount: base.amount * share * shatterBonus, poise: base.poise / maxSegs,
              dir:shadow?direction(foe.x-p.x,dir):dir,
              heavy: final, slam:leap&&final,
              launch:leap?(!final?st.skill.launch:undefined):final?st.skill.launch:undefined, secondary: false,
            });
            if(landed&&shadow)st.focusUid=foe.uid;
            if(landed&&glacial&&!final&&!foe.dead&&!foe.boss&&!foe.statuses.anchor)
              foe.statuses.frozen=Math.max(foe.statuses.frozen||0,.70);
          }
        }
        if(st.elapsed>=dashDur&&shadow&&st.focusUid){
          const target=arena.enemies.find(e=>e.uid===st.focusUid&&!e.dead);
          if(target)p.dir=st.action.direction=direction(target.x-p.x,dir);
        }
        if(st.elapsed>=dashDur&&final&&caster&&st.skill.pull){
          // Don't skid back through a solid target into the next cast's blind spot.
          let distance=92;
          for(const foe of arena.enemies){
            const gap=(p.x-foe.x)*dir;
            if(!foe.dead&&gap>=0&&Math.abs(foe.y-p.y)<58&&foe.z<95)
              distance=Math.min(distance,Math.max(0,gap-(foe.boss?90:70)));
          }
          st.recoil={start:st.elapsed,duration:.14,distance};
          arena.emit('action',{...foot(p),actorId:p.uid,moveId:st.skill.id,phase:'strike',kind:'nova',dir,element:st.skill.element,heavy:true});
          this.strikeRadius(arena,p.x,p.y,st.skill.pull,{...base,amount:base.amount*.22,poise:base.poise*.22,heavy:true,knock:62});
        }
      } else if(!st.recoil||st.elapsed>=st.recoil.start+st.recoil.duration){
        this.active = undefined;
      }
      return;
    }

    if (st.effect === 'hold-release') {
      const maxHold = st.skill.duration ?? 0.65;
      const spin=st.skill.style==='spin-move',rail=st.skill.style==='rail-sweep',beam=st.skill.style==='recoil'||rail;
      const stride = spin ? 0.78 : st.skill.channelStride;
      if (stride && !st.released && (moveX || moveY)) {
        const step = book.stats.speed * stride * dt / Math.max(1,Math.hypot(moveX, moveY));
        p.x = clamp(p.x + moveX * step, 38, arena.width - 38);
        p.y = clamp(p.y + moveY * step * 0.72, 332, 566);
      }
      if (spin && !st.released) {
        const spinInterval = 0.16;
        while (st.elapsed >= 0.06 + st.beat * spinInterval && st.elapsed < maxHold) {
          p.statuses.bodyBeat=.10;
          const idx = st.beat++;
          p.statuses.swingIndex=idx;
          arena.emit('action', {...foot(p), actorId: p.uid, moveId: st.skill.id, phase: 'volley', kind: 'body-flurry', dir: idx % 2 === 0 ? 1 : -1, element: st.skill.element, data: {beat: idx,bodyArt:true}});
          arena.emit('sound', {...foot(p), actorId: p.uid, kind: 'chain-hammer', data: {beat: idx}});
          const base = skillHit(arena, st.action, book);
          this.chainSweep(arena,p,dir,idx,st.skill.range??195,{...base,amount:base.amount*.11,poise:base.poise*.16,heavy:false,secondary:false,knock:16});
        }
      }
      if (!st.released) {
        const progress = clamp(st.elapsed / maxHold, 0, 1);
        p.charge = st.fullCharged?1:progress;
        p.pose = 'charge';
        if (progress >= 0.92 && !st.fullCharged) {
          st.fullCharged = true;
          p.statuses.fullFlash=.16;
          arena.emit('sound', {...foot(p), actorId: p.uid, kind: 'charge-full'});
        }
        const minHold = st.skill.style === 'spin-move' ? 0.28 : 0.20;
        if (st.counterRelease || st.elapsed >= maxHold || (!skillHeld && st.elapsed >= minHold)) {
          st.released = true;
          p.charge = 0;
          if(st.fullCharged){p.statuses.fullRelease=.17;st.action.chargedRelease=true;}
          const stream=rail?(Math.max(1,st.skill.hits??3)-1)*(st.skill.interval??.14):0;
          st.duration=st.elapsed+stream+.18;
          st.action.motion.active=st.elapsed+stream+.08;
          const mult = (st.fullCharged ? 1.32 : 0.85 + progress * 0.35) * st.counterBoost;
          const dist = st.skill.distance ?? 120;
          if(st.shield){
            st.duration=st.elapsed+.22;st.action.motion.active=st.elapsed+.15;
          }else if (beam) {
            p.statuses.castFade=.22;
            st.recoil={start:st.elapsed,duration:.16,distance:dist};
          } else {
            this.advance(arena,dir,dist);
          }
          p.pose = caster?'cast':'heavy';
          p.poseTime = 0;
          // Anticipation is not impact; a whiff has recoil but no heavy screen hit.
          if(!beam&&!spin&&!st.shield)arena.emit('shake', {...foot(p), actorId: p.uid, dir, amount: st.fullCharged ? 11 : 7, duration: 0.18});
          arena.emit('action', {
            ...foot(p), actorId: p.uid, moveId: st.skill.id, phase: 'strike', kind: 'hold-release',
            dir, element: st.skill.element, heavy: true, data: {full: st.fullCharged,bodyArt:true,braced:!!st.counterRelease&&!!st.shield},
          });
          if(!caster&&!spin)arena.emit('sound', {...foot(p), actorId: p.uid, kind: 'grab-slam'});
          const base = skillHit(arena, st.action, book);
          const hit={...base,riposte:!!st.counterRelease,amount:base.amount*mult,poise:base.poise*mult,heavy:true,slam:!caster,
            piercesGuard:st.fullCharged||st.skill.guardBreak,knock:145,secondary:false};
          if(st.shield)st.train={start:st.elapsed,distance:dist*(st.fullCharged?1:.69),hit};
          else if(beam)st.release={at:st.elapsed,hit,beat:0,depthAim:rail?moveY*.25:0};
          else if(spin){
            p.statuses.bodySlam=.12;
            arena.emit('sound',{...foot(p),actorId:p.uid,kind:'chain-hammer',data:{release:true}});
            this.chainSweep(arena,p,dir,0,st.skill.range??195,{...hit,launch:undefined},true);
          }
          else this.strikeArc(arena,p,dir,st.skill.range??300,68,hit);
        }
      }
      if(st.shield&&st.train){
        const {hit,start,distance}=st.train;
        const speed=(t:number)=>clamp((t-start)/.16,0,1);
        const u=speed(st.elapsed);
        st.shield.move(arena,distance*(u-speed(previous)));
        st.shield.contact(arena,hit,false,true);
        if(u>=1){
          p.statuses.bodySlam=.14;
          st.train=undefined;
        }
      }
      if(st.release){
        const stream=st.release,interval=st.skill.interval??.14,n=rail?(st.skill.hits??3):1;
        if(rail)stream.depthAim=clamp(stream.depthAim+moveY*dt*3.3,-1,1);
        while(stream.beat<n&&st.elapsed+1e-6>=stream.at+stream.beat*interval){
          const first=stream.beat===0,final=++stream.beat===n,split=rail?(final?.54:(.46/Math.max(1,n-1))):1;
          const origin=readCastSocket(p,dir,rail?'rail':'beam');
          // Height/endpoint belong to the released pulse, not the caster's
          // later pose. Damage and the visible path share these two anchors.
          const range=Math.min(st.skill.range??520,Math.max(1,(dir>0?arena.width-18-origin.x:origin.x-18)));
          const endY=clamp(origin.y+stream.depthAim*range*.27,332,566);
          const depth=rail?(st.fullCharged?33:23):(st.fullCharged?65:43);
          const hit={...stream.hit,amount:stream.hit.amount*split,poise:stream.hit.poise*split,heavy:final,
            knock:final?145:12,sharedImpact:rail&&!first&&!final};
          const rear=st.skill.artKey?Math.max(0,(origin.x-p.x)*dir-18):0;
          fx.zone({kind:rail?'rail-arc':'body-beam',beamRear:rear||undefined,...origin,originZ:origin.z,endX:origin.x+dir*range,endY,
            owner:p,radius:range,depth,width:range,delay:0,duration:rail?.15:.22,count:0,
            element:st.skill.element??'arcane',dir,move:st.skill.id});
          fx.beam(origin,dir,range,depth,hit,0,endY,rear);
          p.statuses.castFade=rail?.15:.22;
        }
      }
      if(st.released&&st.elapsed>=st.duration)this.active=undefined;
      return;
    }

    if (st.effect === 'body-grab') {
      const suspended=crystalline(st.skill),gravity=st.skill.style==='gravity-sling';
      const accent=suspended?'crystal-lock':gravity?'gravity':'body-grab';
      if (!st.released && st.elapsed >= 0.06) {
        st.released = true;
        const reach = st.skill.range ?? 160;
        const target = arena.enemies
          .filter(e => !e.dead && !e.statuses.anchor && !(e.invulnerable>0) && (e.x - p.x) * dir >= -24 && (e.x - p.x) * dir <= reach && Math.abs(e.y-p.y)<=54 && e.z <= 95)
          .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
        if (target) {
          if(!caster)arena.emit('sound', {...foot(p), actorId: p.uid, kind: 'grab-lock'});
          if (target.boss) {
            // Convert boss grab into a high-poise guard-crushing strike so it never feels wasted.
            p.invulnerable = Math.max(p.invulnerable, 0.36);
            if(!caster)p.x = clamp(target.x - dir * 96, 38, arena.width - 38);
            const base = skillHit(arena, st.action, book);
            arena.emit('action', {...foot(caster?target:p), actorId: p.uid, moveId: st.skill.id, phase: 'strike', kind: accent, dir, heavy: true, element:st.skill.element});
            const landed=arena.hit(target, {...base, amount: base.amount * 1.05, poise: base.poise * 1.65, heavy: true, piercesGuard: true, slam: !caster});
            if(landed&&!caster)p.statuses.bodySlam=.18;
            if(landed&&st.skill.id==='guardian_adv_2')p.statuses.swingIndex=1;
            if(landed&&st.skill.refreshDodge)p.cooldowns.dodge=0;
            st.grabSlammed = true;
          } else {
            st.grabUid = target.uid;
            st.action.target=foot(target);
            if(caster){
              arena.emit('action',{...foot(p),actorId:p.uid,targetId:target.uid,targetX:target.x,targetY:target.y,
                moveId:st.skill.id,phase:'lock',kind:accent,element:st.skill.element,dir,duration:holdingTime(st.skill)});
            }
            p.invulnerable = Math.max(p.invulnerable, 0.58);
            target.action = null;
            target.stagger = Math.max(target.stagger, 0.55);
            if (st.skill.style === 'backstab') {
              p.x = clamp(target.x - target.dir * 52, 38, arena.width - 38);
              p.dir = st.action.direction = target.dir;
            }
          }
        }
      }
      if (st.grabUid && !st.grabSlammed) {
        const victim = arena.enemies.find(e => e.uid === st.grabUid && !e.dead);
        if (!victim) { this.active = undefined; return; }
        const t = clamp((st.elapsed - 0.06) / holdingTime(st.skill), 0, 1);
        victim.stagger = Math.max(victim.stagger, 0.2);
        victim.action = null;
        victim.vz=victim.vx=victim.vy=0;
        victim.statuses.ensnared=.045;
        const doublePress=st.skill.id==='guardian_adv_2';
        const lance=st.skill.id==='paladin_adv_2';
        if(doublePress){
          // Close the gap once. The victim stays under the rim between
          // the first contact and the lifting smash.
          const first=.45;
          const approach=clamp(t/first,0,1);
          const source=st.action.target;
          const stride=clamp((source.x-st.action.start.x)*dir-62,0,95);
          p.x=clamp(st.action.start.x+dir*stride*approach,42,arena.width-42);
          victim.x=clamp(source.x+(p.x+dir*62-source.x)*approach,42,arena.width-42);
          victim.y=source.y+(p.y-source.y)*approach;
          victim.z=t<first?Math.sin(t/first*Math.PI)*65:Math.sin((t-first)/(1-first)*Math.PI)*22;
          if(!st.pressedDown&&t>=first){
            victim.z=0;
            st.pressedDown=true;p.statuses.swingIndex=0;p.statuses.bodySlam=.13;
            const base=skillHit(arena,st.action,book);
            arena.emit('action',{...foot(victim),actorId:p.uid,targetId:victim.uid,moveId:st.skill.id,
              phase:'strike',kind:accent,dir,element:st.skill.element,heavy:true,data:{bodyArt:true,beat:0,final:false}});
            arena.emit('sound',{...foot(victim),actorId:p.uid,kind:'grab-slam'});
            arena.hit(victim,{...base,amount:base.amount*.37,poise:base.poise*.4,heavy:true,slam:true,piercesGuard:true});
            if(victim.dead){this.active=undefined;return;}
          }
        }else if (st.skill.style === 'push-wall') {
          const carried=lance?108:60;
          const step=(st.skill.distance??200)/.28*dt;
          const space=(dir>0?arena.width-p.x:p.x)-42-carried;
          p.x+=dir*Math.min(step,Math.max(0,space));
          const lock=Math.min(1,t*4);
          victim.x=clamp(st.action.target.x+(p.x+dir*carried-st.action.target.x)*lock,42,arena.width-42);
          victim.y=st.action.target.y+(p.y-st.action.target.y)*lock;
          victim.z=lance?25+42*Math.sin(t*Math.PI):18;
          if(lance){
            // The spear point continues past the pinned body. A pierced
            // enemy has already spent its splash share for this cast.
            const from={x:p.x+dir*25,y:p.y,z:61},to={...from,x:p.x+dir*181};
            for(const other of arena.enemies){
              if(other.dead||other===victim||st.hitUids.has(other.uid))continue;
              const at=shotEntry(from,to,other,16);
              if(!Number.isFinite(at))continue;
              const base=skillHit(arena,st.action,book);
              if(arena.hit(other,{...base,amount:base.amount*.58,poise:base.poise*.65,
                  point:between(from,to,at),piercesGuard:true,dir,heavy:false}))st.hitUids.add(other.uid);
            }
          }
        } else if (st.skill.style === 'back-slam') {
          const ang = t * Math.PI;
          const span=92+((st.action.target.x-p.x)*dir-92)*Math.max(0,1-t*2);
          victim.x = clamp(p.x + dir * Math.cos(ang) * span, 42, arena.width - 42);
          victim.z = Math.sin(ang) * 142;
          victim.y = p.y;
        } else if (st.skill.style === 'backstab') {
          victim.z = 8;
        } else if(caster){
          // No pull or forced relocation from the elemental coffin. The
          // gravity caster instead bunches up nearby grunts during the lift.
          victim.z=suspended?st.action.target.z:st.action.target.z*(1-t)+Math.sin(t*Math.PI)*97;
          if(gravity){
            const range=st.skill.radius??175;
            for(const e of arena.enemies){
              if(e===victim||e.dead||e.boss||e.elite||e.invulnerable>0||e.statuses.anchor||e.z>95)continue;
              const dx=victim.x-e.x,dy=victim.y-e.y,dist=Math.hypot(dx,dy*1.35);
              if(dist<18||dist>range)continue;
              const push=Math.min(dist-18,(st.skill.pull??210)*dt*Math.sin(Math.PI*t))/dist;
              e.x=clamp(e.x+dx*push,42,arena.width-42);
              e.y=clamp(e.y+dy*push,332,566);
            }
          }
        } else {
          victim.x = clamp(p.x + dir * 66, 42, arena.width - 42);
          victim.y = p.y;
          victim.z = Math.sin(t * Math.PI) * 92;
        }
        if (t >= 1) {
          st.grabSlammed = true;
          if(!suspended)victim.z=0;
          victim.vz=0;
          victim.statuses.ensnared=0;
          if(st.skill.style==='back-slam')p.dir=st.action.direction=direction(victim.x-p.x,dir);
          const wallHit = st.skill.style === 'push-wall' && (victim.x <= 56 || victim.x >= arena.width - 56);
          if(!caster)p.statuses.bodySlam=.18;
          if(doublePress)p.statuses.swingIndex=1;
          const slamX = victim.x;
          const slamY = victim.y;
          arena.emit('action', {x: slamX, y: slamY, z: victim.z, actorId: p.uid,targetId:victim.uid, moveId: st.skill.id,
            phase: 'strike', kind: accent, dir, radius:caster?st.skill.radius:undefined, heavy: true, element: st.skill.element,data:{bodyArt:true,...(doublePress?{beat:1,final:true}:{})}});
          if(!caster)arena.emit('sound', {x: slamX, y: slamY, z: 0, actorId: p.uid, kind: 'grab-slam'});
          const base = skillHit(arena, st.action, book);
          const landed=arena.hit(victim, {
            ...base, amount: base.amount * (doublePress?.63:wallHit?1.25:1), poise:base.poise*(doublePress?.60:1)+(wallHit?40:0),
            heavy:true,slam:!suspended&&!doublePress,launch:doublePress?232:undefined,piercesGuard:true,knock:suspended?18:120,dir:p.dir,
          });
          if(landed&&st.skill.refreshDodge)p.cooldowns.dodge=0;
          const freezeNearby=suspended?(e:ActorViewState)=>{
            if(!e.dead&&!e.elite&&!e.boss&&!e.statuses.anchor)e.statuses.frozen=Math.max(e.statuses.frozen||0,.85);
          }:undefined;
          this.strikeRadius(arena, slamX, slamY, st.skill.radius ?? 165, {
            ...base,amount:base.amount*.58,poise:base.poise*.65,heavy:!suspended,slam:!suspended,knock:suspended?8:undefined,
            secondary:!!suspended,crowdControl:suspended,onHit:freezeNearby??base.onHit
          },victim.uid,st.hitUids);
          if (st.skill.style === 'backstab') {
            p.x = clamp(p.x - dir * 88, 38, arena.width - 38);
          }
        }
      }
      if (st.elapsed >= st.duration) this.active = undefined;
      return;
    }

    if (st.effect === 'stance-counter') {
      if(!st.released)p.pose='guard';
      if (!st.released && st.elapsed >= (st.skill.duration ?? 0.90) - 0.14) {
        st.released = true;
        this.releaseCounterRush(arena, st, book);
      }
      if (st.elapsed >= st.duration) this.active = undefined;
      return;
    }

    if (st.effect === 'air-plunge-combo') {
      const dist = st.skill.distance ?? 220;
      const spiral=st.skill.id==='assassin_adv_4';
      if (!st.plungeSlammed) {
        if(spiral&&st.elapsed>=.18){
          for(const e of arena.enemies){
            if(e.dead||e.boss||e.elite||e.statuses.anchor||e.invulnerable>0||e.z<12||
               Math.abs(e.x-p.x)>101||Math.abs(e.y-p.y)>45||Math.abs(e.z-p.z)>105)continue;
            e.vx=clamp((p.x+dir*38-e.x)*11,-640,640);
            e.vy=clamp((p.y-e.y)*8,-320,320);
            e.vz=Math.min(e.vz,-440);
            e.stagger=Math.max(.20,e.stagger);
          }
        }
        if(st.skill.id==='priest_adv_4'&&st.elapsed<.24)
          p.y=clamp(p.y+moveY*dt*260,332,566);
        p.x = clamp(p.x + dir * (dist / 0.42) * dt, 38, arena.width - 38);
        if (st.elapsed >= 0.24) p.vz = Math.min(p.vz, -900);
        if (st.elapsed >= 0.20 && p.z <= 2) {
          st.plungeSlammed = true;
          p.z = p.vz = 0;
          p.statuses.bodySlam=.20;
          st.action.motion.active=st.elapsed+.12;
          st.duration=st.elapsed+.22;
          arena.emit('action', {...foot(p), actorId: p.uid, moveId: st.skill.id, phase: 'strike', kind: 'air-plunge-combo', dir, heavy: true, element: st.skill.element,data:{bodyArt:true}});
          arena.emit('sound', {...foot(p), actorId: p.uid, kind: 'grab-slam'});
          const base = skillHit(arena, st.action, book);
          this.strikeRadius(arena, p.x, p.y, st.skill.radius ?? 180, {
            ...base, heavy: true, slam: true, launch: 260, knock: 130, secondary: false,
          });
        }
      } else if (st.elapsed >= st.duration) {
        this.active = undefined;
      }
    }
  }

  private releaseCounterRush(arena: Arena, st: BodyState, book: PlayerLoadout): void {
    const p = arena.player;
    const dir = st.action.direction;
    this.advance(arena,dir,st.skill.distance??150);
    st.action.motion.active=st.elapsed+.12;
    st.duration=st.elapsed+.21;
    p.statuses.guard=0;
    p.statuses.counterFlash=.18;
    arena.emit('action', {...foot(p), actorId: p.uid, moveId: st.skill.id, phase: 'strike', kind: 'stance-counter', dir, heavy: true, element: st.skill.element,data:{bodyArt:true}});
    arena.emit('sound', {...foot(p), actorId: p.uid, kind: 'grab-slam'});
    const base = skillHit(arena, st.action, book);
    const impact={...base,riposte:st.counterBoost>1,amount:base.amount*st.counterBoost,poise:base.poise*st.counterBoost,
      heavy:true,slam:false,piercesGuard:true,knock:165,secondary:false};
    if(p.profession!=='guardian'){
      this.strikeArc(arena,p,dir,st.skill.range??220,72,impact);
      return;
    }
    const reach=st.skill.range??220;
    const from={x:p.x+dir*23,y:p.y,z:p.z+62},to={x:p.x+dir*reach,y:p.y,z:p.z+62};
    for(const foe of arena.enemies){
      if(foe.dead)continue;
      const t=shotEntry(from,to,foe,21);
      if(Number.isFinite(t))arena.hit(foe,{...impact,dir,point:between(from,to,t)});
    }
  }

  // End a planted impact on the near side. A chain dash can still cut through.
  private advance(arena:Arena,dir:Direction,distance:number){
    const p=arena.player;
    for(const e of arena.enemies){
      const gap=(e.x-p.x)*dir;
      if(!e.dead&&gap>=0&&Math.abs(e.y-p.y)<52&&e.z<110)
        distance=Math.min(distance,Math.max(0,gap-(e.boss?92:e.elite?66:51)));
    }
    p.x=clamp(p.x+dir*distance,38,arena.width-38);
  }

  private snapLane(arena: Arena, range: number): void {
    const p = arena.player;
    const near = arena.enemies
      .filter(e => !e.dead && (e.x - p.x) * p.dir >= -20 && (e.x - p.x) * p.dir <= range && Math.abs(e.y - p.y) <= 58)
      .sort((a, b) => Math.abs(a.y - p.y) - Math.abs(b.y - p.y))[0];
    if (near) p.y = clamp(p.y + clamp(near.y - p.y, -14, 14), 332, 566);
  }

  private chainSweep(arena:Arena,p:ActorViewState,face:Direction,beat:number,reach:number,hit:Hit,release=false){
    // The spinning weight passes one side at a time. On release it commits
    // to a low forward sweep; the chain itself is not a full radius hitbox.
    const side:Direction=beat%2===0?face:face===1?-1:1;
    const points=chainHammerPath(p,side,reach,release);
    for(const foe of arena.enemies){
      if(foe.dead||(foe.x-p.x)*side< -12)continue;
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],t=shotEntry(a,b,foe,release?22:19);
        if(!Number.isFinite(t))continue;
        const q=between(a,b,t),h=body(foe);
        arena.hit(foe,{...hit,dir:side,point:{
          x:clamp(q.x,foe.x-h.x,foe.x+h.x),y:clamp(q.y,foe.y-h.y,foe.y+h.y),z:clamp(q.z,foe.z,foe.z+h.height),
        }});
        break;
      }
    }
  }

  private strikeArc(arena: Arena, p: ActorViewState, dir: Direction, range: number, depth: number, hit: Hit, landed?:(foe:ActorViewState)=>void): void {
    for (const foe of arena.enemies) {
      if (foe.dead) continue;
      const dx = (foe.x - p.x) * dir;
      if (dx < -38 || dx > range || Math.abs(foe.y-p.y)>depth || Math.abs(foe.z - p.z) > 130) continue;
      if(arena.hit(foe, {...hit, dir: direction(foe.x - p.x, dir), point: {x: foe.x, y: foe.y, z: foe.z + 48}}))landed?.(foe);
    }
  }

  private strikeRadius(arena: Arena, cx: number, cy: number, radius: number, hit: Hit, skipUid?: string, spent?:Set<string>): void {
    for (const foe of arena.enemies) {
      if (foe.dead || foe.uid === skipUid || spent?.has(foe.uid)) continue;
      if (Math.hypot(foe.x - cx, (foe.y - cy) * 1.35) > radius || foe.z > 140) continue;
      const landed=arena.hit(foe, {...hit, dir: direction(foe.x - cx, hit.dir), point: {x: foe.x, y: foe.y, z: foe.z + 44}});
      // Apply the hammer's draw after the contact solver assigns recoil.
      if(landed&&hit.move==='priest_adv_3'&&!hit.heavy&&!foe.dead&&!foe.boss&&!foe.elite&&!foe.statuses.anchor)
        foe.vx=clamp((cx-foe.x)*3,-210,210);
    }
  }
}
