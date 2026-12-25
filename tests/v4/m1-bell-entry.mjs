import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
const server = await createServer({ configFile:false,logLevel:'error', server:{ middlewareMode:true, hmr:false,watch:null }, appType:'custom', optimizeDeps:{noDiscovery:true} });
try {
 const {Campaign}=await server.ssrLoadModule('/src/domain/Campaign.ts');
 const {SAVE_KEY}=await server.ssrLoadModule('/src/save/storage.ts');
 let raw=readFileSync('tests/v2/fixtures/first-bell-for-delivery-focus.raw.json','utf8');
 const disk={getItem:k=>k===SAVE_KEY?raw:null,setItem:(k,v)=>{if(k===SAVE_KEY)raw=v;}};
 const c=Campaign.load(disk);
 assert(c.returnTown()&&c.reportQuest('q2','scribe')&&c.enterDungeon('belltower'));
 for(const next of ['vestry','choir','chief']){
   for(const enemy of c.spawns())assert(c.recordKill(enemy.id,enemy.definition.id));
   const proof=c.currentRoom()?.objects?.find(o=>o.id==='bell_roll_note');
   if(proof)assert(c.inspectObject(proof.id,proof));
   assert(c.enterRoom(next));
 }
 assert(c.state.run.chapterWaves && c.spawns().some(s=>s.definition.graph));
 process.stdout.write(raw);
} finally {
 await server.close();
}
