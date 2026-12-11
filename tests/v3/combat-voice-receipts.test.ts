import {expect,it,vi} from 'vitest';
import {content} from '../../src/data/content';
import {PROFESSIONS,professionLoadout,type ProfessionId} from '../../src/data/professions';
import {Campaign} from '../../src/domain/Campaign';
import {Soundscape} from '../../src/game/audio/Soundscape';
import {normalContactCue} from '../../src/game/audio/CombatVoices';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import type {CombatEvent,VisualSettings} from '../../src/shared/types';

const settings:VisualSettings={effects:false,muted:false,reducedFlash:true,reducedShake:true};
const jobs=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'] as const;
type Job=typeof jobs[number];
function run(who:Job,key:string,x:number,skill?:string){
  const job=who==='swordsman'||who==='mage'?undefined:who;
  const base=job?PROFESSIONS[job].baseClass:who==='mage'?'mage':'swordsman';
  const campaign=Campaign.create(base,'standard',null),b=campaign.currentBook(),aw=base==='mage'?'falling_sun':'oath_wake';
  b.skills[aw]=1;b.equipped[4]=aw;
  const player=job?professionLoadout(campaign.getLoadout(),job,skill?[skill,null,null,null,null]:undefined):campaign.getLoadout();
  const sim=new CombatSystem({player,width:1800,difficulty:'standard',spawn:{x:300,y:440},enemies:[
    {id:'foe',definition:{...content.enemies.ashbone,hp:5000,poise:7500,speed:0,moves:[]},x,y:440,pack:0}
  ]});
  const input=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
  try{
    for(let i=0;i<120;i++){if(i<2)input.setKey(key,i===0);sim.update(1/60,input.sample());events.push(...sim.drainEvents());}
    return events;
  }finally{input.dispose();sim.dispose();}
}
function instrument(){
  const sound=new Soundscape({} as never);
  const impl=sound as unknown as {ready():boolean;note(...v:unknown[]):void;rustle(...v:unknown[]):void;playImpactPunch(...v:unknown[]):void};
  vi.spyOn(impl,'ready').mockReturnValue(true);
  const voices:unknown[][]=[];
  vi.spyOn(impl,'note').mockImplementation((...v)=>{voices.push(['tone',...v]);});
  vi.spyOn(impl,'rustle').mockImplementation((...v)=>{voices.push(['noise',...v]);});
  const hit=vi.spyOn(impl,'playImpactPunch').mockImplementation(()=>{});
  return {sound,voices,hit,receipt(e:CombatEvent,muted=false){voices.length=0;sound.consume([e],{...settings,muted});return [...voices];}};
}
it('all seven real awakenings have distinct onsets and ends; empty casts have no impact and do not double-play a generic sting',()=>{
  const starts=new Set(),ends=new Set();
  for(const job of jobs){
    const p=instrument(),events=run(job,'Space',1600),casts=events.filter(e=>e.kind==='awakening');
    expect(casts.map(e=>e.phase)).toEqual(['formation','volley','volley','volley','volley','finisher','dissolve']);
    expect(events.some(e=>e.type==='hit')).toBe(false);
    for(const e of casts){
      const recorded=p.receipt(e);
      if(e.phase==='dissolve'){expect(recorded).toHaveLength(0);continue;}
      expect(recorded.length).toBeGreaterThan(0);
      expect(recorded.length).toBeLessThanOrEqual(e.phase==='volley'?2:3);
      if(e.phase==='formation')starts.add(JSON.stringify(recorded));
      if(e.phase==='finisher')ends.add(JSON.stringify(recorded));
    }
    expect(p.hit).not.toHaveBeenCalled();
  }
  expect(starts.size).toBe(7);expect(ends.size).toBe(7);
});
it('uses the emitted element for convergence; legitimate adjacent beats survive a shared simulation time while a duplicate stays silent',()=>{
  const p=instrument();
  const [fire,frost,lightning,secondFire]=run('elementalist','Space',1600).filter(e=>e.kind==='awakening'&&e.phase==='volley');
  expect([fire,frost,lightning,secondFire].map(e=>e.element)).toEqual(['fire','frost','lightning','fire']);
  const one=p.receipt(fire),two=p.receipt({...frost,time:fire.time}),three=p.receipt({...lightning,time:fire.time});
  expect(new Set([one,two,three].map(a=>JSON.stringify(a))).size).toBe(3);
  expect(p.receipt({...secondFire,time:fire.time})).toEqual(one);
  expect(p.receipt({...secondFire,time:fire.time})).toHaveLength(0);
  expect(p.receipt({...fire,time:fire.time+2},true)).toHaveLength(0);
});
it('five promoted jobs reach distinguishable primary-contact voices; no material sound is conjured by air, guard or secondary receipts',()=>{
  const contacts=new Set();
  for(const job of jobs.slice(2) as readonly ProfessionId[]){
    const events=run(job,'KeyJ',job==='elementalist'?473:365),miss=run(job,'KeyJ',1500);
    const row=events.find(e=>e.type==='hit'&&e.moveId===job+'_normal_1'&&e.targetId==='foe');
    expect(row,job).toBeDefined();
    expect(miss.every(e=>!normalContactCue(e))).toBe(true);
    const e=row!,cue=normalContactCue(e);
    expect(cue,job).toBeDefined();contacts.add(JSON.stringify(cue));
    for(const variant of [{...e,amount:0},{...e,targetId:undefined},{...e,actorId:'foe'},
      {...e,data:{...e.data,blocked:true}},{...e,data:{...e.data,secondary:true}}])
      expect(normalContactCue(variant)).toBeUndefined();
  }
  expect(contacts.size).toBe(5);
});
it('the three actual gathering spells have different releases before they find any target',()=>{
  const three=new Set();
  for(const [job,skill] of [['paladin','paladin_vortex'],['assassin','assassin_lotus'],['elementalist','elementalist_well']] as const){
    const events=run(job,'KeyU',1600,skill);
    const action=events.find(e=>e.type==='action'&&e.moveId===skill&&e.phase==='strike'&&e.kind==='profession-collapse');
    expect(action,skill).toBeDefined();
    const p=instrument(),voices=p.receipt(action!);
    expect(voices.length).toBeGreaterThan(0);expect(voices.length).toBeLessThanOrEqual(3);
    expect(p.hit).not.toHaveBeenCalled();three.add(JSON.stringify(voices));
  }
  expect(three.size).toBe(3);
});
