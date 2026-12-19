import {describe,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {restoreCampaign} from '../../src/save/migrate';
import {gearFromRun} from '../../src/domain/gear';
import {frontiers,innDispatch} from '../../src/data/frontiers';
import {content} from '../../src/data/content';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT} from '../../src/shared/types';

const fresh=()=>Campaign.newGame('swordsman','standard',null);
const restore=(c:Campaign)=>new Campaign(restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!,null);
function clear(c:Campaign){
  const room=c.currentRoom()!;
  for(const s of c.spawns().sort((a,b)=>a.pack-b.pack)){
    expect(c.recordKill(s.id,s.definition.id)).toBe(true);
    expect(c.recordKill(s.id)).toBe(false);
  }
  for(const o of room.objects??[]){
    expect(c.roomClear()).toBe(false);
    expect(c.inspectObject(o.id)).toBe(false);
    expect(c.inspectObject(o.id,{x:0,y:0})).toBe(false);
    expect(c.inspectObject(o.id,o)).toBe(true);
    expect(c.inspectObject(o.id,o)).toBe(false);
  }
  const e=room.escort;
  if(e){
    expect(c.roomClear()).toBe(false);
    for(let t=0;t<160&&!c.roomClear();t++)c.advanceEscort(.1,c.state.run!.escortX??e.start,e.y,false);
  }
  expect(c.roomClear()).toBe(true);
}

describe('地区远征独立账本',()=>{
  it('守火庭直入林道，锁住深入与其他地区，跨波击杀无效，半途读档继续护送',()=>{
    const c=fresh();
    expect(c.canEnter('rootcourt')).toBe(false);
    expect(c.enterDungeon('frontier_kilns')).toBe(false);
    expect(c.enterDungeon('frontier_rope')).toBe(false);
    expect(c.enterDungeon('frontier_veil')).toBe(false);
    expect(c.enterDungeon('frontier_wick','standard','hunt')).toBe(false);
    expect(c.enterDungeon('frontier_wick')).toBe(true);
    const first=c.roomBattle();
    expect(first.wavePacks).toEqual([0,1]);
    expect(c.recordKill(first.enemies.find(s=>s.pack===1)!.id)).toBe(false);
    for(const s of first.enemies.filter(s=>s.pack===0))expect(c.recordKill(s.id)).toBe(true);
    const game=restore(c);
    expect(game.roomBattle().announceOpeningPack).toBe(true);
    clear(game);
    expect(game.enterRoom('trail')).toBe(true);
    clear(game);
    expect(game.enterRoom('chief')).toBe(true);
    clear(game);
    expect(game.canEnter('frontier_kilns')).toBe(true);
    expect(game.canEnter('rootcourt')).toBe(false);
    expect(game.missionStatus('q1')).toBe('available');
    expect(game.state.defeated).toEqual([]);
    expect(game.state.clears).toEqual({frontier_wick:1});
    expect(innDispatch(restore(game).state)?.destination.id).toBe('frontier_kilns');
    expect(game.unlockedTitles().map(t=>t.id)).not.toContain('first_spark');
  });

  it.each(Object.values(frontiers))('$name：进度、定向战利品、回城和重刷均独立',site=>{
    const c=fresh(),s=c.state;
    for(let i=1;i<site.chapter;i++)s.quests['q'+i]='complete';
    expect(c.travelTown(site.town)).toBe(true);
    if(site.chapter>1)expect(c.canEnter(site.id)).toBe(false);
    const desk=c.currentTown().peoplePositions[content.quests[site.mission].host];
    c.setTownPosition(desk.x,desk.y);
    expect(c.acceptQuest(site.mission)).toBe(true);
    const shallow=Object.values(frontiers).find(f=>f.parent===site.parent&&!f.deep)!;
    if(site.deep){
      expect(c.enterDungeon(site.id)).toBe(false);
      s.clears[shallow.id]=1;
    }
    expect(c.enterDungeon(site.id,'challenge')).toBe(true);
    for(let n=0;n<8&&!c.currentRoom()?.chief;n++){
      const room=c.currentRoom()!;
      expect(c.finishRun()).toBeNull();
      clear(c);
      const risk=room.exits.find(id=>site.rooms.find(r=>r.key===id)?.optional);
      expect(c.enterRoom(risk??room.exits[0])).toBe(true);
    }
    const g=restore(c),run=g.state.run!;
    expect(run.events.frontierRisk===true).toBe(site.deep);
    const chief=g.spawns().find(spawn=>spawn.chief)!;
    expect(chief.definition.affixes).toHaveLength(2);
    const sim=new CombatSystem({player:g.getLoadout(),...g.roomBattle(),width:g.currentRoom()!.width!,
      difficulty:'challenge',spawn:{x:chief.x-130,y:chief.y}});
    try{
      const captain=sim.enemies.find(e=>e.uid===chief.id)!;
      for(let i=0;i<420&&!captain.action;i++)sim.update(1/60,EMPTY_INPUT);
      expect(captain.action).toBeTruthy();
    }finally{sim.dispose();}
    expect(g.recordKill(chief.id)).toBe(true);
    expect(g.finishRun()).toBeNull();
    expect(gearFromRun(g.state.gear,run.id)).toHaveLength(0);
    clear(g);
    expect(g.state.result).toMatchObject({dungeon:site.id,reason:'victory',first:true});
    expect(g.state.result!.drops[site.salvage]).toBe(site.deep?2:1);
    const drops=gearFromRun(g.state.gear,run.id);
    expect(drops).toHaveLength(1);
    expect(drops[0].setId).toBe(site.set);
    expect(site.deep?['epic','mythic']:['rare','epic','mythic']).toContain(drops[0].rarity);
    const resumed=restore(g);
    const ledger=structuredClone(resumed.state);
    expect(resumed.finishRun()).toMatchObject({reason:'victory',first:true});
    expect(resumed.state).toEqual(ledger);
    expect(resumed.state.quests).toEqual(s.quests);
    expect(resumed.state.defeated).toEqual([]);
    expect(resumed.state.claims['first:'+site.parent]).toBeUndefined();
    expect(resumed.state.clears[site.parent]).toBeUndefined();
    expect(resumed.chapterWitness()).toBeNull();
    expect(resumed.retryRun('explore')).toBe(true);
    expect(resumed.state.run!.id).not.toBe(run.id);
    expect(resumed.state.run!.events.frontierRisk).toBeUndefined();
    expect(resumed.finishRun('retreat')!.first).toBe(false);
    expect(resumed.returnTown()).toBe(true);
    expect(resumed.state.town).toBe(site.town);
    expect(resumed.state.clears[site.id]).toBe(1);
  });

  it('下窑救匠会改变同一记普攻击穿半血时的真实战斗反馈',()=>{
    function strike(rescue:boolean){
      const c=fresh();
      c.state.quests.q1='ready';c.state.clears.rootcourt=1;
      expect(c.enterDungeon('frontier_kilns')).toBe(true);
      clear(c);
      for(const id of rescue?['pit','coals','flue']:['flue']){
        expect(c.enterRoom(id)).toBe(true);
        clear(c);
      }
      expect(c.enterRoom('chief')).toBe(true);
      const g=restore(c),chief=g.spawns().find(s=>s.chief)!;
      const sim=new CombatSystem({player:g.getLoadout(),...g.roomBattle(),width:g.currentRoom()!.width!,
        difficulty:'standard',spawn:{x:chief.x-67,y:chief.y}});
      try{
        const cp=sim.checkpoint(),captain=cp.enemies.find(e=>e.uid===chief.id)!;
        captain.hp=Math.ceil(captain.hp/2)+1;
        sim.restore(cp);
        sim.update(1/60,{...EMPTY_INPUT,light:true,lightPressed:true});
        let shock=false;
        for(let i=0;i<24;i++){
          sim.update(1/60,EMPTY_INPUT);
          if(sim.snapshot.field?.marks.some(m=>m.kind==='shock'&&m.owner===chief.id))shock=true;
        }
        const foe=sim.enemies.find(e=>e.uid===chief.id)!;
        expect(foe.hp).toBeLessThan(foe.maxHp*.5);
        return shock;
      }finally{sim.dispose();}
    }
    expect(strike(false)).toBe(true);
    expect(strike(true)).toBe(false);
  });

  it('主线通关可开深层，踏入险路即回退不计探索，余爆期间不能提前结算',()=>{
    const c=fresh();
    c.state.quests.q1='ready';c.state.clears.rootcourt=1;
    expect(c.enterDungeon('frontier_kilns','challenge')).toBe(true);
    clear(c);
    expect(c.enterRoom('pit')).toBe(true);
    expect(c.enterRoom('vent',undefined,true)).toBe(true);
    expect(c.enterRoom('flue')).toBe(true);
    clear(c);
    expect(c.enterRoom('chief')).toBe(true);
    expect(c.state.run!.events.frontierRisk).toBeUndefined();
    const batch=c.spawns().map(s=>({uid:s.id}));
    expect(c.recordKills(batch,true)).toBe(batch.length);
    expect(c.finishRun()).toBeNull();
    const game=restore(c);
    expect(game.state.gear?.items??[]).toEqual([]);
    game.resolveLastBlast();game.resolveLastBlast();
    expect(game.state.gear!.items).toHaveLength(1);
    expect(game.state.result!.drops[frontiers.frontier_kilns.salvage]).toBe(1);
    expect(game.chapterWitness()).toBeNull();
    expect(game.missionStatus('q1')).toBe('ready');
  });

  it('蚀镜回头过两面只取第一面，重刷换镜可改战法，撤回结算不重复给装备',()=>{
    const c=fresh();
    for(let i=1;i<=6;i++)c.state.quests['q'+i]='complete';
    expect(c.enterDungeon('frontier_eclipse','challenge')).toBe(true);
    clear(c);
    expect(c.enterRoom('dawn')).toBe(true);
    clear(c);
    expect(c.enterRoom('dial',undefined,true)).toBe(true);
    function takeDusk(g:Campaign){
      for(const room of ['axis','dusk','chief']){
        expect(g.enterRoom(room)).toBe(true);
        if(room!=='chief')clear(g);
      }
      return g.spawns().find(s=>s.chief)!.definition.affixes!;
    }
    expect(takeDusk(c)).toContain('snare_chain');
    clear(c);
    expect(c.state.result!.first).toBe(true);
    const firstBonus=c.state.result!.bonusXP;
    const g=restore(c);
    expect(g.retryRun()).toBe(true);
    clear(g);
    expect(takeDusk(g)).toContain('aegis_aura');
    clear(g);
    expect(g.state.result!.first).toBe(false);
    expect(g.state.result!.bonusXP).toBeLessThan(firstBonus);
    expect(g.state.clears.frontier_eclipse).toBe(2);
    expect(g.state.gear!.items).toHaveLength(2);
    expect(new Set(g.state.gear!.items.map(it=>it.slot)).size).toBe(2);
    const replay=restore(g);
    replay.finishRun();replay.finishRun();
    expect(replay.state.gear!.items).toEqual(g.state.gear!.items);
    expect(replay.state.clears.frontier_eclipse).toBe(2);
  });
});
