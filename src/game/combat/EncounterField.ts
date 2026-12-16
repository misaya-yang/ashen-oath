import type {ActorViewState as Actor,Element,EnemyAffix} from '../../shared/types';
import {direction,foot,pose,type Arena} from './model';
import {clamp} from './motions';

const terrain={
  rootwarden:'thorns',bellsaint:'resonance',tidalwidow:'tide',
  frostking:'frost',sunbeast:'star',ringless:'rift',
  'vault-castellan':'gate','vault-choirmaster':'bells','vault-beast':'quake',
} as const;
type Terrain=typeof terrain[keyof typeof terrain];
type Shape=Terrain|'chain'|'shock'|'shell'|'cinder';
type Point={x:number;y:number};
export interface FieldMark extends Point {
  kind:Shape; owner:string; rx:number; ry:number;
  /** Wind-up reaches one on the first harmful tick. */
  progress:number; live:boolean; element:Element; guest?:string; turned?:boolean;
}
interface LifeMark extends FieldMark {source:Actor; start:number; delay:number; hold:number; ratio:number; spent:boolean}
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
  gate:['physical',1.35],bells:['arcane',1.1],quake:['physical',1.08],
  thorns:['physical',.52],tide:['ice',.46],resonance:['arcane',.75],frost:['ice',.4],
  star:['fire',1.08],rift:['arcane',.78],chain:['physical',.87],shock:['physical',.45],
  shell:['physical',1.48],cinder:['fire',1.8],
};

/** All timers use the fixed combat clock. Actor references remain internal;
 * the scene only receives serialisable geometry and stable ids. */
export class EncounterField {
  private marks:LifeMark[]=[];
  private bonds:Bond[]=[];
  private dew:Dew[]=[];
  private target?:FieldSnapshot['target'];
  private ghost?:Ghost;
  private state?:{source:Actor;kind:Terrain;since:number;next:number;beat:number;hurtAt:number};
  private now=0;
  private ice=0;
  private rite?:{owner:Actor;beat:number;remaining:number;lamps:Actor[];avoided:number};

  constructor(private arena:Arena, private interrupt:(a:Actor)=>void,private strength:(a:Actor)=>number,
    private unravel:(a:Actor,text:string)=>void,private candle:(x:number,y:number)=>Actor){}
  reset(){
    this.endRite();this.marks=[];this.bonds=[];this.dew=[];this.state=undefined;
    this.ghost=undefined;this.target=undefined;this.ice=0;this.now=0;
  }
  admit(a:Actor){
    if(elite(a)&&!a.affixes&&a.enemyRole)a.affixes=pairs[a.enemyRole];
  }
  get pendingBlast(){return this.marks.some(m=>m.kind==='cinder'&&!m.spent);}
  get view():FieldSnapshot|undefined{
    if(!this.state&&!this.target&&!this.ghost&&!this.marks.length&&!this.dew.length&&!this.bonds.length)return;
    return {terrain:this.state?.kind,pendingBlast:this.pendingBlast,target:this.target,ghost:this.ghost,bonds:this.bonds,dew:this.dew,
      marks:this.marks.map(({kind,owner,x,y,rx,ry,progress,live,element,guest,turned})=>({kind,owner,x,y,rx,ry,progress,live,element,guest,turned}))};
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
  absorb(a:Actor,damage:number){
    if(a.boss){
      // Keep the original rim through a burst, but never resurrect a faded rim.
      const old=this.ghost,age=old?this.time-old.at:1;
      const retained=old?.uid===a.uid?Math.max(0,old.hp-a.hp)*clamp((.68-age)/.23,0,1):0;
      this.ghost={uid:a.uid,hp:a.hp+retained,at:this.time};
    }
    if(a.statuses.tethered)damage*=.6;
    if(a.statuses.aegis>0){
      // The base damage system guarantees one health point of chip damage.
      const take=Math.min(a.statuses.aegis,Math.max(0,damage-1));
      a.statuses.aegis-=take;a.statuses.aegisPool-=take;damage-=take;
      if(a.statuses.aegis<=0)this.message(a,'aegis-broken','壁垒破碎');
    }
    return damage;
  }
  struck(a:Actor,secondary:boolean){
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
    const followers=this.arena.enemies.filter(e=>ready(e)&&!e.statuses.temporary&&!e.statuses.anchor&&!e.boss&&!elite(e));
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
  private endRite(){
    const r=this.rite;if(!r)return;
    r.owner.statuses.channeling=0;
    for(const lamp of r.lamps)if(!lamp.dead){lamp.dead=true;lamp.hp=0;pose(lamp,'dead');}
    this.marks=this.marks.filter(m=>m.source!==r.owner);
    this.rite=undefined;
  }
  private vaultRite(boss:Actor,kind:'gate'|'bells'|'quake',t:number,dt:number){
    const state=this.state!,p=this.arena.player;
    if(!this.rite){
      if(t<state.next)return;
      this.interrupt(boss);boss.statuses.channeling=1;
      const lamps:Actor[]=[];
      if(kind==='bells'){
        const center=clamp(p.x,218,this.arena.width-218);
        for(const offset of [-150,0,150])lamps.push(this.candle(center+offset,clamp(p.y,372,524)));
      }
      this.rite={owner:boss,lamps,beat:0,remaining:0,avoided:0};
    }
    const r=this.rite;
    const finish=(success:boolean)=>{
      this.endRite();state.next=t+8;
      if(success)this.unravel(boss,'仪式瓦解！');
    };
    if(kind==='bells'&&r.lamps.every(l=>l.dead)){finish(true);return;}
    r.remaining-=dt;
    if(r.remaining>0)return;
    if(r.beat){
      const airborne=p.z>30||p.statuses.rebound>0;
      const caught=kind==='gate'&&(p.statuses.guard>0||boss.x<68||boss.x>this.arena.width-68);
      if(caught){finish(true);return;}
      if(kind==='quake'&&airborne)r.avoided++;
      else this.arena.hit(p,{attacker:boss,move:'vault-'+kind,amount:this.strength(boss)*attr[kind][1],
        poise:10,dir:direction(p.x-boss.x),element:attr[kind][0],heavy:true,parryable:false});
      if(r.beat===(kind==='gate'?1:3)){finish(kind==='quake'&&r.avoided===3);return;}
    }
    r.beat++;
    const delay=r.remaining=kind==='gate'?1.46:kind==='bells'?1.65:1.08;
    const cue=kind==='gate'?'铁门合围 · 合拢时招架':kind==='bells'?'三拍丧钟 · 击碎三盏灯':'坠棺地震 · 跳跃或受身';
    this.add(boss,kind,{x:p.x,y:p.y},175,88,delay,.01,cue+(kind==='gate'?'':'  '+r.beat+'/3'));
    this.arena.emit('action',{...foot(boss),actorId:boss.uid,moveId:'vault-'+kind,phase:'windup',kind:'ritual',duration:delay,text:cue});
    this.arena.emit('sound',{...foot(boss),kind:'rite-pulse',amount:r.beat});
  }
  private phase(boss:Actor,t:number,dt:number){
    const kind=terrain[boss.definitionId as keyof typeof terrain];if(!kind)return;
    if(this.state?.source!==boss)this.state={source:boss,kind,since:t,next:t,beat:0,hurtAt:0};
    const state=this.state,p=this.arena.player;
    if(boss.statuses.bossCollapse>0){
      this.endRite();state.next=Number.isFinite(state.next)?Math.max(state.next,t+.75):t+.75;state.since+=dt;
      this.marks=this.marks.filter(m=>m.source!==boss);return;
    }
    if(kind==='gate'||kind==='bells'||kind==='quake'){this.vaultRite(boss,kind,t,dt);return;}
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
  private hazard(m:LifeMark,t:number,dt:number){
    const p=this.arena.player,a=m.source,age=t-m.start;
    if(m.kind!=='cinder'&&!ready(a))return false;
    if(m.kind==='shell'&&!m.spent&&!a.statuses.shellCharge&&age<m.delay-1e-6)return false;
    if(age>=m.delay+m.hold)return false;
    m.progress=clamp(age/m.delay,0,1);m.live=age+1e-6>=m.delay;
    if(m.kind==='gate'||m.kind==='bells'||m.kind==='quake')return !m.live;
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
    const boss=this.arena.enemies.find(a=>a.boss&&a.phase===2&&ready(a)&&!a.statuses.bossTransition);
    if(boss!==this.rite?.owner)this.endRite();
    if(boss)this.phase(boss,time,dt);else this.state=undefined;
    if(this.arena.player.statuses.iceSlide)this.arena.player.statuses.iceSlide=0;
    // Hits may spawn a fresh death ring during iteration. Never drop that child.
    const old=this.marks;this.marks=[];
    for(const m of old)if(this.hazard(m,time,dt))this.marks.push(m);
    if(!this.arena.player.statuses.iceSlide)this.ice=0;
  }
}
