// Real combat control and pose sequences to pre-register the moments to film, not images.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';import {createServer} from 'vite';
import physicalFrame from './motion-pattern.cjs';
const H=path.dirname(fileURLToPath(import.meta.url)),root=process.env.CAMPAIGN_ROOT||path.resolve(H,'../../../..'),scope=process.argv[2],scenario=process.argv[3]||'motion';if(!['motion','blade','dive'].includes(scenario))throw Error('bad scenario');if(!['baseline','candidate'].includes(scope))throw Error('need baseline or candidate');
const ss=await createServer({root,configFile:false,logLevel:'error',appType:'custom',server:{middlewareMode:true,watch:null,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});let sim,input;
try{
 const [{Campaign},{CombatSystem},{InputController},{chosenBoons}]=await Promise.all(['domain/Campaign','game/combat/CombatSystem','game/combat/bindings','data/vaultBoons'].map(s=>ss.ssrLoadModule('/src/'+s+'.ts')));
 const file=scenario==='motion'?'../M2/ten-mob-vault-save.json':scenario==='blade'?'../../../../tests/v2/fixtures/first-rootcourt-path-entry.raw.json':scope==='baseline'?'../../../../tests/v2/fixtures/real-learned-kiln-replay.raw.json':'dive-earned.json',blob=fs.readFileSync(path.join(H,file),'utf8'),mem=new Map([['ashen_oath_v2',blob]]),c=Campaign.load({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)});
 let actualBlob=blob;
 if(scenario==='dive'&&scope==='baseline'){
  if(!c.learn('grave_dive')||!c.equipSkill('grave_dive',2))throw Error('not earned');
  if(!mem.has('ashen_oath_v2'))throw Error('no actual save');
  actualBlob=mem.get('ashen_oath_v2');fs.writeFileSync(path.join(H,'dive-earned.json'),actualBlob);
 }
 const d=c.state.run,room=c.currentRoom(),b=c.roomBattle();sim=new CombatSystem({roomTactic:c.currentRoomTactic(),autoExecute:c.state.settings.autoExecute,player:c.getLoadout(),boons:chosenBoons(d),enemies:b.enemies,width:room.width||1280,difficulty:d.difficulty||c.state.difficulty,spawn:{x:176,y:445},training:false,waves:room.waves,seed:c.state.runCounter+17,wavePacks:b.wavePacks,announceOpeningPack:b.announceOpeningPack});if(c.checkpoint())sim.restore(c.checkpoint());input=new InputController(new EventTarget());
 const held=new Set(),events=[],poses=[],keys=[],states=[];let last='',prevKey='';
 for(let i=0;i<250;i++){
  const want=new Set(physicalFrame(i,scenario));for(const k of held)if(!want.has(k)){input.setKey(k,false);held.delete(k);}for(const k of want)if(!held.has(k)){input.setKey(k,true);held.add(k);}
  if(prevKey!==[...want].join('/')){prevKey=[...want].join('/');keys.push([i,Array.from(want)]);}
  sim.update(1/60,input.sample());const s=sim.snapshot,p=s.player,ev=sim.drainEvents();
  for(const e of ev)if((e.actorId===p.uid||e.targetId===p.uid)&&['action','land','hit','projectile','parry'].includes(e.type))events.push({f:i,t:e.time,type:e.type,who:e.actorId,target:e.targetId,move:e.moveId,kind:e.kind,phase:e.phase,heavy:e.heavy,amount:e.amount});
  const act=p.action,token=[p.pose,act?.id,act?.phase,!!p.z].join(':');if(token!==last){last=token;poses.push({f:i,t:s.time,id:token,x:p.x,y:p.y,z:p.z});}
  states.push([i,+s.time.toFixed(5),p.pose,act?.id||'',act?.phase||'',+p.x.toFixed(3),+p.y.toFixed(3),+p.z.toFixed(3),p.hp]);
 }
 const out={scenario,snapshotMode:'input only',format:'[input tick, production game time, pose, action, stage, x,y,z,hp]. No sprite/Phaser in this capture.',file,sha256:createHash('sha256').update(blob).digest('hex'),scope,fixtureSha:createHash('sha256').update(actualBlob).digest('hex'),keys,poses,events,states};
 console.log(scope,poses.map(e=>[e.f,e.id]),events.filter(e=>e.type==='hit'&&e.who==='player').map(e=>[e.f,e.move,e.target]));
 fs.writeFileSync(path.join(H,scope+'-'+scenario+'-input.json'),JSON.stringify(out,null,2)+'\n');
} finally {input?.dispose();sim?.dispose();await ss.close();}
