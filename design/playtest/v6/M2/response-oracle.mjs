// Read-only native input oracle. These are impact facts, never a substitute for visual reading.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
const base=new URL('.',import.meta.url),root=fileURLToPath(new URL('../../../..',base));
const server=await createServer({root,configFile:false,appType:'custom',logLevel:'error',server:{middlewareMode:true,watch:null,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
try{
 const [{Campaign},{CombatSystem},{InputController},{chosenBoons},{forecasts},{contains}]=await Promise.all(
  ['domain/Campaign','game/combat/CombatSystem','game/combat/bindings','data/vaultBoons','game/vfx/warningForecast','game/vfx/forecastFootprint'].map(x=>server.ssrLoadModule('/src/'+x+'.ts')));
 const arms=['hold','guard-in-place','leave-up','leave-down','stand-at-first-cut','parry-second-cut'];
 const runs=[];
 for(const strategy of arms){
  const ritual=arms.indexOf(strategy)<4;
  const file=ritual?'marshal-save.json':'../../../../tests/v2/fixtures/vestry-first-mage-double-cut.raw.json';
  const raw=await readFile(new URL(file,base),'utf8');
  const c=Campaign.load({getItem:k=>k==='ashen_oath_v2'?raw:null,setItem:()=>{throw Error('Oracle is read-only');}});
  const r=c.state.run,room=c.currentRoom(),battle=c.roomBattle(),guard=strategy==='parry-second-cut';
  const sim=new CombatSystem({roomTactic:c.currentRoomTactic(),autoExecute:c.state.settings.autoExecute,player:c.getLoadout(),boons:chosenBoons(r),
   enemies:battle.enemies,width:room.width||1280,difficulty:r.difficulty||c.state.difficulty,spawn:{x:176,y:445},
   training:false,waves:room.waves,seed:c.state.runCounter+17,wavePacks:battle.wavePacks,announceOpeningPack:battle.announceOpeningPack});
  if(c.checkpoint())sim.restore(c.checkpoint());
  const io=new InputController(new EventTarget()),stages=[],contacts=[],actions=[],inputs=[];
  let zone=null,prev=null,held=new Set(),guard65=null,firstActivation=null;
  try{for(let t=0;t<=(ritual?70:152);t++){
   const current=new Set();
   if(ritual){
    if(strategy==='guard-in-place'&&t===62)current.add('KeyK');
    if(t>=20&&t<62&&strategy.startsWith('leave'))current.add(strategy==='leave-up'?'KeyW':'KeyS');
   }else{
    if(t<41)current.add('KeyD');
    if(guard&&t>=52&&t<63)current.add('KeyW');
    if(guard&&t>=104&&t<108)current.add('KeyS');
    if(guard&&t===109)current.add('KeyK');
    if(guard&&t===116)current.add('KeyJ');
   }
   for(const k of held)if(!current.has(k))io.setKey(k,false);
   for(const k of current)if(!held.has(k))io.setKey(k,true);
   if([...current].join('|')!==[...held].join('|'))inputs.push([t,[...current]]);
   held=current;sim.update(1/60,io.sample());
   const f=sim.snapshot,ev=sim.drainEvents();
   for(const e of ev){
    if(e.type==='hit'||e.type==='parry')contacts.push({tick:t,actor:e.actorId,target:e.targetId,move:e.moveId,type:e.type,...(e.amount?{amount:e.amount}:{})});
    if(e.type==='action'&&(e.phase==='start'||e.phase==='strike'))actions.push([t,e.actorId,e.moveId,e.phase]);
   }
   if(ritual&&t===65)guard65=Number((f.player.statuses.guard||0).toFixed(5));
   const move=ritual?'frontier_night07-edict':'bellsentinel-1',
    zones=f.zones.filter(z=>z.sourceMove===move&&(!ritual||z.kind==='ritual-circle'));
   if(zone===null&&zones.length)zone=zones[0].id;
   if(ritual&&firstActivation===null&&zones.find(z=>z.id===zone&&z.active))firstActivation=t;
   const marks=forecasts(f).map(w=>({r:w,z:zones.find(z=>w.id==='zone:'+z.id)})).filter(({z})=>z&&(ritual?z.id===zone:true));
   const k=marks.map(({r,z})=>[z.id,r.cue,contains(r.shape.edge,f.player)]).join('|');
   if(prev!==k){stages.push({tick:t,feet:[f.player.x,f.player.y].map(v=>+v.toFixed(2)),tells:marks.map(({r,z})=>({zone:z.id,cue:r.cue,dueSeconds:+r.due.toFixed(5),inside:contains(r.shape.edge,f.player)}))});prev=k;}
  }}finally{io.dispose();sim.dispose();}
  runs.push({strategy,fixture:file,fixtureSha256:createHash('sha256').update(raw).digest('hex'),inputs,actions,contacts,stages,...(ritual?{firstActivation,guardSecondsImmediatelyBeforeImpact:guard65}:{})});
 }
 console.log(JSON.stringify({provenance:'Real Campaign.load + CombatSystem fixed 1/60 + physical InputController, feet and guard contacts. No pixels, audio, visual conclusions, or app save writes.',runs},null,2));
}finally{await server.close();}
