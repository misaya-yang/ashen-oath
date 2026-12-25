// Derive savegame checkpoints by playing the exact production model and recording ordinary keys.
// No direct setting of HP, AI, events or scene. Original and output saves are disposable.
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';import {createServer} from 'vite';
const here=path.dirname(fileURLToPath(import.meta.url)),repo=path.resolve(here,'../../../..'), root=process.env.CAMPAIGN_ROOT||repo,mode=process.argv[2]||'baseline';
const server=await createServer({root,configFile:false,appType:'custom',logLevel:'error',server:{middlewareMode:true,watch:null,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}}),dt=1/60,digest=x=>createHash('sha256').update(x).digest('hex');
try{
const [{Campaign},{CombatSystem},{InputController,BINDINGS},{chosenBoons}]=await Promise.all(['domain/Campaign','game/combat/CombatSystem','game/combat/bindings','data/vaultBoons'].map(s=>server.ssrLoadModule('/src/'+s+'.ts')));
const scenarios=[
 ['rootwarden','tests/v2/fixtures/first-mage-herl-hound-earned.raw.json'],
 ['bellsaint','tests/v2/fixtures/first-mage-bell-chief-audio.raw.json'],
 ['marshal','design/playtest/v6/M2/marshal-save.json'],
 ['tidalwidow','tests/v2/fixtures/earned-mage-tidalwell-chief.raw.json'],
 ['frostking','tests/v2/fixtures/earned-mage-bonepass-chief.raw.json'],
 ['sunbeast','design/playtest/v6/M3/seed-rooms/sunbeast.json'],
 ['ringless','tests/v2/fixtures/earned-native-sword-final-chief.raw.json'],
 ...[1,2,3,4,5].map(i=>['marshal'+i,'design/playtest/v6/M3/seed-rooms/frontier_night'+i+'7.json']),
];
function load(raw){
 const mem=new Map([['ashen_oath_v2',raw]]),c=Campaign.load({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)}),r=c.state.run,room=c.currentRoom(),b=c.roomBattle();
 const sim=new CombatSystem({roomTactic:c.currentRoomTactic(),autoExecute:c.state.settings.autoExecute,player:c.getLoadout(),boons:chosenBoons(r),enemies:b.enemies,width:room.width||1280,difficulty:r.difficulty||c.state.difficulty,spawn:{x:176,y:445},training:false,waves:room.waves,seed:c.state.runCounter+17,wavePacks:b.wavePacks,announceOpeningPack:b.announceOpeningPack});
 if(c.checkpoint())sim.restore(c.checkpoint());
 return{c,sim,mem,room:r.room,site:r.dungeon};
}
function play(raw,wantCross,recipe){
 const q=load(raw),{sim,c}=q,p=sim.player,boss=sim.enemies.find(a=>a.boss),input=new InputController(new EventTarget()),ring=[],events=[],physical=[],held=new Set();
 if(!boss)throw Error('No boss in saved battle');
 const equipped=c.currentBook().equipped;const mage=c.state.classId==='mage',threshold=(c.roomBattle().enemies.find(x=>x.id===boss.uid)?.definition.phaseAt??.5);
 let firstPhase=null,priorHP=boss.hp,wall=0,chosen=null,flask=-99,spell=-99,change='',pulse=[],seen=new Set();
 try{for(let i=0;i<60*(wantCross?85:28);i++){
   let target=sim.enemies.find(a=>!a.dead&&a.statuses.anchor)||boss,dx=target.x-p.x,dy=target.y-p.y,face=dx<0?-1:1,keys=new Set();
   if(Math.abs(dx)>recipe.range||Math.abs(dx)>8&&face!==p.dir)keys.add(dx<0?'KeyA':'KeyD');
   if(Math.abs(dy)>9)keys.add(dy<0?'KeyW':'KeyS');
   let aligned=Math.abs(dx)<(mage?395:143)&&Math.abs(dy)<32&&p.dir===face;
   if(aligned&&(recipe.sustain||i%12<5))keys.add('KeyJ');
   if(p.flasks>0&&p.hp<p.maxHp*.51&&i-flask>60){keys.add(BINDINGS.heal[0]);flask=i;}
   else if(aligned&&i-spell>15&&p.mana>=14){const j=[2,0,1,3,4,5].find(j=>equipped[j]&&!(p.cooldowns[equipped[j]]>.001));if(j!==undefined){keys.add(BINDINGS['slot'+j][0]);spell=i;}}
   if(wantCross&&boss.phase===1&&boss.hp<=boss.maxHp*(threshold+.29)){
     if(!ring.length||i%5===0){ring.push({i,cp:sim.checkpoint(),hp:boss.hp});if(ring.length>38)ring.shift();}
   }
   const kt=[...keys].join('/');if(kt!==change){physical.push([i,[...keys]]);change=kt;}
   for(const k of [...held])if(!keys.has(k)){input.setKey(k,false);held.delete(k);}
   for(const k of keys)if(!held.has(k)){input.setKey(k,true);held.add(k);}
   sim.update(dt,input.sample());wall+=dt;const s=sim.snapshot,ev=sim.drainEvents();
   for(const e of ev){
    if(e.type==='hit'&&e.targetId===boss.uid&&e.actorId==='player'){events.push([i,+e.time.toFixed(5),e.moveId,e.amount,boss.hp]);}
    if(e.type==='phase'&&e.phase==='2'&&e.actorId===boss.uid&&!firstPhase){
     firstPhase={tick:i,simTime:e.time,wallSinceStart:wall,priorHP,nowHp:boss.hp,maxHp:boss.maxHp,du:e.duration||null,text:e.text||'',boss:boss.definitionId};
     const options=ring.filter(a=>a.i<=i-12&&a.cp.enemies.find(x=>x.uid===boss.uid)?.phase===1);
     chosen=options.find(a=>a.i>=i-75)||options.at(-1)||null;
    }
    if(e.type==='sound'&&e.kind==='oath-phase-impact')pulse.push({t:wall,frame:i});
   }
   const bt=s.bossTransition;if(firstPhase&&!wantCross){const at=i-firstPhase.tick;
     if([0,1,6,12,20,21,22,36,63,65,66,67,82,89,90,91,110,160].includes(at))seen.add(JSON.stringify({frame:at,wall:+(at/60).toFixed(5),t:s.time,id:bt?.bossId||null,elapsed:bt?.elapsed??null,stage:bt?.stage??null,scale:bt?.scale??null,zoom:bt?.zoom??null,HP:p.hp,pose:boss.pose,flags:boss.phase,enemyHp:boss.hp}));
   }
   priorHP=boss.hp;
   if(firstPhase&&(wantCross||i-firstPhase.tick>=170)||p.dead||boss.dead)break;
 }
 return{firstPhase,chosen,events,physical,pulse,samples:[...seen].map(x=>JSON.parse(x)),heroHp:p.hp,bossHp:boss.hp,boss:boss.definitionId,time:sim.snapshot.time,seed:c.state.runCounter+17,site:q.site,room:q.room,threshold,rawState:c};
 } finally{input.dispose();sim.dispose();}
}
const output={method:'Actual Campaign.load → active room → CombatSystem/update + InputController real binding edges at 1/60. No graphics in this measurement. Derived fixture uses Campaign.saveCheckpoint from combat checkpoint with real earned HP. No direct editing of HP or events. Fixed dt measures engine input time, not hardware/render FPS.',mode,scenarios:[]};
for(const [id,file] of scenarios){
 const original=fs.readFileSync(path.join(repo,file),'utf8'),opts=[{range:195,sustain:false},{range:90,sustain:false},{range:70,sustain:true},{range:275,sustain:false}];
 let raw,source,recipe,earned;
 if(mode==='baseline'){
  for(const spec of opts){const a=play(original,true,spec);console.log(id,spec.range,'phase',a.firstPhase?.tick,'endedHp',a.heroHp,a.bossHp);if(a.firstPhase&&a.chosen){earned=a;recipe=spec;break;}}
  if(!earned){output.scenarios.push({id,source:file,eligible:false,why:'no successful earn after all four input profiles'});continue;}
  const fresh=load(original);fresh.c.saveCheckpoint(earned.chosen.cp);raw=fresh.mem.get('ashen_oath_v2');fresh.sim.dispose();
  fs.writeFileSync(path.join(here,id+'-earned.json'),raw);
  source={original:file,originalSha:digest(original),checkpointSha:digest(raw),originalCross:earned.firstPhase,checkpointAtTick:earned.chosen.i,checkpointHP:earned.chosen.hp,originalPhysicalKeyChanges:earned.physical};
 }else{raw=fs.readFileSync(path.join(here,id+'-earned.json'),'utf8');const params=JSON.parse(fs.readFileSync(path.join(here,'baseline-prep.json'),'utf8')).scenarios.find(x=>x.id===id);source=params.source;recipe=params.recipe;}
 let actual=null;
 for(const tryR of [recipe,...opts.filter(k=>k.range!==recipe?.range)]){const a=play(raw,false,tryR);if(a.firstPhase){actual=a;recipe=tryR;break;}}
 output.scenarios.push({id,source,recipe,eligible:!!actual,...(actual&&{seed:actual.seed,dungeon:actual.site,room:actual.room,definition:actual.boss,crossing:actual.firstPhase,threshold:actual.threshold,contacts:actual.events,keyChanges:actual.physical,phaseSamples:actual.samples,pulses:actual.pulse})});
 console.log(id,'restored',actual?.firstPhase?.tick,actual?.firstPhase?.boss);
}
fs.writeFileSync(path.join(here,mode+'-prep.json'),JSON.stringify(output,null,2)+'\n');
}finally{await server.close();}
