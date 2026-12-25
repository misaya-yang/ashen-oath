// Offline verification of the publicly observable control tape. No synthetic hit or actor writes.
// Run: node design/playtest/v6/M5/replay-native-guard-plans.mjs
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
const dir=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(dir,'../../../..');
const vite=await createServer({root,configFile:false,logLevel:'silent',appType:'custom',
 server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}});
const sha=x=>createHash('sha256').update(x).digest('hex');
const load=name=>vite.ssrLoadModule('/src/'+name+'.ts');
try{
 const [{Campaign},{CombatSystem},{InputController},{chosenBoons},{delveSceneSeed}]=await Promise.all(
  ['domain/Campaign','game/combat/CombatSystem','game/combat/bindings','data/vaultBoons','data/delves'].map(load));
 const runs=[];
 for(const offset of [0,1,2,3,4]){
  const file='probe/guard-native-scene-plan-'+offset+'.json',bytes=fs.readFileSync(path.join(dir,file)),plan=JSON.parse(bytes);
  const raw=fs.readFileSync(path.join(root,plan.fixture),'utf8');assert.equal(sha(raw),plan.fixtureSha256);
  const disk=new Map([['ashen_oath_v2',raw]]),c=Campaign.load({getItem:k=>disk.get(k)||null,setItem:(k,v)=>disk.set(k,v)});
  const r=c.state.run,room=c.currentRoom(),seed=delveSceneSeed(r.delve,r.room);assert.equal(seed,plan.sceneSeed);
  const s=new CombatSystem({...c.roomBattle(),roomTactic:c.currentRoomTactic(),autoExecute:c.state.settings.autoExecute,
   player:c.getLoadout(),boons:chosenBoons(r),width:room.width??1280,difficulty:r.difficulty??c.state.difficulty,
   spawn:{x:176,y:445},waves:room.waves,seed});
  const io=new InputController(new EventTarget()),held=new Set(),edges=new Map(plan.edges);
  try{
   if(c.checkpoint())s.restore(c.checkpoint());
   for(let i=0;i<offset;i++)s.update(1/60,io.sample());
   let onset,release,maxFraction=0;const native=[];
   for(let f=0;f<plan.maxFrames&&!s.player.dead;f++){
    const want=edges.get(f);if(want){for(const k of [...held])if(!want.includes(k)){io.setKey(k,false);held.delete(k);}
    for(const k of want)if(!held.has(k)){io.setKey(k,true);held.add(k);}}
    s.update(1/60,io.sample());const p=s.player,now=s.snapshot.time;
    const sample=s.drainEvents().filter(e=>e.kind==='shield-fatigue');
    for(const e of sample)native.push({relFrame:f,t:now,source:e.targetId,move:e.moveId,chain:e.data?.chain,paid:e.amount,phase:e.phase});
    maxFraction=Math.max(maxFraction,(p.statuses.ward||0)/p.maxHp);
    if(!onset&&p.statuses.guardBroken>0){onset={relFrame:f,t:now,hp:p.hp,stamina:p.stamina};assert.equal(p.stamina,0);}
    if(onset&&!release&&!(p.statuses.guardBroken>0))release={relFrame:f,t:now,hp:p.hp};
   }
   const prior=JSON.parse(fs.readFileSync(path.join(dir,plan.originTrace),'utf8'));
   assert.deepEqual(native.map(n=>[n.relFrame,n.move,n.chain,n.paid]),prior.nativeHits.filter(r=>r[2]==='shield-fatigue').map(r=>[r[0],r[4],r[9],r[8]]));
   assert.ok(onset&&release);assert.ok(Math.abs((release.t-onset.t)-.6)<1e-7);assert.ok(maxFraction<=.35);
   runs.push({offset,fixtureSHA:sha(raw),plan:file,planSHA:sha(bytes),sceneSeed:seed,native,onset,release,worldSeconds:release.t-onset.t,maxFraction});
  }finally{io.dispose();s.dispose();}
 }
 console.log(JSON.stringify({source:'replay-native-guard-plans.mjs; not renderer evidence',runs},null,1));
}finally{await vite.close();}
