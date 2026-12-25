// Cross-check actual files and classify observations before drawing conclusions.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
const here=path.dirname(fileURLToPath(import.meta.url)),read=f=>JSON.parse(fs.readFileSync(path.join(here,f),'utf8')),hash=b=>createHash('sha256').update(typeof b==='string'?b:JSON.stringify(b)).digest('hex');
const old=read('baseline-prep.json'),now=read('candidate-prep.json'),court=read('candidate-native-wall.json'),original=read('baseline-native-wall.json');
const compactMotion=['motion','blade','dive'].map(k=>{
 const x=read('baseline-'+k+'-input.json'),y=read('candidate-'+k+'-input.json');
 return {name:k,frames:x.states.length,fixture:x.fixtureSha||x.sha256,sameHash:(x.fixtureSha||x.sha256)===(y.fixtureSha||y.sha256),identicalActionFrames:hash(x.states)===hash(y.states),identicalActionsAndCollisions:hash(x.events)===hash(y.events),physicalKeysIdentical:hash(x.keys)===hash(y.keys),actualContacts:y.events.filter(e=>e.type==='hit'&&e.who==='player').map(e=>[e.f,e.move,e.target,e.amount]),firstActualJump:y.events.find(e=>e.move==='jump'&&e.type==='action')?.f,actualLanding:y.events.filter(e=>e.type==='land'&&e.who==='player').map(e=>[e.f,e.move??null])};
});
const main=now.scenarios.map(a=>{
 const was=old.scenarios.find(x=>x.id===a.id),wall=court.results.find(x=>x.id===a.definition),prewall=original.results.find(x=>x.id===a.definition),ps=a.phaseSamples;
 return {id:a.definition,fixtureMatches:hash(fs.readFileSync(path.join(here,a.id+'-earned.json'),'utf8'))===a.source.checkpointSha,priorFirst:was.crossing.tick,currentFirst:a.crossing.tick,firstPhaseTimelineMatches:was.crossing.tick===a.crossing.tick&&a.crossing.tick===wall.phaseEvent?.frame&&prewall.phaseEvent?.frame===was.crossing.tick,phaseStages:wall.stages.map(x=>x.stage),scaleAtOnset:ps[0]?.scale,peakZoom:wall.zoom?.[1],impactTickFromPhase:a.pulses[0]?.frame-a.crossing.tick,impacts:wall.impact.length,unmodifiedHpInShift:!!wall.playerHpRangeDuring&&wall.playerHpRangeDuring[0]===wall.playerHpRangeDuring[1],actualCpuClockMs:wall.elapsedMs,actualCpuClockBoundsMs:wall.intervalMs,inGameTimeDelta:wall.worldDeltaSeconds,baselineHadDirector:!!prewall.observations};
});
const distinct=main.every(a=>a.fixtureMatches&&a.firstPhaseTimelineMatches&&a.phaseStages.join(',')==='draw,break,return'&&a.scaleAtOnset===.25&&a.peakZoom===1.12&&a.impacts===1&&a.impactTickFromPhase===21&&a.unmodifiedHpInShift&&a.actualCpuClockBoundsMs[0]<=1507&&a.actualCpuClockBoundsMs[1]>=1493);
const xyz=compactMotion.every(x=>x.sameHash&&x.identicalActionFrames&&x.identicalActionsAndCollisions&&x.physicalKeysIdentical);
const summary={notes:'Real domain and Air CPU time only; no GPU draw, voice listening, or physical display evidence. The ∼1.5s interval is bounded by one observed wake-up at either edge. Display budget and cold saves are production code. On 60Hz renderer real screenshot and rAF results must be reported separately.',twelvePass:main.length===12&&distinct,nonphaseMotionSame:xyz,bossCheck:main,motion:compactMotion};
fs.writeFileSync(path.join(here,'evidence-summary.json'),JSON.stringify(summary,null,2)+'\n');
console.log('12 checks:',summary.twelvePass,'motion parity:',xyz,'actual contacts:',compactMotion.map(x=>[x.name,x.actualContacts.length]));
if(!summary.twelvePass||!xyz)process.exitCode=1;
