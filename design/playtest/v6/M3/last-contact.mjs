// Independently derive a naturally earned, pre-handoff save for two timing-only browser cases.
// Never edit HP, fsm, time or player status. The exact hit and pre/post checkpoint are recorded.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';import {createServer} from 'vite';
const H=path.dirname(fileURLToPath(import.meta.url)),R=path.resolve(H,'../../../..'),root=process.env.CAMPAIGN_ROOT||R,tag=process.argv[2];const sh=s=>createHash('sha256').update(s).digest('hex');
if(!['baseline','candidate'].includes(tag))throw Error('Specify baseline or candidate');
const ss=await createServer({root,configFile:false,logLevel:'error',appType:'custom',server:{middlewareMode:true,watch:null,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}}),parts=JSON.parse(fs.readFileSync(path.join(H,'baseline-prep.json'))).scenarios;const rows=[];
try{
 const [{Campaign},{CombatSystem},{InputController},{chosenBoons}]=await Promise.all(['domain/Campaign','game/combat/CombatSystem','game/combat/bindings','data/vaultBoons'].map(s=>ss.ssrLoadModule('/src/'+s+'.ts')));
 function load(raw){const m=new Map([['ashen_oath_v2',raw]]),c=Campaign.load({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}),d=c.state.run,r=c.currentRoom(),b=c.roomBattle(),sim=new CombatSystem({roomTactic:c.currentRoomTactic(),autoExecute:c.state.settings.autoExecute,player:c.getLoadout(),boons:chosenBoons(d),enemies:b.enemies,width:r.width||1280,difficulty:d.difficulty||c.state.difficulty,spawn:{x:176,y:445},training:false,waves:r.waves,seed:c.state.runCounter+17,wavePacks:b.wavePacks,announceOpeningPack:b.announceOpeningPack});sim.restore(c.checkpoint());return {c,m,sim,input:new InputController(new EventTarget())};}
 for(const id of ['frostking','marshal4']){const meta=parts.find(e=>e.id===id),source=fs.readFileSync(path.join(H,id+'-earned.json'),'utf8'),b=load(source),boss=b.sim.enemies.find(a=>a.boss),threshold=meta.threshold,keys=new Set(),history=[];let artifact,edge=0,curr=[],at=null;
  for(let i=0;i<420;i++){
   while(edge<meta.keyChanges.length&&meta.keyChanges[edge][0]<=i)curr=meta.keyChanges[edge++][1];const want=new Set(curr);
   for(const k of keys)if(!want.has(k)){b.input.setKey(k,false);keys.delete(k);}for(const k of want)if(!keys.has(k)){b.input.setKey(k,true);keys.add(k);}
   const prev=boss.hp;b.sim.update(1/60,b.input.sample());const ev=b.sim.drainEvents();
   for(const e of ev)if(e.type==='hit'&&e.actorId==='player'&&e.targetId===boss.uid)history.push({f:i,t:e.time,amount:e.amount,move:e.moveId,enteredHP:prev,hp:boss.hp});
   if(boss.phase!==1)break;
   if(boss.hp<boss.maxHp*threshold&&boss.hp<prev&&history.at(-1)?.f===i){const cp=b.sim.checkpoint();b.c.saveCheckpoint(cp);artifact=b.m.get('ashen_oath_v2');at=i;break;}
  }
  b.sim.dispose();b.input.dispose();if(!artifact)throw Error('No natural threshold contact in '+id);
  const p=path.join(H,id+'-contact-earned.json');if(tag==='baseline')fs.writeFileSync(p,artifact);const raw=fs.readFileSync(p,'utf8'),v=load(raw),target=v.sim.enemies.find(a=>a.boss);
  const onset=[];for(let j=0;j<100;j++){v.sim.update(1/60,v.input.sample());const s=v.sim.snapshot,ev=v.sim.drainEvents();for(const e of ev)if(e.type==='phase'&&e.phase==='2'||e.kind==='oath-phase-impact')onset.push({frame:j,time:e.time,type:e.type,kind:e.kind,bossTrack:!!s.bossTransition});}
  if(!onset.some(e=>e.type==='phase'&&e.frame<3))throw Error('cold idle did not start naturally '+id);
  const stored=JSON.parse(raw).run.checkpoint;rows.push({name:id,previousEarnedSave:sh(source),newSaved:sh(raw),thisPartitionDerivedSameBytes:sh(artifact)===sh(raw),inputTick:at,initialPhase:stored.enemies.find(e=>e.uid===target.uid).phase,maxHp:target.maxHp,threshold,lastActualHit:history.at(-1),subsequentRealEventsWithNoKeys:onset});v.sim.dispose();v.input.dispose();
  console.log(id,at,history.at(-1),onset);
 }
 fs.writeFileSync(path.join(H,tag+'-threshold-provenance.json'),JSON.stringify({method:'Fixed real keys replayed from long-earned save. Actual last hit pushes HP below definition threshold while actor phase still 1; official checkpoint written immediately. Second fresh Campaign cold-loads those untouched bytes; no input after reload. Newly recorded f0 phase belongs to enemy system, not an injected phase, cue or HP value.',rows},null,2)+'\n');
}finally{await ss.close();}
