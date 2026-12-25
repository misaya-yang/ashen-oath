import {it,expect} from 'vitest';
import {crossings,type Crossing} from '../../src/data/crossings';
import {Campaign} from '../../src/domain/Campaign';
import {crossingChief} from '../../src/game/ai/crossingChief';
import {armyFrame,armyRig} from '../../src/game/animation/nightRig';
import visibility from '../../src/game/animation/visibility-data.json';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent,type Difficulty} from '../../src/shared/types';

function duel(route:Crossing,risk:boolean,level:Difficulty,range:number,seed=7){
  const c=Campaign.newGame('swordsman',level,null);
  c.state.level=route.level;
  const definition=crossingChief(route,{entryLevel:c.state.level,difficulty:level,events:{frontierRisk:risk}})!;
  return new CombatSystem({player:c.getLoadout(),difficulty:level,width:1580,
    spawn:{x:925-range,y:445},seed,enemies:[{
      id:'chief/chief',chief:true,x:925,y:445,pack:0,definition,authoredMoves:true,
    }]});
}

// Cross the real phase boundary, then react only to live warnings and audible
// cues. The threat must be avoidable without invincibility or special gear.
function read(route:Crossing,risk:boolean,level:Difficulty,range:number,respond:boolean){
  const sim=duel(route,risk,level,range),boss=sim.enemies[0],p=sim.player;
  try{
    sim.hit(boss,{attacker:p,move:'sword_heavy',dir:1,amount:boss.maxHp*2,poise:0,element:'sword'});
    expect(boss.dead).toBe(false);
    const events:CombatEvent[]=[];
    let locked=false,broken=false,escape=0;
    const jumped=new Set<number>();
    const steer=(n:number)=>Math.abs(n)<6?0:Math.sign(n);
    for(let tick=0;tick<620;tick++){
      const fields=sim.snapshot.zones.filter(z=>z.delay>0&&z.owner===boss.uid);
      const safe=fields.find(z=>z.safe),line=fields.find(z=>z.kind==='ritual-line');
      const input={...EMPTY_INPUT};
      if(respond){
        if(safe){input.x=steer(safe.x-p.x);input.y=steer(safe.y-p.y);}
        if(line&&line.delay<.26&&!jumped.has(line.id)){input.jump=true;jumped.add(line.id);}
        if(route.slug==='masque'&&(locked||risk&&fields.length)){
          if(!escape)escape=p.x<790?1:-1;
          input.x=escape;
        }
        if(route.slug==='sluice'&&boss.action?.kind==='ritual'){
          const dx=boss.x-p.x;
          input.x=broken?-Math.sign(dx):Math.abs(dx)>88?Math.sign(dx):0;
          input.lightPressed=!input.x&&tick%10===0;
        }
      }
      sim.update(1/60,input);
      const frame=sim.drainEvents();
      if(frame.some(e=>e.kind==='ritual-hint'&&e.text?.includes('已定影')))locked=true;
      if(frame.some(e=>e.kind==='ritual-hint'&&e.text?.includes('已裂模')))broken=true;
      events.push(...frame);
      if(boss.statuses.bossCollapse>0||frame.some(e=>e.actorId===boss.uid&&e.phase==='windup'&&e.kind!=='ritual'))break;
    }
    const start=events.find(e=>e.actorId===boss.uid&&e.kind==='ritual'&&e.phase==='windup');
    expect(events.some(e=>e.type==='phase'&&e.kind==='boss-transition')).toBe(true);
    expect(start).toBeDefined();
    const hits=events.filter(e=>e.type==='hit'&&e.moveId===start!.moveId&&e.targetId===p.uid);
    const wins=events.filter(e=>e.kind==='ritual-break');
    if(respond){
      expect(hits).toHaveLength(0);
      expect(wins).toHaveLength(1);
      expect(boss.statuses.bossCollapse).toBeGreaterThan(4);
      expect(sim.snapshot.zones.filter(z=>z.owner===boss.uid)).toHaveLength(0);
      return wins[0].time-start!.time;
    }
    expect(wins).toHaveLength(0);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].time-start!.time).toBeGreaterThanOrEqual(start!.duration!-1e-5);
    return 0;
  }finally{sim.dispose();}
}

it.each(crossings)('$name · 独立破局可实操，站桩会吃招，支线改变仪式',site=>{
  for(const risk of [false,true]){
    read(site,risk,'standard',258,false);
    read(site,risk,'challenge',494,true);
  }
  const road=read(site,false,'standard',258,true);
  const risk=read(site,true,'standard',258,true);
  if(['comb','keel','pendulum'].includes(site.slug))expect(road-risk).toBeGreaterThan(.85);
});

it.each(crossings)('$name · 两条路线在变相前就有不同出手，纯站桩能诱发反制',site=>{
  // Same doorway and seeds for both branches. Compare actual released attack
  // shapes and shots, not presentation or IDs from the definition.
  const collect=(risk:boolean)=>{
    const patterns=new Set<string>();
    let answer=false;
    for(const range of [123,340,740]){
      const sim=duel(site,risk,'standard',range,31),boss=sim.enemies[0];
      try{
        for(let n=0;n<1000&&!sim.player.dead;n++){
          sim.update(1/60,EMPTY_INPUT);
          for(const e of sim.drainEvents()){
            if(e.actorId!==boss.uid||e.phase!=='windup'||e.type!=='action')continue;
            if(e.moveId?.endsWith('-answer'))answer=true;
            patterns.add([e.kind,boss.action?.graphPose,e.duration].join('/'));
          }
        }
      }finally{sim.dispose();}
    }
    expect(answer).toBe(true);
    expect(patterns.size).toBeGreaterThan(2);
    return patterns;
  };
  expect(collect(false)).not.toEqual(collect(true));
});

it('轮廓、武器挂点和受击姿势实测互异，守将不会回退到职能小兵',()=>{
  const silhouettes=new Set<string>();
  for(const site of crossings){
    const sim=duel(site,false,'standard',373);
    try{
      const b=sim.enemies[0],rig=armyRig(b.definitionId,b.visualId)!;
      const cells=Buffer.from((visibility.sheets as Record<string,string>)[rig],'base64');
      const visible=new Set<string>(),tips=new Set<string>();
      const observe=()=>{
        const cel=armyFrame(b,rig,0);
        const source=cells.subarray(72*cel.frame,72*(cel.frame+1));
        expect(source.some(value=>value)).toBe(true);
        visible.add(source.toString('hex'));
        tips.add(cel.tip.join(','));
      };
      observe();silhouettes.add([...visible][0]);
      for(let n=0;n<360;n++){
        sim.update(1/60,EMPTY_INPUT);
        if(!b.action)continue;
        if(b.action.phase==='startup'&&b.action.startup-b.action.elapsed<.04)observe();
        if(b.action.phase==='active'){observe();break;}
      }
      expect(visible.size).toBe(3);
      expect(tips.size).toBeGreaterThan(1);
      sim.hit(b,{attacker:sim.player,dir:1,move:'sword_heavy',amount:12,poise:b.maxPoise*9,element:'sword'});
      observe();
      expect(visible.size).toBe(4);
    }finally{sim.dispose();}
  }
  expect(silhouettes.size).toBe(6);
});
