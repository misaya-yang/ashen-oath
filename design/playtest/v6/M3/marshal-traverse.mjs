// Start from a repository-archived v2 ending; enter real seats and retain the test-only
// serialized start of the canonical chief room for each army, not a fabricated enemy.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import assert from 'node:assert/strict';import{createHash}from'node:crypto';import{createServer}from'vite';
const here=path.dirname(fileURLToPath(import.meta.url)),repo=path.resolve(here,'../../../..'),root=process.env.CAMPAIGN_ROOT||repo,server=await createServer({root,configFile:false,appType:'custom',logLevel:'error',server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}});const mainFile='tests/v2/fixtures/cxrp-mage-native-ending.raw.json',seed=fs.readFileSync(path.join(repo,mainFile),'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
fs.mkdirSync(path.join(here,'seed-rooms'),{recursive:true});
try{
const{Campaign}=await server.ssrLoadModule('/src/domain/Campaign.ts');const{nightHunts,armies}=await server.ssrLoadModule('/src/data/nightHunts.ts');
const dif='standard',out=[];
for(let army=0;army<6;army++){
 const mem=new Map([['ashen_oath_v2',seed]]),st={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};let c=Campaign.load(st);const sites=nightHunts.filter(x=>x.army===army),chief=sites.find(x=>x.rank===7),trace=[];
 function enter(id,town){if(c.state.town!==town)assert(c.travelTown(town),town);assert(c.canEnter(id),id);assert(c.enterDungeon(id,dif),id);}
 function clear(doStop){for(let rr=0;rr<17;rr++){
  const room=c.currentRoom();if(!room)throw Error('Missing room');if(room.chief&&doStop)return;
  for(let wave=0;wave<7&&c.spawns().length;wave++)for(const e of c.spawns().sort((x,y)=>x.pack-y.pack))assert(c.recordKill(e.id,e.definition.id),e.id);
  if(c.state.route==='results'){assert(c.returnTown());return;}
  for(const o of room.objects||[])if(!o.optional&&!c.state.run?.events[o.id])c.inspectObject(o.id,o);
  const next=room.exits.find(x=>c.doorOpen(x));assert(next,room.key);assert(c.enterRoom(next));
 }throw Error('unexpected route');}
 function emit(id){const room=c.currentRoom();assert(room.chief);const raw=mem.get('ashen_oath_v2');const file='seed-rooms/'+id+'.json';fs.writeFileSync(path.join(here,file),raw);const selected=c.roomBattle().enemies.find(x=>x.definition.boss);assert(selected);out.push({file,sha256:sha(raw),boss:selected.definition.id,room:room.key,from:mainFile,sourceSha:sha(seed),setupLedger:[...trace]});}
 if(army===4){enter(chief.parent,chief.town);clear(true);emit('sunbeast');mem.clear();mem.set('ashen_oath_v2',seed);c=Campaign.load(st);}
 for(const s of sites.slice(0,6)){enter(s.id,s.town);clear(false);trace.push(s.id);}
 enter(chief.id,chief.town);clear(true);emit(chief.id);
}
fs.writeFileSync(path.join(here,'marshal-rooms.json'),JSON.stringify({scope:'All six real army rank-7 seats; lower clear receipts were constructed via Campaign ledger, not played on screen. Boss health is not set here.',rows:out},null,2)+'\n');console.log(out.map(x=>x.boss));
}finally{await server.close();}
