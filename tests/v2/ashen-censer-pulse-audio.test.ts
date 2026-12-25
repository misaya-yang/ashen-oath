import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT} from '../../src/shared/types';
import {Soundscape} from '../../src/game/audio/Soundscape';
import type {CombatEvent,VisualSettings} from '../../src/shared/types';

const raw=readFileSync(new URL('./fixtures/first-mage-greyharbor-mirror-choice.raw.json',import.meta.url));
const low:VisualSettings={effects:false,reducedFlash:true,reducedShake:true,muted:false};
const ladle='censer-0',owner='market/mob2',chainPull=1065,coalDrop=2375,coalBody=285;
const wanted=[chainPull,coalDrop,coalBody];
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
type Arm='remain'|'leave'|'cut';
function route(arm:Arm,settings=low){
 // Real campaign-written save earned Q1 and arrived in Greyharbor. Learn the
 // available lance at level 5 and enter the standard Q2 first room normally.
 expect(createHash('sha256').update(raw).digest('hex')).toBe('e8e92d5e45e3c07106a816558462f93e3cae7dff93669a21f0316b91278ed591');
 const c=new Campaign(JSON.parse(raw.toString()),null);
 expect([c.state.classId,c.state.level,c.state.route,c.state.town,c.state.quests.q1]).toEqual(['mage',4,'town','greyharbor','complete']);
 expect(c.equipSkill(null,3)).toBe(true);expect(c.learn('storm_lance',3)).toBe(true);
 const scribe=c.currentTown().peoplePositions.scribe;c.setTownPosition(scribe.x,scribe.y);
 expect(c.acceptQuest('q2','scribe')).toBe(true);expect(c.enterDungeon('belltower','standard')).toBe(true);
 expect([c.state.difficulty,c.currentRoom()?.key,c.state.clears.belltower||0]).toEqual(['standard','market',0]);
 // First-visit loadout and genuine market priest; isolate its actual ladle move. 
 const enemy=c.spawns().find(e=>e.id===owner)!;
 const game=new CombatSystem({player:c.getLoadout(),enemies:[{...enemy,x:780,y:445,authoredMoves:true,definition:{...enemy.definition,speed:0,moves:enemy.definition.moves.filter(m=>m.id===ladle)}}],
   width:c.currentRoom()!.width||1280,difficulty:c.state.difficulty,spawn:{x:480,y:445},seed:c.state.runCounter+17});
 const a=adapter(),journal:(CombatEvent&{t:number})[]=[],frames=[];let lock=-1,paid=0;
 try{
  for(let t=0;t<240;t++){
   const cast=lock>=0&&t===lock+9,dist=lock>=0?t-lock:-100,before=game.player.mana;
   // Face toward the priest to interrupt; cast the same art away on the control. 
   if(cast)game.player.dir=arm==='cut'?1:-1;
   game.update(1/60,{...EMPTY_INPUT,x:arm==='leave'&&dist>=25&&dist<70?1:0,skill:cast?3:null});
   if(cast)paid=before-game.player.mana;
   const batch=game.drainEvents(),f=game.snapshot;
   journal.push(...batch.map(e=>({...e,t})));if(lock<0&&batch.some(e=>e.moveId===ladle&&e.phase==='windup'))lock=t;
   frames.push({p:{x:f.player.x,y:f.player.y,z:f.player.z,hp:f.player.hp,mana:f.player.mana},
     foes:f.enemies.map(e=>[e.uid,e.x,e.y,e.z,e.hp,e.action?.id,e.action?.phase]),
     marks:f.zones.filter(z=>z.owner===owner).map(({id,x,y,kind,active,life})=>({id,x,y,kind,active,life}))});
   a.advance(t);a.sound.consume(batch,settings,f.player);if(lock>=0&&t>lock+92)break;
  }
  a.advance(352);expect(a.sound.activeVoices).toBe(0);expect(a.panners.every(p=>p.disconnected)).toBe(true);
 }finally{game.dispose();a.sound.destroy();}
 const find=(type:string,phase?:string)=>journal.find(e=>e.moveId===ladle&&e.actorId===owner&&e.type===type&&e.phase===phase);
 const at=(t:number)=>a.voices.filter(v=>v.t===t);
 return {journal,frames,paid,voices:a.voices,at,wind:find('action','windup'),strike:find('action','strike'),preview:find('zone','pulse'),hit:find('hit'),
  signs:a.voices.filter(v=>wanted.includes(v.freq))};
}


it('墓市提灯祷告：先在司祭手里响链，真落炉才在锁点响，上一拍亮起的地印不先炸',()=>{
 const remain=route('remain'),leave=route('leave'),wind=remain.wind!,cast=remain.strike!,preview=remain.preview!;
 expect(remain.frames.slice(0,wind.t+25)).toEqual(leave.frames.slice(0,wind.t+25));expect([leave.wind,leave.preview,leave.strike]).toEqual([wind,preview,cast]);
 expect(wind).toMatchObject({t:17,kind:'slam',targetX:480,targetY:445});expect(wind.x!-wind.targetX!).toBe(300);
 expect(preview).toMatchObject({t:88,kind:'tell-slam',x:wind.targetX,y:wind.targetY});expect(cast).toMatchObject({t:89,kind:'slam',targetX:wind.targetX,targetY:wind.targetY});
 for(const q of [remain,leave]){
  expect(q.at(preview.t)).toEqual([]);expect(q.signs.map(v=>[v.t,v.freq])).toEqual([[wind.t,chainPull],[cast.t,coalDrop],[cast.t,coalBody]]);
  const [chain,clay,coal]=q.signs,foot=q.frames[cast.t].p;
  expect(chain).toMatchObject({freq:chainPull,to:685,pan:.82,chain:['noise','filter','gain','panner','bus','output']});expect(chain.span).toBeCloseTo(.123,9);
  const pan=Math.max(-.82,Math.min(.82,(cast.targetX!-foot.x)/190));expect(clay.pan??0).toBeCloseTo(pan,10);expect(coal.pan??0).toBeCloseTo(pan*.72,10);
  expect(clay.to).toBe(423);expect(coal.to).toBe(92);expect([clay,coal].every(v=>v.chain[0]==='noise')).toBe(true);expect(clay.span).toBeCloseTo(.074,9);expect(coal.span).toBeCloseTo(.155,9);
 }
 expect(leave.signs[1].pan).toBe(-.82);expect(leave.at(cast.t).map(v=>v.freq)).toEqual([coalDrop,coalBody]);expect(leave.hit).toBeUndefined();
 expect(leave.frames[cast.t].p.hp).toBe(leave.frames[preview.t].p.hp);expect(remain.hit).toMatchObject({t:cast.t,targetId:'player',amount:25});
 expect(remain.frames[preview.t].p.hp-remain.frames[cast.t].p.hp).toBe(25);expect(remain.at(cast.t).map(v=>v.freq)).toEqual([coalDrop,coalBody,735,308,121]);
 expect(remain.signs[1].gain).toBeLessThan(leave.signs[1].gain*.55);
});

it('同档同价雷梭只换出手方向：真拦断保留早链声，无地印脉冲、落炉或受伤；降低效果不漏声',()=>{
 const remain=route('remain'),cut=route('cut');
 expect(remain.wind).toEqual(cut.wind);expect(remain.frames.slice(0,26)).toEqual(cut.frames.slice(0,26));expect(cut.paid).toBe(15);expect(remain.paid).toBe(15);
 expect(cut.journal.find(e=>e.t===46&&e.type==='hit'&&e.targetId===owner)).toMatchObject({actorId:'player',moveId:'storm_lance',amount:98});
 const pose=(t:number)=>cut.frames[t].foes.find(e=>e[0]===owner)?.slice(5);
 expect(pose(45)).toEqual([ladle,'startup']);expect(pose(46)).toEqual([undefined,undefined]);
 expect(cut.preview).toBeUndefined();expect(cut.strike).toBeUndefined();expect(cut.hit).toBeUndefined();expect(cut.signs.map(v=>[v.t,v.freq])).toEqual([[17,chainPull]]);
 const full=route('remain',{...low,effects:true,reducedFlash:false,reducedShake:false});
 expect(full.journal).toEqual(remain.journal);expect(full.voices).toEqual(remain.voices);
 for(const [name,reference] of [['remain',remain],['cut',cut]] as const){
  const muted=route(name,{...low,muted:true});
  expect(muted.journal).toEqual(reference.journal);expect(muted.voices).toEqual([]);
 }
});

