/* Air M9 A/B. No invented player stats/equipment, AI inputs/attacks, damage or loot.
   Isolated wave benchmarks use the actual Campaign-generated expedition contract and
   an explicitly normalised full-health room entry at three stages. A second capture
   uses a continuous battle and a real room-clear door plus cold storage reload. */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import path from 'node:path';import {gzipSync} from 'node:zlib';import {pathToFileURL} from 'node:url';
const root=path.resolve(process.argv[2]||'.'),out=path.resolve(process.argv[3]||'design/playtest/v6/M9/runtime'),variant=process.argv[4]||'after';
const {createServer}=await import(pathToFileURL(path.join(root,'node_modules/vite/dist/node/index.js')));
const s=await createServer({root,configFile:false,logLevel:'error',server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}});
const files=['domain/Campaign','game/combat/CombatSystem','save/migrate','data/delves','data/vaultBoons','shared/types','game/combat/bindings'];
try{
const [{Campaign},{CombatSystem},{restoreCampaign},{delveSceneSeed},{chosenBoons},{EMPTY_INPUT},{InputController}]=await Promise.all(files.map(f=>s.ssrLoadModule('/src/'+f+'.ts')));
const outData={variant,controlled:[],crowds:[],notes:['Stage-standardisation: same earned hero and fresh full HP/charges at each stage instead of pretending it was a naturally unbroken run. Real world/key-based before/after crossing is stored separately. Slow-time ticks are physical step counts, not presentation FPS.','A measured clear is a real CombatSystem defeat, not number of HP divided by DPS. Runs ending in death or the 90s cap are never counted as clears. Actual total damage and surviving HP are logged even when the sample is censored.','Groups are skill rotations with guarded approach or offense-only; ordinary and elite TTK is time from first real damage to first real kill, with one-hit represented by zero.']};
const roles=['swordsman','mage','assassin','guardian','priest','elementalist','paladin'],gears={normal:'tests/v2/fixtures/cxrp-mage-native-ending.raw.json',burst:'design/playtest/v6/M7/earned/breaker-town.json'};
const profiles=Object.fromEntries(Object.entries(gears).map(([k,p])=>[k,JSON.parse(readFileSync(path.join(root,p),'utf8'))]));
function start(job,gear,difficulty,wave){
 const c=new Campaign(restoreCampaign(structuredClone(profiles[gear]),null),null);
 if(!(['swordsman','mage'].includes(job)?c.switchClass(job):c.switchProfession(job)))throw Error('job '+job);
 if(!c.enterDelve('endless',difficulty))throw Error('start');
 if(wave!==1){const run=c.state.run;run.delve={...run.delve,wave};run.room='wave-'+wave;run.path=[run.room];run.visited=[run.room];run.slain={};run.roomEnemies={};run.checkpoint=null;}
 return c;
}
function setup(c){const run=c.state.run,room=c.currentRoom();
 const config={...c.roomBattle(),roomTactic:c.currentRoomTactic(),player:c.getLoadout(),width:room.width??1280,difficulty:run.difficulty,boons:chosenBoons(run),autoExecute:c.state.settings.autoExecute,waves:room.waves,spawn:{x:176,y:445},seed:delveSceneSeed(run.delve,run.room)};
 const sim=new CombatSystem(config);if(c.checkpoint())sim.restore(c.checkpoint());return sim;
}
const rnd=(n,p=4)=>Number(n.toFixed(p)),median=(a,q=.5)=>a.length?a.slice().sort((a,b)=>a-b)[Math.round(q*(a.length-1))]:null;
function chooser(sim,f,aggressive,job){
 const p=sim.player,wide=['mage','elementalist'].includes(job);const e=sim.enemies.filter(x=>!x.dead&&!x.statuses.anchor).sort((a,b)=>Math.hypot(a.x-p.x,(a.y-p.y)*1.55)-Math.hypot(b.x-p.x,(b.y-p.y)*1.55))[0];
 if(!e)return [];
 const dx=e.x-p.x,dy=e.y-p.y,keys=[];
 if(Math.abs(dx)>(wide?116:54)||Math.sign(dx)!==p.dir&&Math.abs(dx)>13)keys.push(dx>0?'KeyD':'KeyA');
 if(Math.abs(dy)>9)keys.push(dy>0?'KeyS':'KeyW');
 if(f%10===0)keys.push('KeyJ');if(f%24===4)keys.push(['KeyU','KeyI','KeyO','KeyP','Digit1','Digit3'][Math.floor(f/24)%6]);
 if(!aggressive){
  const danger=sim.enemies.find(a=>!a.dead&&a.action?.phase==='startup'&&a.action.startup-a.action.elapsed<.11&&a.action.startup-a.action.elapsed>.035&&Math.abs(a.x-p.x)<285&&Math.abs(p.y-a.y)<54);
  if(danger)keys.push(danger.action.parryable?'KeyL':'Space');
 }
 return keys;
}
function frameIO(){let f=0,held=new Set;const tgt=new EventTarget();Object.defineProperty(tgt,'performance',{value:{now:()=>f*1000/60}});const io=new InputController(tgt);return {tick(v,keys){f=v;for(const k of [...held])if(!keys.includes(k)){io.setKey(k,false);held.delete(k);}for(const k of keys)if(!held.has(k)){io.setKey(k,true);held.add(k);}return io.sample();},end(){io.dispose();}};}
function fight(job,gear,difficulty,wave,policy){
 const c=start(job,gear,difficulty,wave),sim=setup(c),io=frameIO(),p=sim.player,r=c.state.run;
 const entity=Object.fromEntries(c.spawns().map(s=>[s.id,{id:s.definition.id,kind:s.definition.kind,tier:s.definition.elite?'elite':'normal',reward:s.definition.xp??0,maxHP:s.definition.hp,first:null,last:null,hits:0,killed:false}]));
 const life=p.hp,startMp=p.mana;let f=0,frameDamage=0,peak=0,heroHits=0;
 try{for(;f<5400&&!p.dead&&!sim.snapshot.complete;f++){
  const old=p.hp;sim.update(1/60,io.tick(f,chooser(sim,f,policy==='offense',job)));
  frameDamage+=Math.max(0,old-p.hp);const es=sim.drainEvents();
  for(const e of es){
   if(e.type==='hit'&&e.targetId==='player'&&e.amount>0){heroHits++;peak=Math.max(peak,e.amount);}
   const z=entity[e.targetId??''];if(!z)continue;
   if(e.type==='hit'&&e.amount>0){z.first??=f;z.last=f;z.hits++;}
   if(e.type==='kill'){z.killed=true;z.kill=f;}
  }
 }
 const fallen=Object.values(entity).filter(z=>z.killed);return {job,gear,wave,difficulty,policy,seed:delveSceneSeed(r.delve,r.room),heroMaxHp:p.maxHp,heroStart:life,heroEnd:p.hp,mpStart:startMp,mpEnd:rnd(p.mana),guard:sim.checkpoint().guardLedger??null,heroHits,damage:rnd(frameDamage),maxBlow:peak,frames:f,seconds:rnd(f/60),kills:fallen.length,foeCount:Object.keys(entity).length,complete:sim.snapshot.complete,dead:p.dead,entities:entity};
 }finally{io.end();sim.dispose();}
}
for(const difficulty of ['explore','standard','challenge'])for(const wave of [1,6,12])for(const gear of ['normal','burst'])for(const job of roles)for(const policy of ['offense','defend']){
 outData.controlled.push(fight(job,gear,difficulty,wave,policy));
 if(!(outData.controlled.length%70))console.log(variant,'benchmark',outData.controlled.length);
}
function crowd(wave,pattern){
 const c=start('swordsman','burst','standard',wave),sim=setup(c),io=frameIO(),frames=[],events=[];let prior={},corr=[],overlaps=0,minDistance=9999,maxTogether=0,stationaryGroups=0,largest=0,turns={};
 try{for(let f=0;f<540&&!sim.player.dead;f++){
 const keys=pattern==='still'?[]:pattern==='cut'?(f%200<96?['KeyD','KeyW']:['KeyA','KeyS']):(f%210<105?['KeyD']:['KeyW','KeyA']);
 sim.update(1/60,io.tick(f,keys));const es=sim.drainEvents().filter(e=>e.type==='action'&&['windup','strike'].includes(e.phase)||e.type==='hit'&&e.targetId==='player');events.push(...es.map(e=>[f,e.actorId,e.type,e.phase,e.moveId]));
 if(f%6)continue;
 const p=sim.player,foes=sim.enemies.filter(a=>!a.dead&&!a.statuses.anchor),samples=[],move=[];largest=Math.max(largest,foes.length);
 for(const a of foes){
  let pre=prior[a.uid],dx=pre?a.x-pre.x:0,dy=pre?a.y-pre.y:0,vLen=Math.hypot(dx,dy);
  if(pre&&a.dir!==pre.dir)turns[a.uid]=(turns[a.uid]??0)+1;
  const actual=[rnd(10*dx),rnd(10*dy)],still=vLen<.45;
  samples.push([a.uid,a.definitionId,rnd(a.x,2),rnd(a.y,2),...actual,a.dir,a.aiState,a.pose,a.action?.id??null,a.action?.phase??null,a.target?[rnd(a.target.x,1),rnd(a.target.y,1)]:null,sim.foes?.director?.memory?.get(a.uid)?.watched?Object.values(sim.foes.director.memory.get(a.uid).watched).map(v=>rnd(v,1)):null]);
  if(vLen>3&&!a.action&&!a.stagger)move.push({x:dx/vLen,y:dy/vLen,speed:vLen});
  prior[a.uid]={x:a.x,y:a.y,dir:a.dir,still};
 }
 if(move.length>=3){
  let pairs=0,sync=0;for(let i=0;i<move.length;i++)for(let j=i+1;j<move.length;j++){pairs++;
    const a=move[i],b=move[j];if(a.x*b.x+a.y*b.y>.985&&Math.abs(a.speed-b.speed)<1.1)sync++;}
  if(pairs)corr.push(sync/pairs);maxTogether=Math.max(maxTogether,sync/Math.max(1,pairs));
 }
 if(!move.length&&foes.length>3)stationaryGroups++;
 for(let i=0;i<foes.length;i++)for(let j=i+1;j<foes.length;j++){const a=foes[i],b=foes[j];if(Math.abs(a.z-b.z)>40||a.action||b.action)continue;const dist=Math.hypot(a.x-b.x,(a.y-b.y)*1.6);minDistance=Math.min(minDistance,dist);if(dist<18)overlaps++;}
 frames.push({f,keys,hero:[rnd(p.x,2),rnd(p.y,2),p.hp],actors:samples});
 }
 return {wave,pattern,largest,frames,events,turns,overlapSamples:overlaps,minFootDistance:rnd(minDistance,2),coherentPairsMedian:median(corr),coherentPairsMean:rnd(corr.reduce((a,b)=>a+b,0)/Math.max(1,corr.length)),coherentPairsP90:median(corr,.9),coherentPairsMax:maxTogether,stationaryGroups};
 }finally{sim.dispose();io.end();}
}
for(const wave of [1,2,6,12])for(const pattern of ['still','cut','pass'])outData.crowds.push(crowd(wave,pattern));
mkdirSync(out,{recursive:true});writeFileSync(path.join(out,'field-'+variant+'.json.gz'),gzipSync(Buffer.from(JSON.stringify(outData)),{level:9}));
const sum=outData.controlled;const vals=sum.flatMap(z=>Object.values(z.entities)).filter(e=>e.killed&&e.first!==null);
writeFileSync(path.join(out,'field-'+variant+'-overview.json'),JSON.stringify({variant,runs:sum.length,clears:sum.filter(z=>z.complete).length,deaths:sum.filter(z=>z.dead).length,medianClear:median(sum.filter(z=>z.complete).map(z=>z.seconds)),killSample:vals.length,medianTTK:median(vals.map(z=>(z.kill-z.first)/60)),oneHit:vals.filter(z=>z.hits===1).length,crowds:outData.crowds.map(({frames,events,turns,...q})=>q)},null,1));
}finally{await s.close();}
