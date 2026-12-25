import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {expect,it,vi} from 'vitest';
import {wireTrial} from '../v6/support/legacy-wire-witness';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {VisualReplayInput as InputController} from '../v6/support/visualReplay';
import {Soundscape} from '../../src/game/audio/Soundscape';
import {StarterMageSignatures} from '../../src/game/vfx/starterMageSignatures';
import {content} from '../../src/data/content';
import type {CombatEvent,VisualSettings} from '../../src/shared/types';

const raw=readFileSync(new URL('./fixtures/first-mage-kiln-frost-mark.raw.json',import.meta.url));
type Case={walk:number;row:number;e:number;q:number;r:number;dir?:'KeyW'|'KeyS'};
const base:Case={walk:48,row:40,e:198,dir:'KeyW',q:180,r:272};
const low:VisualSettings={effects:false,reducedFlash:true,reducedShake:true,muted:false};
type Noise=readonly [from:number,to:number,duration:number,gain:number,q?:number,pan?:number];
type Note=readonly [from:number,to:number,duration:number,gain:number,w?:OscillatorType,delay?:number];
const snap=5685;
function play(o:Case,settings=low){
  expect(createHash('sha256').update(raw).digest('hex')).toBe('b853f7325a980426b0673b538dbaaba28fa79b32d9f1886ec45762b562274c41');
  const c=new Campaign(JSON.parse(raw.toString()),null);
  expect([c.state.classId,c.state.level,c.state.difficulty,c.currentRoom()?.key]).toEqual(['mage',1,'standard','kiln']);
  const s=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),width:c.currentRoom()!.width||1280,
    difficulty:'standard',seed:c.state.runCounter+17,spawn:{x:176,y:445}});
  s.restore(c.checkpoint()!);
  const i=new InputController(new EventTarget() as Window);
  const sound=new Soundscape({} as never),audio=sound as unknown as {ready():boolean;rustle(...v:Noise):void;note(...v:Note):void};
  const ready=vi.spyOn(audio,'ready').mockReturnValue(true),noise=vi.spyOn(audio,'rustle').mockImplementation(()=>{}),
    note=vi.spyOn(audio,'note').mockImplementation(()=>{});
  const heard=new Map<number,{noise:Noise[];note:Note[]}>(),feet:Array<readonly [number,number]>=[];
  const tap=(key:string,dir?:string)=>{if(dir)i.setKey(dir,true);i.setKey(key,true);i.setKey(key,false);if(dir)i.setKey(dir,false);};
  const row=o.row>0?'KeyS':'KeyW',steps=[],events:{t:number;e:CombatEvent}[]=[];
  const bolts=()=>s.snapshot.projectiles.filter(p=>p.team==='enemy').map(p=>({...p}));
  try{
    i.setKey('KeyD',true);i.setKey(row,true);
    for(let t=0;t<o.r+84;t++){
      if(t===o.walk)i.setKey('KeyD',false);if(t===Math.abs(o.row))i.setKey(row,false);
      if(t===o.q)tap('KeyQ');if(t===o.e)tap('KeyE',o.dir);if(t===o.r)tap('KeyR');
      const pre=bolts(),mana=s.player.mana;
      s.update(1/60,i.sample());
      const post=bolts();
      steps.push({pre,post,paid:mana-s.player.mana,cd:s.player.cooldowns.spark_chain||0});
      const batch=s.drainEvents(),hero=s.snapshot.player;
      events.push(...batch.map(e=>({t,e})));feet.push([hero.x,hero.y]);
      noise.mockClear();note.mockClear();sound.consume(batch,settings,hero);
      if(noise.mock.calls.length||note.mock.calls.length)heard.set(t,{noise:noise.mock.calls.slice(),note:note.mock.calls.slice()});
    }
  }finally{i.dispose();s.dispose();sound.destroy();}
  const of=(f:(e:CombatEvent)=>boolean)=>events.filter(({e})=>f(e));
  return {steps,events,feet,heard,ready:ready.mock.calls.length,
    snaps:[...heard].flatMap(([t,v])=>v.noise.filter(n=>n[0]===snap).map(r=>[t,r] as const)),
    arcs:of(e=>e.phase==='arc'&&e.moveId==='spark_chain'),cut:of(e=>e.kind==='frost-relay-arrow'),
    hurt:of(e=>e.type==='hit'&&e.targetId==='player').filter(v=>v.t>=o.r)};
}
// The old kiln roster/path no longer aligns all three moving bodies. Preserve
// the real save and separately control the position of a live arrow through
// an actual paid chain (no fabricated intercept events or hidden click).
it.each(['exact','margin'] as const)('实导线在身体之间截实箭（%s），消耗第三跳而不伤放箭者',lane=>{
 const a=wireTrial(lane);expect(a.paid).toBe(12);expect(a.cd).toBe(4.5);
 expect(a.arcs.map(v=>[v.e.targetId,v.e.data?.conducted])).toEqual([['conductor',false],['relay',true]]);
 expect(a.cut).toHaveLength(1);const {t,e}=a.cut[0];expect(t-a.t2).toBeGreaterThan(0);expect(t-a.t2).toBeLessThan(9);
 const bolt=a.steps[t].pre.find(x=>x.id===e.data?.arrow)!;expect(e).toMatchObject({targetId:'bow',phase:'intercept'});
 expect(a.steps[t].post.some(x=>x.id===bolt.id)).toBe(false);
 expect(Math.abs(e.x!-bolt.x)).toBeLessThanOrEqual(2.01);expect(e.y).toBeCloseTo(bolt.y);expect(e.z).toBeCloseTo(bolt.z);
 const arc=a.arcs[1].e,u=(e.x!-arc.x!)/(arc.targetX!-arc.x!);expect(u).toBeGreaterThan(.12);expect(u).toBeLessThan(.88);
 expect(a.events.some(v=>v.t===t&&v.e.type==='hit'&&v.e.targetId==='bow')).toBe(false);
});
it('旧炭窑实际入场仍放真实火箭；越高、碰端点、无霜、太早或太迟不切也不吞第三跳',()=>{
 const old=play(base);expect(old.events.some(v=>v.e.moveId==='cinderbow-0')).toBe(true);expect(old.cut).toEqual([]);
 for(const q of ['high','edge','no-frost','early','late']as const){const a=wireTrial(q);expect(a.cut).toEqual([]);expect(a.snaps).toEqual([]);
 expect(a.arcs.map(v=>v.e.targetId)).toEqual(['conductor','relay','spare']);}
});
function renderWire(event:CombatEvent,time:number,full=false){
  const m=new StarterMageSignatures(),lines:number[][][]=[],draw:number[][][]=[];
  let path:number[][]=[];
  const g={
    lineStyle(){return g;},fillStyle(){return g;},beginPath(){path=[];return g;},
    moveTo(x:number,y:number){path.push([x,y]);return g;},lineTo(x:number,y:number){path.push([x,y]);return g;},
    strokePath(){lines.push(path);return g;},fillPath(){draw.push(path);return g;},closePath(){return g;},
  };
  m.consume([event]);m.draw(g as unknown as Parameters<typeof m.draw>[0],{time},{effects:full,reducedFlash:!full});
  return {lines,draw};
}
it('截弧火花只读真截箭收据、钉在正飞弹的实际 x/y−z；高低效果都无鬼影',()=>{
  const c=wireTrial('exact').cut[0].e,g=[c.x!,c.y!-c.z!];
  for(const full of [false,true]){
    const z=renderWire(c,c.time,full);
    expect(z.lines.slice(0,4).map(v=>v[0])).toEqual([g,g,g,g]);
    expect(z.lines.flat().every(([x,y])=>Math.abs(x-g[0])<14&&Math.abs(y-g[1])<14)).toBe(true);
    expect(z.draw).toHaveLength(1);
    expect(renderWire(c,c.time-.001,full)).toEqual({lines:[],draw:[]});
    expect(renderWire(c,c.time+.18,full)).toEqual({lines:[],draw:[]});
    for(const e of [{...c,kind:'bow-cut'},{...c,type:'hit' as const},{...c,data:{arrow:0}}])
      expect(renderWire(e,c.time,full)).toEqual({lines:[],draw:[]});
  }
  expect(content.skills.spark_chain.description).toContain('代价是放弃第三跳');
});

it('炭窑仅实际截箭点响短脆裂，两种真接触保留原导线/伤，不给预报、空线或静音附加音',()=>{
 for(const o of ['exact','margin'] as const){
  const a=wireTrial(o),{t,e}=a.cut[0];expect(e.data?.arrow).toBeGreaterThan(0);
  expect(a.snaps.map(r=>r[0])).toEqual([t]);
  const dx=e.x!-a.feet[t][0],dy=(e.y!-a.feet[t][1])*1.6,
    dist=Math.max(.42,1/(1+Math.max(0,Math.hypot(dx,dy)-38)/220)),pan=Math.max(-.82,Math.min(.82,dx/190));
  expect(a.snaps[0][1]).toEqual([5685,2760,.049,.077*dist,1.90,pan]);
  // The field still ticks all three slots; the arrow spends the last one.
  // A failed arc search (or spent relay) never plays normal arc thunder.
  const field=a.events.filter(({e})=>e.type==='zone'&&e.moveId==='spark_chain'&&e.kind==='chain'&&e.phase==='pulse');
  expect(field).toHaveLength(5);
  for(const {t:beat} of field){
   const real=Number(a.arcs.some(v=>v.t===beat));
   expect(a.heard.get(beat)?.noise.filter(v=>v[0]===5200).length??0).toBe(real);
   expect(a.heard.get(beat)?.note.filter(v=>v[0]===640).length??0).toBe(real);
  }
  expect(a.events.some(x=>x.t===t&&x.e.type==='hit'&&x.e.targetId===e.targetId)).toBe(false);
 }
 const a=wireTrial('exact'),full=wireTrial('exact',{...low,effects:true,reducedFlash:false,reducedShake:false}),muted=wireTrial('exact',{...low,muted:true});
 expect(full.events).toEqual(a.events);expect(full.heard).toEqual(a.heard);
 expect(muted.events).toEqual(a.events);expect(muted.heard.size).toBe(0);expect(muted.ready).toBe(0);
});
