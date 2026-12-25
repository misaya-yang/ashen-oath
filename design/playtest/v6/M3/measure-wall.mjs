// Measure the real native monotonic clock on the CPU alongside 12 product combat systems;
// no browser, no GPU and no claim about image presentation. Present wall rAF separately.
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { createServer } from 'vite';

const here=path.dirname(fileURLToPath(import.meta.url)),base=path.resolve(here,'../../../..');
const root=process.env.CAMPAIGN_ROOT || base,tag=process.argv[2],stress=process.argv.includes('--hitches');
if(!['baseline','candidate'].includes(tag))throw Error('expected baseline or candidate');
const data=JSON.parse(fs.readFileSync(path.join(here,'baseline-prep.json'),'utf8')).scenarios;
const ss=await createServer({root,configFile:false,appType:'custom',logLevel:'error',server:{middlewareMode:true,watch:null,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
const r=v=>Math.round(v*1000)/1000,slug=x=>createHash('sha256').update(x).digest('hex'),quant=(v,q)=>v.slice().sort((a,b)=>a-b)[Math.floor((v.length-1)*q)];
let battles=[];
try{
 const [{Campaign},{CombatSystem},{InputController},{chosenBoons},{displayTickBudget}]=await Promise.all(['domain/Campaign','game/combat/CombatSystem','game/combat/bindings','data/vaultBoons','game/rendering/framePacing'].map(s=>ss.ssrLoadModule('/src/'+s+'.ts')));
 battles=data.map(sc=>{
  const raw=fs.readFileSync(path.join(here,sc.id+'-earned.json'),'utf8');
  if(slug(raw)!==sc.source.checkpointSha)throw Error('Checkpoint hash mismatch: '+sc.id);
  const mem=new Map([['ashen_oath_v2',raw]]),camp=Campaign.load({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)}),d=camp.state.run,room=camp.currentRoom(),b=camp.roomBattle();
  const sim=new CombatSystem({roomTactic:camp.currentRoomTactic(),autoExecute:camp.state.settings.autoExecute,player:camp.getLoadout(),boons:chosenBoons(d),enemies:b.enemies,width:room.width||1280,difficulty:d.difficulty||camp.state.difficulty,spawn:{x:176,y:445},training:false,waves:room.waves,seed:camp.state.runCounter+17,wavePacks:b.wavePacks,announceOpeningPack:b.announceOpeningPack});
  sim.restore(camp.checkpoint());
  return {sc,sim,input:new InputController(new EventTarget()),held:new Set(),edge:0,keys:[],stages:[],events:[],f:0,live:false,phase:null,inactive:null,previous:null,first:null,last:null,minZoom:Infinity,maxZoom:-Infinity,total:0,heroHp:null,heroMin:Infinity,heroMax:-Infinity};
 });
 const start=performance.now();let previous=start,debt=0,display=0,gaps=[],overrun=0,nextWake=start+1000/60;const hitches=[];
 const absTime=t=>r(t-start);
 while(performance.now()-start<9000){
  // This is a real timer. The only nominal quantity is the target wake-up rate;
  // a serial run can fairly compare all twelve under the same machine timing.
  const elapsed=performance.now()-start;
  if(stress&&[1650,2650,3650].some((ms,i)=>i===hitches.length&&elapsed>=ms)){
   const at=performance.now();await wait(172);hitches.push({start:r(at-start),actualPauseMs:r(performance.now()-at),liveAtStart:battles.filter(a=>a.live).map(a=>a.sc.definition)});
   nextWake=performance.now();
  }
  await wait(Math.max(0,nextWake-performance.now()));nextWake+=1000/60;
  const now=performance.now(),delta=now-previous;gaps.push(delta);
  const beforeDebt=debt;debt=displayTickBudget(debt,delta);
  const unsim=(beforeDebt+Math.max(0,delta)*.06-debt)/60;
  if(unsim>1e-6){overrun+=unsim;for(const a of battles)a.sim.elapseUnrenderedPhase?.(unsim);}
  while(debt>=1){
   debt--;
   for(const a of battles){
    const {sc,sim,input}=a;
    while(a.edge<sc.keyChanges.length && sc.keyChanges[a.edge][0]<=a.f)a.keys=sc.keyChanges[a.edge++][1];
    const want=new Set(a.keys);
    for(const k of a.held)if(!want.has(k)){input.setKey(k,false);a.held.delete(k);}
    for(const k of want)if(!a.held.has(k)){input.setKey(k,true);a.held.add(k);}
    sim.update(1/60,input.sample());
    for(const e of sim.drainEvents()){
     if(e.type==='phase'&&e.phase==='2'&&!a.phase)a.phase={frame:a.f,at:absTime(now),game:r(e.time),reportedDuration:e.duration??null,heroHp:sim.player.hp,enemyHp:sim.enemies.find(x=>x.boss)?.hp};
     if(e.kind==='oath-phase-impact')a.events.push({kind:e.kind,type:e.type,at:absTime(now),game:r(e.time),frame:a.f});
    }
    a.f++;
   }
  }
  for(const a of battles){
   const s=a.sim.snapshot,p=s.bossTransition;
   if(p){
    if(!a.live)a.first={wall:absTime(now),game:r(s.time),previousWall:absTime(previous),firstElapsed:r(p.elapsed)};
    if(a.stages.at(-1)?.stage!==p.stage)a.stages.push({stage:p.stage,at:absTime(now),elapsed:r(p.elapsed),scale:r(p.scale),zoom:r(p.zoom)});
    a.last={wall:absTime(now),game:r(s.time),elapsed:r(p.elapsed),scale:r(p.scale),zoom:r(p.zoom)};
    a.total++;a.live=true;a.minZoom=Math.min(a.minZoom,p.zoom);a.maxZoom=Math.max(a.maxZoom,p.zoom);
    a.heroMin=Math.min(a.heroMin,s.player.hp);a.heroMax=Math.max(a.heroMax,s.player.hp);
   }else if(a.live&&!a.inactive){a.inactive={wall:absTime(now),game:r(s.time),nextPhase:s.enemies.find(x=>x.boss)?.phase};a.live=false;}
  }
  display++;previous=now;
  if(battles.every(a=>a.phase&&now-start-a.phase.at>1770))break;
 }
 const rows=battles.map(a=>({id:a.sc.definition,fixtureSha:a.sc.source.checkpointSha,phaseEvent:a.phase,first:a.first,stages:a.stages,impact:a.events,last:a.last,cleared:a.inactive,observations:a.total,elapsedMs:a.first&&a.inactive?r(a.inactive.wall-a.first.wall):null,
   intervalMs:a.first&&a.inactive?[r(a.last.wall-a.first.wall),r(a.inactive.wall-a.first.previousWall)]:null,
   worldDeltaSeconds:a.first&&a.inactive?r(a.inactive.game-a.first.game):null,zoom:a.total?[r(a.minZoom),r(a.maxZoom)]:null,playerHpRangeDuring:a.total?[a.heroMin,a.heroMax]:null}));
 const out={method:'Air native Node process, actual performance.now timestamps and real setTimeout; production displayTickBudget, 12 CombatSystems and per-tick InputController from committed earned fixtures. Wall samples are timer observations on the CPU, not browser rAF, render FPS, audio output, or images. Interval brackets first/last active samples (± sampling gap).',platform:process.platform,arch:process.arch,node:process.version,tag,simSource:slug(fs.readFileSync(path.join(root,'src/game/combat/CombatSystem.ts'))),scenePacingSource:slug(fs.readFileSync(path.join(root,'src/game/scenes/Scenes.ts'))),
  realScheduledSamples:display,timerGapMs:{p50:r(quant(gaps,.5)),p95:r(quant(gaps,.95)),max:r(Math.max(...gaps))},excessElapsedSeconds:r(overrun),scheduledRealHitches:hitches,results:rows};
 fs.writeFileSync(path.join(here,tag+(stress?'-native-hitches':'-native-wall')+'.json'),JSON.stringify(out,null,2)+'\n');
 console.log(tag,display,out.timerGapMs,rows.map(a=>[a.id,a.phaseEvent?.frame,a.elapsedMs,a.worldDeltaSeconds,a.impact.length]));
 if(rows.some(a=>!a.phaseEvent||tag==='candidate'&&(!a.cleared||a.impact.length!==1||a.stages.length!==3||a.playerHpRangeDuring[0]!==a.playerHpRangeDuring[1])))process.exitCode=1;
}finally{for(const b of battles){b.input.dispose();b.sim.dispose();}await ss.close();}
