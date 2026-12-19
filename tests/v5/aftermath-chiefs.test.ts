import {expect,it} from 'vitest';
import {aftermathRoutes} from '../../src/data/aftermath';
import {Campaign} from '../../src/domain/Campaign';
import {aftermathChief} from '../../src/game/ai/aftermathChief';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent,type Difficulty,type InputFrame} from '../../src/shared/types';

function fight(key:string,difficulty:Difficulty,range:number,risk:boolean,level?:number){
  const site=aftermathRoutes.find(d=>d.id==='frontier_after_'+key)!;
  const c=Campaign.newGame('swordsman',difficulty,null);
  c.state.level=level??site.level;
  const definition=aftermathChief(site,{entryLevel:c.state.level,difficulty,events:{frontierRisk:risk}});
  const sim=new CombatSystem({player:c.getLoadout(),difficulty,width:site.rooms.find(r=>r.chief)!.width!,
    spawn:{x:925-range,y:445},seed:31,
    enemies:[{id:'chief/chief',chief:true,x:925,y:445,pack:0,definition,authoredMoves:true}]});
  const boss=sim.enemies[0],events:CombatEvent[]=[];
  const step=(input:Partial<InputFrame>={})=>{
    sim.update(1/60,{...EMPTY_INPUT,...input});
    const batch=sim.drainEvents();
    events.push(...batch);
    return batch;
  };
  return {sim,boss,events,step};
}

// Enter through the normal phase transition. Drive only with movement,
// jump and fresh light taps after seeing a real floor marker.
function rite(key:string,answer:boolean,difficulty:Difficulty='standard',range=249,risk=false){
  const {sim,boss,events,step}=fight(key,difficulty,range,risk);
  const p=sim.player,id='aftermath-'+key+'-rite';
  boss.hp=Math.floor(boss.maxHp*.48);
  let lit=false,locked=false,jumped=false;
  try{
    for(let tick=0;tick<460;tick++){
      const zones=sim.snapshot.zones.filter(z=>z.sourceMove===id&&z.delay>0);
      const mark=zones[0],safe=zones.find(z=>z.kind==='ritual-safe');
      const toward=(x:number)=>Math.abs(x-p.x)>5?Math.sign(x-p.x):0;
      const input={...EMPTY_INPUT};
      if(answer&&mark){
        if(key==='wick'&&!jumped&&mark.delay<.26)jumped=input.jump=true;
        if(key==='rope'||key==='ladle'){
          const target=key==='ladle'?boss:sim.enemies.find(a=>!a.dead&&a.statuses.anchor);
          if(target){
            const dx=target.x-p.x;
            input.x=Math.abs(dx)>78?toward(target.x):0;
            const dy=target.y-p.y;
            input.y=Math.abs(dy)>10?Math.sign(dy):0;
            input.lightPressed=!input.x&&!input.y&&tick%12===0;
          }
        }
        if(key==='raft'&&safe)input.x=toward(safe.x);
        if(key==='beacon')input.x=safe?toward(safe.x):lit?-1:0;
        if(key==='veil')input.x=locked?-1:toward(boss.x-56);
      }
      const batch=step(input);
      if(batch.some(e=>e.kind==='ritual-hint'&&e.text?.includes('已亮')))lit=true;
      if(batch.some(e=>e.kind==='ritual-hint'&&e.text?.includes('已定')))locked=true;
      if(boss.statuses.bossCollapse>0||batch.some(e=>e.actorId===boss.uid&&e.phase==='windup'&&e.moveId!==id))break;
    }
    const warning=events.find(e=>e.actorId===boss.uid&&e.moveId===id&&e.phase==='windup')!;
    const strikes=events.filter(e=>e.type==='hit'&&e.moveId===id&&e.targetId===p.uid);
    expect(events.some(e=>e.type==='phase'&&e.kind==='boss-transition')).toBe(true);
    expect(events.some(e=>e.moveId===id&&e.kind==='ritual-hint'&&e.text)).toBe(true);
    expect(warning).toBeDefined();
    const opening=events.filter(e=>e.type==='action'&&e.phase==='opening'&&e.kind==='ritual'&&e.moveId===id);
    if(answer){
      expect(opening).toHaveLength(1);
      expect(boss.statuses.bossCollapse).toBeGreaterThan(4);
      expect(sim.snapshot.zones.some(z=>z.sourceMove===id)).toBe(false);
      expect(strikes).toHaveLength(0);
      for(let i=0;i<15;i++)step();
      expect(boss.stagger).toBeGreaterThan(0);
      expect(boss.action).toBeNull();
    }else{
      expect(strikes.length).toBeGreaterThan(0);
      expect(strikes[0].time-warning.time).toBeGreaterThanOrEqual(warning.duration!-1e-6);
      expect(opening).toHaveLength(0);
      expect(boss.statuses.bossCollapse||0).toBe(0);
    }
    expect(sim.enemies.some(a=>a.statuses.anchor&&!a.dead)).toBe(false);
  }finally{sim.dispose();}
}

it('survives a 5250 HP boundary hit, banks a short execution and still attacks in phase two',()=>{
  const {sim,boss,events,step}=fight('rope','challenge',94,true,22);
  try{
    // At this real encounter size a naive ceil(5250 * .56) - 1 guard
    // leaves 2940 HP. The ratio then never crosses and all damage is lost.
    boss.maxHp=boss.hp=5250;
    sim.hit(boss,{attacker:sim.player,move:'sword_heavy',amount:6000,poise:900,dir:1,element:'sword'});
    expect(boss.hp).toBeGreaterThan(0);
    for(let i=0;i<130&&!events.some(e=>e.kind==='ritual-hint');i++)step();
    expect(boss.phase).toBe(2);
    const phase=events.find(e=>e.kind==='boss-transition')!;
    const tell=events.find(e=>e.kind==='ritual-hint')!;
    expect(tell.time-phase.time).toBeGreaterThan(phase.duration!+.3);
    expect(tell.time-phase.time).toBeLessThan(phase.duration!+.85);
    expect(boss.invulnerable).toBe(0);
    expect(sim.hit(boss,{attacker:sim.player,move:'sword_heavy',amount:6000,poise:90,dir:1,element:'sword'})).toBe(true);
    expect(boss.dead).toBe(true);
    step();
    expect(sim.enemies.some(e=>e.statuses.anchor&&!e.dead)).toBe(false);
  }finally{sim.dispose();}
});

for(const key of ['wick','rope','raft','beacon','ladle','veil']){
  it(key+' crosses the actual health gate at every entry level and difficulty',()=>{
    for(const difficulty of ['standard','challenge','explore'] as const)for(let level=1;level<=30;level++){
      const {sim,boss,step}=fight(key,difficulty,85,false,level);
      try{
        sim.hit(boss,{attacker:sim.player,move:'sword_heavy',amount:20000,poise:10,dir:1,element:'sword',piercesGuard:true});
        for(let i=0;i<36&&boss.phase===1;i++)step();
        expect(boss.phase,difficulty+' level '+level).toBe(2);
        expect(boss.dead).toBe(false);
      }finally{sim.dispose();}
    }
  });
  it(key+' punishes a stationary fighter only after the tell',()=>rite(key,false));
  it(key+' rewards its own counter with a genuine stagger at both long and reverse approaches',()=>{
    rite(key,true,'standard',-310);
    rite(key,true,'challenge',740,true);
  });
  it(key+' summons a temporary reinforcement only when the dangerous route was taken',()=>{
    for(const risk of [true,false]){
      const {sim,events,step}=fight(key,'standard',327,risk);
      try{
        let peak=0;
        for(let frame=0;frame<1050&&!sim.player.dead;frame++){
          step();
          peak=Math.max(peak,sim.enemies.filter(a=>!a.dead&&a.statuses.temporary&&!a.statuses.anchor).length);
        }
        expect(peak).toBe(risk?1:0);
        const attacks=events.filter(e=>e.actorId==='chief/chief'&&e.phase==='strike'&&e.kind!=='summon');
        expect(attacks.length).toBeGreaterThanOrEqual(5);
        expect(new Set(attacks.map(e=>e.kind)).size).toBeGreaterThan(1);
      }finally{sim.dispose();}
    }
  });
}
