import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
// Prepare the starting point, not an outcome: each file stops inside the old
// bell's approach, before its reply, rescue rooms, final fight or reward.
const out=process.env.OUT||'test-results/river';fs.mkdirSync(out,{recursive:true});
const wd=process.cwd(),{createServer}=await import(pathToFileURL(wd+'/node_modules/vite/dist/node/index.js'));
const v=await createServer({configFile:false,server:{middlewareMode:true},appType:'custom'});
try{
const {Campaign}=await v.ssrLoadModule('/src/domain/Campaign.ts');
const {RIVER_STOPS,riverFieldClaim}=await v.ssrLoadModule('/src/domain/riverWatch.ts');
const old=fs.readFileSync('tests/v2/fixtures/cxrp-swordsman-native-ending.raw.json','utf8');
const to=[['kiln'],[],['sluice'],['ribs','camp'],['crucible','chain'],['court','axis']];
for(const reply of ['answer','divert'])for(let i=0;i<6;i++){
 const c=Campaign.load({getItem:()=>old,setItem(){}});
 for(let j=0;j<i;j++){assert(c.answerRiver(j,reply));c.state.claims[riverFieldClaim(j)]=true;}
 if(i===5)c.state.inventory[reply==='answer'?'ferry_live_pin':'ferry_twin_weight']=1; // lawful fifth-act fixture
 assert(c.enterDungeon(RIVER_STOPS[i].dungeon,'explore'));
 for(const room of to[i]){const enemies=c.spawns();c.recordKills(enemies.map(s=>({uid:s.id,definitionId:s.definition.id})));assert(c.enterRoom(room),'room '+room);}
 assert.equal(c.state.run.room,RIVER_STOPS[i].room);
 c.recordKills(c.spawns().map(s=>({uid:s.id,definitionId:s.definition.id})));assert.equal(c.nextRiverStop(),i);
 fs.writeFileSync(path.join(out,reply+'-'+i+'.json'),JSON.stringify(c.state));
}
const first=Campaign.newGame('swordsman','explore',{getItem:()=>null,setItem(){}});
assert(first.acceptQuest('q1','keeper'));assert(first.enterDungeon('rootcourt','explore'));
fs.writeFileSync(path.join(out,'title-check.json'),JSON.stringify(first.state));
}finally{await v.close();}
