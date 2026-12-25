import {realDoorReceipt} from '../v6/support/door-receipt';
import {describe,expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {currentLoadout,freshState} from '../../src/domain/progression';
import {
  applyGear, enhanceGear, equipGear, gearBonuses, grantGearLoot, normalizeGear, salvageGear,
  unequipGear, type GearItem, type GearSlot, type GearState,
} from '../../src/domain/gear';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {SAVE_KEY,type SaveStorage} from '../../src/save/storage';
import {EMPTY_INPUT} from '../../src/shared/types';

const piece=(slot:GearSlot):GearItem=>({id:slot,slot,rarity:'rare',setId:'hearth',roll:.5,level:0});
const bag=(slots:GearSlot[]):GearState=>({
  version:1,items:slots.map(piece),materials:{iron:120,dust:60,cores:15},equipped:{},
});

describe('reliquary equipment',()=>{
  it('drops a set item from a boss and produces the same receipt from the same kill',()=>{
    const receipt={runId:'vault-018',enemyId:'boss-3/shade',difficulty:'challenge',source:'boss'} as const;
    const a=grantGearLoot(undefined,receipt);
    const b=grantGearLoot(undefined,receipt);
    expect(a.item?.setId).toEqual(expect.any(String));
    expect(a).toEqual(b);
    expect(a.gear.items).toHaveLength(1);
    expect(a.gear.materials).toEqual({iron:6,dust:3,cores:1});
    expect(grantGearLoot(a.gear,receipt).gear).toEqual(a.gear);
    expect(grantGearLoot(a.gear,{...receipt,enemyId:'boss-4/shade'}).gear.items).toHaveLength(2);
  });

  it('reaches the 2- and 4-piece thresholds through equipping across distinct slots',()=>{
    const owned=bag(['weapon','coat','greaves','boots','charm']);
    const weapon=equipGear(owned,'weapon')!;
    const two=equipGear(weapon,'coat')!;
    const three=equipGear(two,'greaves')!;
    const four=equipGear(three,'boots')!;
    expect(gearBonuses(owned).stats.attackPct).toBe(0);
    expect(gearBonuses(weapon).stats.attackPct).toBe(9.6);
    expect(gearBonuses(two).stats.attackPct).toBe(17.6);
    expect(gearBonuses(three).stats.attackPct).toBe(17.6);
    expect(gearBonuses(four).stats.attackPct).toBe(29.6);
    expect(gearBonuses(four).stats.poisePct).toBe(18.2);
    const removed=unequipGear(four,'coat')!;
    expect(gearBonuses(removed).stats.attackPct).toBe(17.6);
    expect(removed.items).toHaveLength(5);
    expect(salvageGear(four,'coat')).toBeNull();
    const recycled=salvageGear(removed,'coat')!;
    expect(recycled.items).toHaveLength(4);
    expect(recycled.materials).toEqual({iron:124,dust:62,cores:15});
  });

  it('moves a real hit through the 4-piece attack multiplier',()=>{
    const loadout=currentLoadout(freshState());
    let gear=bag(['weapon','coat','greaves','boots']);
    for(const item of gear.items)gear=equipGear(gear,item.id)!;
    const run=(equipped:GearState|undefined)=>{
      const combat=new CombatSystem({player:applyGear(loadout,equipped),width:1280,difficulty:'standard',
        spawn:{x:360,y:447},enemies:[{
          id:'bone',definition:{...content.enemies.ashbone,hp:500,speed:0,moves:[]},x:428,y:447,pack:0,
        }],
      });
      try{
        combat.update(1/60,{...EMPTY_INPUT,light:true,lightPressed:true});
        for(let tick=0;tick<30;tick++)combat.update(1/60,EMPTY_INPUT);
        return 500-combat.enemies[0].hp;
      }finally{combat.dispose();}
    };
    const plain=run(undefined);
    expect(plain).toBeGreaterThan(10);
    expect(run(gear)/plain).toBeCloseTo(1.296,1);
  });

  it('recovers materials from a boss drop when the bag is full and protects epic/mythic in overflow',()=>{
    const gear=bag([]);
    gear.items=Array.from({length:80},(_,index)=>({...piece('weapon'),id:'old-'+index}));
    gear.equipped.weapon='old-0';
    const receipt={runId:'vault-018',enemyId:'last-room/keeper',difficulty:'standard',source:'boss'} as const;
    const drop=grantGearLoot(gear,receipt);
    expect(drop.autoSalvaged||drop.overflowed).toBe(true);
    expect(drop.gear.items).toEqual(gear.items);
    expect(drop.gear.equipped).toEqual(gear.equipped);
    if(drop.overflowed)expect(drop.gear.overflow).toHaveLength(1);
    else expect(drop.gear.materials.iron).toBeGreaterThan(126);
  });

  it('charges a failed +10 attempt without losing the equipped piece or its level',()=>{
    const gear=equipGear(bag(['weapon']),'weapon')!;
    gear.items[0].level=9;
    const failed=enhanceGear(gear,'weapon',()=>.28)!;
    expect(failed.success).toBe(false);
    expect(failed.gear.items).toEqual(gear.items);
    expect(failed.gear.equipped.weapon).toBe('weapon');
    expect(failed.gear.materials).toEqual({iron:96,dust:50,cores:12});
    expect(gear.materials.iron).toBe(120);
    const success=enhanceGear(failed.gear,'weapon',()=>.279)!;
    expect(success.success).toBe(true);
    expect(success.gear.items[0].level).toBe(10);
    expect(gearBonuses(success.gear).stats.attackPct).toBe(22.1);
    expect(enhanceGear(success.gear,'weapon',()=>0)).toBeNull();
    expect(enhanceGear({...gear,materials:{iron:0,dust:0,cores:0}},'weapon',()=>0)).toBeNull();
  });

  it('restores valid ownership and strips malformed items, invalid slot links and over-cap levels',()=>{
    const raw={version:1,items:[{...piece('weapon'),level:50},piece('weapon'),
      {...piece('coat'),rarity:'constructor'},piece('charm')],equipped:{weapon:'weapon',coat:'charm'},
      materials:{iron:-3,dust:Infinity,cores:1.9}};
    const clean=normalizeGear(raw)!;
    expect(clean.items.map(item=>[item.id,item.level])).toEqual([['weapon',10],['charm',0]]);
    expect(clean.equipped).toEqual({weapon:'weapon'});
    expect(clean.materials).toEqual({iron:0,dust:0,cores:1});
    expect(normalizeGear(JSON.parse(JSON.stringify(clean)))).toEqual(clean);
    expect(normalizeGear(undefined)).toBeUndefined();
  });

  it('saves delves, refuses replayed kills after reload and lets the player upgrade loot in town',()=>{
    const values=new Map<string,string>();
    const storage:SaveStorage={getItem:key=>values.get(key)??null,setItem:(key,value)=>{values.set(key,value);}};
    let campaign=Campaign.create('swordsman','standard',storage);
    expect(campaign.state.gear).toBeUndefined();
    expect(campaign.enterDelve('endless')).toBe(true);
    for(let wave=1;wave<=3;wave++){
      const spawns=campaign.spawns();
      for(const spawn of spawns)expect(campaign.recordKill(spawn.id,spawn.definition.id)).toBe(true);
      const last=spawns.at(-1)!;
      const gear=campaign.state.gear;
      campaign=Campaign.load(storage)!;
      expect(campaign.state.gear).toEqual(gear);
      expect(campaign.recordKill(last.id,last.definition.id)).toBe(false);
      expect(campaign.state.gear).toEqual(gear);
      if(wave<3)expect(campaign.enterRoom('wave-'+(wave+1),realDoorReceipt(campaign))).toBe(true);
    }
    const eliteDrop=campaign.state.gear!.items.at(-1)!;
    expect(eliteDrop.id).toContain('wave-3/');
    expect(campaign.equipRelic(eliteDrop.id)).toBe(false);
    expect(campaign.finishRun('retreat')?.reason).toBe('retreat');
    expect(campaign.returnTown()).toBe(true);
    expect(campaign.equipRelic(eliteDrop.id)).toBe(true);
    expect(campaign.enhanceRelic(eliteDrop.id)).toBe(true);
    const reloaded=Campaign.load(storage)!;
    expect(reloaded.state.gear?.equipped[eliteDrop.slot]).toBe(eliteDrop.id);
    expect(reloaded.state.gear?.items.find(item=>item.id===eliteDrop.id)?.level).toBe(1);
    expect(JSON.parse(values.get(SAVE_KEY)!).version).toBe(2);
  });
});
