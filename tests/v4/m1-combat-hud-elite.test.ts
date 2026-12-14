import './m1-encounters.cases';
import {afterEach,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content,type BossDefinition} from '../../src/data/content';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {executionTarget} from '../../src/game/combat/execution';
import type {CombatEvent,EnemySpawn,PlayerLoadout,SkillDefinition} from '../../src/shared/types';

const cleanups:Array<()=>void>=[];
afterEach(()=>{for(const close of cleanups.splice(0))close();});

// Normal game classes, actual action startup/contacts, scaled simulation time. Fixtures
// isolate one enemy property; all attacks, even the setup hits, come through bindings.
function hero(){
  const player=Campaign.create('swordsman','standard',null).getLoadout();
  player.stats={...player.stats,attack:100,staminaRegen:0};
  player.passives.cancelRegen=0;
  player.skills.oath_wake=1;player.equipped[4]='oath_wake';
  return player;
}
const quiet:BossDefinition={...content.enemies.ashbone,moves:[],hp:10000,poise:10000,speed:0,block:0};
const mighty:BossDefinition={...quiet,kind:'boss',boss:true};
const chief=(move:string)=>({...content.bosses.rootwarden,speed:0,
  graph:{...content.bosses.rootwarden.graph!,moves:content.bosses.rootwarden.graph!.moves.filter(m=>m.id===move)}});
function fight(definition=quiet,opts:{book?:PlayerLoadout;seed?:number;auto?:boolean;startX?:number;x?:number;y?:number;second?:EnemySpawn}={}){
  const book=opts.book??hero(),enemies:EnemySpawn[]=[{definition,id:'foe',pack:0,x:opts.x??470,y:opts.y??445}];
  if(opts.second)enemies.push(opts.second);
  const game=new CombatSystem({player:book,width:1420,enemies,waves:!!opts.second,difficulty:'standard',
    seed:opts.seed??0,spawn:{x:opts.startX??400,y:445},autoExecute:opts.auto});
  const input=new InputController(new EventTarget() as Window),foe=game.enemies[0],p=game.player;
  const events:CombatEvent[]=[];
  cleanups.push(()=>{input.dispose();game.dispose();});
  function tick(n=1){
    for(let i=0;i<n;i++){game.update(1/60,input.sample());events.push(...game.drainEvents());}
  }
  function until(predicate:()=>boolean,cap=350){
    for(let i=0;i<cap&&!predicate();i++)tick();
    expect(predicate(),JSON.stringify(events.slice(-2))).toBe(true);
  }
  function tap(key:string){input.setKey(key,true);input.setKey(key,false);}
  const hits=()=>events.filter(e=>e.type==='hit'&&e.actorId==='player'&&e.targetId==='foe'&&!e.data?.secondary);
  function strike(key='KeyJ'){
    const before=hits().length;tap(key);
    until(()=>hits().length>before,95);
    return hits()[before];
  }
  return {game,book,foe,p,input,events,hits,tap,tick,until,strike};
}

function first(blade:{back?:boolean;counter?:boolean;block?:number;seed?:number;gear?:number}={}){
  const book=hero();
  if(blade.gear){book.gearDamageBonus=blade.gear;book.stats.attack*=1+blade.gear;}
  const f=fight({...quiet,block:blade.block,moves:blade.counter?[{...content.enemies.ashbone.moves[0],windup:.95}]:[]},{seed:blade.seed,book});
  if(blade.counter)f.until(()=>f.foe.action?.phase==='startup');
  // Approach a stationary target or cross behind a *committed*, non-tracking windup.
  if(blade.back){f.p.x=f.foe.x+70;f.p.dir=-1;if(!blade.counter)f.foe.statuses.frozen=.3;}
  const hit=f.strike();
  return {hit,damage:hit.amount!,poise:f.foe.maxPoise-f.foe.poise};
}

it('FR1.1 actual J windup and rear: +25%, +18%, both +43%, guard and gear stay in their own buckets',()=>{
  const plain=first(),counter=first({counter:true}),rear=first({back:true}),both=first({back:true,counter:true});
  expect(counter.hit.data).toMatchObject({counterHit:true,backAttack:false});
  expect(rear.hit.data).toMatchObject({counterHit:false,backAttack:true});
  expect(both.hit.data).toMatchObject({counterHit:true,backAttack:true});
  expect(counter.poise/plain.poise).toBeCloseTo(1.30,6);
  for(const [out,gain] of [[counter,1.25],[rear,1.18],[both,1.43],[first({counter:true,back:true,gear:.2}),1.63]] as const){
    expect(Math.abs(out.damage/plain.damage-gain)).toBeLessThan(.02);
  }
  const blocked=first({block:.9,counter:true});
  expect(blocked.hit.data).toMatchObject({blocked:true,counterHit:false,backAttack:false,crit:false});
  expect(blocked.damage).toBe(Math.round(plain.damage*.1));
});

it('FR1.3 seeded critical rolls replay at exactly 1.50×; the same high roll only crits from behind',()=>{
  const regular=first({seed:0}),crit=first({seed:2});
  expect(crit.hit.data?.crit).toBe(true);
  expect(crit.damage).toBe(Math.round(regular.damage*1.5));
  expect(first({seed:2}).hit).toEqual(crit.hit);
  expect(first({seed:12}).hit.data?.crit).toBe(false);
  expect(first({seed:12,back:true}).hit.data?.crit).toBe(true);
});

it('FR1.2 breaking a boss gives three 1.35× J links, not an automatic execution; E at 0.9 s earns ×1.30',()=>{
  const ordinary=fight(mighty),broken=fight({...mighty,poise:1});
  for(const run of [ordinary,broken]){
    run.strike();
    for(let n=0;n<3;n++){run.tick(7);run.strike();}
  }
  expect(broken.events.find(e=>e.kind==='boss-collapse')?.duration).toBe(4.5);
  expect(broken.hits().map(e=>e.moveId)).toEqual(['ground_1','ground_2','ground_3','ground_4']);
  for(let i=1;i<4;i++){
    expect(broken.hits()[i].data).toMatchObject({opening:true,counterHit:false});
    expect(Math.abs(broken.hits()[i].amount!/ordinary.hits()[i].amount!-1.35)).toBeLessThan(.02);
  }
  broken.until(()=>broken.foe.statuses.bossCollapse<=.9);
  expect(broken.foe.statuses.bossCollapse).toBeGreaterThan(.88);
  expect(executionTarget(broken.p,broken.game.enemies)).toBe(broken.foe);
  const hit=broken.strike('KeyE');
  expect(hit).toMatchObject({moveId:'boss_execute',amount:1820,data:{executionFinale:true}});
  expect(broken.foe.poise).toBe(broken.foe.maxPoise);
  expect(broken.foe.statuses.bossCollapse).toBe(0);
});

it('FR1.2 elites use 3 s; enabling the opt-in auto execute maps a second J to a regular finisher',()=>{
  const r=fight({...quiet,elite:true,tier:'elite',poise:1},{auto:true});
  r.strike();
  expect(r.foe.statuses.bossCollapse).toBe(3);
  r.tick(15);
  expect(r.strike()).toMatchObject({moveId:'boss_execute',amount:1400,data:{executionFinale:false}});
});

it('FR1.2 a committed G crosses halfway to 38%; the 1.5 s transition pauses the active surge, ward and combo',()=>{
  const r=fight({...chief('chop_triple'),hp:1000,poise:10000});
  const state=r.game.checkpoint();state.enemies[0].hp=540;
  state.bloodMoon={remaining:8,cooldown:26,finisherUsed:true};
  r.game.restore(state);
  r.p.statuses.wardTime=5;r.p.statuses.ward=40;
  r.tap('KeyG');r.until(()=>r.foe.phase===2);
  expect(r.events.filter(e=>e.type==='hit'&&e.moveId==='oath_wake').length).toBeGreaterThan(0);
  expect(r.foe.hp).toBe(380);
  const {comboTime,bloodMoon}=r.game.snapshot,ward=r.p.statuses.wardTime;
  expect(comboTime).toBeGreaterThan(0);expect(bloodMoon!.remaining).toBeGreaterThan(0);
  expect(r.foe.statuses.bossTransition).toBe(1.5);
  r.until(()=>r.foe.statuses.bossTransition===0);
  expect(r.game.snapshot.bloodMoon?.remaining).toBe(bloodMoon!.remaining);
  expect(r.p.statuses.wardTime).toBe(ward);
  expect(r.game.snapshot.comboTime).toBe(comboTime);
  r.tick();expect(r.game.snapshot.bloodMoon!.remaining).toBeLessThan(bloodMoon!.remaining);
});

it('FR1.2 shattering Herl’s actual spawned knot immediately pays a 4.5 s collapse, half a bar and 2 s per skill',()=>{
  const r=fight(chief('rootwarden-rite'),{x:650});
  r.until(()=>r.game.enemies.some(e=>e.statuses.anchor>0));
  const knot=r.game.enemies.find(e=>e.statuses.anchor>0)!;
  const c=r.p.cooldowns;
  r.p.stamina=10;c.oath_wake=c.sky_break=12;c.dodge=12;
  for(let n=0;n<130&&!knot.dead;n++){
    if(n%12===0)r.tap('KeyJ');
    r.tick();
  }
  expect(knot.dead).toBe(true);
  r.until(()=>r.events.some(e=>e.kind==='ritual-break'),10);
  expect(r.foe.poise).toBe(0);
  expect(r.foe.statuses.bossCollapse).toBe(4.5);
  expect(r.p.stamina).toBe(65);
  expect(c.dodge-c.oath_wake).toBeCloseTo(2,6);expect(c.dodge-c.sky_break).toBeCloseTo(2,6);
});

// Only the damage type varies. The four slots share the same real slash profile,
// avoiding editorial differences in cost, impact times or number of contacts.
function elementRun(element:string,definition=quiet){
  const book=hero();
  const fixture:SkillDefinition={...content.skills.cinder_slash,power:1,element,stamina:0,distance:0,poiseDamage:1};
  const keys=['KeyU','KeyI','KeyO','KeyP'];
  for(let i=0;i<keys.length;i++){
    const id='element_'+i;
    book.skillDefinitions.push({...fixture,id});book.equipped[i]=id;book.skills[id]=1;
  }
  const run=fight(definition,{book,startX:1320,x:1380});
  function cast(slot:number){run.tick(7);return run.strike(keys[slot]);}
  return {...run,cast,s:run.foe.statuses};
}

it('FR1.3 fire: direct hits build to 100, resist raises it to 135 for 4 s; seven 0.5 s burn ticks and 10% vulnerability',()=>{
  const r=elementRun('fire');
  expect(r.cast(0).data?.buildup).toBeUndefined();
  expect(r.s.fireBuildup).toBeCloseTo(.60,6);
  const ignition=r.cast(1);
  expect(ignition.data?.buildup).toBe('fire');expect(r.s.ignited).toBe(3.5);
  expect(r.s.fireStacks).toBe(0);
  expect(r.cast(2).amount).toBe(110);
  expect(r.cast(3).data?.buildup).toBeUndefined();
  expect(r.s.fireBuildup).toBeCloseTo(120/135,6);
  r.until(()=>r.s.ignited===0);
  const ticks=r.events.filter(e=>e.type==='hit'&&e.moveId==='status_ignite');
  expect(ticks.map(e=>e.amount)).toEqual([32,32,32,32,32,32,32]);
  for(const [i,e] of ticks.entries())expect(e.time-ignition.time).toBeCloseTo(.5*(i+1),6);
  expect(r.s.fireResist).toBeCloseTo(.5,6);
  r.until(()=>r.s.fireResist===0);expect(r.s.fireBuildup).toBe(1);
});

it('FR1.3 frost: 100/140/180 thresholds, bosses freeze only 1.1 s, next skill deals +145 and clears freeze',()=>{
  for(const [target,threshold] of [[quiet,100],[{...quiet,elite:true,tier:'elite'},140],[mighty,180]] as const){
    const r=elementRun('ice',target);
    r.cast(0);expect(r.s.frostBuildup).toBeCloseTo(60/threshold,6);
    if(threshold>120){expect(r.cast(1).data?.buildup).toBeUndefined();}
    const trigger=threshold>120?2:1;
    expect(r.cast(trigger).data?.buildup).toBe('frost');
    expect(r.s.frozen).toBe(target.boss?1.1:1.8);
    expect(r.cast(trigger+1)).toMatchObject({amount:245,data:{shatter:true}});
    expect(r.s.frozen).toBe(0);
  }
});

it('FR1.3 lightning: only the following direct contact earns +14 and starts its 80 ms cooldown',()=>{
  const r=elementRun('lightning');
  r.cast(0);expect(r.cast(1)).toMatchObject({amount:100,data:{buildup:'lightning',shock:false}});
  expect(r.s.shocked).toBe(4);
  expect(r.cast(2)).toMatchObject({amount:114,data:{shock:true}});
  expect(r.s.shockDelay).toBe(.08);
  r.until(()=>r.s.shockDelay===0,12);expect(r.s.shocked).toBeGreaterThan(3);
  r.until(()=>r.s.shocked===0);
  expect(r.cast(3)).toMatchObject({amount:100,data:{shock:false}});
});

it('FR1.3 OTG: a launcher deals 75% and may bounce a fallen foe just once in the same knockdown',()=>{
  const standing=fight(),down=fight();
  down.foe.statuses.down=1;
  const launch=standing.strike('KeyI'),bounce=down.strike('KeyI');
  expect(launch.data?.otg).toBe(false);
  expect(bounce.amount).toBe(Math.round(launch.amount!*.75));
  expect(bounce.data).toMatchObject({otg:true,otgBounced:true});
  expect(down.foe.vz).toBe(190);
  down.tick(10);down.input.setKey('MouseHeavy',true);down.tick(8);down.input.setKey('MouseHeavy',false);
  down.until(()=>down.hits().length>1);
  const second=down.hits()[1];
  expect(second.data?.otg).toBe(true);expect(second.data?.otgBounced).toBeUndefined();
  expect(down.foe.vz).not.toBe(190);
  down.until(()=>down.foe.statuses.otgBounced===0);
});

it('FR1.3 holding Shift through real Herl cleaves takes zero damage; release triggers a 150 ms rise and 5 s lockout',()=>{
  const r=fight(chief('chop_triple'));
  r.until(()=>r.p.statuses.reboundWindow>0);
  expect(r.p.statuses.reboundWindow).toBe(.35);
  const hp=r.p.hp;
  r.input.setKey('ShiftLeft',true);r.until(()=>r.p.statuses.rebound>0,10);
  expect(r.p.statuses.rebound).toBe(2);
  r.tick(90);
  expect(r.p.hp).toBe(hp);expect(r.p.statuses.down).toBeGreaterThan(0);
  expect(r.p.invulnerable).toBeGreaterThan(0);
  r.input.setKey('ShiftLeft',false);r.tick();
  expect(r.p.statuses.rebound).toBe(0);expect(r.p.statuses.stand).toBe(.15);
  expect(r.p.invulnerable).toBe(.15);expect(r.p.cooldowns.rebound).toBe(5);
  const hold=fight(chief('chop_triple'));
  hold.until(()=>hold.p.statuses.reboundWindow>0);
  hold.input.setKey('ShiftLeft',true);hold.until(()=>hold.p.statuses.rebound>0);
  hold.until(()=>hold.p.statuses.rebound===0,121);
  expect(hold.p.cooldowns.rebound).toBe(5);
});

it('FR1.4 wave wait + protected entry suspend both timers for all 1.14 s, then normal decay resumes',()=>{
  const r=fight({...quiet,hp:30},{second:{id:'incoming',pack:1,definition:quiet,x:980,y:445}});
  const cp=r.game.checkpoint();
  cp.bloodMoon={remaining:9,cooldown:27,finisherUsed:true};r.game.restore(cp);
  r.strike();
  const cleared=r.game.snapshot;
  expect(cleared.combo).toBe(1);
  r.until(()=>!!r.game.enemies[1]);
  const second=r.game.enemies[1];
  expect(second.statuses.entering).toBe(.42);
  r.until(()=>second.statuses.entering===0);
  const ready=r.game.snapshot;
  expect(ready.time-cleared.time).toBeGreaterThanOrEqual(1.14);
  expect(ready.comboTime).toBe(cleared.comboTime);
  expect(ready.bloodMoon?.remaining).toBe(cleared.bloodMoon!.remaining);
  r.tick();expect(r.game.snapshot.comboTime).toBeLessThan(cleared.comboTime!);
  expect(r.game.snapshot.bloodMoon!.remaining).toBeLessThan(cleared.bloodMoon!.remaining);
});

it('FR1.4 Campaign carries the real combo and style into the next room for exactly three seconds',()=>{
  const prior=fight({...quiet,hp:30});
  prior.strike();prior.tick(130);expect(prior.game.snapshot.complete).toBe(true);
  const c=Campaign.create('swordsman','standard',null);
  expect(c.acceptQuest('q1','keeper')).toBe(true);expect(c.enterDungeon('rootcourt')).toBe(true);
  const group=c.spawns().map(e=>({uid:e.id,definitionId:e.definition.id}));
  expect(c.recordKills(group)).toBe(group.length);
  expect(c.enterRoom('kiln',prior.game.checkpoint())).toBe(true);
  const next=fight();
  next.game.restore(c.checkpoint()!);
  expect(next.game.snapshot).toMatchObject({combo:1,comboTime:3,styleScore:72,peakStyleScore:72});
  next.tick(179);expect(next.game.snapshot).toMatchObject({combo:1,styleScore:72});
  next.tick();expect(next.game.snapshot.combo).toBe(0);
  expect(next.game.snapshot.styleScore).toBeLessThan(72);
});

it('FR1.4 near skill corrects 20 px against a 48 px lane gap; no pull at 53 px, behind or beyond 180 px',()=>{
  const r=fight(quiet,{y:493});r.tap('KeyU');r.tick();
  expect(r.p.y).toBe(465);
  r.until(()=>r.hits().length===1);expect(r.hits()[0].moveId).toBe('cinder_slash');
  for(const opts of [{y:498},{x:320,y:493},{x:581,y:493}]){
    const f=fight(quiet,opts);f.tap('KeyU');f.tick();expect(f.p.y).toBe(445);
  }
});

it('FR1.4 a grounded skill pressed in midair dives and fires exactly on touchdown, only once',()=>{
  const r=fight();
  r.tap('Space');r.tick(14);expect(r.p.z).toBeGreaterThan(50);
  r.tap('KeyU');r.tick();expect(r.p.vz).toBeLessThanOrEqual(-720);
  expect(r.p.cooldowns.cinder_slash??0).toBe(0);
  r.until(()=>r.p.z===0);
  expect(r.p.action?.id).toBe('cinder_slash');
  r.until(()=>r.hits().length===1);r.tick(40);
  expect(r.hits().map(e=>e.moveId)).toEqual(['cinder_slash']);
});

it('FR1.4 precise cancellation at 100 ms waives the 10% tax; late contact and an empty swing both pay',()=>{
  function cost(mode:'precise'|'late'|'miss'){
    const r=fight(quiet,{x:mode==='miss'?1000:470});
    if(mode==='miss'){r.tap('KeyJ');r.tick(9);expect(r.hits()).toHaveLength(0);}
    else{
      const hit=r.strike();
      r.until(()=>r.game.snapshot.time-hit.time+1e-6>=(mode==='precise'?.10:1/6));
    }
    const before=r.p.stamina;
    r.tap('KeyI');r.until(()=>r.p.cooldowns.sky_break>0,10);
    return before-r.p.stamina;
  }
  expect(cost('precise')).toBe(16);
  expect(cost('miss')).toBe(27);
  expect(cost('late')).toBe(27);
});

it('FR1.4 a real sixth J and a charged heavy each refund 500 ms once, never on the awakening',()=>{
  for(const charged of [false,true]){
    const r=fight(mighty,{startX:1280,x:1370}),c=r.p.cooldowns;
    c.cinder_slash=c.sky_break=c.oath_wake=10;
    if(charged){
      r.input.setKey('MouseHeavy',true);r.tick(55);r.input.setKey('MouseHeavy',false);
      r.until(()=>r.hits().length===1);
    }else{
      for(let n=0;n<160&&!r.hits().some(e=>e.moveId==='ground_6');n++){
        if(n%10===0)r.tap('KeyJ');
        r.tick();
      }
      expect(r.hits().map(h=>h.moveId)).toEqual(['ground_1','ground_2','ground_3','ground_4','ground_5','ground_6']);
    }
    expect(c.oath_wake-c.cinder_slash).toBeCloseTo(.5,6);
    expect(c.oath_wake-c.sky_break).toBeCloseTo(.5,6);
  }
});

it('FR1.4 alternating casts earn more than repeated sparks; SSS grants speed and non-ultimate cooldown recovery',()=>{
  function magic(){
    const book=Campaign.create('mage','standard',null).getLoadout();
    return fight(mighty,{book,x:565});
  }
  const chain=magic(),repeat=magic();
  for(let i=0;i<6;i++){
    chain.tap('KeyJ');chain.tick(28);repeat.tap('KeyJ');repeat.tick(56);
  }
  expect(new Set(repeat.hits().map(h=>h.moveId))).toEqual(new Set(['mage_spark']));
  expect(repeat.hits()).toHaveLength(6);
  expect(chain.game.snapshot.styleScore!).toBeGreaterThan(2*repeat.game.snapshot.styleScore!);
  for(let n=0;n<12&&chain.game.snapshot.styleRank!=='SSS';n++){chain.tap('KeyJ');chain.tick(28);}
  const rank=chain.game.snapshot;
  expect(rank.styleRank).toBe('SSS');
  expect(rank.peakStyleScore).toBe(rank.styleScore);
  expect(rank.styleTimeSPlus!).toBeGreaterThan(0);
  const c=chain.p.cooldowns;c.rime_bolt=c.dodge=10;
  const start=chain.p.x;
  chain.input.setKey('KeyD',true);chain.tick(6);
  expect((10-c.rime_bolt)/(10-c.dodge)).toBeCloseTo(1.18,6);
  expect(chain.p.x-start).toBeCloseTo(chain.book.stats.speed*1.10*(10-c.dodge),5);
});

it('FR1.2 last advertised E frame remains executable even when the original timer runs out during the windup',()=>{
  const r=fight({...mighty,poise:1});
  r.strike();
  r.until(()=>r.foe.statuses.bossCollapse<.02);
  expect(executionTarget(r.p,r.game.enemies)).toBe(r.foe);
  const hit=r.strike('KeyE');
  expect(hit).toMatchObject({moveId:'boss_execute',amount:1820,data:{executionFinale:true}});
  expect(r.foe.poise).toBe(r.foe.maxPoise);
});
