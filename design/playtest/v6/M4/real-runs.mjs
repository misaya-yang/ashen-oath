// No invented audio cues, hit counts or health. Schedules are physical keys on cold archived Campaigns.
import fs from 'node:fs';import path from 'node:path';import{createHash}from'node:crypto';import{fileURLToPath}from'node:url';import{createServer}from'vite';
const D=path.dirname(fileURLToPath(import.meta.url)),REPO=path.resolve(D,'../../../..'),root=process.env.CAMPAIGN_ROOT||REPO;
const ss=await createServer({root,configFile:false,appType:'custom',logLevel:'error',server:{middlewareMode:true,watch:null,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}}),tag=process.argv[2]||'seek';
const read=n=>fs.readFileSync(path.join(REPO,n),'utf8'),sha=s=>createHash('sha256').update(s).digest('hex'),sources={vault:'design/playtest/v6/M2/ten-mob-vault-save.json',root:'tests/v2/fixtures/first-mage-herl-hound-earned.raw.json',bell:'tests/v2/fixtures/first-mage-bell-chief-audio.raw.json',tide:'tests/v2/fixtures/earned-mage-tidalwell-chief.raw.json',frost:'tests/v2/fixtures/earned-mage-bonepass-chief.raw.json',ring:'tests/v2/fixtures/earned-native-sword-final-chief.raw.json',crown:'design/playtest/v6/M3/seed-rooms/frontier_night47.json',word:'design/playtest/v6/M3/seed-rooms/frontier_night57.json',frostsword:'tests/v2/fixtures/earned-sword-bonepass-chief.raw.json',tidesword:'tests/v2/fixtures/earned-sword-tidalwell-chief.raw.json'};
const fix=(num)=>Math.round(num*1e5)/1e5;
const range=(arr)=>arr.length?[Math.min(...arr),Math.max(...arr)]:null;
const sorted=o=>Object.fromEntries(Object.entries(o).sort((a,b)=>b[1]-a[1]));
try{
const [{Campaign},{CombatSystem},{InputController,BINDINGS},{chosenBoons}]=await Promise.all(['domain/Campaign','game/combat/CombatSystem','game/combat/bindings','data/vaultBoons'].map(p=>ss.ssrLoadModule('/src/'+p+'.ts')));
function work(id,policy,duration=60,full=false){let raw=read(sources[id]),map=new Map([['ashen_oath_v2',raw]]),c=Campaign.load({getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)}),run=c.state.run,r=c.currentRoom(),b=c.roomBattle(),dg=c.currentDungeon();const sim=new CombatSystem({roomTactic:c.currentRoomTactic(),autoExecute:c.state.settings.autoExecute,player:c.getLoadout(),boons:chosenBoons(run),enemies:b.enemies,width:r.width||1280,difficulty:run.difficulty||c.state.difficulty,spawn:{x:176,y:445},training:false,waves:r.waves,seed:c.state.runCounter+17,wavePacks:b.wavePacks,announceOpeningPack:b.announceOpeningPack});if(c.checkpoint())sim.restore(c.checkpoint());const input=new InputController(new EventTarget()),held=new Set();const frames=[],contacts=[],phase=[],evts={},moves={},keys=[],bossstart=sim.enemies.find(x=>x.boss);const atShots=new Set([605,1116,1164,2999]),shots=[];let last='',combo=0,lastDrink=-999,lastCast=-999,lifeAt=[],lastAction=-999,dead=null,ended=null,time=0;
try{for(let f=0;f<duration*60;f++){const p=sim.player,s=sim.snapshot,boss=sim.enemies.find(a=>a.boss&&!a.dead);
 const all=sim.enemies.filter(a=>!a.dead&&!(a.statuses?.oathTransition)), tar=all.slice().sort((a,b)=>((Math.abs(a.x-p.x)+Math.abs(a.y-p.y)*1.5)-(Math.abs(b.x-p.x)+Math.abs(b.y-p.y)*1.5)))[0];let want=new Set();
 if(tar&&!p.dead){const dx=tar.x-p.x,dy=tar.y-p.y,dir=Math.sign(dx),ma=c.state.classId==='mage'&&!c.state.profession,dist=Math.abs(dx),def=tar.action,period=[12,18,23,30,42,17,24,18][policy%8],reach=ma?158:65;
  if(dist>reach||dist>8&&p.dir!==dir)want.add(dx<0?'KeyA':'KeyD');
  if(Math.abs(dy)>8)want.add(dy<0?'KeyW':'KeyS');
  const close=dist<(ma?370:150)&&Math.abs(dy)<35;
  const danger=def?.startup-def?.elapsed;
  if(p.hp/p.maxHp<.5&&p.flasks>0&&f-lastDrink>75){want.add('KeyQ');lastDrink=f;}
  else if(def?.parryable&&danger>0&&danger<.125&&dist<230&&f%2===0)want.add('KeyK');
  else if(close){if(f%period<Math.min(3,period))want.add('KeyJ');
   if(policy<0||policy>=5&&f-lastCast>29&&(policy>=8||f%16<3)){
    let ids=sim.player.loadout?.equipped||c.getLoadout().equipped||c.currentBook()?.equipped||[],slot=[2,0,1,3,4].find(j=>ids[j]&&!(p.cooldowns[ids[j]]>.001));if(slot!==undefined){want.add(BINDINGS['slot'+slot][0]);lastCast=f;}}
   if(policy>=8&&f%129<10)want.add('MouseHeavy');
  }
 }
 const k=Array.from(want).sort().join('|');if(k!==last){keys.push([f,[...want].sort()]);last=k;}
 for(const key of held)if(!want.has(key)){held.delete(key);input.setKey(key,false);}
 for(const key of want)if(!held.has(key)){held.add(key);input.setKey(key,true);}
 sim.update(1/60,input.sample());const q=sim.snapshot,p1=q.player,ev=sim.drainEvents();combo=Math.max(combo,q.combo);if(f%60===0)lifeAt.push([f/60,p1.hp,sim.enemies.find(a=>a.boss)?.hp??null,q.combo]);time=f+1;
 for(const e of ev){evts[e.type]=(evts[e.type]||0)+1;if(e.type==='hit'&&e.actorId==='player'){contacts.push(f);moves[e.moveId]=(moves[e.moveId]||0)+1;}
 if(e.type==='phase'||e.type==='sound'&&e.kind==='oath-phase-impact')phase.push([f,e.type,e.kind,e.actorId]);}
 if(full&&atShots.has(f)){const cp=sim.checkpoint();c.saveCheckpoint(cp);const frozen=map.get('ashen_oath_v2');const label=f===605?'engage':f===1116?'threshold':f===1164?'phase':'combo';const file='shot-'+label+'-earned.json';if(tag==='baseline')fs.writeFileSync(path.join(D,file),frozen);shots.push({label,file,frame:f,world:q.time,combo:q.combo,playerHp:p1.hp,bossHp:boss?.hp,sourceSHA:sha(raw),freshSHA:sha(frozen),storedIdentical:sha(fs.readFileSync(path.join(D,file)))===sha(frozen),afterColdLoad:'active attacks/cooldowns may re-prime; actual browser frame would be independently reported; not the exact offline sample'});}
 if(!dead&&p1.dead)dead=f;if(!ended&&q.complete)ended=f;
 if(full){const ls={x:p1.x,y:p1.y,z:p1.z,dir:p1.dir,classId:p1.classId,action:p1.action?{id:p1.action.id,phase:p1.action.phase}:null};frames.push({f,world:q.time,events:ev,listener:ls,combo:q.combo,hp:p1.hp,bossHp:boss?.hp,playerAction:p1.action?.id,shift:q.bossTransition?.stage});}
 if(dead!==null||ended!==null)break;
 }return{shots,meta:{id,policy,source:sources[id],sourceSHA:sha(raw),actualControls:'InputController.setKey, native 1/60 CombatSystem.update; no direct stat/AI/event writes',difficulty:run.difficulty,region:dg.region,room:r.key,dungeon:dg.id,delve:!!run.delve,boss:!!r.chief,bossId:bossstart?.definitionId,seed:c.state.runCounter+17,class:c.state.profession||c.state.classId,settings:c.state.settings},seconds:fix(time/60),combo,contacts:contacts.length,firstLastContact:range(contacts),dead,ended,phase,eventCount:sorted(evts),moveCount:sorted(moves),lifeAt,...(full?{keys,frames}:{})};
}finally{sim.dispose();input.dispose();}}
if(tag==='seek'){const xs=[];for(const id of Object.keys(sources))for(const pol of [0,1,2,3,4,5,7,8]){const a=work(id,pol);xs.push(a);console.log(id,pol,a.seconds,a.combo,a.contacts,a.firstLastContact,JSON.stringify(a.phase),a.dead,a.ended);}fs.writeFileSync('/tmp/ashen-v6-m4-seek.json',JSON.stringify(xs));}
else{const selection=process.argv[3];if(!selection)throw Error('recipe id:policy:seconds[,next...] required');const sections=selection.split(',').map(x=>{let [id,p,s]=x.split(':');return work(id,+p,+s,true)});if(sections.reduce((n,s)=>n+s.frames.length,0)!==3600)throw Error('Not 60 seconds of live frames');const data=JSON.stringify({recipe:selection,sections});fs.writeFileSync(path.join(D,tag+'-combat.json'),data+'\n');console.log(sections.map(x=>({meta:x.meta,seconds:x.seconds,combo:x.combo,hits:x.contacts,phase:x.phase,range:x.firstLastContact,types:x.eventCount})),sha(data));}
}finally{await ss.close();}
