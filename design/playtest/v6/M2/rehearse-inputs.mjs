// Fingerprint native combat events using the exact campaign seed, restore and input path.
// These are housing/selection receipts only, never presented as screenshots or perceived readability.
import {readFileSync,writeFileSync} from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createServer} from 'vite';
const rootDir=path.dirname(fileURLToPath(import.meta.url)),repo=path.resolve(rootDir,'../../../..'),root=process.env.CAMPAIGN_ROOT||repo,phase=process.argv[2]||'working';
const server=await createServer({root,configFile:false,appType:'custom',logLevel:'error',server:{middlewareMode:true,watch:null,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
try{
 const [{Campaign},{CombatSystem},{InputController},{delveSceneSeed},{chosenBoons}]=await Promise.all(['domain/Campaign','game/combat/CombatSystem','game/combat/bindings','data/delves','data/vaultBoons'].map(s=>server.ssrLoadModule('/src/'+s+'.ts')));
 const runs=[];
 for(const [scene,file] of [['vault','ten-mob-vault-save.json'],['marshal','marshal-save.json'],['guard','../../../../tests/v2/fixtures/vestry-first-mage-double-cut.raw.json']]){
 const raw=readFileSync(path.resolve(rootDir,file),'utf8'),store={getItem:k=>k==='ashen_oath_v2'?raw:null,setItem:()=>{throw Error('unexpected persistence')}},
  c=Campaign.load(store),r=c.state.run,d=r.delve,room=c.currentRoom(),battle=c.roomBattle(),roomTactic=c.currentRoomTactic(),seed=d?delveSceneSeed(d,r.room):c.state.runCounter+17;
 const sim=new CombatSystem({roomTactic,autoExecute:c.state.settings.autoExecute,player:c.getLoadout(),boons:chosenBoons(r),enemies:battle.enemies,width:room.width||1280,difficulty:r.difficulty||c.state.difficulty,spawn:{x:176,y:445},training:false,waves:room.waves,seed,wavePacks:battle.wavePacks,announceOpeningPack:battle.announceOpeningPack});
 const checkpoint=c.checkpoint();if(checkpoint)sim.restore(checkpoint);
 const inp=new InputController(new EventTarget()),out={scene,room:r.room,site:r.dungeon,seed,opening:sim.snapshot.enemies.filter(e=>!e.dead).length,actions:[],samples:[],marks:[],contacts:[],shots:[],maxAlive:0,notes:'Elapsed integration time (seconds); mocked Phaser clock not involved; no WebGL samples here.'},held=new Set(),newmarks=new Set(),olds=new Set();let largest=0,contactIds=new Set();
 for(let t=0;t<(scene==='vault'?370:scene==='guard'?160:830);t++){let s=sim.snapshot,ms=t*1000/60,i=Math.floor(ms/64),keys=[];
 if(scene==='vault'){if(i<8)keys=['KeyD'];else if(i<12)keys=['KeyJ'];else if(i<17)keys=['KeyA','Space'];else if(i<24)keys=['KeyD'];else if([24,36,48,64].includes(i))keys=['KeyU'];else if([27,40,55,70].includes(i))keys=['KeyI'];else if(i%7===0)keys=['KeyJ'];}
 else if(scene==='guard'){if(t<41)keys=['KeyD'];else if(t>=52&&t<63)keys=['KeyW'];else if(t>=104&&t<108)keys=['KeyS'];else if(t===109)keys=['KeyK'];else if(t===116)keys=['KeyJ'];}
 else{if(i<11)keys=['KeyD'];else if(i>=15&&i%10===0)keys=['KeyU'];else if(i>=25&&i%17===0)keys=['KeyI'];else if(i>=18&&i%8===0)keys=['KeyJ'];}
 for(const k of [...held])if(!keys.includes(k)){inp.setKey(k,false);held.delete(k)}for(const k of keys)if(!held.has(k)){inp.setKey(k,true);held.add(k)}
 sim.update(1/60,inp.sample());s=sim.snapshot;const p=s.player,en=s.enemies.filter(e=>!e.dead),actions=sim.drainEvents();out.maxAlive=Math.max(out.maxAlive,en.length);
 for(const e of actions){if(!['action','hit','zone','parry','projectile'].includes(e.type))continue;
 if(e.type==='action'&&['startup','strike','prepare','active','start'].includes(e.phase))out.actions.push([t,+s.time.toFixed(3),e.actorId,e.moveId,e.kind,e.phase]);
 if(e.type==='hit'||e.type==='parry')out.contacts.push([t,+s.time.toFixed(3),e.type,e.actorId,e.targetId,e.moveId,e.amount]);
 if(e.type==='projectile')out.shots.push([t,e.actorId,e.moveId,e.kind]);}
 for(const z of s.zones.filter(z=>z.team==='enemy'&&!z.active)){if(newmarks.has(z.id))continue;newmarks.add(z.id);out.marks.push([t,+s.time.toFixed(3),z.id,z.kind,z.sourceMove,z.warningContact||null,z.x,z.y,z.radius,z.depth,z.targetX,z.targetY,z.delay]);}
 for(const z of s.field?.marks||[]){const sig=[z.kind,z.owner,z.x,z.y].join('/');if(olds.has(sig))continue;olds.add(sig);out.marks.push([t,+s.time.toFixed(3),'field:'+z.kind,z.owner,z.x,z.y,z.progress]);}
 if(t%15===0||t===0)out.samples.push({t,time:+s.time.toFixed(3),alive:en.length,hp:p.hp,p:[Math.round(p.x),Math.round(p.y),Math.round(p.z),p.dir],z:s.zones.filter(z=>!z.active).map(z=>[z.id,z.kind,+z.delay.toFixed(3)])});
 if(p.dead)break;}
 inp.dispose();sim.dispose();runs.push(out);console.log(scene,'opening',out.opening,'maxAlive',out.maxAlive,'unique attack types',new Set(out.actions.map(x=>x[3])).size,'marks',out.marks.length,'contacts',out.contacts.length,'range',out.samples.at(-1));
 }
 writeFileSync(path.join(rootDir,phase+'-deterministic.json'),JSON.stringify({phase,disclaimer:'Offline input/impact timeline only; not proof of perceived visuals or GPU rate.',runs},null,2)+'\n');
}finally{await server.close()}
