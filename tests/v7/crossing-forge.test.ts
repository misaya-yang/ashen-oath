import {describe,it,expect} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {restoreCampaign} from '../../src/save/migrate';
import {crossings} from '../../src/data/crossings';
import {gearFromRun} from '../../src/domain/gear';
import {hasForgeMark} from '../../src/domain/crossingForge';

function home(){
  const c=Campaign.newGame('swordsman','standard',null);
  for(const site of crossings){
    c.state.quests[site.mission]='complete';
    c.state.clears[site.parent]=1;
  }
  return c;
}
function restore(c:Campaign){
  return new Campaign(restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!,null);
}
function walk(c:Campaign,n:number,side:'road'|'risk',miss=false){
  const d=crossings[n];
  expect(c.travelTown(d.town)).toBe(true);
  expect(c.enterDungeon(d.id,'challenge')).toBe(true);
  const calls:string[]=[];
  for(let i=0;i<8;i++){
    const room=c.currentRoom()!,mob=c.spawns().sort((a,b)=>a.pack-b.pack);
    const target=mob.find(s=>s.definition.forgeOrder);
    if(target){
      calls.push(target.definition.forgeOrder!);
      const exact=restore(c).spawns().find(s=>s.definition.forgeOrder);
      expect(exact?.id).toBe(target.id);
      const first=(target.definition.forgeOrder==='first')!==miss;
      mob.splice(mob.indexOf(target),1);
      mob.splice(first?0:mob.filter(m=>m.pack===0).length,0,target);
    }
    for(const s of mob)expect(c.recordKill(s.id)).toBe(true);
    if(room.chief)break;
    for(const obj of room.objects??[])if(!c.state.run!.events[obj.id])expect(c.inspectObject(obj.id,obj)).toBe(true);
    if(room.escort)for(let i=0;i<240&&!c.roomClear();i++)c.advanceEscort(.1,c.state.run!.escortX??room.escort.start,room.escort.y,false);
    expect(c.enterRoom(room.exits.length===2?side:room.exits[0])).toBe(true);
  }
  expect(c.state.result?.reason).toBe('victory');
  return calls;
}

describe('炉纹与追令的实际收支',()=>{
  it('分歧通关后熔铸同一件装备，拒绝未领、同印两次、同套、越权、余额不足和重复支付',()=>{
    const c=home();
    const [one,two,three]=crossings.map(d=>d.id);
    for(const i of [0,1,2]){
      expect(walk(c,i,'risk')).toEqual([]);
      expect(hasForgeMark(c.state,crossings[i].id)).toBe(true);
      expect(c.state.run?.events.forgeSeal).toBe(true);
      expect(c.returnTown()).toBe(true);
    }
    const a=restore(c),g=a.state.gear!,piece=g.items.find(it=>it.slot==='weapon'&&it.setId==='hearth')!;
    expect(a.equipRelic(piece.id)).toBe(true);
    const commit=()=>a.transferSet(piece.id,two,[three,one]);
    const before=structuredClone(a.state);
    expect(a.transferSet(piece.id,two,[three,three])).toBe(false);
    expect(a.transferSet(piece.id,one,[two,three])).toBe(false);
    expect(a.transferSet(piece.id,crossings[5].id,[one,two])).toBe(false);
    expect(a.transferSet(piece.id,two,[one,'__proto__'])).toBe(false);
    piece.locked=true;expect(commit()).toBe(false);delete piece.locked;
    const cash=a.state.runes;a.state.runes=359;expect(commit()).toBe(false);a.state.runes=cash;
    expect(a.state).toEqual(before);
    expect(commit()).toBe(true);
    expect(a.state.gear?.equipped.weapon).toBe(piece.id);
    expect(a.state.gear?.items.find(it=>it.id===piece.id)).toEqual({...piece,setId:'reliquary'});
    expect(a.state.runes).toBe(before.runes-360);
    expect(a.state.gear?.materials).toEqual({...g.materials,dust:g.materials.dust-6,cores:g.materials.cores-1});
    const after=restore(a);
    expect([one,two,three].some(k=>hasForgeMark(after.state,k))).toBe(false);
    expect(after.transferSet(piece.id,three,[one,two])).toBe(false);
    expect(restore(after).state).toEqual(after.state);
  });
  it('六图复刷两路，精英换位、杀序、取回存档及再次结算都按真实击杀记账',()=>{
    for(let i=0;i<6;i++){
      const c=home(),d=crossings[i];
      c.state.clears[d.id]=1;
      expect(walk(c,i,'risk'),d.name).toEqual(['first','last']);
      const r=c.state.run!;
      expect(r.events).toMatchObject({forgeDust:true,forgeCore:true,forgeSeal:true});
      expect(gearFromRun(c.state.gear,r.id)).toHaveLength(1);
      const a=restore(c),before=structuredClone(a.state);
      a.finishRun();
      expect(a.state).toEqual(before);
      expect(a.returnTown()).toBe(true);
      expect(walk(a,i,'road',true)).toEqual(['last','first']);
      const events=a.state.run!.events;
      expect(events.forgeDust||events.forgeCore||events.forgeSeal||events.forgeMark).toBeFalsy();
      expect(a.state.huntSeals).toBe(1);
    }
  });
  it('首轮败退、探索和首领前撤离均不可凭空取得炉印',()=>{
    const c=home(),d=crossings[0];
    expect(c.enterDungeon(d.id,'challenge')).toBe(true);
    expect(c.finishRun('victory')).toBeNull();
    expect(c.finishRun('death')?.reason).toBe('death');
    expect(hasForgeMark(c.state,d.id)).toBe(false);
    c.returnTown();expect(c.enterDungeon(d.id,'explore')).toBe(true);
    expect(c.finishRun('retreat')?.reason).toBe('retreat');
    expect(hasForgeMark(restore(c).state,d.id)).toBe(false);
  });
});
