import {describe,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {
  acceptEndlessAscension,
  BOON_ARCHETYPE_LABELS,
  BOON_PAIRS,
  BOON_RULES,
  boonOffers,
  boonTier,
  chosenBoons,
  draftedBoons,
  endlessAscensionOffers,
  isEndlessAscensionWave,
  partnerOf,
  VAULT_BOONS,
  type BoonArchetype,
  type VaultBoon,
} from '../../src/data/vaultBoons';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {Effects} from '../../src/game/combat/Effects';
import {VaultBoons} from '../../src/game/combat/VaultBoons';
import {actorBase,type Arena,type Hit} from '../../src/game/combat/model';
import {wardLimit} from '../../src/game/combat/wardDiscipline';
import {InputController} from '../../src/game/combat/bindings';
import type {SaveStorage} from '../../src/save/storage';
import type {CombatEvent,Element} from '../../src/shared/types';
import {realDoorReceipt} from '../v6/support/door-receipt';

function memoryStore():SaveStorage{
  const data=new Map<string,string>();
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
}

function clearAndAdvanceEndless(c:Campaign,targetWave:number){
  while(c.state.run!.delve!.wave<targetWave){
    const spawns=c.spawns();
    if(spawns.length)c.recordKills(spawns.map(s=>({uid:s.id,definitionId:s.definition.id})));
    const offers=boonOffers(c.state.run!);
    if(offers.length)expect(c.chooseBoon(offers[0])).toBe(true);
    const next=c.state.run!.delve!.wave+1;
    expect(c.enterRoom('wave-'+next,realDoorReceipt(c))).toBe(true);
  }
  const bossWaveSpawns=c.spawns();
  if(bossWaveSpawns.length)c.recordKills(bossWaveSpawns.map(s=>({uid:s.id,definitionId:s.definition.id})));
}

function makeHarness(chosen:VaultBoon[],tiers:Partial<Record<VaultBoon,number>>={}){
  const c=Campaign.newGame('swordsman','standard',null);
  c.switchProfession('assassin');
  const book=c.getLoadout();
  const player=actorBase('player',400,445);
  player.team='player';
  player.maxHp=1000;player.hp=1000;
  player.maxStamina=100;player.stamina=60;
  player.maxMana=100;player.mana=60;
  const enemy=actorBase('enemy0',500,445);
  enemy.maxHp=5000;enemy.hp=5000;enemy.maxPoise=500;enemy.poise=500;
  const events:CombatEvent[]=[];
  const hits:Array<{target:string;hit:Hit}>=[];
  const reactions:Array<{target:string;element:Element;trigger:string}>=[];
  let serial=0;
  const arena:Arena & {combo:number;addCombo(n:number):void}={
    player,
    enemies:[enemy],
    width:1400,
    combo:0,
    addCombo(n:number){this.combo+=n;},
    hit(target,hit){
      hits.push({target:target.uid,hit});
      target.hp=Math.max(0,target.hp-Math.round(hit.amount));
      target.poise=Math.max(0,target.poise-hit.poise);
      if(hit.launch)target.vz=Math.max(target.vz,hit.launch);
      hit.onHit?.(target,{x:target.x,y:target.y,z:target.z+44});
      return true;
    },
    elementalReaction(target,element,trigger){
      reactions.push({target:target.uid,element,trigger});
    },
    emit(type,data){
      events.push({type,id:++serial,time:0,...data});
    },
  };
  const fx=new Effects(arena);
  const boons=new VaultBoons(chosen,tiers);
  return {arena,fx,boons,book,player,enemy,events,hits,reactions};
}

describe('V7-M4: 3-Archetype 18 Vault Boons & Endless Every-5-Wave Ascension',()=>{
  it('tags all 18 boons with exact 6/6/6 3-archetype distribution and preserves pairs & draft rules',()=>{
    const ids=Object.keys(VAULT_BOONS) as VaultBoon[];
    expect(ids).toHaveLength(18);
    expect(BOON_PAIRS).toHaveLength(9);
    expect(BOON_RULES.rooms).toEqual([1,3,5]);

    const counts:Record<BoonArchetype,number>={skill_mod:0,rule_flip:0,resonance:0};
    for(const id of ids){
      const boon=VAULT_BOONS[id];
      expect(Object.hasOwn(BOON_ARCHETYPE_LABELS,boon.archetype)).toBe(true);
      expect(boon.archetypeLabel).toBe(BOON_ARCHETYPE_LABELS[boon.archetype]);
      counts[boon.archetype]++;
    }
    expect(counts).toEqual({skill_mod:6,rule_flip:6,resonance:6});
  });

  it('offers Endless every-5-wave ascension at waves 10/15/20 with lossless run.events save/reload idempotency',()=>{
    const store=memoryStore();
    let c=Campaign.newGame('swordsman','explore',store);
    expect(isEndlessAscensionWave(c.state.run)).toBe(false);
    expect(c.enterDelve('dungeon')).toBe(true);
    expect(isEndlessAscensionWave(c.state.run)).toBe(false);
    expect(endlessAscensionOffers(c.state.run!)).toEqual([]);

    c=Campaign.newGame('swordsman','explore',store);
    expect(c.enterDelve('endless')).toBe(true);
    expect(isEndlessAscensionWave(c.state.run)).toBe(false);

    // Advance to cleared wave 10
    clearAndAdvanceEndless(c,10);
    expect(isEndlessAscensionWave(c.state.run)).toBe(true);
    const wave10Offers=endlessAscensionOffers(c.state.run!);
    expect(wave10Offers).toHaveLength(3);
    expect(wave10Offers.map(o=>o.kind)).toEqual(['upgrade','swap','purify']);
    // Deterministic across repeated reads
    expect(endlessAscensionOffers(c.state.run!)).toEqual(wave10Offers);

    const upgrade10=wave10Offers[0];
    expect(upgrade10.targetBoon).toBeDefined();
    const target10=upgrade10.targetBoon!;
    expect(boonTier(c.state.run,target10)).toBe(1);
    expect(acceptEndlessAscension(c.state.run!,upgrade10.id)).toBe(true);
    expect(c.state.run!.events['vault.ascend.10.'+upgrade10.id]).toBe(true);
    expect(boonTier(c.state.run,target10)).toBe(2);
    // Idempotent: cannot accept again on wave 10
    expect(endlessAscensionOffers(c.state.run!)).toEqual([]);
    expect(acceptEndlessAscension(c.state.run!,wave10Offers[2].id)).toBe(false);

    // Save & reload persistence via run.events (zero new schema needed)
    expect(c.save()).toBe(true);
    c=Campaign.load(store)!;
    expect(boonTier(c.state.run,target10)).toBe(2);
    expect(endlessAscensionOffers(c.state.run!)).toEqual([]);
    expect(c.state.run!.events['vault.ascend.10.'+upgrade10.id]).toBe(true);

    // Wave 11..14 are not ascension waves
    expect(c.enterRoom('wave-11',realDoorReceipt(c))).toBe(true);
    expect(isEndlessAscensionWave(c.state.run)).toBe(false);
    expect(endlessAscensionOffers(c.state.run!)).toEqual([]);

    // Wave 15: pick swap option & verify draftedBoons updates and survives save/reload
    clearAndAdvanceEndless(c,15);
    expect(isEndlessAscensionWave(c.state.run)).toBe(true);
    const wave15Offers=endlessAscensionOffers(c.state.run!);
    expect(wave15Offers).toHaveLength(3);
    const swap15=wave15Offers[1];
    expect(swap15.kind).toBe('swap');
    expect(swap15.targetBoon).toBeDefined();
    expect(swap15.newBoon).toBeDefined();
    const beforeSwap=draftedBoons(c.state.run);
    expect(beforeSwap).toContain(swap15.targetBoon);
    expect(acceptEndlessAscension(c.state.run!,swap15.id)).toBe(true);
    expect(c.save()).toBe(true);
    c=Campaign.load(store)!;
    const afterSwap=draftedBoons(c.state.run);
    expect(afterSwap).not.toContain(swap15.targetBoon);
    expect(afterSwap).toContain(swap15.newBoon);
    expect(chosenBoons(c.state.run)).toContain(swap15.newBoon);
    // If unpaired boons existed, swap should have paired with a partner
    expect(afterSwap.some(b=>afterSwap.includes(partnerOf(b)))).toBe(true);

    // Wave 20: purify option persists and closes wave 20 altar
    clearAndAdvanceEndless(c,20);
    expect(isEndlessAscensionWave(c.state.run)).toBe(true);
    const wave20Offers=endlessAscensionOffers(c.state.run!);
    expect(wave20Offers).toHaveLength(3);
    const purify20=wave20Offers[2];
    expect(purify20.kind).toBe('purify');
    expect(acceptEndlessAscension(c.state.run!,purify20.id)).toBe(true);
    expect(c.save()).toBe(true);
    c=Campaign.load(store)!;
    expect(c.state.run!.events['vault.ascend.20.'+purify20.id]).toBe(true);
    expect(endlessAscensionOffers(c.state.run!)).toEqual([]);

    // Cumulative multi-wave upgrades scale boonTier cleanly (Lv.1 -> Lv.2 -> Lv.3)
    const remainingOwned=draftedBoons(c.state.run)[0];
    const beforeTier=boonTier(c.state.run,remainingOwned);
    c.state.run!.events['vault.ascend.25.upgrade-'+remainingOwned]=true;
    c.state.run!.events['vault.ascend.30.upgrade-'+remainingOwned]=true;
    expect(boonTier(c.state.run,remainingOwned)).toBe(beforeTier+2);
  });

  it('scales boon damage and poise potency by boonTier and feeds elemental reactions via resonance boons & pairs',()=>{
    const h1=makeHarness(['cinder'],{cinder:1});
    const h3=makeHarness(['cinder'],{cinder:3});
    const killEvent:CombatEvent={type:'kill',id:1,time:0,actorId:'player',targetId:'enemy0',x:500,y:445,dir:1};
    h1.boons.resolve(h1.arena,h1.fx,h1.book,[killEvent],0);
    h3.boons.resolve(h3.arena,h3.fx,h3.book,[killEvent],0);

    expect(h1.hits).toHaveLength(1);
    expect(h3.hits).toHaveLength(1);
    expect(h3.hits[0].hit.amount).toBeGreaterThan(h1.hits[0].hit.amount*1.35);
    expect(h3.hits[0].hit.poise).toBeGreaterThan(h1.hits[0].hit.poise*1.30);
    // Resonance boon applies real elemental buildup feeding V7 reactions
    expect((h3.enemy.statuses.fireStacks||0)+(h3.enemy.statuses.ignited||0)).toBeGreaterThan(0);
    expect(h3.enemy.statuses.burn).toBeGreaterThan(0);

    // Resonance boon (volt lightning) hitting a burning target triggers universal elementalReaction
    const react=makeHarness(['volt'],{volt:2});
    react.enemy.statuses.burn=3;
    react.boons.resolve(react.arena,react.fx,react.book,[
      {type:'hit',id:1,time:0,actorId:'player',targetId:'enemy0',moveId:'light',targetX:500,targetY:445,dir:1,data:{crit:true}},
    ],0);
    expect((react.enemy.statuses.lightningStacks||0)+(react.enemy.statuses.shocked||0)).toBeGreaterThan(0);
    expect(react.reactions.some(r=>r.element==='lightning')).toBe(true);

    // Dual pair resonance (雷鳐: storm + tide) applies elemental buildup & scales with boonTier
    const pair1=makeHarness(['storm','tide'],{storm:1,tide:1});
    const pair3=makeHarness(['storm','tide'],{storm:3,tide:1});
    const skillId=pair1.book.skillDefinitions.find(s=>s.kind==='active')!.id;
    pair1.boons.resolve(pair1.arena,pair1.fx,pair1.book,[
      {type:'hit',id:1,time:0,actorId:'player',targetId:'enemy0',moveId:skillId,targetX:500,targetY:445,dir:1},
    ],0);
    pair3.boons.resolve(pair3.arena,pair3.fx,pair3.book,[
      {type:'hit',id:1,time:0,actorId:'player',targetId:'enemy0',moveId:skillId,targetX:500,targetY:445,dir:1},
    ],0);
    // Tide vortex lifts enemy immediately
    expect(pair1.enemy.vz).toBeGreaterThan(0);
    // Step fx so delayed 雷鳐 pair beats fire
    for(let i=0;i<50;i++){pair1.fx.update(1/60);pair3.fx.update(1/60);}
    const p1Link=pair1.hits.filter(h=>h.hit.move==='boon-link-tide');
    const p3Link=pair3.hits.filter(h=>h.hit.move==='boon-link-tide');
    expect(p1Link.length).toBeGreaterThanOrEqual(1);
    expect(p3Link[0].hit.amount).toBeGreaterThan(p1Link[0].hit.amount*1.35);
    expect((pair3.enemy.statuses.lightningStacks||0)+(pair3.enemy.statuses.shocked||0)).toBeGreaterThan(0);
  });

  it('executes distinct skill_mod spatial behaviors (flame wake, 3-step ice spikes, split-shot comet, gale dash, quake aftershock)',()=>{
    // ember_nova: directional flame-wall wake (3 staggered fire zones)
    const ember=makeHarness(['ember_nova']);
    const activeSkill=ember.book.skillDefinitions.find(s=>s.kind==='active')!.id;
    ember.boons.resolve(ember.arena,ember.fx,ember.book,[
      {type:'hit',id:1,time:0,actorId:'player',targetId:'enemy0',moveId:activeSkill,targetX:450,targetY:445,dir:1},
    ],0);
    expect(ember.fx.zones.filter(z=>z.kind==='boon-ember-wake')).toHaveLength(3);
    expect(ember.enemy.statuses.burn).toBeGreaterThan(0);

    // glacier: 3-step forward ice spike line
    const glacier=makeHarness(['glacier']);
    glacier.boons.resolve(glacier.arena,glacier.fx,glacier.book,[
      {type:'hit',id:1,time:0,actorId:'player',targetId:'enemy0',moveId:'light',targetX:460,targetY:445,dir:1,data:{counterHit:true}},
    ],0);
    const spikes=glacier.fx.zones.filter(z=>z.kind==='boon-glacier-spike');
    expect(spikes).toHaveLength(3);
    expect(spikes[1].x).toBeGreaterThan(spikes[0].x);
    expect(spikes[2].x).toBeGreaterThan(spikes[1].x);

    // comet: 3-way split-shot arcane projectiles on 8th direct hit
    const comet=makeHarness(['comet']);
    const hits8:CombatEvent[]=Array.from({length:8},(_,i)=>({
      type:'hit',id:i+1,time:0,actorId:'player',targetId:'enemy0',moveId:'light',targetX:500,targetY:445,dir:1,
    }));
    comet.boons.resolve(comet.arena,comet.fx,comet.book,hits8,0);
    expect(comet.fx.projectiles.length).toBe(3);

    // gale_step: dodge emits piercing gale wave projectile + haste
    const gale=makeHarness(['gale_step']);
    gale.boons.dodge(gale.arena,gale.fx,gale.book);
    expect(gale.fx.projectiles.some(p=>p.kind==='wave')).toBe(true);
    expect(gale.player.statuses.pickupHaste).toBeGreaterThan(0);

    // quake: ground tremor launches and spawns forward aftershock zone
    const quake=makeHarness(['quake']);
    quake.boons.resolve(quake.arena,quake.fx,quake.book,[
      {type:'hit',id:1,time:0,actorId:'player',targetId:'enemy0',moveId:'heavy',heavy:true,targetX:480,targetY:445,dir:1},
    ],0);
    expect(quake.enemy.vz).toBeGreaterThan(0);
    expect(quake.fx.zones.some(z=>z.kind==='boon-quake-aftershock')).toBe(true);
  });

  it('executes rule_flip procs: rime +8 combo dodge (real CombatSystem Blood Moon), shadow_fang CD trim, blood_scythe 35% shield cap, iron_bell reflect, star shatter mark',()=>{
    // 1. rime perfect dodge grants +8 combo accelerating Blood Moon on real CombatSystem
    const campaign=Campaign.newGame('swordsman','standard',null);
    const input=new InputController(new EventTarget() as Window);
    const sim=new CombatSystem({
      player:campaign.getLoadout(),
      boons:['rime'],
      width:1400,
      difficulty:'standard',
      spawn:{x:400,y:445},
      enemies:[{id:'foe0',x:458,y:445,pack:0,definition:{...content.enemies.ashbone,hp:4000,poise:1000,speed:0,
        moves:[{...content.enemies.ashbone.moves[0],windup:.36,range:180}]}}],
    });
    const events:CombatEvent[]=[];
    try{
      const step=(n=1)=>{for(let i=0;i<n;i++){sim.update(1/60,input.sample());events.push(...sim.drainEvents());}};
      for(let n=0;n<120;n++){
        const a=sim.enemies[0].action;
        if(a?.phase==='startup'&&a.startup-a.elapsed<.08)break;
        step();
      }
      const comboBefore=sim.snapshot.combo;
      input.setKey('ShiftLeft',true);input.setKey('ShiftLeft',false);
      step(14);
      const evadeEvent=events.find(e=>e.type==='action'&&e.phase==='evade');
      expect(evadeEvent).toBeDefined();
      expect(sim.snapshot.combo).toBeGreaterThanOrEqual(comboBefore+8);
      expect(events.some(e=>e.moveId==='boon-rime-flip'&&e.phase==='combo'&&e.amount===8)).toBe(true);
    }finally{
      input.dispose();
      sim.dispose();
    }

    // 2. shadow_fang trims shortest active skill cooldown on backstab/crit
    const sf=makeHarness(['shadow_fang']);
    const actives=sf.book.skillDefinitions.filter(s=>s.kind==='active'&&!s.ultimate);
    expect(actives.length).toBeGreaterThanOrEqual(2);
    const shortId=actives[0].id,longId=actives[1].id;
    sf.player.cooldowns[shortId]=3.0;
    sf.player.cooldowns[longId]=9.0;
    sf.boons.resolve(sf.arena,sf.fx,sf.book,[
      {type:'hit',id:1,time:0,actorId:'player',targetId:'enemy0',moveId:'light',targetX:500,targetY:445,dir:1,data:{backAttack:true}},
    ],0);
    expect(sf.player.cooldowns[shortId]).toBeCloseTo(1.4,2);
    expect(sf.player.cooldowns[longId]).toBe(9.0);

    // 3. blood_scythe overheal converts to thunder shield STRICTLY capped at 35% maxHp
    const bs=makeHarness(['blood_scythe'],{blood_scythe:5});
    bs.player.hp=bs.player.maxHp; // Full HP -> 100% overheal
    for(let k=0;k<6;k++){
      bs.player.cooldowns['boon-blood_scythe']=0;
      bs.boons.resolve(bs.arena,bs.fx,bs.book,[
        {type:'kill',id:k+1,time:0,actorId:'player',targetId:'enemy0',x:500,y:445,dir:1},
      ],0);
    }
    expect(bs.player.statuses.ward).toBeGreaterThan(0);
    expect(bs.player.statuses.ward).toBeLessThanOrEqual(wardLimit(bs.player));
    expect(bs.player.statuses.ward).toBeLessThanOrEqual(bs.player.maxHp*0.35+1e-6);

    // 4. iron_bell cancels & reflects nearby enemy projectile on poise-break
    const ib=makeHarness(['iron_bell']);
    ib.fx.shoot({
      kind:'enemy-bolt',
      origin:{x:470,y:445,z:48},
      face:-1,
      speed:420,
      range:400,
      radius:16,
      hit:{attacker:ib.enemy,move:'foe-shot',dir:-1,element:'physical',amount:40,poise:10},
    });
    expect(ib.fx.projectiles.filter(p=>p.team==='enemy'&&p.life>0)).toHaveLength(1);
    ib.boons.resolve(ib.arena,ib.fx,ib.book,[
      {type:'message',id:1,time:0,targetId:'enemy0',kind:'poise-break',x:500,y:445},
    ],0);
    expect(ib.fx.projectiles.filter(p=>p.team==='enemy'&&p.life>0)).toHaveLength(0);
    expect(ib.fx.projectiles.some(p=>p.team==='player'&&p.sourceMove==='boon-iron_bell-reflect')).toBe(true);

    // 5. star applies shatterMark & opening on heavy hit
    const st=makeHarness(['star']);
    st.boons.resolve(st.arena,st.fx,st.book,[
      {type:'hit',id:1,time:0,actorId:'player',targetId:'enemy0',moveId:'heavy',heavy:true,targetX:500,targetY:445,dir:1},
    ],0);
    expect(st.enemy.statuses.shatterMark).toBeGreaterThan(0);
    expect(st.enemy.statuses.opening).toBeGreaterThan(0);
  });
});
