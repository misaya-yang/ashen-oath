// Compare equal-level builds through the same key sampler and fixed ticks as the game.
import assert from 'node:assert/strict';
import {createServer} from 'vite';
const server=await createServer({configFile:false,logLevel:'error',server:{middlewareMode:true,watch:null,ws:false,hmr:false},appType:'custom',optimizeDeps:{noDiscovery:true}});
try{
  const load=name=>server.ssrLoadModule('/src/'+name+'.ts');
  const {Campaign}=await load('domain/Campaign');
  const {advancedSkillsFor}=await load('data/advancedArts');
  const {content}=await load('data/content');
  const {CombatSystem}=await load('game/combat/CombatSystem');
  const {InputController}=await load('game/combat/bindings');
  const level=25,paths=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'];
  const dungeon=Object.values(content.dungeons).filter(d=>d.boss&&!d.side)
    .sort((a,b)=>Math.abs(a.level-level)-Math.abs(b.level-level))[0];
  const boss=content.bosses[dungeon.boss];
  const {marchingChief}=await load('data/regionalEncounters');
  // Keep the historic isolated DPS/burst fixture comparable; only the live
  // campaign encounter below opts into the contract on a new departure.
  const legacyFixture=marchingChief(boss,'standard',level-dungeon.level);
  const liveBoss=marchingChief(boss,'standard',level-dungeon.level,true);
  const slots=['KeyU','KeyI','KeyO','KeyP'];
  const {GEAR_SLOTS}=await load('data/gearConfig');
  function loadout(path,armed){
    const job=!['swordsman','mage'].includes(path);
    const c=Campaign.newGame(path==='mage'||path==='elementalist'?'mage':'swordsman','standard',null);
    c.state.level=level;
    if(job)assert(c.switchProfession(path));
    c.state.books[c.state.classId].points=level+1;
    for(const [i,s] of advancedSkillsFor(path).filter(s=>s.level<=level).entries()){
      assert(job?c.learnProfessionSkill(s.id):c.learn(s.id),s.id);
      assert(job?c.bindProfessionSkill(s.id,i):c.equipSkill(s.id,i),s.id);
    }
    if(armed){
      // Same late-game reference set on every class so damage type and rolls don't bias the sample.
      c.state.forge={weapon:8,armor:6,flask:2};
      c.state.gear={version:1,materials:{iron:0,dust:0,cores:0},
        items:GEAR_SLOTS.map(slot=>({slot,id:slot,level:4,setId:'gale',rarity:'epic',roll:.8})),
        equipped:Object.fromEntries(GEAR_SLOTS.map(slot=>[slot,slot]))};
    }
    return c.getLoadout();
  }
  function fight(path,seed,burst,live=false,armed=false){
    const player=loadout(path,armed);
    // Isolate rotation from AI variance. Keep boss body, guard and damage rules.
    const definition=live?liveBoss:{...boss,graph:undefined,moves:[],speed:0,phaseGate:false,
      hp:burst?(armed?legacyFixture.hp:boss.hp):1000000,poise:burst?boss.poise:1000000};
    const sim=new CombatSystem({player,seed,difficulty:'standard',width:1600,spawn:{x:630,y:445},
      enemies:[{definition,id:'chief',pack:0,x:725,y:445}]});
    const input=new InputController(new EventTarget()),p=sim.player,e=sim.enemies[0];
    if(burst){e.poise=0;e.stagger=e.statuses.bossCollapse=e.statuses.opening=4.5;}
    let next=0,until=0,held='',hits=0,received=0,frames=0;
    const casts=new Set(),contacts=new Set();
    for(let i=0;i<(burst?270:live?7200:1200);i++){
      if(i>=until&&held){input.setKey(held,false);held='';}
      const dx=e.x-p.x,turn=dx*p.dir<0;
      if(live){
        input.setKey('KeyS',e.y-p.y>18);input.setKey('KeyW',p.y-e.y>18);
      }
      input.setKey('KeyD',dx>100||turn&&dx>0);input.setKey('KeyA',dx< -100||turn&&dx<0);
      if(i>=next&&!held&&!sim.snapshot.hitstop&&Math.abs(dx)<150){
        const chain=sim.snapshot.chainWindow?.skillId;
        const idx=slots.findIndex((_,j)=>chain?player.equipped[j]===chain:!(p.cooldowns[player.equipped[j]]>0));
        const key=idx<0?'KeyJ':slots[idx];
        if(!p.action||p.action.phase==='recovery'||chain&&p.action.elapsed>=.17){
          input.setKey(key,true);held=key;
          const art=idx<0?null:player.skillDefinitions.find(s=>s.id===player.equipped[idx]);
          until=i+(art?.effect==='hold-release'?Math.ceil(60*art.duration)+3:1);
          next=i+6;
        }
      }
      sim.update(1/60,input.sample());frames++;
      for(const ev of sim.drainEvents()){
        if(ev.type==='action'&&ev.phase==='start'&&ev.actorId==='player')casts.add(ev.moveId);
        if(ev.type==='hit'&&ev.targetId===p.uid)received+=ev.amount??0;
        if(ev.type==='hit'&&ev.targetId===e.uid){
          hits++;
          if(ev.actorId==='player'&&!ev.data?.secondary&&ev.amount>0)contacts.add(ev.moveId);
        }
      }
      if(live&&(e.dead||p.dead))break;
    }
    const damage=e.maxHp-e.hp;
    assert(hits&&damage>0,path);
    if(!burst&&!live)assert(slots.every((_,i)=>casts.has(player.equipped[i])),path+' '+[...casts]);
    if(!burst&&!live)for(const id of player.equipped.slice(0,slots.length))
      assert(contacts.has(id),path+' seed '+seed+': no direct contact from '+id);
    if(live&&!armed)process.stdout.write(`${path.padEnd(14)} ${(frames/60).toFixed(2)}s | dealt ${damage} | received ${received} | ${hits} hits | ${e.dead?'win':p.dead?'loss':'timeout'}\n`);
    input.dispose();sim.dispose();
    return live?{seconds:frames/60,received,won:e.dead}:damage;
  }
  const seeds=[1,7,19,37,73];
  const rows=paths.map(path=>({path,dps:seeds.reduce((n,s)=>n+fight(path,s,false),0)/seeds.length/20,
    burst:Math.max(...seeds.map(s=>fight(path,s,true)))}));
  const mean=rows.reduce((n,r)=>n+r.dps,0)/rows.length;
  process.stdout.write(`Lv.${level} | Rank 1 U/I/O/P + J | 20s wall clock | 4.5s opening | ${boss.name} Lv.${dungeon.level} HP ${boss.hp}\n`);
  for(const {path,dps,burst} of rows)process.stdout.write(`${path.padEnd(14)} ${dps.toFixed(1)} DPS ${(100*(dps/mean-1)).toFixed(1)}% | ${burst} (${(100*burst/boss.hp).toFixed(1)}%)\n`);
  process.stdout.write(`Live campaign boss AI | standard HP ${liveBoss.hp} | seed 19 | same rotation with lane tracking | 120s cap\n`);
  for(const path of paths)fight(path,19,false,true);
  assert(rows.every(r=>Math.abs(r.dps/mean-1)<=.12),'DPS spread > 12%');
  assert(rows.every(r=>r.burst<=boss.hp*.55),'Opening damage > 55%');
  process.stdout.write('Equipped | +8 / +6 forge, five +4 epic Gale | 5 seeds | live HP '+liveBoss.hp+' | historic 4.5s burst HP '+legacyFixture.hp+'; median live time & damage taken (all attempts)\n');
  const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
  const equipped=paths.map(path=>{
    const dps=seeds.reduce((n,s)=>n+fight(path,s,false,false,true),0)/seeds.length/20;
    const peak=Math.max(...seeds.map(s=>fight(path,s,true,false,true)));
    const runs=seeds.map(s=>fight(path,s,false,true,true));
    return {path,dps,peak,runs};
  });
  const center=equipped.reduce((n,r)=>n+r.dps,0)/equipped.length;
  for(const {path,dps,peak,runs} of equipped){
    const time=median(runs.map(r=>r.seconds)),damage=median(runs.map(r=>r.received));
    process.stdout.write(path.padEnd(14)+dps.toFixed(1)+' DPS '+(100*(dps/center-1)).toFixed(1)+'% | '+peak+' ('+(100*peak/legacyFixture.hp).toFixed(1)+'%) | '+time.toFixed(2)+'s | received '+damage+' | wins '+runs.filter(r=>r.won).length+'/'+runs.length+'\n');
  }
  assert(equipped.every(r=>Math.abs(r.dps/center-1)<=.12),'Equipped DPS spread > 12%');
  assert(equipped.every(r=>r.peak<=legacyFixture.hp*.55),'Equipped opening damage > 55%');
}finally{await server.close();}
