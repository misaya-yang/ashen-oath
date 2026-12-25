import {describe,expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {creditXP,currentLoadout,freshState} from '../../src/domain/progression';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent,type Difficulty} from '../../src/shared/types';

const dt=1/60,settle=.68,margin=1e-7;
const bossId='chief/chief',firstTwo=['rootwarden','bellsaint'] as const;
type EarlyBoss=typeof firstTwo[number];
const step=(v:number,m:number)=>Math.abs(v)>m?Math.sign(v):0;

function stockFight(id:EarlyBoss,difficulty:Difficulty,seed:number){
  const st=freshState('swordsman',difficulty);creditXP(st,id==='rootwarden'?100:1029);
  const game=new CombatSystem({player:currentLoadout(st),width:1420,difficulty,seed,spawn:{x:176,y:445},
    enemies:[{id:bossId,definition:content.bosses[id],x:925,y:448,pack:0,chief:true}]});
  let protectedTicks=0, leaked=0, wrap=0, phaseDone=false;
  const player=game.player,boss=game.enemies[0],events:CombatEvent[]=[],prefix:CombatEvent[]=[];
  let flip:CombatEvent|undefined,armorAtFlip=-1,firstWound:CombatEvent|undefined;
  for(let i=0;i<3600;i++){
    const target=game.enemies.find(e=>!e.dead&&e.statuses.anchor)||boss;
    const dx=target.x-player.x,dy=target.y-player.y,face=Math.sign(dx);
    const keys={...EMPTY_INPUT,x:step(dx,72)||(Math.abs(dx)>10&&player.dir!==face?face:0),y:step(dy,11),
      light:Math.abs(dx)<120&&Math.abs(dy)<30&&player.dir===face};
    // Explore has forgiving tells: deliberately let a real first attack land,
    // rather than forcing a damage event or mistaking an undamaged run for recovery.
    if(difficulty==='explore'&&!firstWound)keys.light=false;
    const before=game.snapshot.bossTransition,oldHp=boss.hp,heroHp=player.hp;game.update(dt,{...keys,lightPressed:keys.light&&i%12===0});
    if(before){protectedTicks++;if(boss.hp!==oldHp||player.hp!==heroHp)leaked++;if(!game.snapshot.bossTransition){wrap++;phaseDone=true;}}
    for(const e of game.drainEvents()){
      events.push(e);if(!flip)prefix.push(e);
      if(e.type==='hit'&&e.targetId==='player')firstWound??=e;
      if(e.type==='phase'&&e.actorId===bossId&&e.phase==='2'&&!flip){
        flip=e;armorAtFlip=boss.invulnerable;
        // The sole changed timer, restored here to create a paired counterfactual.
        // Full baseline orders and old browser bundles are measured separately.
        
      }
    }
    if(game.snapshot.complete||player.dead)break;
  }
  const t=flip?.time??Infinity;
  const directHit=(e:CombatEvent)=>e.type==='hit'&&e.actorId==='player'&&e.targetId===bossId;
  const atFlip=events.filter(e=>directHit(e)&&e.time>t+margin&&e.time<t+.44);
  const afterWound=events.find(e=>directHit(e)&&firstWound&&e.time>firstWound.time);
  const result={protectedTicks,leaked,wrap,phaseDone,t,armorAtFlip,phaseHP:atFlip.reduce((n,e)=>n+(e.amount??0),0),wound:firstWound,
    resumedAfterWound:afterWound&&firstWound?afterWound.time-firstWound.time:Infinity,prefix,
    firstWind:events.find(e=>e.type==='action'&&e.actorId===bossId&&e.phase==='windup'&&e.time>t)?.time,
    phases:events.filter(e=>e.type==='phase'&&e.phase==='2'&&e.actorId===bossId).length,
    kills:events.filter(e=>e.type==='kill'&&e.targetId===bossId).length,cleared:game.snapshot.complete,flasks:player.flasks};
  game.dispose();return result;
}

describe('前两王 M3 换相：旧档位的真实战斗持续性',()=>{
 it.each(firstTwo.flatMap(boss=>[18,23,37].map(seed=>[boss,seed] as const)))('%s 标准 %s：正常攻防跨过半血，90个实际输入帧无伤，解锁后能通关',(boss,seed)=>{
   const r=stockFight(boss,'standard',seed);expect(r).toMatchObject({phases:1,protectedTicks:90,leaked:0,wrap:1,phaseDone:true,kills:1,cleared:true,flasks:3});
   expect(r.wound?.amount).toBeGreaterThan(0);expect(r.resumedAfterWound).toBeLessThan(1.3);
 });
 it.each(firstTwo)('%s 探索：承伤后照常出刀；无自动药、无二次换相',boss=>{
   const r=stockFight(boss,'explore',19);expect(r).toMatchObject({phases:1,protectedTicks:90,leaked:0,wrap:1,kills:1,cleared:true,flasks:3});expect(r.wound?.amount).toBeGreaterThan(0);expect(r.resumedAfterWound).toBeLessThan(1.3);
 });
 it.each(firstTwo.flatMap(id=>['break','opening'].map(mode=>[id,mode] as const)))('%s 的 %s 与门限同拍：第一刀有效，后续输入不造成二次阶段或场内提前出招',(id,mode)=>{
   const g=new CombatSystem({player:currentLoadout(freshState('swordsman')),width:1420,seed:18,difficulty:'standard',spawn:{x:365,y:445},enemies:[{id:bossId,definition:content.bosses[id],x:425,y:445,pack:0,chief:true}]});
   try{
    const b=g.enemies[0];b.hp=b.maxHp*.5+15;if(mode==='break')b.poise=1;else b.statuses.opening=1.35;
    const log:CombatEvent[]=[];let frames=0,gateSeen=false;
    for(let n=0;n<180;n++){const before=g.snapshot.bossTransition,oldHp=b.hp;g.update(dt,{...EMPTY_INPUT,light:n%9===0,lightPressed:n%9===0});
      const ev=g.drainEvents();log.push(...ev);if(before){frames++;expect(b.hp).toBe(oldHp);expect(ev.some(e=>e.actorId===bossId&&e.type==='action'&&e.phase==='windup')).toBe(false);}
      if(g.snapshot.bossTransition)gateSeen=true;if(gateSeen&&!g.snapshot.bossTransition)break;
    }
    const hit=log.find(e=>e.type==='hit'&&e.targetId===bossId)!;
    expect(hit.data?.[mode==='break'?'impact':'opening']).toBe(mode==='break'?'break':true);
    expect(log.filter(e=>e.type==='phase'&&e.phase==='2'&&e.actorId===bossId)).toHaveLength(1);expect(frames).toBe(90);
   }finally{g.dispose();}
 });
});
