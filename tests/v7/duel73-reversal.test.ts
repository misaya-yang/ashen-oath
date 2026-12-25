import {expect,it} from 'vitest';
import {content,type BossDefinition} from '../../src/data/content';
import {marchingChief} from '../../src/data/regionalEncounters';
import {nightHunts} from '../../src/data/nightHunts';
import {Campaign} from '../../src/domain/Campaign';
import {nightChief} from '../../src/game/ai/nightChief';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {contains} from '../../src/game/vfx/forecastFootprint';
import {forecasts} from '../../src/game/vfx/warningForecast';
import {EMPTY_INPUT,type CombatEvent,type Difficulty} from '../../src/shared/types';

const chapters=['rootwarden','bellsaint','tidalwidow','frostking','sunbeast','ringless'];
// Isolate the read: two real axe swings create comparable chances for all
// bosses. Never force a hit, guard, riposte, body position or attack decision.
function duel(boss:BossDefinition,difficulty:Difficulty,x=610,gap=88){
  const c=Campaign.newGame('swordsman',difficulty,null);c.state.level=25;
  const graph=boss.graph!;
  const opener=content.bosses.rootwarden.graph!.moves.find(m=>m.id==='chop_triple')!;
  const definition={...boss,graph:{...graph,
    moves:[{...opener,cooldown:1.22,phases:[1,2] as const},...graph.moves.filter(m=>m.reacts==='clash')]}};
  return new CombatSystem({difficulty,width:1420,seed:87,player:c.getLoadout(),spawn:{x,y:445},
    enemies:[{definition,id:'duelist',x:x+gap,y:445,pack:0,chief:true}]});
}
function catchTwo(s:CombatSystem){
  const b=s.enemies[0],events:CombatEvent[]=[];
  let parries=0;
  for(let i=0;i<420&&parries<2;i++){
    const a=b.action;
    s.update(1/60,{...EMPTY_INPUT,parry:a?.phase==='startup'&&a.startup-a.elapsed<.075});
    const batch=s.drainEvents();
    events.push(...batch);
    if(batch.some(e=>e.type==='parry')){
      expect(s.player.statuses.riposte).toBeGreaterThan(.1);
      expect(b.stagger).toBeGreaterThan(.4);
      parries++;
    }
    expect(events.some(e=>e.moveId?.includes('reversal'))).toBe(false);
  }
  expect(parries).toBe(2);
  return events;
}
it.each(chapters)('%s only answers two actual catches with a new red windup on Challenge',key=>{
  for(const d of ['standard','challenge'] as const){
    const s=duel(marchingChief(content.bosses[key],d,0,true),d);
    try{
      const events=catchTwo(s),parry=events.filter(e=>e.type==='parry').at(-1)!;
      for(let n=0;n<188&&!events.some(e=>e.time>parry.time&&e.phase==='windup');n++){
        s.update(1/60,EMPTY_INPUT);events.push(...s.drainEvents());
      }
      const next=events.find(e=>e.time>parry.time&&e.phase==='windup')!;
      expect(next.time-parry.time).toBeGreaterThan(.47);
      if(d==='standard'){expect(next.moveId).toBe('chop_triple');continue;}
      expect(next.moveId).toBe(key+'-reversal');
      expect(next.duration).toBeGreaterThan(.7);
      expect(events.some(e=>e.kind==='ritual-hint'&&e.moveId===next.moveId)).toBe(true);
      const paint=s.snapshot.zones.find(z=>z.sourceMove===next.moveId)!;
      expect(paint.warningContact).toBe('danger');
      expect(forecasts(s.snapshot).some(f=>f.id==='zone:'+paint.id&&contains(f.shape.edge,s.player))).toBe(true);
      expect(s.player.hp).toBe(s.player.maxHp);
      for(let i=0;i<120&&s.player.hp===s.player.maxHp;i++){
        s.update(1/60,EMPTY_INPUT);events.push(...s.drainEvents());
      }
      const blow=events.find(e=>e.type==='hit'&&e.targetId==='player')!;
      expect(blow.moveId).toBe(next.moveId);
      expect(blow.time-next.time).toBeGreaterThanOrEqual(next.duration!-1e-6);
      expect(s.player.statuses.ashSeal).toBeGreaterThan(3.9);
    }finally{s.dispose();}
  }
});

it('stepping out of the stained lane clears the hunt before the next swing but does not grant free healing',()=>{
  for(const leave of [false,true]){
    const s=duel(marchingChief(content.bosses.rootwarden,'challenge',0,true),'challenge');
    try{
      const log=catchTwo(s);
      let wound=false;
      for(let n=0;n<345;n++){
        s.update(1/60,{...EMPTY_INPUT,y:leave&&wound&&s.player.y<503?1:0});
        const batch=s.drainEvents();log.push(...batch);
        wound||=batch.some(e=>e.type==='hit'&&e.moveId==='rootwarden-reversal');
        if(wound&&batch.some(e=>e.moveId==='chop_triple'&&e.phase==='windup'))break;
      }
      const swings=log.filter(e=>e.moveId==='chop_triple'&&e.phase==='windup');
      expect(swings).toHaveLength(3);
      expect(log.some(e=>e.text?.includes('解除追猎'))).toBe(true);
      expect(s.player.statuses.ashSeal).toBeGreaterThan(0);
      expect(swings[2].text?.startsWith('追猎')).toBe(!leave);
      if(leave)expect(swings[2].duration).toBe(swings[0].duration);
      else expect(swings[2].duration).toBeGreaterThan(swings[0].duration!+.1);
    }finally{s.dispose();}
  }
});

it('moving out of both frost marks keeps their centers fixed and avoids both contacts',()=>{
  for(const leave of [false,true]){
    const s=duel(marchingChief(content.bosses.frostking,'challenge',0,true),'challenge');
    try{
      const log=catchTwo(s);
      let point:{x:number;y:number}|undefined;
      for(let n=0;n<230;n++){
        s.update(1/60,{...EMPTY_INPUT,y:point&&leave?1:0});
        log.push(...s.drainEvents());
        const mark=s.snapshot.zones.find(z=>z.sourceMove==='frostking-reversal-trace');
        if(mark&&!point)point={x:s.player.x,y:s.player.y};
        if(mark)expect({x:mark.x,y:mark.y}).toEqual(point);
        if(mark?.active)break;
      }
      expect(log.some(e=>e.moveId==='frostking-reversal-trace'&&e.phase==='pulse')).toBe(true);
      expect(s.player.hp<s.player.maxHp).toBe(!leave);
      if(leave)expect(s.player.statuses.ashSeal||0).toBe(0);
    }finally{s.dispose();}
  }
});

it('breaking the caster before the first frost impact interrupts the whole string, including the aftershock',()=>{
  const s=duel(marchingChief(content.bosses.frostking,'challenge',0,true),'challenge');
  try{
    const b=s.enemies[0],p=s.player,log=catchTwo(s);
    for(let n=0;n<150&&!s.snapshot.zones.some(z=>z.sourceMove==='frostking-reversal-trace');n++)
      s.update(1/60,EMPTY_INPUT);
    expect(b.action?.id).toBe('frostking-reversal');
    expect(s.snapshot.zones.some(z=>z.sourceMove==='frostking-reversal-trace'&&z.delay>1)).toBe(true);
    // Deliver an attack in the actual break transaction. Do not clear
    // areas, change the action or assign the target's stagger directly.
    expect(s.hit(b,{attacker:p,move:'oath',amount:10,poise:b.maxPoise,dir:1,element:'physical'})).toBe(true);
    const breakAt=s.encounterTime;
    for(let n=0;n<112;n++){
      s.update(1/60,EMPTY_INPUT);log.push(...s.drainEvents());
      // The held impact picture retains the old paint until the first world tick.
      if(s.encounterTime>breakAt)expect(s.snapshot.zones.some(z=>z.sourceMove?.startsWith('frostking-reversal'))).toBe(false);
    }
    expect(log.some(e=>e.kind==='boss-collapse')).toBe(true);
    expect(log.some(e=>e.phase==='pulse'&&e.moveId==='frostking-reversal-trace')).toBe(false);
    expect(p.hp).toBe(p.maxHp);
  }finally{s.dispose();}
});

it('baiting the furnace rush into a wall removes the burning lane and gives a full opening',()=>{
  for(const wall of [false,true]){
    const s=duel(marchingChief(content.bosses.sunbeast,'challenge',0,true),'challenge',wall?162:630,163);
    try{
      const log=catchTwo(s);
      let started=false;
      for(let n=0;n<230;n++){
        s.update(1/60,{...EMPTY_INPUT,y:started?1:0});
        log.push(...s.drainEvents());
        started||=s.enemies[0].action?.id==='sunbeast-reversal';
        if(log.some(e=>e.phase==='opening'&&e.moveId==='sunbeast-reversal'))break;
      }
      expect(started).toBe(true);
      expect(s.player.hp).toBe(s.player.maxHp);
      expect(log.some(e=>e.moveId==='sunbeast-reversal-trace'&&e.phase==='mark')).toBe(!wall);
      expect(log.some(e=>e.kind==='wall-impact')).toBe(wall);
      if(wall)expect(s.enemies[0].statuses.opening).toBeGreaterThan(1.5);
    }finally{s.dispose();}
  }
});

it.each([0,1,2,3,4,5])('the %i marshal stamps the marked clash point, which can be jumped',army=>{
  const site=nightHunts.find(h=>h.rank===7&&h.army===army)!;
  for(const jump of [false,true]){
    const s=duel(nightChief(site,{entryLevel:site.level,difficulty:'challenge',events:{musterBalanceV6:true}}),'challenge');
    try{
      s.enemies[0].phase=2;
      const log=catchTwo(s);
      const mark=s.snapshot.zones.find(z=>z.sourceMove==='marshal-counterseal')!;
      expect(mark.delay).toBeGreaterThan(1);
      expect(forecasts(s.snapshot).some(f=>f.id==='zone:'+mark.id&&contains(f.shape.edge,s.player))).toBe(true);
      let jumped=false;
      for(let n=0;n<170;n++){
        const jumpNow=jump&&!jumped&&mark.delay<.25;
        s.update(1/60,{...EMPTY_INPUT,jump:jumpNow});jumped||=jumpNow;
        log.push(...s.drainEvents());
        if(log.some(e=>e.phase==='pulse'&&e.moveId==='marshal-counterseal'))break;
      }
      expect(log.some(e=>e.phase==='pulse'&&e.moveId==='marshal-counterseal')).toBe(true);
      expect(log.some(e=>e.type==='hit'&&e.moveId==='marshal-counterseal')).toBe(!jump);
      expect(s.player.statuses.ashSeal>0).toBe(!jump);
    }finally{s.dispose();}
  }
});

it.each(['frostking','sunbeast','ringless'])('%s shows its independent aftershock even outside a rite',key=>{
  const c=Campaign.newGame('swordsman','standard',null);c.state.level=25;
  const source=marchingChief(content.bosses[key],'standard',0,true),graph=source.graph!;
  const definition={...source,graph:{...graph,moves:graph.moves.filter(m=>m.reacts==='dug-in')}};
  const s=new CombatSystem({difficulty:'standard',width:1420,seed:47,player:c.getLoadout(),spawn:{x:610,y:445},
    enemies:[{definition,id:'duelist',x:691,y:445,pack:0,chief:true}]});
  try{
    let pulse=false,lead=0,red=false;
    for(let n=0;n<1250&&!pulse;n++){
      s.update(1/60,EMPTY_INPUT);
      const frame=s.snapshot;
      const z=frame.zones.find(z=>z.sourceMove===key+'-echo');
      if(!z)continue;
      if(z.active){pulse=true;break;}
      const f=forecasts(frame).find(f=>f.id==='zone:'+z.id);
      if(!f)continue;
      expect(contains(f.shape.edge,z)).toBe(true);
      lead=Math.max(lead,f.due);red||=f.cue==='danger';
    }
    expect(pulse).toBe(true);
    expect(lead).toBeGreaterThan(.95);
    expect(red).toBe(true);
  }finally{s.dispose();}
});
