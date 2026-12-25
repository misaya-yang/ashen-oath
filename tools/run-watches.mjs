// Full expeditions driven by the game input sampler, including cooldowns,
// wave delays, gates and settlement. No direct attacks or synthetic kills.
import {createServer} from 'vite';
import {routeStarter} from './route-starter.mjs';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';

// Run with no arguments for JSON lines. --sweep adds four more final
// watches. --fixtures <empty-directory> creates independent browser starts.
const sweep=process.argv[2]==='--sweep';
const fixtures=process.argv[2]==='--fixtures'?process.argv[3]:undefined;
const regions=process.argv[2]==='--crossings';
assert(process.argv.length===2||sweep||fixtures||regions,'Expected --sweep, --crossings or --fixtures <directory>');
const server=await createServer({configFile:false,logLevel:'error',server:{middlewareMode:true,watch:null,ws:false,hmr:false},appType:'custom',optimizeDeps:{noDiscovery:true}});
try {
  const load=id=>server.ssrLoadModule('/src/'+id+'.ts');
  const {Campaign}=await load('domain/Campaign');
  const {CombatSystem}=await load('game/combat/CombatSystem');
  const {InputController}=await load('game/combat/bindings');
  const {delveSceneSeed}=await load('data/delves');
  const {chosenBoons,boonOffers}=await load('data/vaultBoons');
  const {GEAR_SLOTS}=await load('data/gearConfig');
  const paths=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'];
  const keys=['KeyU','KeyI','KeyO','KeyP','KeyG'];
  function expedition(path,band,serial,difficulty){
    const c=Campaign.newGame(path==='mage'||path==='elementalist'?'mage':'swordsman',difficulty,null);
    if(path!==c.state.classId)assert(c.switchProfession(path));
    const s=c.state;
    s.level=25;s.runCounter=serial-1;
    s.runes=4000;s.forge={weapon:8,armor:6,flask:2};
    s.gear={version:1,materials:{iron:0,dust:0,cores:6},
      items:GEAR_SLOTS.map(slot=>({slot,id:slot,level:4,setId:'gale',rarity:'epic',roll:.8})),
      equipped:Object.fromEntries(GEAR_SLOTS.map(slot=>[slot,slot]))};
    for(let n=1;n<band;n++)s.claims['tower.'+n+'.clear']=true;
    assert(c.enterDelve('tower',difficulty,undefined,band));
    return c;
  }

  const {biomeHazardForRegion}=await load('data/v7ArenaMechanics');
  function fight(c,mode,branch){
    const {run,settings}=c.state,room=c.currentRoom(),battle=c.roomBattle();
    const sim=new CombatSystem({player:c.getLoadout(),width:room.width||1280,...battle,
      autoExecute:settings.autoExecute,boons:chosenBoons(run),waves:room.waves,
      roomTactic:c.currentRoomTactic(),seed:branch?7:delveSceneSeed(run.delve,run.room),
      biomeHazard:branch&&run.path.length>1?biomeHazardForRegion(c.currentDungeon().region):undefined,
      difficulty:run.difficulty,spawn:{x:176,y:445}});
    const prior=c.checkpoint();
    if(prior)sim.restore(prior);
    const input=new InputController(new EventTarget()),p=sim.player,bar=c.getLoadout().equipped;
    const row={room:room.key,chief:room.chief||false,kills:0,taken:0,seconds:0,phase:0,attacks:0,calls:0,reads:0,lines:0,evades:0,healed:0};
    let next=0,release=0,held,side=0,since=0;
    const set=(k,active)=>input.setKey(k,active);
    for(let i=0;i<60*105;i++){
      if(held&&i>=release){set(held,false);held=undefined;}
      const rank=e=>Math.hypot(e.x-p.x,(e.y-p.y)*1.5);
      const foe=sim.enemies.filter(e=>!e.dead&&!e.statuses.anchor).sort((a,b)=>rank(a)-rank(b))[0];
      if(foe){
        const dx=foe.x-p.x,dy=foe.y-p.y,reach=p.classId==='mage'?275:90;
        const turn=p.dir*dx<0&&Math.abs(dx)>15;
        const step=Math.abs(dx)>reach||turn;
        if(mode==='react'&&i>=since&&sim.enemies.some(e=>!e.dead&&e.action?.phase==='startup'&&e.action.startup-e.action.elapsed<.25&&rank(e)<320)){
          side=p.y>449?-1:1;since=i+38;
        }
        const warning=mode!=='rotate'&&sim.snapshot.field?.marks.find(m=>!m.live&&['salvo','judgment','pincer'].includes(m.kind)&&m.progress>.2);
        const lateral=warning&&warning.rx<warning.ry;
        const sidestep=side&&i<since-12;
        set('KeyD',lateral?warning.x<sim.width/2:step&&dx>0);set('KeyA',lateral?warning.x>=sim.width/2:step&&dx<0);
        set('KeyS',warning&&!lateral?warning.y<449:sidestep?side>0:dy>14);
        set('KeyW',warning&&!lateral?warning.y>=449:sidestep?side<0:dy< -14);
        if(!held&&i>=next&&!sim.snapshot.hitstop){
          let key;
          if(warning&&!lateral&&warning.progress>.6&&p.z===0)key='Space';
          else if(lateral&&!p.cooldowns.dodge&&p.stamina>24)key='ShiftLeft';
          else if(mode==='react'&&sidestep&&!(p.cooldowns.dodge>0)&&p.stamina>24)key='ShiftLeft';
          else if(mode==='react'&&p.hp<p.maxHp*.45&&p.flasks>0)key='KeyQ';
          else if(!warning&&Math.abs(dx)<reach+62&&Math.abs(dy)<57&&(!p.action||p.action.phase==='recovery'||sim.snapshot.chainWindow)){
            const index=[4,0,1,2,3].find(j=>bar[j]&&!(p.cooldowns[bar[j]]>0)&&(!sim.snapshot.chainWindow||sim.snapshot.chainWindow.skillId===bar[j]));
            key=keys[index]??'KeyJ';
          }
          if(key){set(key,true);held=key;release=i+1;next=i+9;}
        }
      }else for(const key of ['KeyD','KeyA','KeyS','KeyW'])set(key,false);
      sim.update(1/60,input.sample());
      const events=sim.drainEvents(),s=sim.snapshot;
      const kills=[];
      let taken=0;
      for(const event of events){
        if(event.type==='phase')row.phase++;
        if(event.type==='action'||event.type==='parry')c.noteWatchRead(event);
        if(event.moveId==='watch-line'&&event.phase==='windup')row.calls++;
        if(event.moveId==='watch-line'&&(event.phase==='interrupt'||event.phase==='outstep'))row.reads++;
        if(event.type==='hit'&&event.targetId===p.uid&&event.moveId?.startsWith('watch-'))row.lines+=event.amount;
        if(event.type==='action'&&event.actorId!=='player'&&event.phase==='strike')row.attacks++;
        if(event.type==='hit'&&event.targetId===p.uid)taken+=event.amount??0;
        if(event.type==='action'&&event.actorId==='player'&&event.moveId==='dodge'&&event.phase==='start')row.evades++;
        if(event.type==='heal'&&event.actorId==='player')row.healed+=event.amount??0;
        const fled=event.type==='action'&&event.kind==='formation-rout'&&event.phase==='flee';
        if((event.type==='kill'||fled)&&event.targetId){
          const actor=sim.enemies.find(e=>e.uid===event.targetId);
          if(fled&&(!actor?.dead||actor.routRole!=='reserve'||!actor.statuses.fled))continue;
          kills.push({uid:event.targetId,definitionId:actor?.definitionId,...(fled?{fled:true}:{})});
        }
      }
      row.taken+=taken;row.seconds=+(i/60).toFixed(2);
      c.updateMetrics(1/60,s.combo,taken,s.styleScore??0);
      const blast=s.field?.pendingBlast===true;
      if(kills.length)row.kills+=c.recordKills(kills,blast);
      if(p.dead){c.finishRun('death');break;}
      if(!blast)c.resolveLastBlast();
      if(c.state.route==='results'||s.complete&&(branch?!c.spawns().length:c.roomClear()))break;
    }
    row.hp=p.hp;row.max=p.maxHp;
    const checkpoint=sim.checkpoint();
    input.dispose();sim.dispose();
    if(c.state.route!=='results'){
      if(branch){
        for(const o of room.objects??[])assert(c.inspectObject(o.id,o));
        const escort=room.escort;
        if(escort)for(let n=0;n<150&&!c.roomClear();n++)
          c.advanceEscort(.1,c.state.run.escortX??escort.start,escort.y,false);
      }
      assert(c.roomClear(),JSON.stringify({row,player:checkpoint.player,remaining:checkpoint.enemies.filter(e=>!e.dead)}));
      const offered=boonOffers(c.state.run);
      if(offered.length)assert(c.chooseBoon(offered[0]));
      if(run.room==='vault-2')assert(c.chooseBrazier(run.difficulty==='challenge'?'risk':'rest','charm'));
      assert(c.enterRoom(branch&&room.exits.includes(branch)?branch:room.exits[0],checkpoint));
    }
    return row;
  }
  if(regions){
    const start=await routeStarter(load),{crossings}=await load('data/crossings');
    for(const diff of ['standard','challenge'])for(const site of crossings){
      for(const branch of ['road','risk'])for(const job of paths){
        const c=start(site,job,diff,{crossing:true}),rows=[];
        while(c.state.route==='dungeon'&&!c.currentRoom().chief&&rows.length<site.rooms.length)
          rows.push(fight(c,'react',branch));
        const total=k=>rows.reduce((a,v)=>a+v[k],0);
        const chief=!!c.currentRoom()?.chief;
        assert(chief||c.state.result?.reason==='death','Unfinished field encounter');
        console.log(JSON.stringify({site:site.slug,job,branch,diff,chief,room:c.currentRoom()?.key,
          hp:rows.at(-1).hp,max:rows.at(-1).max,seconds:+total('seconds').toFixed(2),
          kills:total('kills'),taken:total('taken'),healed:total('healed')}));
      }
    }
  }
  const routes=[[1,3,'standard'],[4,8,'challenge'],[10,14,'challenge']];
  if(sweep)for(const serial of [15,16,17,18])routes.push([10,serial,'challenge']);
  if(!regions)for(const path of paths){
    for(const [band,serial,difficulty] of routes){
      for(const mode of ['rotate','read','react']){
        const c=expedition(path,band,serial,difficulty);
        if(fixtures){
          writeFileSync(join(fixtures,path+'-'+band+'.json'),JSON.stringify({...c.state,
            settings:{...c.state.settings,muted:true,effects:true}}),{flag:'wx'});
          break;
        }
        const rooms=[];
        while(c.state.route==='dungeon'&&rooms.length<5)rooms.push(fight(c,mode));
        assert(c.state.result,'Expedition did not settle');
        const bossDrop=c.state.gear.items.find(e=>e.id.includes('vault-5/chief'));
        console.log(JSON.stringify({path,band,serial,difficulty,mode,result:c.state.result.reason,
          orders:Object.keys(c.state.run.events).filter(k=>k.startsWith('outplay.')).length,drop:bossDrop?.slot,rooms}));
      }
    }
  }
}finally{await server.close();}
