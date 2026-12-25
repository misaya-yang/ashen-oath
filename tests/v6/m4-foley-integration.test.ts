import {describe,expect,it,vi} from 'vitest';
import {audioProbe,settleAudio} from './support/offlineAudioProbe';
import {campaignTape} from './support/m4CampaignAudio';
import {Soundscape} from '../../src/game/audio/Soundscape';
import {ImpactSamples} from '../../src/game/audio/ImpactSamples';
import {basename} from 'node:path';
import type {CombatEvent,VisualSettings} from '../../src/shared/types';
const settings:VisualSettings={muted:false,reducedFlash:false,reducedShake:false,effects:true,musicVolume:0,effectsVolume:100};
const groups=(f:string|undefined)=>/^v6-(.+)-[123]\.ogg$/.exec(basename(f??''))?.[1];
type Stub=ReturnType<typeof audioProbe>;
type Program=Parameters<typeof campaignTape>[0];
async function arrange(p:Stub,opts=settings){
 const s=new Soundscape(p.scene);s.configure(opts);s.consume([],opts);
 expect(await settleAudio(()=>p.decoded.filter(f=>f.includes('/sfx/')).length>=69),
   '24 original + 45 delivered variant buffers must be loaded through production code').toBe(true);
 await new Promise<void>(r=>setTimeout(r,0));return s;
}
function replay(program:Program,s:Soundscape,p:Stub,opts=settings){
 return campaignTape(program).map((row)=>{
  p.advance(1+row.frame/60);const start=p.voices().length;
  s.consume(row.events,opts,row.listener);
  const newNodes=p.voices().slice(start);
  return {...row,groups:newNodes.map(n=>groups(n.file)).filter(Boolean),nodes:newNodes};
 });
}
describe('M4 • real old-save combat receipts reach decoded local Foley and routed output',()=>{
 it('a parry and the otherwise identical missed guard never play each other’s sound',async()=>{
  for(const guard of [true,false]){const p=audioProbe();let s:Soundscape|undefined;try{
   s=await arrange(p);const r=replay(guard?'guard':'wound',s,p),step=r.find(q=>q.events.some(e=>guard?e.type==='parry':e.type==='hit'&&e.targetId==='player'));
   expect(step?.frame).toBe(guard?112:94);
   expect(step!.groups).toContain(guard?'parry-ring':'hero-hurt');
   expect(step!.groups).not.toContain(guard?'hero-hurt':'parry-ring');
   const clips=step!.nodes.filter(n=>groups(n.file)=== (guard?'parry-ring':'hero-hurt'));expect(clips).toHaveLength(1);
   expect(clips[0].pathAtStart.at(-1)).toBe(p.out);
  }finally{s?.destroy();p.cleanup();}}
 });
 it.each([['bell','bellsaint','boss-bell'],['frost','frostking','boss-roar']] as const)(
  'native %s phase mixes an authored spatial accent once at +21 ticks, not at threshold or during mute',async(program,boss,group)=>{
  const p=audioProbe();let s:Soundscape|undefined;try{
   s=await arrange(p);const r=replay(program,s,p);
   const changed=r.find(f=>f.events.some(e=>e.type==='phase')),beat=r.find(f=>f.events.some(e=>e.type==='sound'&&e.kind==='oath-phase-impact'&&e.moveId===boss));
   expect(changed).toBeDefined();expect(beat!.frame-changed!.frame).toBe(21);expect(changed!.groups).not.toContain(group);
   const cue=beat!.events.find(e=>e.kind==='oath-phase-impact')!,actual=beat!.nodes.filter(n=>groups(n.file)===group);
   expect(actual).toHaveLength(1);const pan=actual[0].pathAtStart.find(n=>n.typeOf==='stereo');
   expect(Math.sign(pan!.pan.at(1+beat!.frame/60))).toBe(Math.sign(cue.x!-beat!.listener.x));
   const n=p.voices().length;s.consume([cue],{...settings,muted:true},beat!.listener);expect(p.voices()).toHaveLength(n);
   const elements=r.flatMap(f=>f.groups);expect(elements).toContain('fire-burst');if(program==='frost')expect(elements).toContain('ice-shatter');
  }finally{s?.destroy();p.cleanup();}
 });
 it('earned sword hit is panned to the foe, finish differs from first touch, and contact never comes from a swing that missed',async()=>{
  const p=audioProbe();let s:Soundscape|undefined;try{
   s=await arrange(p);const rows=replay('blade',s,p),first=rows[69],last=rows[140];expect(first.events.some(e=>e.type==='hit'&&e.moveId==='ground_3'&&e.amount!>0)).toBe(true);
   // These are real bone enemies, not substitutes for a fresh wound. Their authored material must survive.
   for(const r of [first,last]){
    expect(r.events.find(e=>e.type==='hit'&&e.targetId==='path/mob0')?.data?.material).toBe('bone');
    expect(r.groups.filter(q=>q?.startsWith('flesh-'))).toEqual([]);
    const bone=r.nodes.filter(n=>basename(n.file??'').startsWith('impactPlate_light'));
    expect(bone.length).toBeGreaterThan(0);
    for(const n of bone){const pan=n.pathAtStart.find(q=>q.typeOf==='stereo');
     expect(pan!.pan.at(1+r.frame/60)).toBeGreaterThan(0);expect(n.pathAtStart.at(-1)).toBe(p.out);}}
   expect(rows.slice(0,first.frame).flatMap(r=>r.nodes.filter(n=>basename(n.file??'').startsWith('impactPlate_light')))).toHaveLength(0);
   const start=new Set(rows.flatMap(r=>r.groups).filter(q=>q?.startsWith('blade-')));expect(start.has('blade-light')).toBe(true);expect(start.has('blade-finish')).toBe(true);
  }finally{s?.destroy();p.cleanup();}
 });
 it('a real low-pounce miss opens the hound left of the player; the player’s follow-up is an audible flesh contact on the left',async()=>{
  const p=audioProbe();let s:Soundscape|undefined;try{
   s=await arrange(p);const r=replay('hound',s,p),ip=r.find(q=>q.events.some(e=>e.type==='hit'&&e.targetId==='path/mob1'&&e.actorId==='player'));
   const wound=ip?.events.find(e=>e.type==='hit'&&e.targetId==='path/mob1');expect(wound).toMatchObject({moveId:'ground_1',data:{material:'flesh',opening:true,backAttack:true}});
   expect(wound!.amount!).toBeGreaterThan(0);const samples=ip!.nodes.filter(n=>groups(n.file)==='flesh-tear');expect(samples).toHaveLength(1);
   const pan=samples[0].pathAtStart.find(n=>n.typeOf==='stereo')!;expect(pan.pan.at(1+ip!.frame/60)).toBeLessThan(0);
   expect(samples[0].pathAtStart.at(-1)).toBe(p.out);
   expect(r.slice(0,ip!.frame).some(fr=>fr.groups.includes('flesh-tear'))).toBe(false);
  }finally{s?.destroy();p.cleanup();}
 });
 it('jitter is bounded to ±6% around the requested pitch, not around an unrelated default pitch',async()=>{
  const p=audioProbe();let bank:ImpactSamples|undefined;const rand=vi.spyOn(Math,'random');
  try{bank=new ImpactSamples(p.ctx as unknown as AudioContext,p.out as unknown as GainNode);
   expect(await settleAudio(()=>p.decoded.filter(f=>f.includes('/sfx/')).length>=69)).toBe(true);await new Promise<void>(r=>setTimeout(r,0));
   const rate=1.07,out:number[]=[];
   for(const [i,n] of [0,.5,1-1e-10].entries()){rand.mockReturnValue(n);p.advance(1+i*2);
    expect(bank.play('flesh-tear',.5,[-.75,0,.75][i],rate)).toBe(true);
    const node=p.voices().at(-1)!;expect(groups(node.file)).toBe('flesh-tear');
    expect(node.pathAtStart.find(n=>n.typeOf==='stereo')!.pan.at(1+i*2)).toBeCloseTo([-.75,0,.75][i],5);
    out.push(node.playbackRate.at(1+i*2));}
   expect(out[0]/rate).toBeCloseTo(.94,3);expect(out[1]/rate).toBeCloseTo(1,3);expect(out[2]/rate).toBeCloseTo(1.06,3);
  }finally{rand.mockRestore();bank?.destroy();p.cleanup();}
 });
 it('two contacts below 30 ms merge; when the material contact window reopens combos raise the chosen pitch',async()=>{
  const p=audioProbe();let s:Soundscape|undefined;const rand=vi.spyOn(Math,'random').mockReturnValue(.5);
  try{s=await arrange(p);
   const row=campaignTape('hound').find(r=>r.events.some(e=>e.type==='hit'&&e.actorId==='player'&&e.targetId==='path/mob1'))!;
   const e=row.events.find(e=>e.type==='hit'&&e.targetId==='path/mob1')!;expect(e.data?.material).toBe('flesh');
   const observe=(t:number,n:number)=>{p.advance(t);const k=p.voices().length;
    // Keep the original target, populated hit facts and listener. Only the delivery time / unique
    // receipt ID vary, isolating overlap at the scheduler boundary from the combat move cooldown.
    const duplicate:CombatEvent={...e,id:e.id+n,time:t};
    s!.consume([duplicate],settings,row.listener);return p.voices().slice(k).filter(x=>groups(x.file)?.startsWith('flesh-'));};
   const first=observe(2,1),second=observe(2.029,2),third=observe(2.031,3);
   expect(first.length).toBeGreaterThan(0);expect(second).toHaveLength(0);expect(third.length).toBeGreaterThan(0);
   expect(third[0].playbackRate.at(2.031)).toBeGreaterThan(first[0].playbackRate.at(2));
  }finally{s?.destroy();rand.mockRestore();p.cleanup();}
 });
});
