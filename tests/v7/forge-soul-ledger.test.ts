import {describe,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {crossings,type CrossingSlug} from '../../src/data/crossings';
import {activeSoul,soulSand,soulGain,soulPlan} from '../../src/domain/forgeSoul';
import {forgeMarkKey} from '../../src/domain/crossingForge';
import {gearFromRun,normalizeGear,type GearItem} from '../../src/domain/gear';
import {quarryDesk,readQuarryBreak} from '../../src/domain/quarry';
import {restoreCampaign} from '../../src/save/migrate';
import type {Difficulty} from '../../src/shared/types';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';

function resume(c:Campaign){
  return new Campaign(restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!,null);
}
function start(){
  const c=Campaign.newGame('swordsman','standard',null);
  for(const d of crossings){
    c.state.clears[d.parent]=1;
    c.state.quests[d.mission]='complete';
  }
  return c;
}
function finish(c:Campaign,slug:CrossingSlug,difficulty:Difficulty,orders=2,breakRite=false){
  const d=crossings.find(d=>d.slug===slug)!;
  expect(c.travelTown(d.town)).toBe(true);
  expect(c.enterDungeon(d.id,difficulty)).toBe(true);
  let seen=0;
  for(let n=0;n<8&&c.state.route==='dungeon';n++){
    const room=c.currentRoom()!;
    const mobs=c.spawns().sort((a,b)=>a.pack-b.pack);
    const target=mobs.find(s=>s.definition.forgeOrder);
    if(target){
      const first=(target.definition.forgeOrder==='first')===(seen++<orders);
      mobs.splice(mobs.indexOf(target),1);
      mobs.splice(first?0:mobs.filter(m=>!m.pack).length,0,target);
    }
    if(room.chief&&breakRite){
      const event={type:'message' as const,kind:'ritual-break',actorId:'chief/chief',id:10,time:18,moveId:d.id+'-rite'};
      readQuarryBreak(c.state,event);
      readQuarryBreak(c.state,event);
    }
    for(const mob of mobs)expect(c.recordKill(mob.id,mob.definition.id)).toBe(true);
    if(room.chief)break;
    for(const o of room.objects??[])if(!c.state.run!.events[o.id])expect(c.inspectObject(o.id,o)).toBe(true);
    if(room.escort)for(let i=0;i<240&&!c.roomClear();i++)c.advanceEscort(.1,c.state.run!.escortX??room.escort.start,room.escort.y,false);
    expect(c.enterRoom(room.exits.includes('risk')?'risk':room.exits[0])).toBe(true);
  }
  expect(c.state.result?.reason).toBe('victory');
  return soulGain(c.state);
}

function piece(id:string,slot:GearItem['slot']='weapon'):GearItem{
  return {id,slot,level:5,form:slot==='weapon'?'cleave':undefined,roll:.7,
    rarity:'mythic',setId:'hearth',uniqueEffectId:'titan_grip',affixes:{maxHp:13,critPct:4,speedPct:3,attackPct:5}};
}

function stocked(){
  const c=start();
  for(const d of crossings)c.state.flags['forge.sand.'+d.slug]='12';
  c.state.runes=2200;
  const slots=['weapon','coat','greaves','boots','charm'] as const;
  c.state.gear={storyUnified:true,version:1,items:slots.map((slot,i)=>({...piece(slot,slot),setId:i<3?'hearth':'vigil'})),
    materials:{iron:2,cores:10,dust:56},pity:{weapon:50},equipped:Object.fromEntries(slots.map(k=>[k,k])),
    oath:{kind:'ruin',id:'weapon'}};
  return c;
}

describe('炉魂再锻 · 收支与实穿',()=>{
  it('剧院重刷到足额后锻入旧兵装，存读后同一间房明确选择主魂才有背斩',()=>{
    const c=start(),site=crossings.find(d=>d.slug==='masque')!;
    finish(c,'masque','standard');
    const drop=gearFromRun(c.state.gear,c.state.run!.id)[0];
    expect(c.returnTown()).toBe(true);
    expect(c.equipRelic(drop.id)).toBe(true);
    for(let n=0;n<2;n++){
      expect(finish(c,'masque','challenge')).toBe(3);
      expect(c.returnTown()).toBe(true);
    }
    expect(c.reforgeSoul(drop.id,'masque')).toBe(true);
    const strike=(active:boolean)=>{
      const a=resume(c);
      if(!active)expect(a.selectSoul(null)).toBe(true);
      expect(a.enterDungeon(site.id,'standard')).toBe(true);
      const sim=new CombatSystem({...a.roomBattle(),player:a.getLoadout(),difficulty:'standard',
        width:a.currentRoom()!.width!,waves:a.currentRoom()!.waves,spawn:{x:176,y:445},seed:7});
      const io=new InputController(new EventTarget() as Window);
      try{
        const hits=[];
        for(let frame=0;frame<100;frame++){
          io.setKey('KeyD',frame<25);
          io.setKey('KeyU',frame===25);
          sim.update(1/60,io.sample());
          hits.push(...sim.drainEvents().filter(e=>e.type==='hit'&&e.actorId==='player'&&(e.amount??0)>0));
        }
        expect(hits.some(h=>h.moveId==='cinder_slash')).toBe(true);
        return hits.filter(h=>h.moveId==='forge-masque');
      }finally{io.dispose();sim.dispose();}
    };
    expect(strike(false)).toHaveLength(0);
    expect(strike(true)).toHaveLength(1);
  });
  it('实掉旧件连续重刷到足额，结算只记一次，锻造不洗掉原有投资',()=>{
    let c=start();
    expect(finish(c,'comb','challenge')).toBe(0);
    const weapon=gearFromRun(c.state.gear,c.state.run!.id)[0];
    expect(weapon.slot).toBe('weapon');
    expect(c.returnTown()).toBe(true);
    expect(c.equipRelic(weapon.id)).toBe(true);
    for(const balance of [3,6]){
      expect(finish(c,'comb','challenge',2,true)).toBe(3);
      expect(c.reforgeSoul(weapon.id,'comb')).toBe(false);
      expect(c.state.run?.events.forgeCore).toBe(true);
      expect(quarryDesk(c.state)?.orders).toBe(2);
      c=resume(c);
      expect(soulGain(c.state)).toBe(3);
      expect(soulSand(c.state,'comb')).toBe(balance);
      const before=structuredClone(c.state);
      c.finishRun();expect(c.state).toEqual(before);
      expect(c.returnTown()).toBe(true);
      expect(soulGain(c.state)).toBe(0);
      if(balance<6){
        const old=structuredClone(c.state);
        expect(c.reforgeSoul(weapon.id,'comb')).toBe(false);expect(c.state).toEqual(old);
      }
    }
    const old=structuredClone(c.state),m=old.gear!.materials;
    expect(c.reforgeSoul(weapon.id,'comb')).toBe(true);
    expect(c.state.gear!.items.find(i=>i.id===weapon.id)).toEqual({...weapon,forgeSoul:'comb'});
    expect(c.state.gear?.materials).toEqual({iron:m.iron,cores:m.cores-2,dust:m.dust-8});
    expect(c.state.runes).toBe(old.runes-360);
    expect(soulSand(c.state,'comb')).toBe(0);
    expect(c.getLoadout().forgeSoul).toBe('comb');
    expect(resume(c).getLoadout().forgeSoul).toBe('comb');
  });
  it('六地分开记账，探索、撤退、战败无奖励，标准一次一枚，挑战双令和破仪互不叠加',()=>{
    const c=start();
    for(const d of crossings){
      expect(finish(c,d.slug,'standard')).toBe(0);
      expect(c.returnTown()).toBe(true);
      expect(finish(c,d.slug,'explore')).toBe(0);
      expect(c.returnTown()).toBe(true);
      expect(finish(c,d.slug,'standard')).toBe(1);
      expect(c.returnTown()).toBe(true);
      expect(finish(c,d.slug,'challenge',1)).toBe(2);
      expect(c.returnTown()).toBe(true);
      delete c.state.flags[forgeMarkKey(d.id)];
      expect(finish(c,d.slug,'challenge',0,true)).toBe(3);
      expect(quarryDesk(c.state)).toBeUndefined();
      expect(c.returnTown()).toBe(true);
      for(const reason of ['retreat','death'] as const){
        expect(c.enterDungeon(d.id,'challenge')).toBe(true);
        expect(c.finishRun(reason)?.reason).toBe(reason);
        expect(soulGain(c.state)).toBe(0);
        expect(c.returnTown()).toBe(true);
      }
    }
    const loaded=resume(c);
    for(const d of crossings)expect(soulSand(loaded.state,d.slug)).toBe(6);
  });
  it('封顶只记实际到账，满额后胜利仍可取得原追令和余温',()=>{
    const c=start();
    finish(c,'keel','standard');c.returnTown();
    c.state.flags['forge.sand.keel']='11';
    expect(finish(c,'keel','challenge')).toBe(1);
    expect(soulSand(c.state,'keel')).toBe(12);
    expect(soulGain(resume(c).state)).toBe(1);
    c.returnTown();
    expect(finish(c,'keel','challenge')).toBe(0);
    expect(soulSand(c.state,'keel')).toBe(12);
    expect(quarryDesk(c.state)?.orders).toBe(2);
    expect(c.state.run?.events.forgeCore).toBe(true);
  });
  it('主魂、同件替换、换装休眠、关停和战装谱指向实际物品，保留双套与契铭',()=>{
    const c=stocked(),stats=c.getLoadout().stats,counts=c.getLoadout().setCounts;
    expect(c.getLoadout().forgeSoul).toBeUndefined();
    expect(c.reforgeSoul('weapon','pendulum')).toBe(true);
    expect(c.saveOutfit('I')).toBe(true);
    expect(c.reforgeSoul('coat','whiteout')).toBe(true);
    expect(c.getLoadout().forgeSoul).toBe('whiteout');
    expect(c.saveOutfit('II')).toBe(true);
    expect(c.selectSoul(null)).toBe(true);expect(c.saveOutfit('III')).toBe(true);
    const a=resume(c);
    expect(activeSoul(a.state)).toBeUndefined();
    expect(a.changeOutfit('I')).toBe(true);expect(a.getLoadout().forgeSoul).toBe('pendulum');
    expect(a.removeRelic('weapon')).toBe(true);
    const b=resume(a);
    expect(activeSoul(b.state)).toBeUndefined();
    expect(b.selectSoul('weapon')).toBe(false);
    expect(b.equipRelic('weapon')).toBe(true);expect(b.getLoadout().forgeSoul).toBe('pendulum');
    expect(b.reforgeSoul('weapon','masque')).toBe(true);
    expect(b.getLoadout().stats).toEqual(stats);expect(b.getLoadout().setCounts).toEqual(counts);
    expect(b.state.gear?.oath).toEqual({id:'weapon',kind:'ruin'});
    expect(b.state.gear?.pity?.weapon).toBe(50);
    const old=structuredClone(b.state);
    expect(b.reforgeSoul('weapon','masque')).toBe(false);
    expect(b.state).toEqual(old);
    expect(b.changeOutfit('II')).toBe(true);expect(b.getLoadout().forgeSoul).toBe('whiteout');
    expect(b.changeOutfit('I')).toBe(true);expect(b.getLoadout().forgeSoul).toBe('masque');
    expect(b.changeOutfit('III')).toBe(true);expect(b.getLoadout().forgeSoul).toBeUndefined();
  });
  it('锻未穿件不抢主魂，锁定可选不可改，分解不返魂砂，销毁与分页指针一同清除',()=>{
    const c=stocked();
    c.state.gear!.items.push(piece('spare'));
    expect(c.reforgeSoul('boots','keel')).toBe(true);
    expect(c.reforgeSoul('spare','sluice')).toBe(true);
    expect(activeSoul(c.state)).toBe('keel');
    expect(c.equipRelic('spare')).toBe(true);
    expect(c.toggleLockRelic('spare')).toBe(true);
    expect(c.selectSoul('spare')).toBe(true);
    expect(c.reforgeSoul('spare','comb')).toBe(false);
    expect(c.saveOutfit('I')).toBe(true);
    expect(c.equipRelic('weapon')).toBe(true);
    expect(c.salvageRelic('spare')).toBe(false);
    expect(c.toggleLockRelic('spare')).toBe(true);
    expect(c.salvageRelic('spare')).toBe(true);
    expect(c.state.gear?.pages?.I).toBeUndefined();
    expect(c.state.gear?.soulId).toBeUndefined();
    expect(c.getLoadout().forgeSoul).toBeUndefined();
    expect(soulSand(c.state,'sluice')).toBe(6);
    expect(c.reforgeSoul('spare','comb')).toBe(false);
  });
  it('坏输入和余额不足不产生装备，不收钱，不激活替代品',()=>{
    const c=stocked(),s=c.state,g=s.gear!;
    const reject=(slug:CrossingSlug='comb')=>{
      const before=structuredClone(c.state);
      expect(soulPlan(c.state,'weapon',slug)).toBe(false);
      expect(c.reforgeSoul('weapon',slug)).toBe(false);
      expect(c.state).toEqual(before);
    };
    reject('__proto__' as CrossingSlug);
    s.runes=359;reject();s.runes=360;
    g.materials.dust=7;reject();g.materials.dust=8;
    g.materials.cores=1;reject();g.materials.cores=2;
    const it=g.items[0];it.rarity='rare';reject();it.rarity='mythic';
    it.storyId='bell_blade';reject();delete it.storyId;
    it.legacyStory={mage:'bell_rod'};reject();delete it.legacyStory;
    for(const invalid of ['-1','1.3','6e0','six',true]){
      s.flags['forge.sand.comb']=invalid;
      expect(soulSand(s,'comb')).toBe(0);reject();
    }
    s.flags['forge.sand.comb']='6';
    expect(c.reforgeSoul('weapon','comb')).toBe(true);
    expect(c.state.runes).toBe(0);
    expect(c.state.gear?.materials).toEqual({iron:2,dust:0,cores:0});
  });
  it('读档剔除伪造炉魂、无主锻件和错误部位的谱面引用，保留原装备与旧档结构',()=>{
    const c=stocked(),g=c.state.gear!;
    expect(normalizeGear(g)).toEqual(g);
    const next=normalizeGear({...g,soulId:'coat',pages:{I:{equipped:{coat:'coat'},soulId:'weapon'}},
      items:g.items.map(i=>({...i,forgeSoul:i.id==='weapon'?'comb':'__proto__'}))})!;
    expect(next.soulId).toBeUndefined();
    expect(next.pages?.I?.soulId).toBeUndefined();
    expect(next.items[0].forgeSoul).toBe('comb');
    expect(next.items[1].forgeSoul).toBeUndefined();
    expect(normalizeGear(next)).toEqual(next);
  });
});
