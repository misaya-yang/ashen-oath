import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {nightHunts,type NightHunt} from '../../src/data/nightHunts';
import {Campaign} from '../../src/domain/Campaign';
import {nightChief} from '../../src/game/ai/nightChief';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent,type Difficulty} from '../../src/shared/types';

const marshals=nightHunts.filter(h=>h.rank===7);
function book(site:NightHunt,difficulty:Difficulty,fresh:boolean){
  return nightChief(site,{difficulty,entryLevel:site.level,events:fresh?{musterBalanceV6:true}:{}});
}
function duel(site:NightHunt,difficulty:Difficulty,near=false){
  const c=Campaign.newGame('swordsman',difficulty,null);c.state.level=site.level;
  return new CombatSystem({player:c.getLoadout(),difficulty,width:1650,seed:7,spawn:{x:near?764:450,y:445},
    enemies:[{id:'chief',x:830,y:445,pack:0,chief:true,definition:book(site,difficulty,true)}]});
}
function shift(s:CombatSystem){
  const p=s.player,b=s.enemies[0],impact={attacker:p,move:'measured-oath-contact',amount:b.maxHp*10,poise:0,dir:1 as const,element:'physical' as const};
  expect(s.hit(b,impact)).toBe(true);
  for(let k=0;k<30&&!s.snapshot.bossTransition;k++)s.update(1/60,EMPTY_INPUT);
  expect(s.snapshot.bossTransition?.elapsed).toBe(0);
  expect(s.drainEvents().filter(e=>e.type==='phase')).toHaveLength(1);
  const hp=[p.hp,b.hp];let frames=0;
  for(;s.snapshot.bossTransition&&frames<100;frames++){
    // Both combatants must remain protected, not merely the boss's inflated health bar.
    expect(s.hit(b,impact)).toBe(false);
    expect(s.hit(p,{...impact,attacker:b})).toBe(false);
    s.update(1/60,EMPTY_INPUT);
  }
  expect(frames).toBeGreaterThanOrEqual(90);expect(frames).toBeLessThanOrEqual(91);
  expect([p.hp,b.hp]).toEqual(hp);
  expect(s.drainEvents().some(e=>e.type==='hit'||e.phase==='windup')).toBe(false);
}
it('all 42 officer contracts and every Explore hunt retain their old attacks, drops, bars and poise',()=>{
  for(const site of nightHunts)for(const difficulty of ['standard','challenge','explore'] as const){
    if(site.rank!==7||difficulty==='explore')expect(book(site,difficulty,true)).toEqual(book(site,difficulty,false));
    else{
      const a=book(site,difficulty,false),b=book(site,difficulty,true);
      expect(b.hp).toBeGreaterThan(a.hp);expect(b.phaseTwoPoise!).toBeGreaterThan(a.phaseTwoPoise!);
      expect([b.id,b.xp,b.reward,b.signatureName,b.counter]).toEqual([a.id,a.xp,a.reward,a.signatureName,a.counter]);
    }
  }
});
it.each(marshals)('$captain can reload the real old mid-combat v2 save without buffing the remaining boss or changing a byte',site=>{
  const file='marshal'+(site.army||'')+'-earned.json';
  const raw=readFileSync(new URL('../../design/playtest/v6/M3/'+file,import.meta.url),'utf8');
  let bytes=raw;const c=Campaign.load({getItem:()=>bytes,setItem:(_k:string,v:string)=>{bytes=v;}})!;
  const spawn=c.roomBattle()!,r=c.state.run!,saved=c.checkpoint()!;
  const chief=spawn.enemies.find(e=>e.chief)!,stored=saved.enemies.find(e=>e.uid===chief.id)!;
  const s=new CombatSystem({player:c.getLoadout(),difficulty:r.difficulty,width:c.currentRoom()!.width??1280,
    enemies:spawn.enemies,waves:c.currentRoom()!.waves,wavePacks:spawn.wavePacks,seed:7});
  try{
    s.restore(saved);const boss=s.enemies.find(e=>e.uid===chief.id)!;
    expect([boss.hp,boss.phase]).toEqual([stored.hp,stored.phase]);expect(boss.maxHp).toBe(chief.definition.hp);
    expect(boss.maxHp).toBeLessThan(book(site,'standard',true).hp/2);expect(r.events.musterBalanceV6).toBeUndefined();expect(bytes).toBe(raw);
  }finally{s.dispose();}
});
it.each(marshals)('$captain keeps a full protected native transition and publishes a new warning before a second-stance contact',site=>{
  const s=duel(site,'standard');try{
    shift(s);const started=s.encounterTime,log:CombatEvent[]=[];
    for(let i=0;i<385;i++){
      s.update(1/60,EMPTY_INPUT);log.push(...s.drainEvents());
      if(log.some(e=>e.type==='hit'&&e.targetId===s.player.uid))break;
    }
    const marked=log.find(e=>e.type==='zone'&&e.phase==='mark'&&e.moveId?.endsWith('-rite'))!;
    const hit=log.find(e=>e.type==='hit'&&e.targetId===s.player.uid)!;
    expect(marked.time).toBeGreaterThanOrEqual(started-1/60);
    expect(hit.time-marked.time).toBeGreaterThan(.8);expect(hit.amount).toBeGreaterThan(0);
    expect(hit.amount!/s.player.maxHp).toBeLessThan(.75);
  }finally{s.dispose();}
});
it('a challenge marshal plants the red stamp before the gold shoulder; one real parry plus stepping off avoids it, staying put takes it',()=>{
  for(const stepOff of [false,true]){
    const s=duel(marshals[3],'challenge',true),log:CombatEvent[]=[];
    try{
      shift(s);let pressed=false,caught=false,contact=0;
      const origins=new Set<string>();
      for(let n=0;n<310;n++){
        const warning=s.snapshot.zones.find(z=>z.warningContact==='guard'&&z.sourceMove?.endsWith('-rite')&&!z.active);
        for(const z of s.snapshot.zones.filter(z=>z.sourceMove?.endsWith('-rite-seal'))){
          expect(z.warningContact).toBe('danger');origins.add(z.x+':'+z.y);
        }
        const parry=!pressed&&!!warning&&warning.delay<.095;
        if(parry)pressed=true;
        s.update(1/60,{...EMPTY_INPUT,parry,y:stepOff&&caught?-1:0});
        const ev=s.drainEvents();log.push(...ev);
        if(ev.some(e=>e.type==='parry')){caught=true;contact=n;}
        if(caught&&n-contact>175)break;
      }
      expect(pressed&&caught).toBe(true);expect(origins.size).toBe(1);
      const stamps=log.filter(e=>e.type==='zone'&&e.phase==='mark'&&e.moveId?.endsWith('-rite-seal'));
      const hits=log.filter(e=>e.type==='hit'&&e.moveId?.endsWith('-rite-seal'));
      const pulses=log.filter(e=>e.type==='zone'&&e.phase==='pulse'&&e.moveId?.endsWith('-rite-seal'));
      expect(stamps).toHaveLength(stepOff?1:2);expect(pulses).toHaveLength(stepOff?1:2);
      if(stepOff)expect(hits).toHaveLength(0);
      if(!stepOff){
        expect(hits[0].time-stamps[0].time).toBeGreaterThan(1.43);
        expect(pulses[1].time-stamps[1].time).toBeGreaterThan(1.05);
        // Another live enemy attack can grant hurt invulnerability during
        // the echo; it must not bypass that protection to manufacture a hit.
        expect(s.player.statuses.ashSeal).toBeGreaterThan(0);
      }else{
        // The later regular edict can independently seal, but a stamp that
        // never made contact must neither open its echo nor register a hit.
        expect(stamps.some(e=>e.time>pulses[0].time)).toBe(false);
      }
    }finally{s.dispose();}
  }
});
