import {expect,it} from 'vitest';
import type Phaser from 'phaser';
import {arena} from './m7-resonance-cases';
import {drawResonanceField,drawResonanceStar} from '../../src/game/vfx/setResonanceInk';
import type {ZoneViewState,ProjectileViewState} from '../../src/shared/types';
import {grantWard} from '../../src/game/combat/wardDiscipline';

it('counts fifteen crits in the same still-live combo, not 15 ordinary hits, and never lets its own echo carry the critical chain',()=>{
  // Isolate the 15-critical boundary below 35 hits (the independent blood-moon path).
  // Use one stationary boss and real input, not fabricated damage or a forced combo.
  const g=arena('breaker',4,{crit:1,targets:[{x:498,boss:true}]});
  try{
    let hits=0,first=0;
    for(let f=0;f<1400&&hits<16;f++){
      if(f%10===0){g.io.setKey('KeyJ',true);g.io.setKey('KeyJ',false);}
      const before=g.events.length;g.step();for(const e of g.events.slice(before)){
        if(e.type==='hit'&&e.data?.crit)hits++;
        if(e.phase==='resonance'&&e.moveId==='set-breaker'&&!first){first=hits;expect(e.data?.trigger).toBe('critical-chain');}
      }
      if(hits<15)expect(g.triggers()).toHaveLength(0);
    }
    expect(first).toBe(15);expect(hits).toBeGreaterThanOrEqual(16);
    expect(g.events.some(e=>e.kind==='blood-moon'&&e.phase==='surge')).toBe(false);
    g.step(240);expect(g.s.snapshot.combo).toBe(0);expect(g.s.checkpoint().resonance).toBeUndefined();
    const old=g.triggers().length;g.tap('KeyJ');g.step(75);
    expect(g.triggers()).toHaveLength(old);
  }finally{g.close();}
});

it('a fully absorbed small hit never rings; overflow requires real remaining HP damage, has same ICD as actual parry and cannot be caused by DOT',()=>{
  const g=arena('vigil',4,{targets:[{x:488,boss:true}]});
  try{const p=g.s.player,foe=g.s.enemies[0],newShell=()=>grantWard(p,40,4,'skill');
    newShell();g.swingOnPlayer(2);expect(p.hp).toBe(p.maxHp);expect(g.triggers()).toHaveLength(0);
    g.step(15);const before=p.hp;g.s.hit(p,{attacker:foe,move:'secondary-dot',element:'fire',amount:110,poise:0,dir:-1,secondary:true});g.drain();
    expect(p.hp).toBeLessThan(before);expect(g.triggers()).toHaveLength(0);
    // Re-open an actually expired shell, never refilling a spent active shell.
    g.step(270);expect(p.dead).toBe(false);newShell();g.swingOnPlayer(100);
    expect(g.triggers().map(e=>e.data?.trigger)).toEqual(['overflow']);expect(p.hp).toBeLessThan(p.maxHp);
    g.step(50);g.tap('KeyK');g.swingOnPlayer(10);expect(g.events.some(e=>e.type==='parry')).toBe(true);
    expect(g.triggers()).toHaveLength(1);
  }finally{g.close();}
});

it('four → five keeps unspent wind; removing the fourth item cancels its remaining damage/refund; re-equipping cannot mint a new old evasion',()=>{
  const g=arena('gale',4,{regen:0,targets:[{x:454},{x:471}]});
  try{g.s.player.stamina=50;g.tap('ShiftLeft');g.swingOnPlayer();g.step(15);
    const before=g.s.checkpoint().resonance!;
    const view=g.s.snapshot.zones.find(z=>z.sourceMove==='set-gale-echo');expect(view).toBeDefined();
    g.s.applyLoadout({...g.book,setCounts:{gale:5}});expect(g.s.checkpoint().resonance).toEqual(before);
    g.s.applyLoadout({...g.book,setCounts:{gale:3}});expect(g.s.checkpoint().resonance).toBeUndefined();
    g.s.applyLoadout(g.book);g.step(150);
    expect(g.triggers()).toHaveLength(1);expect(g.events.some(e=>e.phase==='refund')).toBe(false);
  }finally{g.close();}
});

it('only a committed real charged release or final stage leaves fire, and it cannot build on enemies with active immunity',()=>{
  const play=(long:boolean)=>{
    const g=arena('hearth',4,{targets:[{x:491,boss:true},{x:518,boss:true}]});
    try{g.io.setKey('MouseHeavy',true);g.step(long?60:7);g.io.setKey('MouseHeavy',false);g.step(5);
      if(!long){g.step(125);expect(g.events.some(e=>e.type==='hit'&&e.moveId==='sword_heavy')).toBe(true);return g.triggers().length;}
      g.until(()=>g.triggers().length>0,90);const ghost=g.s.enemies[1];ghost.invulnerable=8;
      const early=g.events.length;g.step(270);
      expect(g.events.slice(early).filter(e=>e.type==='hit'&&e.targetId===ghost.uid&&e.moveId==='set-hearth-trail')).toHaveLength(0);
      expect((ghost.statuses.fireStacks||0)+(ghost.statuses.ignited||0)).toBe(0);
      return g.triggers().length;
    }finally{g.close();}
  };
  expect(play(false)).toBe(0);expect(play(true)).toBe(1);
});

it('delayed echo is paid in actual final contact damage, not listed gear power, preserves target immunity even if the original hit succeeded',()=>{
  const g=arena('breaker',4,{crit:1,targets:[{x:484,boss:true},{x:483,y:453,boss:true}]});
  try{
    for(let i=0;i<950&&!g.triggers().length;i++){
      if(i%9===0){g.io.setKey('KeyJ',true);g.io.setKey('KeyJ',false);}g.step();
    }
    const first=g.triggers()[0];expect(first).toBeDefined();
    const target=g.s.enemies.find(e=>e.uid===first.targetId)!;target.invulnerable=2;
    g.step(70);expect(g.events.some(e=>e.moveId==='set-breaker-echo'&&e.type==='hit'&&e.targetId===target.uid)).toBe(false);
    expect(g.s.snapshot.zones.some(z=>z.sourceMove==='set-breaker-echo')).toBe(false);
  }finally{g.close();}
});

function graphics(){const calls:[string,number[]][]=[];const api=new Proxy({} as Phaser.GameObjects.Graphics,{get:(_target,key:string)=>(...args:number[])=>{calls.push([key,args]);return api;}});return {api,calls};}
it('six sober cues remain locally distinguishable even with all effects off; after removal unrelated fields and enemy warnings are untouched',()=>{
 const kinds=['hearth-trail','vigil-wave','gale-echo','reliquary-seal','breaker-echo'];
 const z:ZoneViewState={id:-44,x:300,y:450,dir:-1,radius:97,width:194,depth:55,life:.15,duration:.4,progress:.5,active:true,owner:'player',team:'player',kind:'none',element:'sword',delay:0,color:'#fff'};
 const settings={effects:false,reducedFlash:true},shapes=new Set<string>();
 for(const k of kinds){const {api,calls}=graphics(),zone={...z,kind:'set-'+k,sourceMove:'set-'+k};expect(drawResonanceField(api,zone,settings)).toBe(true);
   expect(calls.some(([f])=>f==='strokePath'||f==='strokeEllipse')).toBe(true);shapes.add(JSON.stringify(calls));
   const no=graphics();expect(drawResonanceField(no.api,{...zone,team:'enemy'},settings)).toBe(false);expect(no.calls.length).toBe(0);}
 expect(shapes.size).toBe(5);
 const shot={x:320,y:446,z:65,vx:50,vy:10,dir:1,kind:'star-arrow',sourceMove:'set-astral-bolt',team:'player',element:'frost'} as ProjectileViewState;
 const straight=graphics(),turned=graphics();expect(drawResonanceStar(straight.api,shot,settings)).toBe(true);
 expect(drawResonanceStar(turned.api,{...shot,rotation:.89},settings)).toBe(true);
 expect(turned.calls).not.toEqual(straight.calls);
});

it('a delayed quarter uses the original actual damage once even if the target has a 40% mitigation tether',()=>{
  const g=arena('breaker',4,{crit:1,targets:[{x:482,boss:true},{x:478,y:449,boss:true}]});
  try{
    for(let f=0;f<1200&&!g.triggers().length;f++){if(f%10===0){g.io.setKey('KeyJ',true);g.io.setKey('KeyJ',false);}g.step();}
    const receipt=g.triggers()[0];expect(receipt).toBeDefined();
    const t=g.s.enemies.find(a=>a.uid===receipt.targetId)!;
    // Pin the live defense in this isolated replay, not the damage or set event.
    for(let i=0;i<60&&!g.events.some(e=>e.moveId==='set-breaker-echo'&&e.targetId===t.uid&&e.type==='hit');i++){
      t.statuses.tethered=1;g.step();
    }
    const resolved=g.events.find(e=>e.moveId==='set-breaker-echo'&&e.targetId===t.uid&&e.type==='hit')!;
    expect(resolved).toBeDefined();expect(resolved.amount).toBe(Math.round(Number(receipt.data!.base)*.25));
  }finally{g.close();}
});
