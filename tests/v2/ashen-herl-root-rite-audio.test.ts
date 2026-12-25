import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {content} from '../../src/data/content';
import {EMPTY_INPUT} from '../../src/shared/types';
import {Soundscape} from '../../src/game/audio/Soundscape';
import type {CombatEvent,VisualSettings} from '../../src/shared/types';

const low:VisualSettings={effects:false,reducedFlash:true,reducedShake:true,muted:false};
const rite='rootwarden-rite',king='chief/chief',root=875,tear=2865,dirt=510;
const signatures={
 sword:['first-rootcourt-chief-thorn','74ac707e61b10e19edba1ea1c679110302ae379b0254ff054079e2b0bfe905b2'],
 mage:['first-mage-herl-hound-earned','8862f0020d83c1f962b3123ca6cc09bb9a5745810a6337a16a1f297e437e724f'],
} as const;
class Param{
 value=0;begin=NaN;end=NaN;until=NaN;peak=0;
 setValueAtTime(v:number){this.begin=v;this.peak=Math.max(this.peak,v);}
 exponentialRampToValueAtTime(v:number,at:number){this.end=v;this.until=at;this.peak=Math.max(this.peak,v);}
 setTargetAtTime(v:number){this.value=v;}
}
type Kind='noise'|'note'|'filter'|'gain'|'panner'|'bus'|'output';
class Probe{
 gain=new Param();frequency=new Param();pan=new Param();Q={value:0};
 next?:Probe;onended?:()=>void;stopAt=Infinity;disconnected=false;
 constructor(readonly kind:Kind,private readonly record:(p:Probe,at:number)=>void){}
 connect(n:Probe){this.next=n;return n;}
 disconnect(){this.next=undefined;this.disconnected=true;}
 start(at:number){this.record(this,at);}
 stop(at=0){this.stopAt=at;}
}
function adapter(){
 let t=0,gains=0;
 const voices:{t:number;freq:number;to:number;span:number;gain:number;pan:number|null;chain:Kind[]}[]=[],sources:Probe[]=[],panners:Probe[]=[];
 const node=(kind:Kind)=>new Probe(kind,(source,at)=>{
  sources.push(source);
  const chain:Probe[]=[];for(let n:Probe|undefined=source;n;n=n.next)chain.push(n);
  const f=chain.find(n=>n.kind==='filter'||n.kind==='note')!.frequency;
  voices.push({t,freq:f.begin,to:f.end,span:f.until-at,gain:chain.find(n=>n.kind==='gain')!.gain.peak,
   pan:chain.find(n=>n.kind==='panner')?.pan.begin??null,chain:chain.map(n=>n.kind)});
 });
 const destination=node('output');
 const context={state:'running',sampleRate:48000,get currentTime(){return t/60;},destination,
  createGain:()=>node(gains++===0?'bus':'gain'),createBuffer:(_ch:number,n:number)=>({getChannelData:()=>new Float32Array(n)}),
  createBufferSource:()=>node('noise'),createBiquadFilter:()=>node('filter'),createOscillator:()=>node('note'),
  createStereoPanner:()=>{const a=node('panner');panners.push(a);return a;}};
 return {voices,panners,sound:new Soundscape({sound:{context,destination}} as never),
  advance(n:number){t=n;for(const a of sources)if(!a.disconnected&&a.stopAt<=t/60)a.onended?.();}};
}
type Arm='out'|'in'|'cut'|'late'|'mage';
function route(arm:Arm,settings=low){
 const key=arm==='mage'?'mage':'sword',[file,expected]=signatures[key];
 const raw=readFileSync(new URL(`./fixtures/${file}.raw.json`,import.meta.url));
 expect(createHash('sha256').update(raw).digest('hex')).toBe(expected);
 const c=new Campaign(JSON.parse(raw.toString()),null);
 expect([c.state.classId,c.state.difficulty,c.state.run?.dungeon,c.currentRoom()?.key,c.spawns()[0]?.definition.id])
  .toEqual([arm==='mage'?'mage':'swordsman','standard','rootcourt','chief','rootwarden']);
 // Use the real character loadout but isolate the authored rite; V3 replaced the old multi-move script.
 const def=content.bosses.rootwarden,g=def.graph!,chapter=c.getLoadout(),frozen={...def,speed:0,graph:{...g,moves:g.moves.filter(m=>m.id===rite)}};
 const s=new CombatSystem({player:chapter,enemies:[{id:king,definition:frozen,pack:0,x:700,y:445,authoredMoves:true}],width:1440,
 difficulty:'standard',spawn:{x:460,y:445},seed:19});const b=s.enemies[0];b.hp=b.maxHp*(arm==='mage'?1:.8);
 const a=adapter(),frames=[],journal:(CombatEvent&{t:number})[]=[];let origin=-1,burstTick=-1,attempt=false;
 try{
  for(let t=0;t<1050;t++){
   const p=s.player,z=s.snapshot.zones.find(z=>z.owner===king&&z.kind==='ritual-circle'&&z.delay>0);
   if(z&&z.delay<.7){
    p.x=arm==='in'?z.x+52:z.x+500;p.y=z.y;
    if(!attempt&&arm==='cut'&&z.delay<=1/60+1e-8){const node=s.enemies.find(x=>x.statuses.anchor>0)!;
     s.hit(node,{attacker:p,move:'ground_1',amount:999,poise:2,dir:1,element:'sword'});attempt=true;}
   }
   if(!attempt&&arm==='late'&&burstTick>=0){const node=s.enemies.find(x=>x.statuses.anchor>0);
     if(node)expect(s.hit(node,{attacker:p,move:'ground_1',amount:999,poise:2,dir:1,element:'sword'})).toBe(false);attempt=true;}
   s.update(1/60,{...EMPTY_INPUT});const batch=s.drainEvents(),f=s.snapshot;
   if(batch.some(e=>e.kind==='ritual-anchor'&&e.phase==='mark'))origin=t;
   if(batch.some(e=>e.kind==='ritual-circle'&&e.phase==='pulse'))burstTick=t;
   frames.push({time:f.time,x:p.x,y:p.y,z:p.z,hp:p.hp,bossHP:b.hp,opening:b.statuses.opening||0,
    nodes:f.enemies.filter(e=>e.statuses.anchor).map(e=>[e.uid,e.x,e.y,e.hp,e.dead])});
   journal.push(...batch.map(e=>({...e,t})));a.advance(t);a.sound.consume(batch,settings,p);
   if(origin>=0&&t>origin+305)break;
  }
  a.advance(850);expect(a.sound.activeVoices).toBe(0);expect(a.panners.every(p=>p.disconnected)).toBe(true);
 }finally{s.dispose();a.sound.destroy();}
 const find=(type:string,phase?:string,kind?:string)=>journal.find(e=>e.actorId===king&&e.moveId===rite&&e.type===type&&e.phase===phase&&e.kind===kind);
 const at=(t:number)=>a.voices.filter(v=>v.t===t).map(v=>v.freq);
 return {journal,frames,voices:a.voices,at,mark:find('zone','mark','ritual-anchor')!,wind:find('action','windup','ritual')!,
   stage:find('zone','pulse','ritual-anchor')!,cast:find('action','strike','ritual')!,surge:find('zone','pulse','ritual-circle'),
   cleanup:find('zone','pulse','anchor-life'),heal:find('heal'),wound:find('hit'),
   breakNote:journal.find(e=>e.actorId===king&&e.text==='誓结破裂 · 反击')};
}

it('首王真正结根时木土由右侧结点传来，而非站桩挥砍；4.5秒后只在活脉冲裂地',()=>{
 const a=route('out'),b=route('in'),mark=a.mark,burst=a.surge!;
 expect(mark.t).toBeLessThan(a.stage.t);expect(a.cast.t).toBe(a.stage.t+1);expect(a.cleanup!.t).toBeGreaterThan(burst.t);
 expect(a.surge).toEqual(b.surge);expect(a.frames.slice(0,mark.t+100)).toEqual(b.frames.slice(0,mark.t+100));
 expect(burst.t-mark.t).toBe(266);expect(burst.time-mark.time).toBeCloseTo(266/60,9);expect(a.frames[mark.t].nodes[0]).toEqual(['chief/chief-anchor-1',mark.x,mark.y,expect.any(Number),false]);
 for(const q of [a,b]){
  expect(q.at(mark.t)).toContain(root);expect(q.at(q.stage.t)).not.toContain(tear);expect(q.at(q.cast.t)).not.toContain(tear);
  expect(q.at(q.cleanup!.t)).not.toContain(tear);expect(q.heal!.amount).toBe(Math.round(content.bosses.rootwarden.hp*.055));
 }
 const voice=a.voices.find(v=>v.t===mark.t&&v.freq===root)!,panned=(x:number)=>Math.max(-.82,Math.min(.82,x/190));
 expect(voice).toMatchObject({pan:panned(mark.x!-a.frames[mark.t].x),to:232,chain:['noise','filter','gain','panner','bus','output']});
 expect(voice.span).toBeCloseTo(.142,9);expect(a.wound).toBeUndefined();expect(b.wound).toMatchObject({t:burst.t,targetId:'player'});
 expect(b.wound!.amount).toBeGreaterThan(0);expect(a.at(burst.t).slice(0,2)).toEqual([tear,dirt]);expect(b.at(burst.t).slice(0,2)).toEqual([tear,dirt]);
 const edge=a.voices.find(v=>v.t===burst.t&&v.freq===tear)!,close=b.voices.find(v=>v.t===burst.t&&v.freq===tear)!;
 expect(edge.pan).toBe(-.82);expect(close.pan).toBeCloseTo(-52/190,6);expect(close.gain).toBeLessThan(edge.gain);
});

it('同一结点及时真打碎没有土裂、迟一固定拍原回血，满血法师绕开无回血仍是真土裂',()=>{
 const win=route('cut'),late=route('late'),mage=route('mage');
 const due=late.surge!.t;expect(win.mark).toEqual(late.mark);expect(win.frames.slice(0,due-1)).toEqual(late.frames.slice(0,due-1));
 expect(win.breakNote!.t).toBeGreaterThanOrEqual(due);expect(win.frames[win.breakNote!.t].opening).toBe(4.5);
 expect(win.surge).toBeUndefined();expect(win.heal).toBeUndefined();expect(win.cleanup).toBeUndefined();expect(win.voices.filter(v=>v.freq===tear||v.freq===dirt)).toEqual([]);
 expect(late.heal).toMatchObject({t:due,amount:Math.round(content.bosses.rootwarden.hp*.055)});expect(late.at(due).slice(0,2)).toEqual([tear,dirt]);
 expect(mage.surge).toBeDefined();expect(mage.frames[mage.surge!.t].bossHP).toBe(content.bosses.rootwarden.hp);expect(mage.heal).toBeUndefined();expect(mage.wound).toBeUndefined();
 expect(mage.at(mage.surge!.t)).toEqual([tear,dirt]);expect(mage.at(mage.cleanup!.t)).toEqual([]);
});

it('生根声必须有同拍真起式和实际生根，友效不影响，静音不生成音源',()=>{
 const a=route('out'),full=route('out',{...low,effects:true,reducedFlash:false,reducedShake:false}),mute=route('out',{...low,muted:true});
 expect(full.journal).toEqual(a.journal);expect(full.voices).toEqual(a.voices);
 expect(mute.journal).toEqual(a.journal);expect(mute.voices).toEqual([]);
 const {mark,wind}=a,p=a.frames[mark.t],ad=adapter();
 try{
  for(const [i,events] of [[mark],[wind],[{...mark,x:NaN},wind],[{...mark,actorId:'player'},wind],[mark,{...wind,time:wind.time-.08}]].entries()){
   const t=50+i*50;ad.advance(t);ad.sound.consume(events.map(e=>({...e,time:e.time-wind.time+t/60})),low,p);
  }
  expect(ad.voices.filter(v=>v.freq===root)).toEqual([]);
  ad.advance(320);ad.sound.consume([mark,mark,wind].map(e=>({...e,time:320/60})),low,p);
  expect(ad.voices.filter(v=>v.freq===root).map(v=>[v.t,v.freq])).toEqual([[320,root]]);
 }finally{ad.sound.destroy();}
});
