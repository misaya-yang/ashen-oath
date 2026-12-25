import {it,expect} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent} from '../../src/shared/types';
import {restoreCampaign} from '../../src/save/migrate';
import {orderCount,watchTarget} from '../../src/data/tower';
import {boonOffers} from '../../src/data/vaultBoons';

function climb(){
  const c=Campaign.create('swordsman','challenge',null);
  c.state.level=25;c.state.runes=3400;
  c.state.gear={version:1,items:[],equipped:{},materials:{iron:1,dust:1,cores:9}};
  expect(c.enterDelve('tower','challenge')).toBe(true);
  return c;
}
function room(c:Campaign){
  const plan=c.roomBattle();
  const sim=new CombatSystem({player:c.getLoadout(),...plan,width:c.currentRoom()!.width!,
    difficulty:'challenge',spawn:{x:176,y:445},waves:c.currentRoom()!.waves});
  const cp=c.checkpoint();
  if(cp)sim.restore(cp);
  return sim;
}
function finish(c:Campaign){
  const all=c.spawns().sort((a,b)=>a.pack-b.pack);
  expect(c.recordKills(all.map(e=>({uid:e.id,definitionId:e.definition.id})))).toBe(all.length);
  const gift=boonOffers(c.state.run!)[0];
  if(gift)expect(c.chooseBoon(gift)).toBe(true);
}
function waitForOrder(sim:CombatSystem){
  for(let i=0;i<200;i++){
    sim.update(1/60,EMPTY_INPUT);
    const m=sim.snapshot.field?.marks.find(x=>!x.live&&['salvo','pincer','judgment'].includes(x.kind));
    if(m)return m;
  }
  throw Error('No visible signal '+JSON.stringify(sim.enemies.map(e=>[e.uid,e.name,e.command,e.z])));
}
function step(sim:CombatSystem,ticks:number){
  const events:CombatEvent[]=[];
  for(let i=0;i<ticks;i++){sim.update(1/60,EMPTY_INPUT);events.push(...sim.drainEvents());}
  return events;
}
it('interrupting the marked caller cancels the incoming salvo, one physical receipt per floor across reload',()=>{
  const c=climb(),sim=room(c);
  try{
    const m=waitForOrder(sim);
    const caller=sim.enemies.find(e=>e.uid===m.owner)!;
    expect(caller.statuses.calling).toBe(1);
    sim.hit(caller,{attacker:sim.player,move:'ground_1',dir:1,amount:24,poise:1,element:'sword'});
    const events=step(sim,75);
    expect(events.some(e=>e.type==='hit'&&e.moveId==='watch-volley')).toBe(false);
    const receipt=events.find(e=>e.phase==='interrupt'&&e.moveId==='watch-line')!;
    expect(c.noteWatchRead(receipt)).toBe(true);
    const saved=new Campaign(restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!,null);
    expect(saved.noteWatchRead(receipt)).toBe(false);
    expect(orderCount(saved.state.run!)).toBe(1);
    expect(saved.chooseBrazier('risk','boots')).toBe(false);
  }finally{sim.dispose();}
});
it('an announced line never follows dodges and the caller survives the next room checkpoint',()=>{
  const c=climb();
  for(let n=1;n<=3;n++){
    finish(c);
    if(n===2)expect(c.chooseBrazier('rest','boots')).toBe(true);
    expect(c.enterRoom('vault-'+(n+1))).toBe(true);
  }
  const sim=room(c);
  try{
    sim.restore(sim.checkpoint());
    const m=waitForOrder(sim);
    if(m.rx<m.ry)sim.player.x+=206;else sim.player.y+=94;
    step(sim,8);
    const next=sim.snapshot.field?.marks.find(x=>x.owner===m.owner);
    expect(next?.x).toBe(m.x);expect(next?.y).toBe(m.y);
    const dodged=step(sim,70).find(e=>e.phase==='outstep');
    expect(dodged?.actorId).toBe(m.owner);
  }finally{sim.dispose();}
});
it('two separate reads target one boss slot without duplicating the mythic or charging on reload',()=>{
  let c=climb();
  for(let n=1;n<=5;n++){
    if(n===1||n===4){
      const sim=room(c);
      try{
        const m=waitForOrder(sim);
        const caller=sim.enemies.find(e=>e.uid===m.owner)!;
        sim.hit(caller,{attacker:sim.player,move:'ground_1',dir:1,amount:19,poise:1,element:'sword'});
        const events=sim.drainEvents();
        expect(events.some(e=>c.noteWatchRead(e))).toBe(true);
      }finally{sim.dispose();}
    }
    finish(c);
    if(n===2){
      const paid=c.state.runes;
      expect(c.chooseBrazier('risk','boots')).toBe(true);
      c=new Campaign(restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!,null);
      expect(c.chooseBrazier('risk','coat')).toBe(false);
      expect(watchTarget(c.state.run!)).toBe('boots');
      expect(c.state.runes).toBe(paid-850);
    }
    if(n<5)expect(c.enterRoom('vault-'+(n+1))).toBe(true);
  }
  expect(c.state.result?.reason).toBe('victory');
  const items=c.state.gear!.items.filter(e=>e.id.includes('vault-5/chief'));
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({slot:'boots',rarity:'mythic',setId:'hearth'});
  expect(c.recordKill('vault-5/chief')).toBe(false);
  expect(c.state.gear!.items.filter(e=>e.id===items[0].id)).toHaveLength(1);
});

it('reading both cuts earns a stagger on the tower chief. Standing in them seals leech but leaves a response window',()=>{
  const c=climb();
  for(let n=1;n<=4;n++){
    finish(c);
    if(n===2)expect(c.chooseBrazier('rest')).toBe(true);
    expect(c.enterRoom('vault-'+(n+1))).toBe(true);
  }
  function play(move:boolean){
    const sim=room(c),events:CombatEvent[]=[];
    try{
      const boss=sim.enemies.find(e=>e.boss)!;
      for(let i=0;i<300;i++){
        const signal=sim.snapshot.field?.marks.find(m=>m.kind==='judgment'&&!m.live);
        const warning=move&&signal&&signal.progress>.15;
        sim.update(1/60,{...EMPTY_INPUT,x:warning&&signal.rx<signal.ry?1:0,y:warning&&signal.rx>signal.ry?-1:0});
        events.push(...sim.drainEvents());
        if(boss.statuses.opening>0||sim.player.statuses.ashSeal>0)break;
      }
      return {events,hp:sim.player.hp,max:sim.player.maxHp,opening:boss.statuses.opening,seal:sim.player.statuses.ashSeal};
    }finally{sim.dispose();}
  }
  const failed=play(false),clean=play(true);
  expect(failed.seal).toBeGreaterThan(5);
  expect(failed.hp).toBeGreaterThanOrEqual(failed.max*.75-1);
  expect(failed.hp).toBeLessThan(failed.max);
  expect(clean.events.filter(e=>e.moveId==='watch-line'&&e.phase==='outstep')).toHaveLength(2);
  expect(clean.opening).toBeGreaterThan(1);
  expect(clean.events.some(e=>e.type==='hit'&&e.moveId==='watch-judgment')).toBe(false);
});

it('the lit bell fixes an echo on the chosen lane. Breaking it cancels that beat and the next lamp takes a fresh reading',()=>{
  const c=Campaign.create('swordsman','challenge',null);
  c.state.level=25;
  for(let i=1;i<9;i++)c.state.claims['tower.'+i+'.clear']=true;
  expect(c.enterDelve('tower','challenge',undefined,9)).toBe(true);
  for(let n=1;n<=4;n++){
    finish(c);
    if(n===2)expect(c.chooseBrazier('rest')).toBe(true);
    expect(c.enterRoom('vault-'+(n+1))).toBe(true);
  }
  const sim=room(c);
  try{
    const boss=sim.enemies.find(e=>e.boss)!;
    boss.hp=boss.maxHp*.45;
    const echo=()=>sim.snapshot.field?.marks.find(m=>m.kind==='bells'&&!m.spent);
    for(let i=0;i<240&&!echo();i++)step(sim,1);
    const first=echo()!,lamp=sim.enemies.find(e=>e.uid===first.lampId)!;
    expect(first.y).toBeCloseTo(sim.player.y);
    expect(Math.abs(lamp.y-first.y)).toBeGreaterThan(first.ry);
    for(let n=0;n<23;n++)sim.update(1/60,{...EMPTY_INPUT,y:1});
    expect(echo()!.y).toBe(first.y);
    expect(sim.player.y-first.y).toBeGreaterThan(first.ry);
    sim.hit(lamp,{attacker:sim.player,move:'ground_1',dir:1,amount:30,poise:1,element:'sword'});
    const events=step(sim,3);
    expect(events.some(e=>e.moveId==='vault-bells'&&e.phase==='strike')).toBe(false);
    const second=echo()!;
    expect(second.beat).toBe(2);
    expect(second.lampId).not.toBe(first.lampId);
    expect(second.y-first.y).toBeGreaterThan(first.ry);
    const hits=step(sim,96).filter(e=>e.moveId==='vault-bells'&&e.type==='hit'&&e.targetId==='player');
    expect(hits).toHaveLength(1);
  }finally{sim.dispose();}
});
