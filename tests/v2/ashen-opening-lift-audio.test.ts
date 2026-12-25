import {describe,expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {Soundscape} from '../../src/game/audio/Soundscape';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {RecordedInput as InputController} from '../v6/support/replayClock';
import type {CombatEvent,VisualSettings} from '../../src/shared/types';

const low:VisualSettings={effects:false,reducedFlash:true,reducedShake:true,muted:false};
type Arm='lift'|'off'|'ordinary'|'chase'|'light';
function replay(arm:Arm,settings=low,quietLanding=false){
  // A new standard Lv1 campaign, the legal first quest and its actual first room.
  const c=Campaign.create('swordsman','standard',null);
  expect(c.acceptQuest('q1','keeper')).toBe(true);expect(c.enterDungeon('rootcourt','standard')).toBe(true);
  expect([c.state.level,c.state.run?.room,c.state.runCounter,c.currentBook().equipped[1]]).toEqual([1,'path',1,'sky_break']);
  const sim=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),width:c.currentRoom()!.width||1280,spawn:{x:176,y:445},
    difficulty:c.state.difficulty,seed:c.state.runCounter+17});
  const p=sim.player,input=new InputController(new EventTarget() as Window),sound=new Soundscape({} as never);
  const mix=sound as unknown as {ready():boolean;note(f:number,...a:unknown[]):void;rustle(f:number,...a:unknown[]):void};
  const ready=vi.spyOn(mix,'ready').mockReturnValue(true),note=vi.spyOn(mix,'note').mockImplementation(()=>{}),
    rustle=vi.spyOn(mix,'rustle').mockImplementation(()=>{});
  const journal:Array<CombatEvent&{tick:number;foot:number}>=[],samples=new Map<number,{tone:number[];noise:number[]}>();
  const tap=(k:string)=>{input.setKey(k,true);input.setKey(k,false);};
  let jump=-1,prefix:unknown,maxZ=0,paid=0,cool=0;
  try{
    input.setKey('KeyD',true);
    for(let tick=0;tick<182;tick++){
      const before=p.stamina;
      if(tick===30){
        prefix=structuredClone(sim.snapshot);
        input.setKey('KeyD',false);
        if(arm==='off'){sim.player.dir=-1;input.setKey('KeyS',true);}
        if(arm==='ordinary'||arm==='chase')input.setKey('KeyW',true);
        tap(arm==='light'?'KeyJ':arm==='ordinary'||arm==='chase'?'MouseHeavy':'KeyI');
        input.setKey('KeyS',false);input.setKey('KeyW',false);
      }
      if(tick===jump||arm==='chase'&&tick===74||quietLanding&&tick===112)tap('Space');
      sim.update(1/60,input.sample());maxZ=Math.max(p.z,maxZ);
      const batch=sim.drainEvents();journal.push(...batch.map(e=>({...e,tick,foot:p.z})));
      if(tick===30){paid=before-p.stamina;cool=p.cooldowns.sky_break||0;}
      if(arm==='chase'&&batch.some(e=>e.type==='hit'&&e.actorId==='player'&&e.moveId==='sword_rise'&&e.data?.impact==='launch'))jump=tick+1;
      note.mockClear();rustle.mockClear();
      sound.consume(batch,quietLanding&&tick>=60&&tick<=90?{...settings,muted:true}:settings);
      if(note.mock.calls.length||rustle.mock.calls.length)samples.set(tick,{tone:note.mock.calls.map(a=>a[0]),noise:rustle.mock.calls.map(a=>a[0])});
    }
  }finally{input.dispose();sim.dispose();sound.destroy();}
  return {journal,samples,prefix,maxZ,paid,cool,ready:ready.mock.calls.length,at:(t:number)=>samples.get(t)??{tone:[],noise:[]},
    movement:[...samples].flatMap(([t,a])=>a.noise.filter(n=>[565,1320,825].includes(n)).map(n=>[t,n])),
    hit:journal.find(e=>e.type==='hit'&&e.actorId==='player'&&e.targetId==='path/mob0'),
    land:journal.filter(e=>e.type==='land'&&e.actorId==='player').map(e=>e.tick)};
}

describe('首个实战房间 · 挑月听见的是自己的离地，不能当作大号普攻',()=>{
  it('同脚位真挑月带人上去再落下，反向打空只切空气；当前W加重击仍站地',()=>{
    const lift=replay('lift'),off=replay('off'),ordinary=replay('ordinary'),light=replay('light');
    for(const arm of [off,ordinary,light])expect(arm.prefix).toEqual(lift.prefix);
    expect([lift.paid,lift.cool,off.paid,off.cool,ordinary.paid]).toEqual([16,4.5,16,4.5,9]);
    expect(lift.hit).toMatchObject({tick:37,amount:50,foot:1,moveId:'sky_break',data:{impact:'break'}});
    expect(lift.journal.find(e=>e.moveId==='sky_break'&&e.phase==='chase')).toMatchObject({tick:37,z:1,targetId:'path/mob0'});
    expect(lift.maxZ).toBeGreaterThan(65);expect(lift.land).toEqual([85]);expect(lift.movement).toEqual([[37,565],[37,1320],[85,825]]);
    expect(lift.at(37).tone).toContain(142);expect(lift.at(37).noise).not.toContain(3400);expect(lift.at(85)).toEqual({tone:[],noise:[825]});
    expect(off.journal.find(e=>e.moveId==='sky_break'&&e.phase==='strike')).toMatchObject({tick:37,foot:0});expect(off.at(37).noise).toContain(2060);
    expect(off.hit).toBeUndefined();expect(off.maxZ).toBe(0);expect(off.land).toEqual([]);expect(off.movement).toEqual([]);
    expect(ordinary.hit).toMatchObject({tick:41,amount:58,foot:0,moveId:'sword_heavy'});expect(ordinary.at(41).tone).toContain(142);
    expect(ordinary.movement).toEqual([]);expect(ordinary.maxZ).toBe(0);expect(light.hit).toMatchObject({foot:0,moveId:'ground_1'});expect(light.movement).toEqual([]);

  });

  it('主动Space普通跳用原落地，不借E身份；关友效照响，静音和中途静音都不补播',()=>{
    const manual=replay('chase');
    expect(manual.journal.find(e=>e.moveId==='jump'&&e.phase==='start')).toMatchObject({tick:74,z:1});
    expect(manual.land).toEqual([129]);expect(manual.at(129)).toEqual({tone:[],noise:[670]});
    expect(manual.movement).toEqual([]);
    const live=replay('lift'),fx=replay('lift',{...low,effects:true}),muted=replay('lift',{...low,muted:true}),
      fade=replay('lift',low,true);
    expect(fx.samples).toEqual(live.samples);expect(muted.journal).toEqual(live.journal);
    expect(muted.samples.size).toBe(0);expect(muted.ready).toBe(0);
    expect(fade.movement).toEqual([[37,565],[37,1320]]);
    expect(fade.land[0]).toBe(85);expect(fade.at(85)).toEqual({tone:[],noise:[]});
    expect(fade.land).toHaveLength(2);expect(fade.at(fade.land[1]).noise).toContain(670);
  });
});
