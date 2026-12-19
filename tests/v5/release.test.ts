import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {ContactBodyInk} from '../../src/game/vfx/contactBodyInk';
import type {CombatEvent,VisualSettings} from '../../src/shared/types';
import {vaultStorage} from '../../src/save/storage';

function memory(){
  const records=new Map<string,string>();
  return {getItem:(key:string)=>records.get(key)??null,setItem:(key:string,value:string)=>{records.set(key,value);}};
}

it('recovers a legacy mage once, keeps the original record and carries the paid quest across checkpoints',()=>{
  const store=memory();
  const legacy=JSON.stringify({version:1,classId:'mage',level:7,runes:183,bloodstain:{runes:37},
    flags:{quest_q1:true},skillPoints:6,skills:{rime_bolt:2,falling_sun:1},
    equippedSkills:['falling_sun','rime_bolt'],inventory:{camp_clasp:1},equipment:{charm:'camp_clasp'}});
  store.setItem('ashen_oath_v1',legacy);
  for(let i=0;i<3;i++){
    const c=Campaign.load(store)!;
    expect(c.state.runes).toBe(220);
    expect(c.missionStatus('q1')).toBe('complete');
    expect(c.reportQuest('q1')).toBe(false);
    expect(c.state.books.mage.points).toBe(6);
    expect(c.getLoadout().equipped).toEqual(['rime_bolt',null,null,null,'falling_sun']);
    expect(c.state.equipment.charm).toBe('camp_clasp');
    expect(c.save()).toBe(true);
    expect(store.getItem('ashen_oath_v1')).toBe(legacy);
  }
});

it('reads old story and vault bars without writing and only imports subsequent earnings once',()=>{
  const store=memory(),vault=vaultStorage(store)!;
  const save=(runes:number)=>JSON.stringify({version:2,classId:'swordsman',level:9,runes,
    books:{swordsman:{skills:{sky_break:2,oath_wake:1},equipped:['oath_wake','sky_break'],points:3}},
    forge:{weapon:4,armor:3,flask:1},claims:{'quest:q1':true},quests:{q1:'complete'}});
  store.setItem('ashen_oath_v2',save(340));
  store.setItem('ashen_oath_v2_vault',save(107));
  expect(Campaign.load(store)!.getLoadout().equipped).toEqual(['sky_break',null,null,null,'oath_wake']);
  expect(Campaign.load(vault)!.state.runes).toBe(107);
  expect(store.getItem('ashen_oath_v2')).toBe(save(340));
  expect(store.getItem('ashen_oath_v2_vault')).toBe(save(107));
  expect(Campaign.mergeVaultIntoMain(store)?.mergedRunes).toBe(107);
  expect(Campaign.mergeVaultIntoMain(store)?.mergedRunes).toBe(0);
  const next=Campaign.load(vault)!;
  next.state.runes+=13;next.save();
  expect(Campaign.mergeVaultIntoMain(store)?.mergedRunes).toBe(13);
  const c=Campaign.load(store)!;
  expect(c.state.runes).toBe(460);
  expect(c.state.forge).toEqual({weapon:4,armor:3,flask:1});
  expect(c.reportQuest('q1')).toBe(false);
  expect(c.state.books.swordsman.skills.sky_break).toBe(2);
  expect(Campaign.load(vault)!.state.runes).toBe(120);
});

const hit:CombatEvent={type:'hit',id:5,time:1,actorId:'player',actorClass:'guardian',
  amount:19,dir:1,x:400,y:440,z:72,shieldStroke:'drive'};
function render(event:CombatEvent,options:Partial<VisualSettings>={},dt=.05){
  const lines:number[][]=[],rings:number[][]=[];
  let alpha=0,color=0;
  const g={lineStyle:(_width:number,tint:number,opacity:number)=>{color=tint;alpha=opacity;return g;},
    lineBetween:(...v:number[])=>{lines.push([...v,color,alpha]);return g;},
    strokeEllipse:(...v:number[])=>{rings.push(v);return g;},fillStyle:()=>g,fillCircle:()=>g};
  const pen=g as unknown as Parameters<ContactBodyInk['draw']>[0];
  const ink=new ContactBodyInk();
  ink.consume(event);
  ink.draw(pen,pen,dt,{effects:true,muted:false,reducedFlash:false,reducedShake:false,...options});
  return {lines,rings};
}

it('the gold pressure front follows facing, rises for lift and reaches the ground on drop',()=>{
  const front=(event:CombatEvent)=>render(event).lines.filter(v=>v[4]===0xffb416);
  const drive=front(hit),back=front({...hit,dir:-1});
  expect(drive.length).toBeGreaterThan(8);
  expect(drive.every(([x],i)=>Math.abs(x+back[i][0]-800)<.01)).toBe(true);
  const height=(event:CombatEvent)=>front(event).reduce((sum,v)=>sum+v[1],0)/front(event).length;
  expect(height({...hit,shieldStroke:'lift'})).toBeLessThan(height(hit)-12);
  expect(height({...hit,shieldStroke:'drop'})).toBeGreaterThan(height(hit)+12);
  expect(render({...hit,shieldStroke:'drop'}).rings[0].slice(0,2)).toEqual([400,440]);
  expect(render({...hit,shieldStroke:'brace'}).rings).toHaveLength(1);
  expect(render(hit).rings).toHaveLength(0);
});
it('shield trails never generate false hits, persist after expiry or override reduced effects',()=>{
  const misses:CombatEvent[]=[{...hit,amount:0},{...hit,data:{secondary:true}},{...hit,data:{sharedImpact:true}},
    {...hit,type:'action',phase:'strike'}];
  for(const event of misses)expect(render(event).lines).toHaveLength(0);
  const peak=(weak:boolean)=>Math.max(...render(hit,{reducedFlash:weak}).lines.map(s=>s[5]));
  expect(peak(true)).toBeLessThan(peak(false)*.7);
  expect(render(hit,{effects:false}).lines.length).toBeLessThan(render(hit).lines.length);
  expect(render(hit,{},.25).lines).toHaveLength(0);
});
