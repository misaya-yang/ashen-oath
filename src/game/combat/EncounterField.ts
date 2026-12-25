import type {WatchOrder} from '../../data/watchOrders';
import type {ActorViewState as Actor,Difficulty,Element,EnemyAffix} from '../../shared/types';
import {direction,foot,pose,type Arena} from './model';
import {clamp} from './motions';

const terrain={
  rootwarden:'thorns',bellsaint:'resonance',tidalwidow:'tide',
  frostking:'frost',sunbeast:'star',ringless:'rift',
  'vault-castellan':'gate','vault-choirmaster':'bells','vault-beast':'quake',
} as const;
type Terrain=typeof terrain[keyof typeof terrain];
type Shape=Terrain|WatchOrder|'pyre'|'order'|'reprisal'|'sunder'|'chain'|'shock'|'shell'|'cinder';
type RiteKind='gate'|'bells'|'quake'|'sunder';
const riteDifficulty:Record<Difficulty,{tell:number;repeat:number}>={
  explore:{tell:1.16,repeat:9.5},standard:{tell:1,repeat:8},challenge:{tell:.90,repeat:6.2},
};
const isRite=(kind:Shape):kind is RiteKind=>kind==='gate'||kind==='bells'||kind==='quake'||kind==='sunder';
type Point={x:number;y:number};
export interface FieldMark extends Point {
  kind:Shape; owner:string; rx:number; ry:number;
  /** Wind-up reaches one on the first harmful tick. */
  progress:number; live:boolean; element:Element;
  /** Exact remaining time on the same fixed-step clock as resolve(), for the forecast overlay. */
  due?:number; guest?:string; turned?:boolean;
  beat?:number; total?:number; spent?:boolean; lampId?:string;
}
interface LifeMark extends FieldMark {cleanFirst?:boolean;source:Actor; start:number; delay:number; hold:number; ratio:number; spent:boolean}
type Bond={owner:string;to:string;kind:'tether_twin'|'aegis_aura'};
type Dew=Point&{born:number;owner:string};
type Ghost={uid:string;hp:number;at:number};
export interface FieldSnapshot {
  terrain?:Terrain; marks:readonly FieldMark[]; bonds:readonly Bond[]; dew:readonly Dew[];
  target?:{uid:string;at:number}; ghost?:Ghost; pendingBlast?:boolean;
}
const elite=(a:Actor)=>!a.boss&&!a.statuses.anchor&&!a.statuses.temporary&&(a.elite||a.tier==='elite');
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,(a.y-b.y)*1.45);
const ready=(a:Actor)=>a.hp>0&&!a.dead&&!(a.statuses.entering>0);
const guests=[
  ['thorns','赫尔 · 根贯'],['resonance','钟圣 · 余响'],['tide','孀后 · 潮拍'],
  ['frost','霜骸王 · 裂冰'],['star','噬日狮 · 陨星']
] as const;
const pairs:Partial<Record<NonNullable<Actor['enemyRole']>,readonly [EnemyAffix,EnemyAffix]>>={
  shield:['aegis_aura','rebound_shell'],caster:['tether_twin','snare_chain'],
  ranged:['snare_chain','cinder_martyr'],flier:['snare_chain','aegis_aura'],
  charger:['tether_twin','rebound_shell'],melee:['rebound_shell','cinder_martyr'],
};
const inside=(m:FieldMark,p:Point)=>m.kind==='chain'
  ? Math.abs(p.x-m.x)<=m.rx&&Math.abs(p.y-m.y)<=m.ry
  : ((p.x-m.x)/m.rx)**2+((p.y-m.y)/m.ry)**2<=1;
const BLAST_DELAY=1,SHELL_CHARGE=1.28;
const attr:Record<Shape,[Element,number]>={
  pyre:['fire',2.15],salvo:['physical',2.2],pincer:['fire',2.35],judgment:['fire',3.25],
  order:['physical',1.42],reprisal:['physical',1.24],gate:['physical',1.35],bells:['arcane',1.1],quake:['physical',1.08],sunder:['physical',.91],
  thorns:['physical',.52],tide:['ice',.46],resonance:['arcane',.75],frost:['ice',.4],
  star:['fire',1.08],rift:['arcane',.78],chain:['physical',.87],shock:['physical',.45],
  shell:['physical',1.48],cinder:['fire',1.8],
};

/** All timers use the fixed combat clock. Actor references remain internal;
 * the scene only receives serialisable geometry and stable ids. */
export class EncounterField {
  private marks:LifeMark[]=[];
  private rout?:{source:string;end:number};
  private stake?:{owner:Actor;center:Point;since:number;rest:number};
  private callers=new Map<Actor,{kind:WatchOrder;next:number}>();
  private bonds:Bond[]=[];
  private dew:Dew[]=[];
  private target?:FieldSnapshot['target'];
  private ghost?:Ghost;
  private state?:{source:Actor;kind:Terrain;since:number;next:number;beat:number;hurtAt:number;challengeAt?:number};
  private now=0;
  private pressure=new WeakMap<Actor,{since:number;loss:number;readyAt:number;mark?:LifeMark}>();
  private ice=0;
  private rite?:{owner:Actor;kind:RiteKind;beat:number;next:number;lamps:Actor[];avoided:number;mark?:LifeMark};

  constructor(private arena:Arena, private interrupt:(a:Actor)=>void,private strength:(a:Actor)=>number,
    private unravel:(a:Actor,text:string)=>void,private candle:(x:number,y:number)=>Actor,
    private opening:(a:Actor,move:string,text:string,duration:number)=>void,
    private hasCommittedBeat:(a:Actor)=>boolean,private difficulty:Difficulty){}
  reset(){
    this.callers.clear();this.stake=undefined;this.rout=undefined;
    this.pressure=new WeakMap();this.endRite();this.marks=[];this.bonds=[];this.dew=[];this.state=undefined;
    this.ghost=undefined;this.target=undefined;this.ice=0;this.now=0;
  }
  admit(a:Actor,order?:WatchOrder,huntsFooting=false){
    if(huntsFooting)this.stake={owner:a,center:foot(this.arena.player),since:this.time,rest:0};
    if(order)this.callers.set(a,{kind:order,next:this.time+(a.boss?1.1:.22)});
    if(elite(a)&&!a.affixes&&a.enemyRole)a.affixes=pairs[a.enemyRole];
  }
  get formationBroken(){return !!this.rout;}
  get routCheckpoint(){
    return this.rout?{source:this.rout.source,remaining:Math.max(0,this.rout.end-this.time)}:undefined;
  }
  restoreRout(source:string,remaining:number){
    this.rout={source,end:this.time+clamp(remaining,0,6)};
  }
  /** A single room clock, not six more seconds per death or per reinforcement pack. */
  breakFormation(source:Actor,beneficiaries:boolean){
    if(this.rout||!beneficiaries||source.routRole!=='core'||!source.dead)return false;
    this.restoreRout(source.uid,6);
    this.arena.emit('action',{...foot(source),actorId:this.arena.player.uid,targetId:source.uid,kind:'formation-rout',phase:'break',duration:6});
    this.message(source,'formation-rout','军旗已折 · 残兵溃势');
    return true;
  }
  routTime(a:Actor){
    return this.rout&&a.routRole==='reserve'&&!a.dead?Math.max(0,this.rout.end-this.time):0;
  }
  get pendingBlast(){return this.marks.some(m=>m.kind==='cinder'&&!m.spent);}
  get view():FieldSnapshot|undefined{
    if(!this.state&&!this.target&&!this.ghost&&!this.marks.length&&!this.dew.length&&!this.bonds.length)return;
    return {terrain:this.state?.kind,pendingBlast:this.pendingBlast,target:this.target,ghost:this.ghost,bonds:this.bonds,dew:this.dew,
      marks:this.marks.map(({kind,owner,x,y,rx,ry,progress,live,element,guest,turned,beat,total,spent,lampId,delay,start})=>({kind,owner,x,y,rx,ry,progress,live,element,guest,turned,beat,total,spent,lampId,due:Math.max(0,start+delay-this.time)}))};
  }
  private get time(){return this.arena.encounterTime??this.now;}
  private message(a:Actor,kind:string,text:string){
    this.arena.emit('message',{...foot(a),actorId:a.uid,kind,text});
  }
  private add(a:Actor,kind:Shape,at:Point,rx:number,ry:number,delay:number,hold:number,guest?:string){
    const [element,ratio]=attr[kind];
    const m:LifeMark={kind,source:a,owner:a.uid,x:at.x,y:at.y,rx,ry,start:this.time,delay,hold,
      element,ratio,live:false,progress:0,spent:false,guest};
    this.marks.push(m);return m;
  }
  // The strike that procs the tell always lands at full strength. A real
  // break, parry, phase change or death disarms it even on the same tick.
  brace(a:Actor){
    if(a.statuses.bossCollapse>0||a.statuses.opening>0)return false;
    if(this.rite?.owner===a)return this.rite.kind!=='sunder';
    return this.pressure.get(a)?.mark?.spent===false&&a.phase===1;
  }
  pressureHit(a:Actor,loss:number){
    if(this.callers.has(a)||a.phase!==1||a.hp<=0||a.statuses.opening>0||a.stagger>0||this.difficulty==='explore')return;
    const t=this.time;
    let stack=this.pressure.get(a);
    if(!stack||t>=stack.readyAt&&t-stack.since>1.2){
      stack={since:t,loss:0,readyAt:t};this.pressure.set(a,stack);
    }
    if(t<stack.readyAt)return;
    stack.loss+=loss;
    if(stack.loss<a.maxHp*.115||a.action?.kind==='ritual')return;
    const hard=this.difficulty==='challenge';
    stack.readyAt=t+(hard?4.2:6);
    stack.mark=this.add(a,'reprisal',this.arena.player,108,50,hard?.79:.97,.21,'架势反震 · 出圈或跳起');
    this.arena.emit('sound',{...foot(a),actorId:a.uid,moveId:'reprisal',kind:'rite-pulse',amount:1});
  }
  absorb(a:Actor,damage:number,resolved=false){
    if(this.routTime(a)>1e-7)return resolved?damage:damage*1.5; // no Aegis/army tether while the company is broken
    if(a.boss){
      // Keep the original rim through a burst, but never resurrect a faded rim.
      const old=this.ghost,age=old?this.time-old.at:1;
      const retained=old?.uid===a.uid?Math.max(0,old.hp-a.hp)*clamp((.68-age)/.23,0,1):0;
      this.ghost={uid:a.uid,hp:a.hp+retained,at:this.time};
    }
    if(!resolved&&a.statuses.tethered)damage*=.6;
    if(a.statuses.aegis>0){
      // The base damage system guarantees one health point of chip damage.
      const take=Math.min(a.statuses.aegis,Math.max(0,damage-1));
      a.statuses.aegis-=take;a.statuses.aegisPool-=take;damage-=take;
      if(a.statuses.aegis<=0)this.message(a,'aegis-broken','壁垒破碎');
    }
    return damage;
  }
  struck(a:Actor,secondary:boolean){
    if(a.statuses.calling&&!secondary){
      a.statuses.calling=0;
      this.arena.emit('action',{...foot(a),actorId:this.arena.player.uid,targetId:a.uid,moveId:'watch-line',phase:'interrupt'});
    }
    if(!a.boss&&!a.statuses.anchor&&!secondary)this.target={uid:a.uid,at:this.time};
    const s=a.statuses;
    if(a.hp>0){
      if(a.affixes?.includes('rebound_shell')&&!s.shellUsed&&a.hp<=a.maxHp*.5){
        s.shellUsed=1;s.shellPending=1;
        this.add(a,'shock',a,106,63,.28,.14);
        this.message(a,'shell-warn','反震 · 退后再破招');
      }
      return;
    }
    this.release(a);
    if(!elite(a)||s.dewReleased)return;
    s.dewReleased=1;
    if(a.affixes?.includes('cinder_martyr')){
      const blast=this.add(a,'cinder',a,120,80,BLAST_DELAY,.24);
      if(a.enemyRole==='caster'||a.enemyRole==='ranged')blast.element='ice';
      this.message(a,'cinder-warn',blast.element==='ice'?'余爆 · 离开冰环':'余爆 · 离开火环');
    }
    // A promoted reserve has a tactical role, never a second supply payout.
    if(a.command)return;
    this.dew.push({x:a.x,y:a.y,owner:a.uid,born:this.time});
    const cds=this.arena.player.cooldowns;
    for(const id of this.arena.encounterSkills??[])if(cds[id]>0)cds[id]=Math.max(0,cds[id]-1.5);
    this.message(a,'elite-reward','露珠 · 技能冷却 −1.5 秒');
  }
  private release(a:Actor){
    for(const bond of this.bonds){
      if(bond.kind!=='tether_twin'||bond.to!==a.uid)continue;
      const owner=this.arena.enemies.find(e=>e.uid===bond.owner);
      if(owner&&ready(owner)){
        owner.statuses.tethered=0;owner.statuses.shellCharge=0;
        this.interrupt(owner);owner.stagger=Math.max(owner.stagger,2);owner.statuses.opening=owner.stagger;
        pose(owner,'hurt');this.message(owner,'tether-split','共生断裂 · 眩晕 2 秒');
      }
    }
    this.bonds=this.bonds.filter(b=>b.owner!==a.uid&&b.to!==a.uid);
    for(const e of this.arena.enemies)if(e.statuses.aegis>0&&!this.bonds.some(b=>b.to===e.uid&&b.kind==='aegis_aura'))e.statuses.aegis=0;
  }
  private supply(p:Actor){
    this.dew=this.dew.filter(d=>{
      const age=this.time-d.born;
      if(age>14)return false;
      if(age<.33||distance(p,d)>62||p.z>40||p.dead)return true;
      const gain=Math.min(p.maxHp-p.hp,Math.ceil(p.maxHp*.12));
      p.hp+=gain;p.mana=Math.min(p.maxMana,p.mana+p.maxMana*.25);
      p.stamina=Math.min(p.maxStamina,p.stamina+p.maxStamina*.25);
      this.arena.emit('heal',{...foot(p),actorId:p.uid,amount:gain,kind:'elite-dew',text:'汲露 · 回气'});
      return false;
    });
  }
  private maintain(elites:Actor[]){
    const followers=this.arena.enemies.filter(e=>ready(e)&&!e.statuses.temporary&&!e.statuses.anchor&&!e.boss&&!elite(e)&&this.routTime(e)<=1e-7);
    const bonds:Bond[]=[];
    for(const e of followers)if(e.statuses.aegis)e.statuses.aegis=0;
    for(const a of elites){
      const s=a.statuses;
      if(a.affixes?.includes('aegis_aura'))for(const e of followers){
        if(distance(e,a)>220)continue;
        const es=e.statuses;
        es.aegisPool??=Math.ceil(e.maxHp*.18);
        es.aegis=es.aegisPool;
        if(es.aegis>0)bonds.push({owner:a.uid,to:e.uid,kind:'aegis_aura'});
      }
      if(a.affixes?.includes('tether_twin')){
        const existing=this.bonds.find(b=>b.owner===a.uid&&b.kind==='tether_twin');
        const v=existing?followers.find(e=>e.uid===existing.to):!s.tetherMade&&followers.reduce<Actor|undefined>(
          (n,e)=>!n||distance(e,a)<distance(n,a)?e:n,undefined);
        if(v){s.tetherMade=1;s.tethered=1;bonds.push({owner:a.uid,to:v.uid,kind:'tether_twin'});}
        else s.tethered=0;
      }
    }
    this.bonds=bonds;
  }
  private tactics(a:Actor,t:number){
    const s=a.statuses,p=this.arena.player;
    if(a.command&&!p.dead){
      s.orderAt??=t+.36;
      if(t>=s.orderAt&&!s.opening&&!s.bossCollapse&&!s.frozen&&!s.shellCharge){
        s.orderAt=t+5.3;
        const hard=this.difficulty==='challenge',delay=hard?.82:1.02;
        // Stamp the player's position now. A captain killed or broken in
        // the meantime loses the order. Later movement never steers the mark.
        if(a.command==='ashes'){
          for(const i of [-1,0,1])this.add(a,'order',{x:clamp(p.x+145*i,32,this.arena.width-32),y:p.y},
            86,39,delay+Math.abs(i)*.21,.21,i?undefined:'飞火 · 纵移出阵').element='fire';
        }else if(a.command==='bond'){
          this.add(a,'order',p,143,54,delay+.19,.21,'束阵 · 断紫线或离开').element='arcane';
        }else this.add(a,'order',p,105,71,delay,.21,'重锤 · 跳起或招架');
        this.arena.emit('sound',{...foot(a),actorId:a.uid,kind:'rite-pulse',amount:1});
      }
    }
    if(s.shellCharge>0){
      const left=Math.max(0,s.shellUntil-t);
      if(!a.action||a.action.id!=='shell'||a.stagger>0||s.frozen>0||!left){
        s.shellCharge=0;
        if(a.action?.id==='shell')a.action=null;
        return;
      }
      s.shellCharge=left;a.action.elapsed=SHELL_CHARGE-left;a.action.progress=a.action.elapsed/SHELL_CHARGE;
      return;
    }
    if(a.stagger>0||s.entering>0||s.frozen>0||s.bossCollapse>0||s.down>0||s.stand>0||a.z>50)return;
    if(s.shellPending&&!s.breakGuard){
      this.interrupt(a);s.shellPending=0;s.shellCharge=SHELL_CHARGE;s.shellUntil=t+SHELL_CHARGE;
      a.dir=direction(p.x-a.x,a.dir);
      a.action={id:'shell',name:'反震重踏',kind:'slam',phase:'startup',elapsed:0,duration:SHELL_CHARGE,
        startup:SHELL_CHARGE,active:0,recovery:0,dir:a.dir,hit:false,progress:0,unparryable:true};
      this.add(a,'shell',a,184,100,SHELL_CHARGE,.21);
      this.message(a,'shell-start','反震强蓄力 · 攻击破招');return;
    }
    if(a.affixes?.includes('snare_chain')){
      s.chainAt??=t+1.65;
      if(t>=s.chainAt){
        s.chainAt=t+5.4;
        const left=Math.min(a.x,p.x),right=Math.max(a.x,p.x);
        this.add(a,'chain',{x:(left+right)/2,y:p.y},(right-left)/2+70,17,.66,1.65);
        this.message(a,'chain-start','缚影 · 跳跃或闪避');
      }
    }
  }
  private endRite(completed=false){
    const r=this.rite;if(!r)return;
    r.owner.statuses.channeling=0;
    for(const lamp of r.lamps)if(!lamp.dead){lamp.dead=true;lamp.hp=0;pose(lamp,'dead');}
    // The Warden's existing outer thorns are not part of his sunder.
    // Keep resolved impact ink briefly, but never leave an armed mark behind.
    this.marks=this.marks.filter(m=>m.source!==r.owner||m.kind!==r.kind||completed&&m.spent);
    this.rite=undefined;
  }
  private bossRite(boss:Actor,kind:RiteKind,t:number){
    const state=this.state!,p=this.arena.player,root=kind==='sunder';
    const id=root?'herl-sunder':'vault-'+kind,total=kind==='gate'?1:root?2:3;
    const pace=riteDifficulty[this.difficulty];
    const echo=kind==='bells'&&this.difficulty==='challenge'&&this.callers.has(boss);
    if(!this.rite){
      if(t<(root?state.challengeAt??Infinity:state.next))return;
      if(root&&(boss.action||boss.stagger>0||this.hasCommittedBeat(boss)))return;
      this.interrupt(boss);boss.statuses.channeling=1;boss.vx=boss.vy=0;
      const lamps:Actor[]=[];
      if(kind==='bells'){
        const center=clamp(p.x,218,this.arena.width-218);
        if(echo){
          // A player holding one lane cannot silence the whole choir with
          // an incidental forward swing. Lead with the far depth lane.
          const side=p.y<449?1:-1;
          lamps.push(this.candle(center-130,449+side*87),this.candle(center+130,449-side*87),this.candle(center,449));
        }else for(const offset of [-150,0,150])lamps.push(this.candle(center+offset,clamp(p.y,372,524)));
      }
      this.rite={owner:boss,kind,lamps,beat:0,next:t,avoided:0};
    }
    const r=this.rite;
    if(p.dead){this.endRite();return;}
    const finish=(success:boolean)=>{
      this.endRite(true);
      if(root){
        state.challengeAt=t+pace.repeat-.2;
        if(success)this.opening(boss,id,'双裂已空 · 赫尔露出破绽',1.08);
      }else{
        state.next=t+pace.repeat;
        if(success)this.unravel(boss,'仪式瓦解！');
      }
    };
    if(kind==='bells'&&r.lamps.every(l=>l.dead)){finish(true);return;}
    const silenced=kind==='bells'&&r.beat>0&&r.lamps[r.beat-1].dead;
    if(t+1e-7<r.next&&!silenced)return;
    const mark=r.mark;
    if(silenced&&mark)this.marks=this.marks.filter(m=>m!==mark);
    if(mark&&!silenced){
      mark.spent=true;
      const band=kind==='sunder'||kind==='quake';
      const occupied=band?Math.abs(p.x-mark.x)<=mark.rx&&Math.abs(p.y-mark.y)<=mark.ry:inside(mark,p);
      const airborne=p.z>(root?48:30)||kind==='quake'&&p.statuses.rebound>0;
      const caught=kind==='gate'&&occupied&&p.statuses.guard>0;
      this.arena.emit('action',{...foot(boss),actorId:boss.uid,moveId:id,phase:'strike',kind:'ritual',text:mark.guest,
        targetX:mark.x,targetY:mark.y,data:{beat:r.beat,total}});
      this.arena.emit('sound',{x:mark.x,y:mark.y,actorId:boss.uid,moveId:id,kind:'rite-impact',amount:r.beat});
      if(caught){finish(true);return;}
      if(!occupied||band&&airborne)r.avoided++;
      else this.arena.hit(p,{attacker:boss,move:id,amount:this.strength(boss)*attr[kind][1],
        poise:10,dir:direction(p.x-boss.x),element:attr[kind][0],heavy:true,parryable:false});
    }
    if(r.beat===total){finish((kind==='quake'||root)&&r.avoided===total);return;}
    r.beat++;
    while(kind==='bells'&&r.lamps[r.beat-1].dead&&r.beat<total)r.beat++;
    // A lamp destroyed before its beat neither marks the floor nor sounds.
    if(kind==='bells'&&r.lamps[r.beat-1].dead){finish(false);return;}
    const rhythm=kind==='gate'?1.46:kind==='bells'?1.55:kind==='quake'?[1.16,.91,1.30][r.beat-1]:r.beat===1?1.15:.93;
    const duration=Math.max(.82,rhythm*pace.tell);
    // The lit lamp is the interrupt target. Its echo commits once at
    // the player's feet and never follows a sidestep during the wind-up.
    const spot=kind==='bells'&&!echo?r.lamps[r.beat-1]:p;
    // These coordinates remain fixed for the whole tell. The floor drawing
    // and the hit above use the same ellipse or band.
    const x=kind==='quake'||root?this.arena.width/2:spot.x;
    const y=root?clamp(spot.y,368,530):spot.y;
    const rx=kind==='gate'?149:kind==='bells'?125:this.arena.width/2;
    const ry=kind==='gate'?61:kind==='bells'?53:kind==='quake'?84:34;
    const cue=kind==='gate'?'铁门合围 · 移出门框，或合拢时招架':
      echo?'追魂钟 · 破亮灯或走出回音圈':
      kind==='bells'?'三拍丧钟 · 击碎亮灯，或离开灯圈':
      kind==='quake'?'震棺三拍 · 跳越或离开裂地':
      r.beat===1?'双裂穿庭 · 走出裂地或跳过':'回根断层 · 避开第二道';
    const next=this.add(boss,kind,{x,y},rx,ry,duration,.25,cue+(total>1?'  '+r.beat+'/'+total:''));
    if(echo)next.lampId=r.lamps[r.beat-1].uid;
    next.beat=r.beat;next.total=total;r.mark=next;r.next=t+duration;
    this.arena.emit('action',{...foot(boss),actorId:boss.uid,moveId:id,phase:'windup',kind:'ritual',duration,
      text:next.guest,targetX:x,targetY:y,data:{beat:r.beat,total}});
    this.arena.emit('sound',{...foot(boss),actorId:boss.uid,moveId:id,kind:'rite-pulse',amount:r.beat});
  }
  private phase(boss:Actor,t:number,dt:number){
    const kind=terrain[boss.definitionId as keyof typeof terrain];if(!kind)return;
    if(this.state?.source!==boss)this.state={source:boss,kind,since:t,next:t,beat:0,hurtAt:0,challengeAt:kind==='thorns'?t+2.45:undefined};
    const state=this.state,p=this.arena.player;
    if(boss.statuses.bossCollapse>0){
      this.endRite();state.next=Number.isFinite(state.next)?Math.max(state.next,t+.75):t+.75;state.since+=dt;
      if(state.challengeAt!==undefined)state.challengeAt=Math.max(state.challengeAt,t+.75);
      this.marks=this.marks.filter(m=>m.source!==boss);return;
    }
    if(isRite(kind)){this.bossRite(boss,kind,t);return;}
    if(kind==='thorns')this.bossRite(boss,'sunder',t);
    if(t>=state.next){
      const beat=state.beat++;
      if(kind==='rift'){
        const [echo,name]=guests[beat%guests.length];
        this.add(boss,'rift',p,59,105,1.04,.38);
        this.pattern(boss,echo,beat,name);
        state.next=t+4.5;
      }else if(kind==='thorns'||kind==='tide'){
        this.pattern(boss,kind,beat);state.next=Infinity;
      }else {this.pattern(boss,kind,beat);state.next=t+(kind==='star'?4.8:3.86);}
    }
    const pressure=clamp((t-state.since)/15,0,1);
    for(const m of this.marks){
      if(m.source!==boss||m.guest)continue;
      if(m.kind==='thorns'){
        const left=m.x<this.arena.width/2;
        m.rx=Math.min(this.arena.width*.13,37+150*pressure);
        m.x=left?m.rx:this.arena.width-m.rx;
      }else if(m.kind==='tide'){
        const top=m.y<449;
        m.ry=12+26*pressure;m.y=top?328+m.ry:570-m.ry;
      }
    }
  }
  private pattern(a:Actor,kind:Terrain,beat:number,guest?:string){
    const p=this.arena.player,w=this.arena.width;
    const x=clamp(p.x,Math.min(175,w/2),Math.max(w/2,w-175));
    switch(kind){
      case 'thorns':
        for(const cx of guest?[p.x]:[0,w])this.add(a,kind,{x:cx,y:449},44,121,1.1,guest?.47:Infinity,guest);break;
      case 'tide':
        for(const cy of guest?[p.y]:[332,566])this.add(a,kind,{x:w/2,y:cy},w/2,22,.95,guest?.54:Infinity,guest);break;
      case 'resonance':
        for(const side of [-1,1])this.add(a,kind,{x:x+side*125,y:clamp(p.y+side*35,370,532)},103,66,1.2,.64,guest);break;
      case 'frost':
        this.add(a,kind,{x,y:p.y},260,39,.82,guest?.98:2.72,guest);break;
      case 'star':
        this.add(a,kind,{x:clamp(p.x+direction(a.x-p.x)*84,48,w-48),y:p.y},129,82,1.96,.32,guest);break;
    }
  }
  private launchOrder(a:Actor,kind:WatchOrder,back=false){
    const p=this.arena.player,hard=this.difficulty==='challenge';
    // Centre lines are committed once. Turns, rushes, knockback and the
    // victim's inputs never drag an armed line across the floor.
    const choir=a.definitionId==='vault-choirmaster'||a.definitionId==='bellsaint';
    const beast=a.definitionId==='vault-beast'||a.definitionId==='sunbeast';
    const reverse=choir||a.definitionId==='ringless'&&a.phase===2;
    const cross=kind==='pincer'||kind==='judgment'&&(beast?false:back!==reverse);
    const width=this.arena.width;
    const at=cross?{x:p.x,y:449}:{x:width/2,y:p.y};
    const rhythm=choir?(back?1.25:.96):beast?(back?.88:1.24):(back?.97:1.06);
    const duration=(a.boss?rhythm:1.04)*(hard?.89:1);
    const text=kind==='salvo'?'弩阵 · 纵移或打断号手':kind==='pincer'?'钳阵 · 横移或打断号手':
      beast?(back?'震地回涌 · 再跳一次':'踏地 · 跳起或换线'):
      choir?(back?'回音 · 纵移或跳越':'丧钟 · 横移离开钟影'):
      cross?'断誓 · 横移离开斩线':'封烬 · 上下换线或跳越';
    const m=this.add(a,kind,at,cross?(a.boss?104:84):width/2,cross?117:beast?62:45,duration,.19,text);
    m.beat=back?2:1;m.total=kind==='judgment'?2:1;
    this.arena.emit('action',{actorId:a.uid,moveId:'watch-line',phase:'windup',kind,duration,
      ...foot(a),targetX:m.x,targetY:m.y,text,data:{beat:m.beat}});
    this.arena.emit('sound',{...foot(a),actorId:a.uid,kind:'rite-pulse',amount:m.beat});
    return m;
  }
  // A stationary damage rotation paints a pyre, even during an ordinary
  // stagger. Moving before the warning avoids it entirely. Once lit the
  // center never retargets; lure the captain inside to turn it against them.
  private trackFooting(t:number){
    const stake=this.stake!,a=stake.owner,p=this.arena.player;
    if(p.dead||a.dead){this.stake=undefined;return;}
    const busy=this.rite||a.action?.kind==='ritual'||a.statuses.bossTransition>0||p.statuses.stealth>0||
      this.marks.some(m=>!m.spent&&m.source===a&&(m.kind==='judgment'||m.kind==='reprisal'));
    if(t<stake.rest||busy||distance(p,stake.center)>85){
      stake.since=t;stake.center=foot(p);return;
    }
    if(t-stake.since<(this.difficulty==='challenge'?1.04:1.42))return;
    const delay=this.difficulty==='challenge'?.88:1.08;
    this.add(a,'pyre',p,127,71,delay,.26,'噬火 · 离开火印，引首领入阵');
    stake.rest=t+delay+2.25;
    this.arena.emit('sound',{...foot(p),actorId:a.uid,moveId:'pyre',kind:'rite-pulse',amount:1});
  }
  private muster(t:number){
    const p=this.arena.player;
    if(p.dead||p.statuses.stealth>0)return;
    for(const [a,line] of this.callers){
      if(a.dead){this.callers.delete(a);continue;}
      const s=a.statuses;
      if(!ready(a)||t<line.next||s.frozen>0||a.stagger>0||s.opening>0||s.bossTransition>0||s.bossCollapse>0||s.channeling)continue;
      if(a.boss){
        if(this.rite||a.action?.kind==='ritual'||this.marks.some(m=>m.source===a&&!m.spent&&(m.kind==='reprisal'||m.kind==='judgment'||m.kind==='pyre')))continue;
        // The first beat denies the current lane. Surviving the return
        // cut on the other axis earns a guaranteed punish window.
        line.next=t+(this.difficulty==='challenge'?5.5:7.1);
      }else{
        if(a.action||a.z>40||s.down>0||s.stand>0)continue;
        line.next=t+5.8;
        s.calling=1;
        a.vx=a.vy=0;
      }
      this.launchOrder(a,line.kind);
    }
  }
  private resolveOrder(m:LifeMark){
    const p=this.arena.player,a=m.source,s=a.statuses;
    if(m.spent)return true;
    if(p.dead||s.bossCollapse>0||s.bossTransition>0||s.frozen>0||s.opening>0||
      (a.boss?!!this.rite||a.action?.kind==='ritual':s.calling!==1||a.stagger>0)){
      s.calling=0;return false;
    }
    if(!m.live)return true;
    m.spent=true;s.calling=0;
    const across=m.rx<m.ry;
    const missed=Math.abs(p.x-m.x)>m.rx||Math.abs(p.y-m.y)>m.ry||!across&&p.z>36;
    this.arena.emit('sound',{...foot(a),actorId:a.uid,kind:'rite-impact',amount:m.beat});
    const evaded=!missed&&p.invulnerable>0&&['dodge','mage_blink'].includes(p.action?.id??'');
    const read=missed||evaded;
    m.turned=read;
    if(!missed){
      const move=a.boss?'watch-judgment':'watch-volley';
      const hit=this.arena.hit(p,{attacker:a,move,amount:this.strength(a)*m.ratio,
        poise:10,dir:direction(p.x-a.x),element:m.element,heavy:true,parryable:!across,knock:148});
      if(hit&&!p.dead&&!(s.opening>0)){
        p.statuses.ashSeal=6;
        this.message(p,'ash-seal','封烬 6 秒 · 攻击无法回血');
      }
    }
    this.arena.emit('action',{actorId:a.uid,moveId:'watch-line',phase:read?'outstep':'strike',kind:m.kind,
      ...foot(a),targetX:m.x,targetY:m.y,data:{beat:m.beat??1}});
    if(a.boss&&!(s.opening>0)&&!p.dead&&!(p.statuses.stealth>0)){
      if(m.beat===1){
        const next=this.launchOrder(a,'judgment',true);
        next.cleanFirst=read;
      }else if(read&&m.cleanFirst){
        p.statuses.ashSeal=0;
        this.opening(a,'watch-line','两斩落空 · 反击',1.06);
      }
    }
    return true;
  }
  private hazard(m:LifeMark,t:number,dt:number){
    const p=this.arena.player,a=m.source,age=t-m.start;
    if(m.kind!=='cinder'&&!ready(a))return false;
    if(m.kind==='shell'&&!m.spent&&!a.statuses.shellCharge&&age<m.delay-1e-6)return false;
    if(age>=m.delay+m.hold){m.spent=true;return false;}
    m.progress=clamp(age/m.delay,0,1);m.live=age+1e-6>=m.delay;
    if(m.kind==='salvo'||m.kind==='pincer'||m.kind==='judgment')return this.resolveOrder(m);
    if(m.kind==='pyre'){
      if(p.dead||this.rite||a.action?.kind==='ritual'||a.statuses.bossTransition>0)return false;
      if(!m.live||m.spent)return true;
      m.spent=true;
      this.arena.emit('sound',{x:m.x,y:m.y,actorId:a.uid,moveId:'pyre',kind:'rite-impact',amount:1});
      if(inside(m,p)){
        if(p.z<=37&&this.arena.hit(p,{attacker:a,move:'pyre',amount:this.strength(a)*m.ratio,poise:14,
          dir:direction(p.x-a.x),element:'fire',heavy:true,parryable:false,knock:135})){
          p.statuses.ashSeal=6;this.message(p,'ash-seal','噬火 · 6 秒内无法吸血');
        }
      }else if(inside(m,a)){
        m.turned=true;p.statuses.ashSeal=0;
        if(!(a.statuses.opening>0))this.opening(a,'pyre','引火反噬 · 追击',.85);
        else this.message(p,'pyre','引火反噬 · 封烬解除');
        this.arena.hit(a,{attacker:p,move:'pyre-turn',amount:this.strength(a)*1.7,poise:38,dir:direction(a.x-p.x),
          element:'fire',secondary:true,piercesGuard:true});
      }else m.turned=true;
      return true;
    }
    if(m.kind==='order'){
      if(p.dead||a.statuses.opening>0||a.statuses.bossCollapse>0||a.statuses.frozen>0)return false;
      if(!m.live||m.spent)return true;
      m.spent=true;
      if(m.guest)this.arena.emit('sound',{x:m.x,y:m.y,actorId:a.uid,kind:'rite-impact',amount:1});
      if(!inside(m,p)||p.z>38){m.turned=true;return true;}
      this.arena.hit(p,{attacker:a,move:'field-order',amount:this.strength(a)*m.ratio,poise:7,dir:direction(p.x-a.x),
        element:m.element,parryable:m.element==='physical',heavy:true,knock:125});
      return true;
    }
    if(m.kind==='reprisal'){
      if(p.dead||a.phase!==1||a.statuses.bossCollapse>0||a.statuses.opening>0){m.spent=true;return false;}
      if(!m.live||m.spent)return true;
      m.spent=true;
      this.arena.emit('sound',{x:m.x,y:m.y,actorId:a.uid,moveId:'reprisal',kind:'rite-impact',amount:1});
      if(!inside(m,p)||p.z>37){
        m.turned=true;
        this.opening(a,'reprisal','反震落空 · 追击',.72);
      }else{
        this.arena.hit(p,{attacker:a,move:'field-reprisal',amount:this.strength(a)*m.ratio,poise:8,
          dir:direction(p.x-a.x),element:m.element,parryable:true,heavy:true,knock:175});
      }
      return true;
    }
    if(isRite(m.kind))return true;
    if(m.kind==='star'&&!m.live&&m.progress>.32&&p.action?.phase==='active'&&
      !['dodge','guard','drink','parry','jump'].includes(p.pose)&&p.z<66&&Math.abs(p.y-m.y)<44&&
      (m.x-p.x)*p.dir>=-16&&(m.x-p.x)*p.dir<128){
      m.turned=true;m.spent=true;m.start=t-m.delay;m.progress=1;m.live=true;
      this.message(p,'star-turn','引爆星核');
      for(const e of this.arena.enemies)if(ready(e)&&inside(m,e))this.arena.hit(e,{attacker:p,move:'star-turn',
        amount:this.strength(a)*2.8,poise:56,element:'fire',dir:direction(e.x-m.x),secondary:true,piercesGuard:true});
    }
    if(!m.live||m.spent||p.dead)return true;
    const strip=m.kind==='tide'||m.kind==='thorns'||m.kind==='frost';
    const overlap=strip?Math.abs(p.x-m.x)<=m.rx&&Math.abs(p.y-m.y)<=m.ry:inside(m,p);
    if(!overlap)return true;
    if(m.kind==='frost'&&p.z<6){
      const dx=(p.x-p.previous.x)/dt;
      this.ice=clamp(this.ice*.94+dx*.08,-176,176);
      if(!p.stagger&&!p.invulnerable)p.x=clamp(p.x+this.ice*dt*.5,38,this.arena.width-38);
      p.statuses.iceSlide=Math.abs(this.ice);return true;
    }
    if(p.z>37)return true;
    if(m.kind==='chain'&&p.pose==='dodge'&&p.invulnerable>0){m.spent=true;return true;}
    const repeating=strip&&!m.guest&&this.state;
    if(repeating&&t<repeating.hurtAt)return true;
    if(repeating)repeating.hurtAt=t+1.23;
    else m.spent=true;
    this.arena.hit(p,{attacker:a,move:'field-'+m.kind,amount:this.strength(a)*m.ratio,poise:5,
      dir:direction(p.x-m.x),element:m.element,parryable:false,heavy:m.kind==='shell'||m.kind==='cinder',
      slow:m.kind==='chain'?.7:undefined,knock:m.kind==='shock'?300:90});
    return true;
  }
  tick(dt:number,time:number){
    this.now=time;
    if(this.target&&time-this.target.at>4.24)this.target=undefined;
    if(this.ghost&&time-this.ghost.at>.68)this.ghost=undefined;
    if(this.dew.length)this.supply(this.arena.player);
    const elites=this.arena.enemies.filter(e=>elite(e)&&ready(e));
    if(elites.length||this.bonds.length)this.maintain(elites);
    for(const e of elites)this.tactics(e,time);
    const boss=!this.arena.player.dead?this.arena.enemies.find(a=>a.boss&&a.phase===2&&ready(a)&&!a.statuses.bossTransition):undefined;
    if(boss!==this.rite?.owner)this.endRite();
    if(boss)this.phase(boss,time,dt);else this.state=undefined;
    if(this.stake)this.trackFooting(time);
    if(this.callers.size)this.muster(time);
    if(this.arena.player.statuses.iceSlide)this.arena.player.statuses.iceSlide=0;
    // Hits may spawn a fresh death ring during iteration. Never drop that child.
    const old=this.marks;this.marks=[];
    for(const m of old)if(this.hazard(m,time,dt))this.marks.push(m);
    if(!this.arena.player.statuses.iceSlide)this.ice=0;
  }
}
