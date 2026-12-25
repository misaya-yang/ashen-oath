// Materialise repeatable native storage fixtures by traversing the actual Campaign
// domain from an archived, earned v2 story completion. No application test flags.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import path from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
import {createServer} from 'vite';
const here=path.dirname(fileURLToPath(import.meta.url)),repo=path.resolve(here,'../../../..'),gameRoot=process.env.CAMPAIGN_ROOT||repo,dir=process.env.OUTPUT_DIR||here;
mkdirSync(dir,{recursive:true});
const fixture='tests/v2/fixtures/cxrp-mage-native-ending.raw.json',raw=readFileSync(path.join(repo,fixture),'utf8');
const digest=v=>createHash('sha256').update(v).digest('hex');
const server=await createServer({root:gameRoot,configFile:false,appType:'custom',logLevel:'error',server:{middlewareMode:true,watch:null,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
try{
 const {Campaign}=await server.ssrLoadModule('/src/domain/Campaign.ts'),{nightHunts}=await server.ssrLoadModule('/src/data/nightHunts.ts');
 const values=new Map([['ashen_oath_v2',raw]]),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const c=Campaign.load(storage);assert(c);assert.equal(c.state.classId,'mage');
 const group=nightHunts.filter(s=>s.army===0),target=group[7],history=[],crowdRooms=[];
 function saveScene(kind){const bytes=values.get('ashen_oath_v2');let receipt={name:kind+'-save.json',sha256:digest(bytes),site:c.state.run.dungeon,room:c.state.run.room,roster:c.spawns().length};writeFileSync(path.join(dir,receipt.name),bytes);return receipt}
 function finishRoom(){for(let i=0;i<4&&c.spawns().length;i++){const roster=c.spawns().sort((a,b)=>a.pack-b.pack);for(const en of roster)assert(c.recordKill(en.id,en.definition.id),'uncredited '+en.id);}
  for(const o of c.currentRoom()?.objects||[])if(!o.optional&&!c.state.run?.events[o.id])c.inspectObject(o.id,o);
 }
 function depart(site){if(c.state.town!==site.town)assert(c.travelTown(site.town));assert(c.canEnter(site.id),'locked '+site.id);assert(c.enterDungeon(site.id,'standard'),'no depart '+site.id);}
 function clearSite(site,stopAtChief){depart(site);
  for(let i=0;i<14;i++){const r=c.currentRoom();assert(r,'no room');const roster=c.spawns();if(stopAtChief){const first=Math.min(...roster.map(e=>e.pack));crowdRooms.push({room:r.key,count:roster.length,opening:roster.filter(e=>e.pack===first).length,groups:[...new Set(roster.map(e=>e.pack))]});if(r.chief)return saveScene('marshal');}
   finishRoom();if(r.chief){assert.equal(c.state.route,'results');assert(c.returnTown());history.push(site.id);return}
   const next=r.exits.find(id=>c.doorOpen(id));assert(next,'no available exit '+site.id+'/'+r.key);assert(c.enterRoom(next));}
  throw Error('route too long');}
 // Ascend the first six seats required by the real marshal lock rather than directly editing clears.
 for(const site of group.slice(0,6))clearSite(site,false);
 const stageCopy=values.get('ashen_oath_v2');const boss=clearSite(target,true);assert.equal(boss.room,'chief');
 // Pick the busiest of the marshal's normal pre-boss rooms by opening pack, not total wave count.
 const chosen=crowdRooms.filter(x=>x.room!=='chief').sort((a,b)=>b.opening-a.opening||b.count-a.count)[0];assert(chosen);
 values.set('ashen_oath_v2',stageCopy);const c2=Campaign.load(storage);assert(c2.enterDungeon(target.id,'standard'));
 for(let i=0;i<12&&c2.state.run.room!==chosen.room;i++){const curr=c2.currentRoom();for(const e of c2.spawns().sort((a,b)=>a.pack-b.pack))assert(c2.recordKill(e.id,e.definition.id));for(const o of curr.objects||[])if(!o.optional&&!c2.state.run.events[o.id])c2.inspectObject(o.id,o);const next=curr.exits.find(k=>c2.doorOpen(k));assert(next&&c2.enterRoom(next));}
 assert.equal(c2.state.run.room,chosen.room);const mob=values.get('ashen_oath_v2');writeFileSync(path.join(dir,'crowd-save.json'),mob);
 const vaultData=new Map(),vaultStore={getItem:k=>vaultData.get(k)??null,setItem:(k,v)=>vaultData.set(k,v)};
 const vault=Campaign.newVaultGame('swordsman','standard',vaultStore,'guardian');assert(vault);
 const rawVault=vaultData.get('ashen_oath_v2'),opening=vault.spawns().filter(e=>e.pack===Math.min(...vault.spawns().map(s=>s.pack))).length;
 assert(opening>=10);writeFileSync(path.join(dir,'ten-mob-vault-save.json'),rawVault);
 const result={vault:{name:'ten-mob-vault-save.json',samePublicFactory:'Campaign.newVaultGame/guardian/standard',opening,sha256:digest(rawVault)},source:fixture,sourceSha256:digest(raw),method:'Checked-in earned v2 progression, Campaign.load + travelTown + enterDungeon + recordKill + enterRoom + returnTown; six prior seats and current room setup done off-browser via normal ledger. Not evidence of playing through those rooms. No combat state or assets injected into the running page.',unlockedViaRealLedger:history,boss,crowd:{name:'crowd-save.json',sha256:digest(mob),site:target.id,...chosen},crowdRooms};
 writeFileSync(path.join(dir,'scene-fixtures.json'),JSON.stringify(result,null,2)+'\n');console.log(result);
}finally{await server.close()}
