// Choose cue-bearing physical inputs on valid, previously earned campaign room checkpoints.
// Route, HP, camera, enemies and timers come solely from Campaign.load & normal inputs.
import fs from 'node:fs';import path from 'node:path';
import {fromRaw,scene,service,sha} from '../../M7/reproduction/scene.mjs';
const home=path.resolve(import.meta.dirname,'..'),root=path.resolve(home,'../../../..'),wanted=['company-cover','company-yield','company-bow-loose','company-bow-wing'];
const sets=['tests/v2/fixtures/tidalwell-steps-first-earned-harpoon.raw.json','tests/v2/fixtures/first-rootcourt-hollow-entry.raw.json','tests/v2/fixtures/first-rootcourt-path-entry.raw.json','tests/v2/fixtures/first-mage-market-winghold.raw.json','tests/v2/fixtures/first-sword-bell-choir-standard.raw.json','tests/v2/fixtures/first-mage-bell-script-r-depth.raw.json','tests/v2/fixtures/first-sword-bell-vestry-natural-cpu.raw.json','tests/v2/fixtures/earned-native-sword-ribs.raw.json','tests/v2/fixtures/earned-native-sword-camp.raw.json','design/playtest/v6/M3/dive-earned.json','tests/v2/fixtures/tidalwell-sluice-mage-real-entry.raw.json','design/playtest/v6/M2/ten-mob-vault-save.json'].filter(f=>fs.existsSync(path.join(root,f)));
for(const f of fs.readdirSync(root+'/tests/v2/fixtures').filter(x=>x.includes('kiln')||x.includes('winghold')||x.includes('roadwatch')||x.includes('first-bell-market')||x.includes('first-room'))){const n='tests/v2/fixtures/'+f;if(!sets.includes(n))sets.push(n);}
const plans={},advice={};const shots=[0,1,2,3,4],receipts=[];
function tape(raw,name,i){
 const {c}=fromRaw(raw);if(c.state.route!=='dungeon'||!c.currentRoom()||c.currentRoom().chief)return null;
 const g=scene(c),baseTime=c.checkpoint()?.time||0,signals=[],foes=g.sim.enemies.map(z=>[z.uid,z.definitionId]),bow=g.sim.enemies.filter(z=>/bow|archer/.test(z.definitionId)),cap=780;
 let drawn=false,escaped=false;
 try{
 for(let f=0;f<i;f++)g.step([]);
 for(let t=0;t<cap&&!g.sim.player.dead;t++){
  const p=g.sim.player,ar=bow.find(z=>!z.dead),keys=[];
  if(name==='flank'){if(t<117||t>=287&&t<313)keys.push('KeyD');if(t>=287&&t<291)keys.push('KeyS');if(t===287)keys.push('ShiftLeft');if(t>=314&&t<316)keys.push('KeyA','KeyJ');}
  if(name==='press-bow'&&ar){drawn||=!!ar.action;escaped||=ar.aiState==='松弦侧步';const x=ar.x-p.x,y=ar.y-p.y;if(drawn&&!escaped){if(Math.abs(x)>18)keys.push(x>0?'KeyD':'KeyA');if(Math.abs(y)>5)keys.push(y>0?'KeyS':'KeyW');}else if(escaped&&t%100<28)keys.push('KeyW');}
  if(name==='cross') {if(t<85)keys.push('KeyD');if(t>100&&t<138)keys.push('KeyW');if(t>185&&t<229)keys.push('KeyS');}
  const ev=g.step(keys,true);for(const e of ev.filter(e=>wanted.includes(e.moveId)&&e.kind==='company-cue')){if(!signals.some(z=>z.move===e.moveId))signals.push({move:e.moveId,t,from:e.actorId,to:e.targetId,world:g.sim.snapshot.time,px:p.x,py:p.y,hp:p.hp});}
  if(signals.length===4)break;
 }
 return {plan:name,offset:i,foes,baseTime,room:g.rm.key,seed:g.seed,signals,edges:g.edges.map(([n,e])=>[n-i,e]).filter(([n])=>n>=0)};
 }finally{g.dispose();}
}
try{
 for(const fixture of sets){const raw=fs.readFileSync(root+'/'+fixture,'utf8');for(const plan of ['still','flank','press-bow','cross']){
  let r;try{r=tape(raw,plan,0);}catch{continue;}if(!r)continue;
  for(const e of r.signals){receipts.push({fixture,plan,...e});const a=plans[e.move];if(!a||e.t<a.firstTick){plans[e.move]={fixture,sha256:sha(raw),plan,firstTick:e.t,first:e};}}
 }}
 for(const [id,p] of Object.entries(plans)){const raw=fs.readFileSync(root+'/'+p.fixture,'utf8');p.offsets=shots.map(i=>tape(raw,p.plan,i));}
 const dossier={method:'Candidate formal Campaign.load from genuine earlier version save, native scene seed, real InputController edges. Chosen for short reproducible signal, not natural discovery probability. Runtime only. Separate browser required.',all:receipts,plans};
 fs.writeFileSync(home+'/field-inputs.json',JSON.stringify(dossier,null,1)+'\n');console.log(Object.fromEntries(Object.entries(plans).map(([k,v])=>[k,[v.fixture,v.plan,v.firstTick,v.offsets.map(a=>a.signals.find(s=>s.move===k)?.t??null)]])));if(Object.keys(plans).length!==4)process.exitCode=1;
} finally{await service.close();}
