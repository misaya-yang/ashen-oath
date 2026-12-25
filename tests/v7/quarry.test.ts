import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {gearFromRun,itemGearStats,type GearItem} from '../../src/domain/gear';
import {quarryDesk,readQuarryBreak,type QuarryWork} from '../../src/domain/quarry';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT} from '../../src/shared/types';
import {forgeMarkKey,hasForgeMark} from '../../src/domain/crossingForge';
import {crossings} from '../../src/data/crossings';
import {restoreCampaign} from '../../src/save/migrate';
import {QuarryForge} from '../../src/ui/QuarryForge';
import type {Difficulty} from '../../src/shared/types';

const base={kind:'base'} as const;
const carve={kind:'line',from:'maxHp',to:'attackPct'} as const;

function load(c:Campaign){
  return new Campaign(restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!,null);
}
function item(id:string):GearItem{
  return {id,roll:.21,level:5,setId:'breaker',rarity:'mythic',slot:'weapon',form:'cleave',
    uniqueEffectId:'titan_grip',affixes:{maxHp:15,critPct:4,critDmgPct:14,poisePct:5}};
}
function home(){
  const c=Campaign.newGame('swordsman','challenge',null);
  c.state.gear={version:1,materials:{iron:8,dust:6,cores:0},
    items:[item('worn'),{...item('other'),slot:'boots',form:undefined}],
    equipped:{weapon:'worn'},pity:{worn:50},oath:{id:'worn',kind:'ruin'},pages:{II:{equipped:{weapon:'worn'}}}};
  for(const site of crossings){
    c.state.quests[site.mission]='complete';
    c.state.clears[site.parent]=1;
  }
  return c;
}
function settle(c:Campaign,n=0,difficulty:Difficulty='challenge',orders=2,branch:'road'|'risk'='risk',onChief?:()=>void){
  const d=crossings[n];
  expect(c.travelTown(d.town)).toBe(true);
  expect(c.enterDungeon(d.id,difficulty)).toBe(true);
  let met=0;
  for(let n=0;n<8&&c.state.route==='dungeon';n++){
    const room=c.currentRoom()!;
    if(room.chief)onChief?.();
    const wave=c.spawns().sort((a,b)=>a.pack-b.pack);
    const marked=wave.find(s=>s.definition.forgeOrder);
    if(marked){
      wave.splice(wave.indexOf(marked),1);
      const early=(marked.definition.forgeOrder==='first')===(met++<orders);
      wave.splice(early?0:wave.filter(s=>s.pack===0).length,0,marked);
    }
    for(const mob of wave)expect(c.recordKill(mob.id,mob.definition.id)).toBe(true);
    if(room.chief)break;
    for(const obj of room.objects??[])if(!c.state.run!.events[obj.id])expect(c.inspectObject(obj.id,obj)).toBe(true);
    if(room.escort)for(let i=0;i<200&&!c.roomClear();i++)c.advanceEscort(.1,c.state.run!.escortX??room.escort.start,room.escort.y,false);
    expect(c.enterRoom(room.exits.includes(branch)?branch:room.exits[0])).toBe(true);
  }
  expect(c.state.result?.reason).toBe('victory');
  return c.state.result!.runId;
}
function repeat(c:Campaign,orders=2,n=0,branch:'road'|'risk'='risk'){
  settle(c,n,'standard');
  expect(c.returnTown()).toBe(true);
  return settle(c,n,'challenge',orders,branch);
}
const html=(campaign:Campaign)=>renderToStaticMarkup(createElement(QuarryForge,{campaign}));

describe('炉心余温 · 挑战重访',()=>{
  it('首通、普通难度、印已花掉后补印和半途撤离都不能动装备',()=>{
    const c=home(),d=crossings[0];
    const first=settle(c);
    expect(c.applyQuarry(first,'worn',base)).toBe(false);
    expect(html(c)).toBe('');
    expect(c.returnTown()).toBe(true);
    const revisit=settle(c,0,'standard');
    expect(c.applyQuarry(revisit,'worn',base)).toBe(false);
    expect(c.returnTown()).toBe(true);
    delete c.state.flags[forgeMarkKey(d.id)];
    const replenish=settle(c);
    expect(hasForgeMark(c.state,d.id)).toBe(true);
    expect(c.applyQuarry(replenish,'worn',base)).toBe(false);
    expect(c.returnTown()).toBe(true);
    c.enterDungeon(d.id,'challenge');
    const retreat=c.finishRun('retreat')!;
    expect(c.applyQuarry(retreat.runId,'worn',base)).toBe(false);
  });
  it('保留本体、特效、穿戴与保底，满追令使武器成色 +40，翻牌重读不补次数',()=>{
    const a=home(),id=repeat(a),c=load(a),old=structuredClone(c.state),prior=c.getLoadout().stats.attack;
    expect(html(c)).toContain('data-quarry-open');
    expect(c.applyQuarry(id,'worn',base)).toBe(true);
    const g=c.state.gear!;
    expect(c.getLoadout().stats.attack).toBeGreaterThan(prior);
    expect(g.items[0].roll).toBeCloseTo(.61);
    expect(g.items[0]).toEqual({...old.gear!.items[0],roll:g.items[0].roll});
    expect(g.equipped).toEqual(old.gear!.equipped);
    expect(g.pity).toEqual(old.gear!.pity);
    expect(g.oath).toEqual(old.gear!.oath);
    expect(g.pages).toEqual(old.gear!.pages);
    expect(g.items.slice(1)).toEqual(old.gear!.items.slice(1));
    expect(g.materials).toEqual({...old.gear!.materials,iron:old.gear!.materials.iron-6});
    expect(c.state.runes).toBe(old.runes-180);
    expect(c.state.flags).toEqual(old.flags);
    expect(c.flipRewardCard(0)).toBeTruthy();
    const q=load(c),now=structuredClone(q.state);
    expect(html(q)).toContain('data-quarry-receipt');
    expect(q.applyQuarry(id,'worn',carve)).toBe(false);
    expect(q.applyQuarry(id,gearFromRun(q.state.gear,id)[0].id,base)).toBe(false);
    q.finishRun();
    expect(q.state).toEqual(now);
    expect(q.returnTown()).toBe(true);
    expect(q.applyQuarry(id,'worn',base)).toBe(false);
  });
  it.each([[0,6.5],[1,7.3],[2,8.1]])('追令完成 %i 次，改写一条副词条后存档仍只保留四条', (orders,attack)=>{
    const a=home(),id=repeat(a,orders),c=load(a);
    const old=c.state.gear!.items[0],m=c.state.gear!.materials;
    expect(c.applyQuarry(id,'worn',carve)).toBe(true);
    expect(c.state.gear!.materials).toEqual({...m,dust:m.dust-3});
    const next=load(c).state.gear!.items[0];
    expect(next.affixes).toEqual({attackPct:attack,critPct:4,critDmgPct:14,poisePct:5});
    expect(next).toEqual({...old,affixes:next.affixes});
    expect(itemGearStats(next).attackPct).toBeGreaterThan(itemGearStats(old).attackPct!);
  });
  it('锁定、同名重复、错误部位、非本区词条、错误收据和余额不足都不扣费',()=>{
    const c=home(),id=repeat(c),g=c.state.gear!;
    const reject=(itemId:string,work:QuarryWork,r=id)=>{
      const old=structuredClone(c.state);
      expect(c.applyQuarry(r,itemId,work)).toBe(false);
      expect(c.state).toEqual(old);
    };
    reject('worn',base,'run-0');reject('other',base);
    reject('worn',{...carve,to:'critDmgPct'});reject('worn',{...carve,to:'speedPct'});
    reject('worn',{...carve,from:'defensePct'});
    g.items[0].locked=true;reject('worn',base);
    delete g.items[0].locked;g.items[0].roll=1;reject('worn',base);
    g.materials.dust=2;reject('worn',carve);
    g.materials.dust=3;c.state.runes=179;reject('worn',carve);
    c.state.runes=180;expect(c.applyQuarry(id,'worn',carve)).toBe(true);
    expect(c.state.runes).toBe(0);expect(c.state.gear!.materials.dust).toBe(0);
  });
  it('六地上路均绑定首领实际掉落部位，穿戴后淬胚再撤销穿戴不撤销付款',()=>{
    for(let n=0;n<6;n++){
      const c=home(),id=repeat(c,2,n,'road');
      const drop=gearFromRun(c.state.gear,id)[0];
      expect(quarryDesk(c.state)?.slot).toBe(drop.slot);
      const undo=c.wearSpoil(drop.id)!;
      const old=structuredClone(c.state);
      expect(c.applyQuarry(id,drop.id,base)).toBe(true);
      expect(undo()).toBe(true);
      expect(c.state.runes).toBe(old.runes-180);
      expect(gearFromRun(c.state.gear,id)[0].roll).toBeGreaterThan(drop.roll);
      expect(c.applyQuarry(id,drop.id,base)).toBe(false);
    }
  });
  it('满包仅重铸溢出箱中的原件，双满自动分解后仍可选择身上同部位',()=>{
    for(const overflow of [0,20]){
      const c=home();
      settle(c,0,'standard');
      expect(c.returnTown()).toBe(true);
      const g=c.state.gear!;
      while(g.items.length<80)g.items.push(item('bag-'+g.items.length));
      g.overflow=Array.from({length:overflow},(_,i)=>item('spare-'+i));
      const id=settle(c),a=load(c);
      const before=structuredClone(a.state.gear!);
      const extra=gearFromRun(before,id,'overflow');
      expect(before.items.length).toBe(80);
      if(overflow){
        expect(extra.length).toBe(0);
        expect(a.applyQuarry(id,'worn',base)).toBe(true);
        expect(a.state.gear?.overflow).toEqual(before.overflow);
      }else{
        expect(extra.length).toBe(1);
        expect(a.applyQuarry(id,extra[0].id,base)).toBe(true);
        expect(a.state.gear?.items).toEqual(before.items);
        expect(load(a).state.gear?.overflow?.[0].roll).toBeGreaterThan(extra[0].roll);
      }
      expect(a.state.gear?.overflow?.length).toBe(before.overflow?.length);
      expect(a.state.gear?.items.length).toBe(80);
      expect(a.applyQuarry(id,'worn',carve)).toBe(false);
    }
  });
  it('冒用已翻出的装备或伪造出图收据，不产生机会也不重复收取费用',()=>{
    const c=home(),id=repeat(c);
    const foreign=JSON.stringify([id,'flip-card-1']);
    c.state.gear!.items.push(item(foreign));
    const before=structuredClone(c.state);
    expect(c.applyQuarry(id,foreign,base)).toBe(false);
    expect(c.state).toEqual(before);
    const r=c.state.run!;
    r.slain.chief=[];
    expect(c.applyQuarry(id,'worn',base)).toBe(false);
    r.slain.chief=['chief/chief'];
    r.events['quarry.charm']=true;
    expect(c.applyQuarry(id,'worn',base)).toBe(false);
    expect(c.state.gear).toEqual(before.gear);
    expect(c.state.runes).toBe(before.runes);
  });
});

it('蜂场实踩蜜印可补一次余温档位，其他守将事件和重复事件无效，不补发追令材料',()=>{
  const c=home();
  settle(c,0,'standard');
  expect(c.returnTown()).toBe(true);
  settle(c,0,'challenge',0,'risk',()=>{
    const sim=new CombatSystem({...c.roomBattle(),player:c.getLoadout(),difficulty:'challenge',
      width:1580,spawn:{x:431,y:448},seed:7});
    try{
      const boss=sim.enemies[0],p=sim.player;
      sim.hit(boss,{attacker:p,move:'sword_heavy',dir:1,amount:boss.maxHp,poise:0,element:'sword'});
      for(let n=0;n<360;n++){
        const refuge=sim.snapshot.zones.find(z=>z.safe&&z.delay>0);
        const step=(d:number)=>Math.abs(d)<6?0:Math.sign(d);
        sim.update(1/60,{...EMPTY_INPUT,x:refuge?step(refuge.x-p.x):0,y:refuge?step(refuge.y-p.y):0});
        const solved=sim.drainEvents().find(e=>e.kind==='ritual-break');
        if(!solved)continue;
        expect(readQuarryBreak(c.state,{...solved,moveId:'frontier_cross_keel-rite'})).toBe(false);
        expect(readQuarryBreak(c.state,solved)).toBe(true);
        expect(readQuarryBreak(c.state,solved)).toBe(false);
        break;
      }
    }finally{sim.dispose();}
  });
  const resumed=load(c);
  expect(quarryDesk(resumed.state)).toMatchObject({orders:0,gain:30,grade:90,catchup:true});
  expect(resumed.state.run?.events.forgeCore).toBeUndefined();
  expect(resumed.state.run?.events.forgeDust).toBeUndefined();
  const cash=resumed.state.runes;
  expect(resumed.applyQuarry(resumed.state.run!.id,'worn',base)).toBe(true);
  expect(resumed.state.runes).toBe(cash-180);
  expect(resumed.state.gear!.items.find(i=>i.id==='worn')!.roll).toBeCloseTo(.51);
});
