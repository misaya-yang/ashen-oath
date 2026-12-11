import {describe,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {delveDungeon,delveSpawns,readDelve} from '../../src/data/delves';
import {VAULT_BOSSES,vaultBoss,vaultEnemy} from '../../src/data/vaultEnemies';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {enemyGroundCue} from '../../src/game/vfx/enemyTellPresentation';
import {EMPTY_INPUT,type CombatEvent,type EnemyDefinition,type InputFrame} from '../../src/shared/types';

const tick=1/60;
const scale={hp:1,damage:1,speed:1};
const slash={light:true,lightPressed:true};
const slots={skill:4};

function encounter(foes:{definition:EnemyDefinition;x:number;y?:number}[], x=444, y=445, awakening=false,attack?:number){
  const campaign=Campaign.newGame('swordsman','standard',null);
  if(awakening)campaign.switchProfession('paladin');
  const player=campaign.getLoadout();
  player.stats.maxHp=2600;
  if(attack!==undefined)player.stats.attack=attack;
  return new CombatSystem({
    player,difficulty:'standard',seed:111,width:1574,spawn:{x,y},
    enemies:foes.map((e,i)=>({id:'dive/mob'+i,definition:e.definition,x:e.x,y:e.y??445,pack:0,authoredMoves:true})),
  });
}

function step(sim:CombatSystem,count:number,input:(i:number)=>Partial<InputFrame>=()=>({})):CombatEvent[]{
  const events:CombatEvent[]=[];
  for(let i=0;i<count;i++){
    sim.update(tick,{...EMPTY_INPUT,...input(i)});
    events.push(...sim.drainEvents());
  }
  return events;
}

function waitFor(sim:CombatSystem,predicate:()=>boolean,budget=240,input=(i:number):Partial<InputFrame>=>({})){
  for(let i=0;i<budget&&!predicate();i++)step(sim,1,()=>input(i));
  expect(predicate()).toBe(true);
}

describe('暮灯地窟分工敌人',()=>{
  it('升级中的旧远征沿用原敌人编号，新远征实装两种新敌人',()=>{
    const fromProfile=readDelve({mode:'dungeon',seed:3308167789,wave:1});
    const fresh=Campaign.newGame('swordsman','standard',null);
    expect(fresh.enterDelve('dungeon')).toBe(true);
    const next=fresh.state.run!.delve!;
    const roles=(run:typeof next)=>{
      const dungeon=delveDungeon(run,'sanctuary');
      return dungeon.rooms.flatMap(room=>delveSpawns(run,dungeon,room)).map(spawn=>[spawn.id,spawn.definition.id]);
    };
    expect(fromProfile).not.toBeNull();
    const before=roles(fromProfile!),after=roles(next);
    expect(before.map(([id])=>id)).toEqual(after.map(([id])=>id));
    expect(before.some(([,id])=>id==='vault-summoner'||id==='vault-bombardier')).toBe(false);
    expect(after.some(([,id])=>id==='vault-summoner')).toBe(true);
    expect(after.some(([,id])=>id==='vault-bombardier')).toBe(true);
  });

  it('盾卫正面格开首剑，转身慢一拍时背击完整落地',()=>{
    const definition=vaultEnemy('sentinel',scale);
    const front=encounter([{definition,x:526}]);
    const rear=encounter([{definition,x:526}],610);
    try{
      const guardHit=step(front,24,i=>i===0?slash:{}).find(e=>e.type==='hit'&&e.targetId==='dive/mob0');
      const rearHit=step(rear,24,i=>i===0?{x:-1}:i===1?{...slash,x:-1}:{}).find(e=>e.type==='hit'&&e.targetId==='dive/mob0');
      expect(guardHit).toMatchObject({data:{blocked:true,impact:'guard'}});
      expect(rearHit).toMatchObject({data:{blocked:false}});
      expect(rearHit!.amount!).toBeGreaterThan(guardHit!.amount!*4);
      expect(front.enemies[0].poise).toBeGreaterThan(16);
    }finally{front.dispose();rear.dispose();}
  });

  it('猎犬冲锋锁定直线，侧移闪空后1秒以上可反打',()=>{
    const sim=encounter([{definition:vaultEnemy('hound',scale),x:665}]);
    try{
      waitFor(sim,()=>sim.enemies[0].action?.phase==='startup');
      const committed=sim.enemies[0].target!;
      const events=step(sim,132,i=>i<32?{y:1}:{});
      const opening=events.find(e=>e.actorId==='dive/mob0'&&e.phase==='opening');
      expect(committed.y).toBeCloseTo(445,1);
      expect(events.some(e=>e.type==='hit'&&e.targetId==='player')).toBe(false);
      expect(opening?.duration).toBeCloseTo(1.13,2);
      expect(opening?.x).toBeCloseTo(committed.x,1);
    }finally{sim.dispose();}
  });

  it('弩手被同伴遮住时先换射位，随后沿新方向发射真正可躲的箭',()=>{
    const marksman=vaultEnemy('marksman',scale),blocker=vaultEnemy('sentinel',scale);
    const sim=encounter([{definition:marksman,x:740},{definition:{...blocker,speed:0,moves:[]},x:635}]);
    try{
      const early=step(sim,22);
      expect(early.some(e=>e.actorId==='dive/mob0'&&e.phase==='windup')).toBe(false);
      const follow=step(sim,330);
      const fired=follow.find(e=>e.actorId==='dive/mob0'&&e.type==='projectile');
      expect(fired).toBeDefined();
      expect(Math.abs(fired!.y!-445)).toBeGreaterThan(13);
    }finally{sim.dispose();}
  });

  it('招魂师确实生成可行动的援兵，局部上限为一且过期不发奖励',()=>{
    const sim=encounter([{definition:vaultEnemy('summoner',scale),x:765}]);
    try{
      let peak=0;
      const events=step(sim,1350,()=>{
        peak=Math.max(peak,sim.enemies.filter(e=>e.statuses.temporary&&!e.dead).length);
        return {};
      });
      const summons=events.filter(e=>e.kind==='summon'&&e.phase==='arrive');
      expect(summons.length).toBeGreaterThanOrEqual(2);
      expect(peak).toBe(1);
      expect(events.some(e=>e.actorId===summons[0].targetId&&e.phase==='windup')).toBe(true);
      expect(events.some(e=>e.type==='kill'&&summons.some(a=>a.targetId===e.targetId))).toBe(false);
      expect(summons[1].time-summons[0].time).toBeGreaterThanOrEqual(7.5);
    }finally{sim.dispose();}
  });

  it('爆瓮中心与地面危险区域固定，避让后仅自爆一次并能完成清房',()=>{
    const sim=encounter([{definition:vaultEnemy('bombardier',scale),x:539}]);
    try{
      waitFor(sim,()=>sim.enemies[0].action?.phase==='startup');
      const warning=sim.snapshot.zones.find(e=>e.detonation);
      expect(warning).toBeDefined();
      expect(enemyGroundCue(warning!,sim.enemies[0])).toBe('world');
      const events=step(sim,180,i=>i<45?{x:-1}:{});
      const blast=events.filter(e=>e.kind==='detonation'&&e.phase==='burst');
      expect(blast).toHaveLength(1);
      expect(blast[0]).toMatchObject({x:warning!.x,y:warning!.y,radius:warning!.radius});
      expect(events.filter(e=>e.type==='kill'&&e.targetId==='dive/mob0')).toHaveLength(1);
      expect(events.some(e=>e.targetId==='player'&&e.type==='hit')).toBe(false);
      expect(events.filter(e=>e.type==='clear')).toHaveLength(1);
    }finally{sim.dispose();}
  });
});

describe('暮灯地窟首领调度',()=>{
  for(const id of VAULT_BOSSES){
    it(id+' 会从超出招式范围处追近，受到觉醒压制后再次起手',()=>{
      const sim=encounter([{definition:vaultBoss(id,scale),x:1395}],165,445,true);
      try{
        const boss=sim.enemies[0];
        const initial=step(sim,780);
        const windups=initial.filter(e=>e.actorId===boss.uid&&e.phase==='windup');
        expect(windups.length).toBeGreaterThanOrEqual(3);
        expect(windups[0].x).toBeLessThan(820);
        let fired=false;
        const events=step(sim,1250,i=>{
          const dx=boss.x-sim.player.x,dy=boss.y-sim.player.y;
          if(!fired&&Math.abs(dx)<300&&!sim.player.action&&!sim.player.stagger&&!sim.player.statuses.down&&!sim.player.statuses.stand){fired=true;return slots;}
          if(Math.abs(dx)>255||Math.abs(dy)>22)return {x:Math.abs(dx)>255?Math.sign(dx):0,y:Math.abs(dy)>22?Math.sign(dy):0};
          return i<260&&i%25===0?slash:{};
        });
        const awakening=events.find(e=>e.kind==='awakening'&&e.phase==='formation');
        const dissolve=events.find(e=>e.kind==='awakening'&&e.phase==='dissolve');
        expect(awakening).toBeDefined();
        expect(dissolve).toBeDefined();
        expect(events.some(e=>e.type==='hit'&&e.actorId==='player'&&e.targetId===boss.uid)).toBe(true);
        expect(events.filter(e=>e.actorId===boss.uid&&e.phase==='windup'&&e.time>dissolve!.time).length).toBeGreaterThanOrEqual(2);
        expect(boss.dead).toBe(false);
      }finally{sim.dispose();}
    });
  }

  it('领唱转阶段时遣散已有援兵，转阶段结束后继续选招',()=>{
    const boss=vaultBoss('vault-choirmaster',scale);
    const reinforcement=boss.reinforcement!;
    boss.reinforcement={...reinforcement,definition:{...reinforcement.definition,hp:4800}};
    const sim=encounter([{definition:boss,x:760}],475,445,true,113);
    try{
      waitFor(sim,()=>sim.enemies.some(e=>e.statuses.temporary&&!e.dead),1450);
      const conjuredAt=sim.snapshot.time;
      const child=sim.enemies.find(e=>e.statuses.temporary&&!e.dead)!;
      const leader=sim.enemies[0];
      const events=step(sim,1500,i=>{
        const dx=leader.x-sim.player.x,dy=leader.y-sim.player.y;
        if(leader.phase===2)return {};
        const move={x:Math.abs(dx)>111?Math.sign(dx):0,y:Math.abs(dy)>16?Math.sign(dy):0};
        return i%23===0?{...move,...slots}:i%14===0?{...move,...slash}:move;
      });
      const transition=events.find(e=>e.type==='phase'&&e.actorId===leader.uid);
      expect(transition).toMatchObject({phase:'2',duration:1.5});
      expect(transition!.time-conjuredAt).toBeLessThan(7.5);
      expect(child.dead).toBe(true);
      expect(events.some(e=>e.type==='kill'&&e.targetId===child.uid)).toBe(false);
      const next=events.find(e=>e.actorId===leader.uid&&e.phase==='windup'&&e.time>transition!.time);
      expect(next!.time-transition!.time).toBeGreaterThanOrEqual(1.5-1e-6);
      expect(events.some(e=>e.actorId===leader.uid&&e.phase==='strike'&&e.time>next!.time)).toBe(true);
    }finally{sim.dispose();}
  });

  it('错误配置的循环招式会切回游走并最终恢复选招',()=>{
    const boss=vaultBoss('vault-castellan',scale),graph=boss.graph!;
    const move=graph.moves[0],beat=move.beats[0];
    boss.graph={...graph,moves:[{...move,cooldown:8,beats:[{...beat,next:[{to:beat.id}]}]}]};
    const sim=encounter([{definition:boss,x:582}]);
    try{
      const first=step(sim,410).filter(e=>e.actorId==='dive/mob0'&&e.phase==='windup');
      expect(first).toHaveLength(4);
      expect(sim.enemies[0].action).toBeNull();
      expect(step(sim,180).some(e=>e.actorId==='dive/mob0'&&e.phase==='windup')).toBe(true);
    }finally{sim.dispose();}
  });
});
