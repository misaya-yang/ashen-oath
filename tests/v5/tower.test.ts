import {it,expect} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {restoreCampaign} from '../../src/save/migrate';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT} from '../../src/shared/types';
import {boonOffers} from '../../src/data/vaultBoons';

function saved(c:Campaign){
  const s=restoreCampaign(JSON.parse(JSON.stringify(c.state)),null);
  expect(s?.route).toBe(c.state.route);
  return new Campaign(s!,null);
}
function climber(){
  const c=Campaign.create('swordsman','standard',null);
  expect(c.enterDelve('tower')).toBe(false);
  c.state.level=20;
  c.state.runes=1800;
  c.state.gear={version:1,items:[],equipped:{},materials:{iron:0,dust:0,cores:4}};
  return c;
}
function clear(c:Campaign){
  const mobs=c.spawns().sort((a,b)=>a.pack-b.pack);
  expect(mobs.length).toBeGreaterThan(0);
  expect(c.recordKills(mobs.map(m=>({uid:m.id,definitionId:m.definition.id})))).toBe(mobs.length);
  const gift=boonOffers(c.state.run!)[0];
  if(gift)expect(c.chooseBoon(gift)).toBe(true);
}
function atFire(){
  const c=climber();
  for(const band of [0,2,1.5,11])expect(c.enterDelve('tower','standard',undefined,band)).toBe(false);
  expect(c.enterDelve('tower','explore')).toBe(true);
  expect(c.state.run?.difficulty).toBe('standard');
  clear(c);
  expect(c.enterRoom('vault-2')).toBe(true);
  expect(c.chooseBrazier('risk')).toBe(false);
  clear(c);
  expect(c.doorOpen('vault-3')).toBe(false);
  expect(c.enterRoom('vault-3')).toBe(false);
  return c;
}
it('the fire takes a single payment across reload and retreat. Retrying cannot skip a watch',()=>{
  let c=atFire();
  const sameDeparture=saved(c);
  const money=c.state.runes,cores=c.state.gear!.materials.cores;
  expect(c.chooseBrazier('risk')).toBe(true);
  c=saved(c);
  expect(c.chooseBrazier('risk')).toBe(false);
  expect(c.chooseBrazier('rest')).toBe(false);
  expect(c.state.runes).toBe(money-850);
  expect(c.state.gear!.materials.cores).toBe(cores-4);
  expect(c.enterRoom('vault-3')).toBe(true);
  const empowered=c.spawns()[0].definition;
  c.finishRun('death');c=saved(c);
  expect(c.state.codexShards??0).toBe(0);
  expect(c.retryRun()).toBe(true);
  expect(c.state.run?.delve).toMatchObject({band:1});
  expect(c.state.run?.events.towerRisk).toBeUndefined();
  expect(sameDeparture.chooseBrazier('rest')).toBe(true);sameDeparture.enterRoom('vault-3');
  const plain=sameDeparture.spawns()[0].definition;
  expect(plain.id).toBe(empowered.id);
  expect(plain.hp).toBeLessThan(empowered.hp);
  expect(plain.moves[0].damage).toBeLessThan(empowered.moves[0].damage);
});
it('insufficient funds never spend a core and backtracking cannot renew the heal',()=>{
  let c=atFire();
  c.state.runes=849;
  const cores=c.state.gear!.materials.cores;
  expect(c.chooseBrazier('risk')).toBe(false);
  expect(c.state.gear!.materials.cores).toBe(cores);
  expect(c.state.runes).toBe(849);
  expect(c.chooseBrazier('rest')).toBe(true);
  const sim=new CombatSystem({player:c.getLoadout(),width:1400,spawn:{x:400,y:445},difficulty:'standard',enemies:[]});
  const cp=sim.checkpoint();sim.dispose();cp.player.hp=1;
  expect(c.enterRoom('vault-3',cp)).toBe(true);
  expect(c.checkpoint()?.player.hp).toBe(1+Math.ceil(c.getLoadout().stats.maxHp/4));
  c=saved(c);
  expect(c.enterRoom('vault-2',cp,true)).toBe(true);
  expect(c.enterRoom('vault-3',cp)).toBe(true);
  expect(c.checkpoint()?.player.hp).toBe(1);
});
it('a selected mythic, shards and unlock survive a town visit and switching leader, replay pays only new marks',()=>{
  let c=atFire();
  expect(c.chooseBrazier('risk')).toBe(true);
  for(let i=3;i<=5;i++){expect(c.enterRoom('vault-'+i)).toBe(true);clear(c);}
  expect(c.state.result?.reason).toBe('victory');
  expect(c.state.gear?.items.at(-1)).toMatchObject({rarity:'mythic',setId:'hearth'});
  expect(c.state.codexShards).toBe(4);
  c=saved(c);c.finishRun();
  expect(c.state.codexShards).toBe(4);
  expect(c.returnTown()).toBe(true);
  expect(c.switchProfession('elementalist')).toBe(true);
  expect(c.enterDelve('tower','challenge',undefined,3)).toBe(false);
  expect(c.enterDelve('tower','challenge')).toBe(true);
  clear(c);c.enterRoom('vault-2');clear(c);c.chooseBrazier('rest');
  for(let i=3;i<=5;i++){expect(c.enterRoom('vault-'+i)).toBe(true);clear(c);}
  expect(c.state.codexShards).toBe(5);
  expect(saved(c).retryRun()).toBe(true);
});
it('plays all 50 connected floors with a real opponent at each summit and no 51st floor',()=>{
  let c=climber();
  c.enterDelve('tower');
  const chiefs=new Set<string>();
  for(let band=1;band<=10;band++){
    for(let i=1;i<=5;i++){
      if(i!==1)expect(c.enterRoom('vault-'+i)).toBe(true);
      if(i===5){
        const foe=c.spawns()[0].definition;
        expect(foe.boss).toBeTruthy();chiefs.add(foe.id);
        const sim=new CombatSystem({player:c.getLoadout(),enemies:c.roomBattle().enemies,width:c.currentRoom()!.width!,
          difficulty:'standard',spawn:{x:c.spawns()[0].x-160,y:445}});
        try{
          for(let n=0;n<720&&sim.player.hp===sim.player.maxHp;n++)sim.update(1/60,EMPTY_INPUT);
          expect(sim.player.hp,foe.name).toBeLessThan(sim.player.maxHp);
        }finally{sim.dispose();}
      }
      clear(c);
      if(i===2)expect(c.chooseBrazier('rest')).toBe(true);
    }
    expect(c.state.result?.reason).toBe('victory');
    c=saved(c);expect(c.retryRun()).toBe(true);
    expect(c.state.run?.delve).toMatchObject({band:Math.min(band+1,10)});
  }
  expect(chiefs.size).toBe(9);expect(c.state.codexShards).toBe(30);
});
it('does not collect a fee for an undeliverable reward, then protects the last chest space until the paid summit',()=>{
  let c=atFire();
  const relic=(id:number)=>({id:'old'+id,slot:'boots' as const,roll:.82,level:1,rarity:'epic' as const});
  const g=c.state.gear!;
  g.items=Array.from({length:80},(_,i)=>relic(i));
  g.overflow=Array.from({length:20},(_,i)=>relic(80+i));
  const before=[c.state.runes,g.materials.cores];
  expect(c.chooseBrazier('risk')).toBe(false);
  expect([c.state.runes,g.materials.cores]).toEqual(before);
  g.overflow.pop();
  expect(c.chooseBrazier('risk')).toBe(true);
  c=saved(c);
  for(let i=3;i<=5;i++){expect(c.enterRoom('vault-'+i)).toBe(true);clear(c);}
  expect(c.state.run?.events.autoSalvaged).toBe(true);
  expect(saved(c).state.gear?.overflow?.at(-1)).toMatchObject({rarity:'mythic',setId:'hearth'});
});
