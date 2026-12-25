/* Audit every named attack on the shipping story, regional, vault, frontier, patrol and officer factories.
   Each move is isolated from its lottery; all clocks, distance checks, target selection,
   movement, zones, hits and misses are the real CombatSystem, sampled at 60 fixed ticks/s.
   Links are followed normally first; a conditional secondary beat may also be replayed as a
   controlled start (separately labelled so it cannot pass for a naturally chosen move). */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';import path from 'node:path';import {pathToFileURL} from 'node:url';
const root=path.resolve(process.argv[2]||'.'),out=path.resolve(process.argv[3]||'design/playtest/v6/M9/runtime'), variant=process.argv[4]||'after';
const {createServer}=await import(pathToFileURL(path.join(root,'node_modules/vite/dist/node/index.js')));
const s=await createServer({root,configFile:false,logLevel:'error',appType:'custom',server:{middlewareMode:true,watch:null,ws:false,hmr:false},optimizeDeps:{noDiscovery:true}});
const load=x=>s.ssrLoadModule('/src/'+x+'.ts'), loadGame=async(...files)=>Promise.all(files.map(load));
try{
const [{content},{nightHunts,nightRole},{nightChief},{chronicles},{chronicleChief},{aftermathRoutes},{aftermathChief},{districtDungeons},{VAULT_BOSSES,VAULT_ROLES,vaultEnemy,vaultBoss},{regionalReserve,flankingReserve,marchingChief},{deployElitePatrols},{nightPatrol},{Campaign},{CombatSystem},{EMPTY_INPUT},{attackForBeat},art]=await loadGame('data/content','data/nightHunts','game/ai/nightChief','data/chronicles','game/ai/chronicleChief','data/aftermath','game/ai/aftermathChief','data/frontiers','data/vaultEnemies','data/regionalEncounters','data/elitePatrols','data/nightPatrol','domain/Campaign','game/combat/CombatSystem','shared/types','game/ai/BossMoveGraph','game/vfx/hostileStroke');
const spec={hp:1,damage:1,speed:1},run={events:{musterBalanceV6:true},entryLevel:19,difficulty:'standard'},jobs=[];
const add=(key,d,tag,parents=[])=>{if(!d||!d.moves?.length&&!d.graph?.moves?.length)return;jobs.push({key,d,tag,parents});};
const rootSites=Object.values(districtDungeons);
for(const d of Object.values(content.enemies))add('field/'+d.id,d,d.boss?'story boss':d.elite?'elite':'ordinary',rootSites.filter(x=>x.elite===d.id||x.rooms.some(r=>r.foes.some(f=>f.type===d.id))).map(x=>x.id));
for(const d of Object.values(content.bosses))add('march/'+d.id,marchingChief(d,'standard',0,true),'returning story boss');
for(const id of VAULT_BOSSES)add('vault/'+id,vaultBoss(id,spec),'vault boss');
for(const role of VAULT_ROLES){
 const d=vaultEnemy(role,spec),elite=vaultEnemy(role,spec,['swift','echo']);add('vault/'+role,d,'ordinary');add('vault/elite-'+role,elite,'vault elite');
 if(d.reinforcement?.definition)add('vault/add-'+role,d.reinforcement.definition,'summoned');
 const fake=[{definition:{...d,xp:0,reward:0},id:'wave-2/reserve0-0',x:764,y:444,pack:0}];deployElitePatrols(fake,7,'challenge',1);
 if(fake[0].definition.elite)add('patrol/'+role,fake[0].definition,'elite reserve');
}
for(const key of ['bell','tide','ram'])add('specialist/'+key,regionalReserve(key,spec),'specialist');
for(const i of [0,1,2])add('wing/'+i,flankingReserve(i,spec),'specialist');
for(const h of nightHunts)add('night/'+h.id,nightChief(h,run),'night '+nightRole(h));
for(let army=0;army<6;army++){
 const [f,r]=[content.enemies.ashbone,content.enemies.cinderbow].map((definition,i)=>({definition,id:'post1/mob'+i,pack:0,x:560+250*i,y:445}));
 nightPatrol(nightHunts[army*8],'post1',[f,r]);add('night/patrol-'+army+'-lead',f.definition,'night elite');add('night/patrol-'+army+'-wing',r.definition,'night elite');
}
for(const h of chronicles)add('chronicler/'+h.id,chronicleChief(h,run),'chronicle boss');for(const h of aftermathRoutes)add('aftermath/'+h.id,aftermathChief(h,run),'returnee boss');
const cold=JSON.parse(readFileSync(path.join(root,'design/playtest/v6/M7/earned/warehouse.json'),'utf8'));
const c=new Campaign(cold,null),gear=c.getLoadout();

const actualByIdentity=new Map(),walked=new Set,canonical=d=>d.id+'|'+JSON.stringify([d.moves.map(m=>[m.id,m.kind,!!m.detonation,m.animation,m.animationSheet,m.name]),d.graph?.moves.map(m=>[m.id,m.beats.map(b=>[b.id,b.kind,b.name,b.next])])]);
for(const x of jobs)actualByIdentity.set(canonical(x.d),x);
function inventory(foe,where){
 const d=foe.definition;if(!d||!d.moves?.length&&!d.graph?.moves?.length)return;
 const identity=canonical(d),known=actualByIdentity.get(identity);
 if(known){if(!known.parents.includes(where))known.parents.push(where);return;}
 const k='deployed/'+d.id+'/'+jobs.length;
 add(k,d,d.boss?'field variant boss':d.elite?'field variant elite':'field variant ordinary',[where]);actualByIdentity.set(identity,jobs.at(-1));
 if(d.reinforcement?.definition)inventory({definition:d.reinforcement.definition},'spawn from '+k);
}
// Source enumeration also includes procedural deployments, including acquired
// officer capabilities/perks, and the optional abyss allies generated by the native
// vault factory. This is not a claim every unlock was earned during this harness.
const {newDelve,delveDungeon,deployDelve,abyssGuardians}=await load('data/delves');
for(const mode of ['endless','dungeon','tower','bossrush','daily'])for(const diff of ['standard','challenge']){
 for(const wave of (mode==='endless'?[1,2,3,4,5,6,9,11,12,15,18,20,22,25,28,30,34,36,40,45,50,55,60]:[1])){
   const trip=newDelve(mode,12);
   if(mode==='endless')trip.wave=wave;
   if(mode==='tower')trip.band=6;
   const vault=delveDungeon(trip,'greyharbor',diff);
   for(const room of vault.rooms){
    const where=mode+'/'+wave+'/'+room.key;walked.add(where);
    for(const foe of deployDelve(trip,vault,room,[],{difficulty:diff,level:19,staminaV9:true}))inventory(foe,where);
    if(room.objects?.some(o=>o.id===room.key+'-abyss'))for(const f of abyssGuardians(trip,room.key,19))inventory(f,where+'/abyss');
   }
 }
}
// Enumerate source definitions, not a claim the player unlocked these rooms.
for(const site of [...Object.values(content.dungeons),...rootSites])for(const diff of ['standard','challenge']){
 const lookup=new Campaign(structuredClone(cold),null);
 lookup.startExpedition(site,diff);
 const d=lookup.currentDungeon();if(!d)continue;
 for(const room of d.rooms){
  lookup.state.run.room=room.key;const where=site.id+'/'+room.key;walked.add(where);
  for(const foe of lookup.spawns())inventory(foe, where);
 }
}

const report={provenance:{rosterRooms:walked.size,version:variant,test:'Controlled production CombatSystem, 60 Hz; catalogue branches isolated from actual factory without changing attack clocks or damage. Inputs are reproducible. An isolated beat is not a natural graph branch or a browser image.',session:'full attack graph and per-sub-beat public actor/action/zone/projectile origins and hurt receipt',definitions:jobs.length},units:[]};
const r3=x=>Math.round(x*1000)/1000,phaseRecord=(frame,a,other)=>({frame,clock:r3(a.action?.elapsed??0),x:r3(a.x),y:r3(a.y),pose:a.pose,hero:[r3(other.x),r3(other.y),other.hp]}),fps=60;
function runFight(entry,original,order,phase,range,follow,key,mode,attempt=0,capture){
 const graph=entry.d.graph,selected=graph?{...graph,moves:[order?{...original,id:order===original.starts?original.id:original.id+':'+order,starts:order,reacts:undefined,window:order===original.starts?original.window:[0,Math.max(70,original.beats.find(b=>b.id===order)?.range??160)+20]}:original]}:undefined, move=graph?original.beats.find(b=>b.id===(order??original.starts)):original,first=graph?attackForBeat(original,move):move;
 const definition=graph?{...entry.d,graph:selected}:{...entry.d,moves:[original]};
 let width=1960,xx=1100,distance=range,seed=31+attempt*49;
 const sim=new CombatSystem({player:gear,width,difficulty:'standard',seed,spawn:{x:xx-distance,y:443},enemies:[{id:'audit/'+entry.key,x:xx,y:444,pack:0,definition,authoredMoves:true,chief:definition.boss}]});
 let foe=sim.enemies[0],ticks=0,track={},seen=new Map(),prior='',ended=0;const used=new Set();
 if(phase===2){const cp=sim.checkpoint();cp.enemies[0].hp=Math.floor(foe.maxHp*Math.min(.37,(definition.phaseAt??.5)-.07));sim.restore(cp);foe=sim.enemies[0];}
 const player=sim.player;sim.drainEvents();const maxF=Math.ceil((Math.max(first.windup+first.active+first.recovery+8.5,(original.earliest??0)+7+(original.beats?.length??1)*3)+(first.kind==='ritual'?6:0))*fps);
 let wind;
 for(ticks=0;ticks<maxF&&!player.dead;ticks++){
   const input={...EMPTY_INPUT};if(mode==='step'&&wind!==undefined&&ticks-wind<30){input.y=1;}
   if(mode==='approach'&&wind!==undefined&&Math.abs(player.x-foe.x)>43)input.x=player.x<foe.x?1:-1;
   if(original.reacts==='heal-near'&&ticks%90===8)input.heal=true;
   if(original.reacts==='dodged-twice'&&ticks%150===20||original.reacts==='dodged-twice'&&ticks%150===75)input.dodge=true;
   sim.update(1/60,input);const e=foe.action,events=sim.drainEvents(),frame=sim.snapshot;const f=ticks+1;
   for(const ev of events){if(ev.actorId!==foe.uid)continue;
    if(!ev.moveId)continue;const id=ev.moveId;let z=seen.get(id);if(!z){z={};seen.set(id,z);}
    if(ev.type==='action'&&ev.phase==='windup'&&z.wind===undefined){z.wind=f;wind??=f;z.where=[r3(ev.x??foe.x),r3(ev.y??foe.y),r3(ev.targetX??player.x),r3(ev.targetY??player.y)];}
    if(ev.type==='action'&&ev.phase==='strike'&&z.strike===undefined)z.strike=f;
    if(ev.type==='hit'&&ev.targetId==='player'&&z.touch===undefined)z.touch={f,hp:player.hp,amount:ev.amount,world:[r3(ev.x??player.x),r3(ev.y??player.y),r3(ev.z??0)]};
   }
   if(e){let row=seen.get(e.id);if(!row){row={};seen.set(e.id,row);}const p=e.phase;
    if(!row[p])row[p]=phaseRecord(f,foe,player);
    if(row[p]&&!row[p].field){const z=frame.zones.filter(z=>z.owner===foe.uid&&z.sourceMove===e.id&&!z.safe);if(z.length)row[p].field=z.slice(0,4).map(z=>[z.kind,r3(z.x),r3(z.y),z.active]);}
    if(!row.flight){const shot=frame.projectiles.find(p=>p.owner===foe.uid&&p.sourceMove===e.id);if(shot)row.flight={f,start:[r3(shot.x),r3(shot.y),r3(shot.z)],velocity:[r3(shot.vx),r3(shot.vy)]};}
    used.add(e.id);prior=e.id;
   }else if(prior){const last=seen.get(prior);last.ended??=f;ended++;prior='';}
   if(capture){
    // Public tick snapshots for THIS branch, from actual spawn through release/settle.
    // Quantise coordinates only after hits/overlap decisions, never as physics input.
    const history=capture.frames,quant=v=>Math.round(v*16),pv=player;
    const hitBits=events.filter(v=>v.actorId===foe.uid&&v.moveId===key).map(v=>[v.type,v.phase??v.kind??'',v.amount??0]);
    const zones=frame.zones.filter(z=>z.owner===foe.uid&&z.sourceMove===key&&!z.safe).map(z=>[z.id,z.kind,z.active?1:0,quant(z.x),quant(z.y)]);
    const shots=frame.projectiles.filter(b=>b.owner===foe.uid&&b.sourceMove===key).map(b=>[b.id,quant(b.x),quant(b.y),quant(b.z)]);
    const mark=e?.id===key?({startup:1,active:2,recovery:3}[e.phase]??0):0;
    history.push([f,mark,quant(foe.x),quant(foe.y),quant(foe.z),foe.dir,quant(pv.x),quant(pv.y),quant(pv.z),quant(pv.hp),foe.dead?1:0,zones,shots,hitBits]);
   }
   if(foe.dead){
    const death=events.find(ev=>ev.type==='kill'&&ev.targetId===foe.uid&&ev.data?.selfDestruct);
    if(death){const row=[...seen.values()].reverse().find(z=>z.strike);if(row){row.terminal={f,reason:'self-detonation',hp:foe.hp};row.ended??=f;}}
    break;
   }
   if(ended>=(original.beats?.length??1)&&f>(wind??0)+90)break;
 }
 sim.dispose();return {seed,phase,range,mode,startBeat:order??null,events:seen,frames:ticks};
}
let nBeat=0,nSuccess=0,nFallback=0;
const rawTicks={version:1,hz:60,physicalScale:16,cols:['frame','phase:0=other,1=start,2=release,3=recovery','foeX','foeY','foeZ','foeDir','heroX','heroY','heroZ','heroHP','foeDead','zones=[id,kind,active,x,y]','missiles=[id,x,y,z]','events=[type,phaseOrKind,amount]'],note:'Positions and heroHP integers are /16 units, full combat uses unrounded values. Source move field/flight and events preserve every 60 Hz tick between spawn and settlement. Actor state and game-clock details are in the companion matrix. Isolated conditional entries are labelled there.',rows:[]};
for(const [u,entry] of jobs.entries()){
 const unit={key:entry.key,name:entry.d.name,enemy:entry.d.id,tier:entry.tag,parents:entry.parents,moves:[]};report.units.push(unit);
 const graph=entry.d.graph;for(const original of graph?graph.moves:entry.d.moves){
  const startBeat=graph?original.beats.find(b=>b.id===original.starts):null;
  const beats=graph?original.beats:[original],rows=beats.map(b=>{const m=graph?attackForBeat(original,b):b;return {id:m.id,kind:m.kind,name:m.name,telegraphSec:m.windup,activeSec:m.active,recoverySec:m.recovery,material:art.hostileFamily(entry.d.id+' '+m.id+' '+m.name,m.kind,entry.d.kind),branches:graph?b.next:undefined,authoredPhase:graph?original.phases:[m.minPhase??1],result:null};});unit.moves.push(...rows);
  const phase=graph&&original.phases.length===1?original.phases[0]:original.minPhase??1;
  const spec=graph?attackForBeat(original,startBeat):original;
  const right=graph?original.window[1]:spec.range, left=graph?original.window[0]:0;
  const ideal=spec.kind==='charge'?210:spec.kind==='bolt'||spec.kind==='beam'?264:spec.kind==='slam'||spec.kind==='ring'?90:60;
  const range=original.reacts==='outreach'?Math.min(right-12,Math.max(left+8,590)):Math.min(right-3,Math.max(left+3,ideal));const attempt=(specific,ord,phase,d,mode,n)=>{
   const result=runFight(entry,original,ord,phase,d,true,'',mode,n);
   for(const row of rows.filter(v=>!specific||v.id===specific)){const ev=result.events.get(row.id);if(!ev?.wind||!ev.strike)continue;const score=Number(!!ev.startup)+Number(!!ev.active)+Number(!!ev.recovery||!!ev.terminal)+Number(!!ev.touch)*.30;
    if(!row.result||score>row.result.quality){row.result={quality:score,path:ord===null?'original sequence':'isolated conditional beat',seed:result.seed,attempt:n,startBeat:ord,phase,range:d,response:mode,observed:ev};}}
  };
  attempt(null,null,phase,range,'hold',0);
  if(rows.some(r=>!r.result?.observed?.recovery)&&original.reacts==='outreach')attempt(null,null,phase,Math.min(right-2,640),'approach',5);
  if(rows.some(r=>!r.result?.observed?.recovery))attempt(null,null,phase,Math.min(right-2,Math.max(left+2,115)),'step',1);
  for(let k=0;k<rows.length;k++){let row=rows[k];if(!row.result?.observed?.recovery&&!row.result?.observed?.terminal){
    // Retry legal physical ranges on the real selected move, or its exact linked beat in a controlled entry.
    const m=graph?attackForBeat(original,beats[k]):original,ord=graph?beats[k].id:null;
    for(const [j,gap] of [Math.max(42,Math.min(185,m.range*.6)),45,285].entries()){
      attempt(row.id,ord,phase,ord&&ord!==original.starts?Math.min(m.range-1,Math.max(8,gap)):Math.min(right-1,Math.max(left+1,gap)),j===1?'step':'hold',j+2);
      if(row.result?.observed?.recovery)break;
    }
  }
   if(row.result){
    const win=row.result, capture={frames:[]};
    const silent=runFight(entry,original,win.startBeat,win.phase,win.range,true,row.id,win.response,win.attempt,capture);
    const check=silent.events.get(row.id);if(JSON.stringify(check)!==JSON.stringify(win.observed))throw Error('non-reproducible '+entry.key+'/'+row.id);
    const o=win.observed;
    // Include a terminal hit which may land after recovery (missiles) while
    // keeping the recording from spawn, not from the first named beat.
    const last=Math.max(o.ended??0,o.terminal?.f??0,o.recovery?.frame??0,o.touch?.f??0)+2;
    const frames=capture.frames.filter(f=>f[0]<=last);
    rawTicks.rows.push({unit:entry.key,id:row.id,seed:win.seed,phase:win.phase,startBeat:win.startBeat,frames});
   }
   nBeat++;if(row.result?.observed?.recovery)nSuccess++;if(row.result?.path==='isolated conditional beat')nFallback++;}
 }
 if(!(u%20))console.log('attack coverage',u,jobs.length,nSuccess,nBeat);
}
report.provenance.beats=nBeat;report.provenance.withReleaseAndRecovery=nSuccess;report.provenance.conditionalStart=nFallback;
const all=report.units.flatMap(u=>u.moves),ended=all.filter(x=>x.result?.observed?.terminal);
report.provenance.authoredSelfDetonations=ended.length;
report.provenance.completed=all.filter(x=>x.result?.observed?.recovery||x.result?.observed?.terminal).length;
mkdirSync(out,{recursive:true});writeFileSync(path.join(out,'attack-matrix.json.gz'),gzipSync(Buffer.from(JSON.stringify(report)),{level:9}));
writeFileSync(path.join(out,'attack-frames.json.gz'),gzipSync(Buffer.from(JSON.stringify(rawTicks)),{level:6}));
const counts=report.units.flatMap(u=>u.moves.map(r=>[u.key,r])).filter(([k,r])=>!r.result?.observed?.recovery&&!r.result?.observed?.terminal).map(([k,r])=>[k,r.id,r.kind,!!r.result]);
writeFileSync(path.join(out,'attack-summary.json'),JSON.stringify({...report.provenance,exceptions:counts},null,1));console.log(report.provenance,'exceptions:',counts.length);
}finally{await s.close();}
