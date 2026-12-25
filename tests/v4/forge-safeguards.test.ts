import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {quickSalvagePlan,type GearItem} from '../../src/domain/gear';

it('a mixed bag keeps the winning gear, current outfit, upgrades, pity and locks across quick salvage and reload',()=>{
 const entries=new Map<string,string>();
 const disk={getItem:(key:string)=>entries.get(key)??null,setItem:(key:string,value:string)=>{entries.set(key,value);}};
 const c=Campaign.newGame('swordsman','standard',disk);
 const item=(id:string,mix:Partial<GearItem>={}):GearItem=>({id,slot:'weapon',level:0,roll:.2,rarity:'common',...mix});
 c.state.gear={version:1,materials:{iron:2,dust:1,cores:4},equipped:{weapon:'in-hand'},pity:{learning:2},
   items:[item('in-hand'),item('new',{rarity:'rare',roll:.99}),item('learning'),item('old',{level:2}),
     item('spare',{locked:true}),item('melt'),item('boots',{slot:'boots',rarity:'epic'}),
     item('rare',{slot:'boots',rarity:'rare'}),item('last',{slot:'coat'})]};
 c.save();
 const preview=quickSalvagePlan(c.state.gear,'rare');
 expect([...preview.ids]).toEqual(['melt','rare']);
 expect(preview.gain).toEqual({iron:5,dust:2,cores:0});
 expect(c.batchSalvageRelics()).toBe(2);
 const loaded=Campaign.load(disk)!;
 expect(loaded.batchSalvageRelics()).toBe(0);
 expect(loaded.state.gear?.materials).toEqual({iron:7,dust:3,cores:4});
 expect(loaded.state.gear?.pity).toEqual({learning:2});
 expect(loaded.state.gear?.items.map(i=>i.id)).toEqual(['in-hand','new','learning','old','spare','boots','last']);
 expect(loaded.equipBestRelics()).toBe(3);
 expect(loaded.state.gear?.equipped).toEqual({weapon:'new',boots:'boots',coat:'last'});
 expect(loaded.salvageRelic('boots')).toBe(false);
 expect(loaded.removeRelic('boots')).toBe(true);
 const rev=loaded.state.revision;
 expect(loaded.salvageRelic('boots')).toBe(true);
 expect(loaded.state.revision).toBe(rev+1);
 const again=Campaign.load(disk)!;
 expect(again.state.codexShards).toBe(1);
 expect(again.salvageRelic('boots')).toBe(false);
 expect(again.state.codexShards).toBe(1);
});
