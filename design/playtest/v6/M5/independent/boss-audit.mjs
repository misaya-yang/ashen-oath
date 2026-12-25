// 12 paid/new-departure boss contracts; generic physical controller behind a 144ms information barrier.
// Geometry comes from the same forecast visible to any player, not the enemy's move graph or a future seed.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';import{createServer} from 'vite';
const here=path.dirname(fileURLToPath(import.meta.url)),repo=path.resolve(here,'../../../../..'),root=process.env.CAMPAIGN_ROOT||repo;
const[mode='setup',seedArg='7',tag='candidate']=process.argv.slice(2),seed=Number(seedArg),dt=1/60,cap=7200;
assert(['setup','run'].includes(mode));assert([7,23,71].includes(seed));assert(/^[a-zA-Z0-9-]+$/.test(tag));
const ss=await createServer({root,configFile:false,appType:'custom',logLevel:'error',server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}});
const sha=b=>createHash('sha256').update(b).digest('hex');const r=x=>Math.round(x*10000)/10000;const paths=[
['rootcourt','tests/v2/fixtures/first-mage-herl-hound-earned.raw.json'],['belltower','tests/v2/fixtures/first-mage-bell-chief-audio.raw.json'],['tidalwell','tests/v2/fixtures/earned-mage-tidalwell-chief.raw.json'],['bonepass','tests/v2/fixtures/earned-mage-bonepass-chief.raw.json'],['sunworks','design/playtest/v6/M3/seed-rooms/sunbeast.json'],['hollowthrone','tests/v2/fixtures/earned-native-sword-final-chief.raw.json'],...Array.from({length:6},(_,i)=>['frontier_night'+i+'7','design/playtest/v6/M3/seed-rooms/frontier_night'+i+'7.json'])];
const jobs=['swordsman','mage','assassin','priest','paladin','elementalist','guardian'];
const runPath=path.join(here,`${tag}-${seed}.json`),write=(n,o)=>fs.writeFileSync(path.join(here,n)+'.tmp',JSON.stringify(o)+'\n')||fs.renameSync(path.join(here,n)+'.tmp',path.join(here,n));
try{
 const [{Campaign},{CombatSystem},{InputController},{forecasts},{contains},{content},{nightHunt}]=await Promise.all(['domain/Campaign','game/combat/CombatSystem','game/combat/bindings','game/vfx/warningForecast','game/vfx/forecastFootprint','data/content','data/nightHunts'].map(s=>ss.ssrLoadModule('/src/'+s+'.ts')));
 const archiveMarker=tag.startsWith('baseline')?false:tag.startsWith('candidate')?true:undefined;
 function roomFrom(site,diff,file){
   const raw=fs.readFileSync(path.join(repo,file),'utf8');const mem=new Map([['ashen_oath_v2',raw]]),c=Campaign.load({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)});
   const siteInfo=nightHunt(site)||content.dungeons[site],level=siteInfo.level;
   assert.equal(c.state.run.dungeon,site);c.finishRun('retreat');assert(c.returnTown(),site+' did not return');
   c.state.level=level;if(c.state.town!==siteInfo.town)assert(c.travelTown(siteInfo.town));assert(c.enterDungeon(site,diff),site+' could not re-enter');
   // Entry manufactured the current contract: never set/relabel its feature bit. No real or user storage is mounted.
   const entrance={...c.state.run.events};if(archiveMarker!==undefined)assert.equal(!!entrance.musterBalanceV6,archiveMarker,`new contract at ${site} ${diff}: ${JSON.stringify(entrance)}`);
   const rooms=[];for(let step=0;step<30;step++){
     const room=c.currentRoom(),run=c.state.run;if(room.chief){const b=c.roomBattle(),boss=b.enemies.find(e=>e.definition.boss);assert(boss,site);return{camp:c,config:{width:room.width||1280,spawn:{x:176,y:445},waves:room.waves,roomTactic:c.currentRoomTactic(),wavePacks:b.wavePacks,announceOpeningPack:b.announceOpeningPack,enemies:b.enemies,autoExecute:false,difficulty:diff,training:false},summary:{site,level,difficulty:diff,source:file,sha:sha(raw),freshEntryFlags:entrance,rooms,isolatedWard:!!run.events.frontierRisk,otherBodies:b.enemies.filter(e=>e!==boss).map(e=>e.definition.id),boss:boss.definition.id,name:boss.definition.name,rawDefinition:{hp:boss.definition.hp,poise:boss.definition.poise,damage:boss.definition.damage}}};}
     const ids=[];for(let i=0;i<10&&c.spawns().length;i++){const crew=c.spawns().sort((a,b)=>a.pack-b.pack);for(const e of crew){if(c.recordKill(e.id,e.definition.id))ids.push(e.id);}}
     c.resolveLastBlast();for(const o of room.objects||[])if(!c.state.run.events[o.id])c.inspectObject(o.id,o);
     if(room.escort)for(let i=0;i<150&&!run.events.escorted;i++)c.advanceEscort(.12,Math.min(room.escort.end,(run.escortX??room.escort.start)+80),room.escort.y,false);
     const exits=room.exits.filter(key=>c.doorOpen(key)),next=exits.includes('ward')?'ward':exits[0];assert(next,`blocked ${site}:${room.key}, options=${room.exits} obj=${JSON.stringify(room.objects)} flags=${JSON.stringify(run.events)}`);
     rooms.push({from:room.key,to:next,paidLedger:ids.length});assert(c.enterRoom(next));
   }throw Error('chief not found: '+site);
 }
 const initRecord=[];const loaded=[];for(const [site,file]of paths)for(const diff of ['standard','challenge']){const p=roomFrom(site,diff,file);loaded.push(p);initRecord.push(p.summary);}
 const pr=sha(fs.readFileSync(fileURLToPath(import.meta.url)));const protocol=sha(fs.readFileSync(path.join(here,'PROTOCOL.md'))); const src=Object.fromEntries(['src/data/combatBalance.ts','src/data/regionalEncounters.ts','src/domain/Campaign.ts','src/game/combat/CombatSystem.ts','src/game/ai/nightChief.ts','src/game/vfx/warningForecast.ts'].map(s=>[s,sha(fs.readFileSync(path.join(root,s)))]));
 if(mode==='setup'){write(tag+'-contracts.json',{explanation:'Campaign restored legitimate unlock access, then actually retreated, travelled, reentered and constructed current-generation room squads; ledger-only traversal is not timed or described as actual play.',protocol,pr,inputSource:src,rooms:initRecord});console.log('Contracts:',initRecord.map(a=>[a.site,a.difficulty,a.name,a.otherBodies,a.rawDefinition.hp]));}
 else{
  const rt=(p,x)=>Math.abs(x-p.x),bars=['KeyU','KeyI','KeyO','KeyP','KeyG'],pulse=n=>Math.round(n*.144*60),positions=(p,dx,dy,reach)=>[...(Math.abs(dx)>reach||dx*p.dir<0&&Math.abs(dx)>8?[dx<0?'KeyA':'KeyD']:[]),...(Math.abs(dy)>14?[dy<0?'KeyW':'KeyS']:[])];
  // Ground masks when red are also drawn off-target; don't waste a dodge when a distant marker turns red.
  function inside(f,p){if(!contains(f.shape.edge,p)||f.holes.some(h=>contains(h,p)))return false;const s=f.shape;if(!s.center||!s.inner)return true;const ring=s.edge.map(t=>({x:s.center.x+(t.x-s.center.x)*s.inner,y:s.center.y+(t.y-s.center.y)*s.inner}));return !contains(ring,p);}
  function loadout(job,lv,diff){const c=Campaign.newGame(job==='mage'||job==='elementalist'?'mage':'swordsman',diff,null);c.state.level=lv;if(job!=='swordsman'&&job!=='mage')assert(c.switchProfession(job));return c.getLoadout();}
  function fight(data,job,defend){const lv=data.summary.level,player=loadout(job,lv,data.config.difficulty),ctl=new InputController(new EventTarget()),sim=new CombatSystem({...data.config,player,seed});const actor=sim.snapshot.enemies.find(e=>e.boss),uid=actor.uid,hp0=actor.maxHp,hpP=sim.snapshot.player.maxHp,info={job,seed,difficulty:data.summary.difficulty,site:data.summary.site,policy:defend?'timed':'attack'};
   let p=sim.snapshot.player,world=0,lastWorld=0,worldFirst=null,contact=null,phase=null,phaseTicks=0,loss=0,rawIn=0,rawOut=0,playerHits=0,enemyHits=0,parries=0,evades=0,damageBack=0,keyDodges=0,keyParries=0,casts=0,next=0,n=0,move=[],press='',priorHP=p.hp,observed=new Set(),keyDown=new Set(),phaseF=null,outcome='censored',end=cap;
   const set=(targets)=>{const nxt=new Set(targets);for(const k of keyDown)if(!nxt.has(k)){ctl.setKey(k,false);keyDown.delete(k);}for(const k of nxt)if(!keyDown.has(k)){ctl.setKey(k,true);keyDown.add(k);}};
   const ranged=['mage','elementalist'].includes(job),reach=ranged?118:68;
   try{for(let f=0;f<cap;f++){
    const s=sim.snapshot,pl=s.player,t=s.enemies.find(e=>e.uid===uid);press='';if(!t)throw Error('boss removed before death');
    if(f===next){const dx=t.x-pl.x,dy=t.y-pl.y;move=positions(pl,dx,dy,reach);const signals=defend?forecasts(s):[];
      if(signals.some(q=>q.cue==='parry')){press='KeyK';keyParries++;}
      else if(signals.some(q=>q.cue==='danger'&&inside(q,pl))){press='ShiftLeft';move=[...(Math.abs(dx)>16?[dx<0?'KeyA':'KeyD']:[]),pl.y>=445?'KeyW':'KeyS'];keyDodges++;}
      else if(Math.abs(dx)<reach+95&&Math.abs(dy)<51&&!s.bossTransition){const idx=[4,0,1,2,3].find(i=>player.equipped[i]&&!(pl.cooldowns[player.equipped[i]]>0));press=idx===undefined||n%3===0?'KeyJ':bars[idx];}
      next=pulse(++n);
    }
    set(press?[...move,press]:move);sim.update(dt,ctl.sample());const after=sim.snapshot;world=after.time;const pl1=after.player,t1=after.enemies.find(e=>e.uid===uid);assert(t1);phaseTicks+=!!after.bossTransition;
    for(const e of sim.drainEvents()){
      if(e.type==='hit'){if(e.targetId===pl.uid){enemyHits++;rawIn+=Math.max(0,e.amount||0);if((e.data?.backstab??false))damageBack+=e.amount||0;}
        if(e.actorId===pl.uid){playerHits++;rawOut+=Math.max(0,e.amount||0);if(e.moveId)observed.add(e.moveId);}
        if(contact===null&&(e.targetId===pl.uid||e.targetId===uid||e.actorId===pl.uid)){contact=f+1;worldFirst=world;}}
      if(e.type==='parry'&&e.actorId===pl.uid)parries++;if(e.phase==='evade'&&e.actorId===pl.uid)evades++;if(e.type==='action'&&e.actorId===pl.uid&&e.phase==='start')casts++;
      if(e.type==='phase'&&e.kind==='boss-transition'&&phaseF===null)phaseF=f+1;
    }
    loss+=Math.max(0,priorHP-pl1.hp);priorHP=pl1.hp;
    if(t1.dead||pl1.dead){end=f+1;outcome=t1.dead&&pl1.dead?'mutual':t1.dead?'win':'death';break;}
   }const z=sim.snapshot,be=z.enemies.find(e=>e.uid===uid);return{...info,outcome,frames:end,wall:r(end/60),world:r(world),firstContact:contact===null?null:r(contact/60),effective:contact===null?null:r((end-contact)/60),worldFromContact:contact===null?null:r(world-worldFirst),phaseAt:phaseF===null?null:r(phaseF/60),phaseTicks,heroMaxHp:hpP,bossMaxHp:hp0,endingBossHp:be.hp,endingHeroHp:z.player.hp,trueHpLoss:loss,hpLoss:r(loss/hpP),eventDamage:rawIn,eventInjury:r(rawIn/hpP),damageDealt:rawOut,enemyHits,playerHits,observedAttackMoves:[...observed],keyParries,parries,keyDodges,evades,casts,build:{weapon:player.stats.attack,armor:player.stats.defense,slots:player.equipped}};
   }finally{ctl.dispose();sim.dispose();}
  }
  const runs=[];for(const p of loaded){for(const j of jobs)for(const def of [false,true])runs.push(fight(p,j,def));console.log('measured',p.summary.site,p.summary.difficulty);}
  const out={method:'independent real physical-button controller; model fixed-step wall-time, not 60s of real elapsed human play. Each arm from a new complete production encounter; no relabeled old contract. Victory=killed boss before own death. HP damage and overkill-positive nominal hits separate.',protocol,pr,inputSource:src,seed,cadence:144,horizon:cap/60,rooms:initRecord,runs};assert.equal(runs.length,336);write(path.basename(runPath),out);console.log('completed independent',path.basename(runPath),runs.length);
 }
}finally{await ss.close();}
