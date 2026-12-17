import {describe,expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {PROFESSIONS,professionLoadout,type ProfessionId} from '../../src/data/professions';
import {Campaign} from '../../src/domain/Campaign';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import type {CombatEvent} from '../../src/shared/types';

function session(profession:ProfessionId,foeX=370,attack=120,foeType='ashbone'){
  const campaign=Campaign.create(profession==='elementalist'?'mage':'swordsman','standard',null);
  const player=professionLoadout(campaign.getLoadout(),profession);player.stats.attack=attack;
  const sim=new CombatSystem({player,width:1500,difficulty:'standard',spawn:{x:275,y:447},
    enemies:[{id:'target',definition:{...content.enemies[foeType],hp:12000,poise:12000,speed:0,moves:[]},x:foeX,y:447,pack:0}]});
  let clock=0;
  const window=new EventTarget() as Window;
  Object.defineProperty(window,'performance',{value:{now:()=>clock}});
  const input=new InputController(window),events:CombatEvent[]=[];
  function step(frames=1){
    for(let i=0;i<frames;i++){
      clock+=1000/60;
      sim.update(1/60,input.sample());
      events.push(...sim.drainEvents());
    }
  }
  function tap(code:string){input.setKey(code,true);step();input.setKey(code,false);step();}
  return {campaign,sim,input,events,step,tap,dispose:()=>{input.dispose();sim.dispose();}};
}

describe('profession combat',()=>{
  it.each([['paladin',6],['assassin',5],['guardian',4],['priest',4],['elementalist',4]] as const)(
    '%s attacks through its own chain and loops to the opener', (profession,length)=>{
      const run=session(profession,profession==='priest'?343:370);
      try{
        for(let i=0;i<=length;i++){run.tap('KeyJ');run.step(21);}
        const starts=run.events.filter(e=>e.actorId==='player'&&e.phase==='start').map(e=>e.moveId);
        expect(starts).toEqual(Array.from({length:length+1},(_,i)=>profession+'_normal_'+(i%length+1)));
        expect(run.events.some(e=>e.type==='hit'&&e.moveId===profession+'_normal_1')).toBe(true);
      }finally{run.dispose();}
    });

  it('deals 10% extra damage on a valid keyboard command and ignores held movement as a command',()=>{
    const hotbar=session('paladin'),manual=session('paladin'),held=session('paladin');
    try{
      hotbar.tap('KeyU');hotbar.step(35);
      manual.tap('KeyW');manual.tap('KeyW');manual.tap('KeyJ');manual.step(35);
      const hurt=(run:ReturnType<typeof session>)=>run.events.find(e=>e.type==='hit'&&e.moveId==='paladin_rise')?.amount??0;
      expect(hurt(hotbar)).toBeGreaterThan(150);
      expect(Math.abs(hurt(manual)-1.1*hurt(hotbar))).toBeLessThanOrEqual(1);
      expect(manual.events.some(e=>e.kind==='manual-command'&&e.moveId==='paladin_rise')).toBe(true);
      held.input.setKey('KeyW',true);held.step(12);held.tap('KeyJ');held.step(12);
      expect(held.events.find(e=>e.phase==='start'&&e.actorId==='player')?.moveId).toBe('paladin_normal_1');
    }finally{hotbar.dispose();manual.dispose();held.dispose();}
  });

  it('launches a shield from the sixth command and damages on both legs after the casting pose ends',()=>{
    const run=session('guardian',565);
    try{
      run.tap('KeyD');run.tap('KeyS');run.tap('KeyJ');run.step(90);
      const first=run.events.find(e=>e.type==='projectile'&&e.kind==='shield'&&e.phase==='release');
      const turn=run.events.find(e=>e.type==='projectile'&&e.kind==='shield'&&e.phase==='return');
      const hits=run.events.filter(e=>e.type==='hit'&&e.moveId==='guardian_boomerang');
      expect(first?.moveId).toBe('guardian_boomerang');
      expect(turn?.id).toBeGreaterThan(first?.id??0);
      expect(hits).toHaveLength(2);
      expect(hits[0].id).toBeLessThan(turn!.id);expect(hits[1].id).toBeGreaterThan(turn!.id);
      expect(run.sim.snapshot.player.action).toBeNull();
    }finally{run.dispose();}
  });

  it('grants Assassin stealth on dodge and spends it on the first landed attack',()=>{
    const run=session('assassin',500);
    try{
      run.tap('ShiftLeft');run.step(19);
      expect(run.sim.snapshot.player.statuses.stealth).toBeGreaterThan(0);
      run.tap('KeyJ');run.step(15);
      expect(run.events.some(e=>e.type==='hit'&&e.moveId?.startsWith('assassin_normal'))).toBe(true);
      expect(run.sim.snapshot.player.statuses.stealth).toBe(0);
    }finally{run.dispose();}
  });

  it('mixes fire and frost on an actual target to fire a steam reaction',()=>{
    const run=session('elementalist',450);
    try{
      run.tap('KeyJ');run.step(20);
      run.tap('KeyJ');run.step(34);
      expect(run.events.some(e=>e.type==='hit'&&e.moveId==='elementalist_normal_1'&&e.element==='fire')).toBe(true);
      expect(run.events.some(e=>e.type==='zone'&&e.kind==='steam'&&e.targetId==='target')).toBe(true);
    }finally{run.dispose();}
  });

  it('switches profession across base classes without stale casts and restores the former profession bar',()=>{
    const run=session('guardian',565);
    try{
      const {campaign,sim,tap,step,events}=run;
      const unsubscribe=campaign.subscribe(()=>sim.applyLoadout(campaign.getLoadout()));
      try{
        expect(campaign.switchProfession('guardian')).toBe(true);
        expect(campaign.bindProfessionSkill('guardian_boomerang',0)).toBe(true);
        tap('KeyU');step(8);
        expect(sim.player.action?.phase).toBe('startup');
        expect(sim.snapshot.projectiles).toHaveLength(0);
        step();
        expect(sim.snapshot.projectiles[0]?.kind).toBe('shield');
        expect(campaign.switchProfession('elementalist')).toBe(true);
        expect(sim.snapshot.player).toMatchObject({classId:'mage',profession:'elementalist',action:null});
        expect(sim.snapshot.player.mana).toBeGreaterThan(0);
        expect(sim.snapshot.projectiles).toHaveLength(0);
        tap('KeyU');step(15);
        expect(events.some(e=>e.type==='projectile'&&e.moveId==='elementalist_orb')).toBe(true);
        expect(campaign.switchProfession('guardian')).toBe(true);
        step(460);tap('KeyU');step(8);
        expect(sim.snapshot.projectiles).toHaveLength(0);
        step();
        expect(events.filter(e=>e.type==='projectile'&&e.moveId==='guardian_boomerang'&&e.phase==='release')).toHaveLength(2);
      }finally{unsubscribe();}
    }finally{run.dispose();}
  });

  it('prefers the Blood Moon finisher over a learned manual awakening and consumes it once',()=>{
    const run=session('paladin',420);
    try{
      const {sim,tap,step,events}=run;
      sim.restore({...sim.checkpoint(),bloodMoon:{remaining:10,cooldown:36,finisherUsed:false}});
      tap('KeyW');tap('KeyS');tap('KeyJ');step(22);
      const cast=events.find(e=>e.kind==='blood-moon'&&e.phase==='finisher');
      expect(cast?.data?.manualCommand).toBe(true);
      expect(events.some(e=>e.moveId==='paladin_awakening')).toBe(false);
      expect(sim.snapshot.bloodMoon?.finisherReady).toBe(false);
      tap('KeyW');tap('KeyS');tap('KeyJ');step(22);
      expect(events.filter(e=>e.kind==='blood-moon'&&e.phase==='finisher')).toHaveLength(1);
      expect(events.some(e=>e.moveId==='paladin_awakening'&&e.phase==='formation')).toBe(true);
    }finally{run.dispose();}
  });

  it('casts every active profession skill through keyboard input, including the three not on the hotbar',()=>{
    const inputs=[['KeyW','KeyW'],['KeyD','KeyD'],['KeyS','KeyD'],['KeyS','KeyS'],['KeyA','KeyA'],['KeyD','KeyS'],['KeyA','KeyW'],['KeyW','KeyS']];
    for(const id of Object.keys(PROFESSIONS) as ProfessionId[]){
      for(const [i,command] of inputs.entries()){
        const run=session(id);
        try{
          for(const code of command)run.tap(code);
          run.tap('KeyJ');run.step(i===7?100:18);
          const moveId=PROFESSIONS[id].skills[i].id;
          expect(run.events.find(e=>e.actorId==='player'&&e.phase==='start')?.moveId).toBe(moveId);
          if(i===7)expect(run.events.filter(e=>e.actorId==='player'&&e.moveId===moveId&&e.kind==='awakening').map(e=>e.phase))
            .toEqual(['formation','volley','volley','volley','volley','finisher','dissolve']);
          else expect(run.events.some(e=>e.type==='action'&&e.actorId==='player'&&e.moveId===moveId&&e.phase==='strike')).toBe(true);
        }finally{run.dispose();}
      }
    }
  });
});

describe('profession specialties',()=>{
  it('lets the Assassin stay hidden after landing two distinct attacks',()=>{
    const run=session('assassin',500);
    try{
      run.tap('KeyI');run.step(15);
      const {player}=run.sim.snapshot;
      expect(run.events.some(e=>e.type==='hit'&&e.moveId==='assassin_backstab')).toBe(true);
      expect(player.statuses.stealth).toBeGreaterThan(1.8);
      run.tap('KeyJ');run.step(19);
      expect(run.events.some(e=>e.type==='hit'&&e.moveId?.startsWith('assassin_normal'))).toBe(true);
      expect(player.statuses.stealth).toBeGreaterThan(1);
    }finally{run.dispose();}
  });

  it('lets the echo leave its release point to pursue and hit an enemy while the Assassin retreats',()=>{
    const run=session('assassin',593);
    try{
      run.tap('KeyP');run.step(16);
      const first=run.sim.snapshot.zones.find(z=>z.kind==='echo');
      expect(first).toBeDefined();
      const x=first!.x;
      run.input.setKey('KeyA',true);run.step(54);run.input.setKey('KeyA',false);
      const echo=run.sim.snapshot.zones.find(z=>z.kind==='echo');
      expect(echo).toBeDefined();
      expect(Math.abs(echo!.x-x)).toBeGreaterThan(10);
      expect(run.events.some(e=>e.moveId==='assassin_decoy'&&e.kind==='shadow-echo'&&e.targetId==='target')).toBe(true);
    }finally{run.dispose();}
  });

  it.each([1,-1] as const)('uses the painted staff tip to pitch a high Elementalist bolt into a close low target (%s)',facing=>{
    const run=session('elementalist',275+facing*70,120,'thornhound');
    try{
      if(facing<0)run.tap('KeyA');
      for(let i=0;i<3;i++){run.tap('KeyJ');run.step(20);}
      const {events}=run,move='elementalist_normal_3';
      const release=events.find(e=>e.type==='projectile'&&e.phase==='release'&&e.moveId===move);
      const impact=events.find(e=>e.type==='hit'&&e.moveId===move&&e.targetId==='target');
      expect(release).toMatchObject({dir:facing,z:expect.any(Number)});
      expect(release!.z).toBeGreaterThan(107);
      expect(impact!.z).toBeLessThan(release!.z!);
      expect(impact!.amount).toBeGreaterThan(80);
    }finally{run.dispose();}
  });

  it('threads a released high shield outside the gauntlet into a low enemy on the front lane',()=>{
    const run=session('guardian',360,120,'thornhound');
    try{
      run.tap('KeyD');run.tap('KeyS');run.tap('KeyJ');run.step(70);
      const release=run.events.find(e=>e.type==='projectile'&&e.moveId==='guardian_boomerang'&&e.phase==='release');
      const hit=run.events.find(e=>e.type==='hit'&&e.moveId==='guardian_boomerang'&&e.targetId==='target');
      expect(release!.z).toBeGreaterThan(104);
      expect(hit!.z).toBeLessThan(release!.z!);
    }finally{run.dispose();}
  });

  it('takes the Guardian shield off hand for real and restores it at the end of the returning shot',()=>{
    const run=session('guardian',565);
    try{
      run.tap('KeyD');run.tap('KeyS');run.tap('KeyJ');run.step(12);
      const {player}=run.sim.snapshot;
      expect(player.statuses.shieldAway).toBe(1);
      expect(run.sim.snapshot.projectiles.some(b=>b.kind==='shield')).toBe(true);
      run.step(90);
      expect(player.statuses.shieldAway).toBe(0);
      expect(run.sim.snapshot.projectiles.some(b=>b.kind==='shield')).toBe(false);
    }finally{run.dispose();}
  });

  it('charges real Priest health for frenzy and makes the player take a stronger hit during it',()=>{
    const rage=session('priest'),plain=session('priest');
    try{
      const p=rage.sim.player,full=p.hp;
      rage.tap('KeyD');rage.tap('KeyS');rage.tap('KeyJ');rage.step(14);
      expect(p.hp).toBe(full-Math.ceil(full*.14));
      expect(p.statuses.professionFury).toBeGreaterThan(4.8);
      function strike(run:ReturnType<typeof session>){
        const {sim}=run,before=sim.player.hp;
        sim.hit(sim.player,{attacker:sim.enemies[0],move:'enemy-contact',amount:80,poise:12,dir:-1,element:'physical'});
        return before-sim.player.hp;
      }
      expect(strike(rage)).toBeGreaterThan(strike(plain)*1.24);
    }finally{rage.dispose();plain.dispose();}
  });

  it('requires a grounded target for the Priest fissure and hits it beyond the immediate hammer swing',()=>{
    const run=session('priest',455);
    try{
      run.tap('KeyU');run.step(25);
      expect(run.events.some(e=>e.type==='zone'&&e.moveId==='priest_quake'&&e.kind==='rupture'&&Number(e.x)>run.sim.player.x+100)).toBe(true);
      expect(run.events.some(e=>e.type==='hit'&&e.moveId==='priest_quake'&&e.amount!>150)).toBe(true);
    }finally{run.dispose();}
  });

  it.each([['paladin','verdict'],['assassin','ambush'],['guardian','bulwark'],['priest','quake'],['elementalist','convergence']] as const)(
    '%s awakening lands an authored tactical pattern with a different presentation receipt',(job,kind)=>{
      const run=session(job,495);
      try{
        run.tap('KeyG');run.step(100);
        const strikes=run.events.filter(e=>e.kind==='awakening'&&e.data?.choreography===kind);
        expect(strikes.map(e=>e.phase)).toEqual(['volley','volley','volley','volley','finisher']);
        expect(new Set(strikes.map(e=>e.x)).size).toBe(kind==='convergence'?1:5);
        expect(run.events.some(e=>e.type==='hit'&&e.moveId==='ultimate_final'&&e.targetId==='target')).toBe(true);
        if(job==='guardian')expect(run.sim.player.statuses.ward).toBeGreaterThan(0);
        if(job==='elementalist')expect(run.events.some(e=>e.kind==='steam'||e.kind==='shatter')).toBe(true);
      }finally{run.dispose();}
    });
});
