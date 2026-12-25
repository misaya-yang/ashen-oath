// Hold combat rules and actual button event path fixed. The seed-31 instrumented lane controls
// geometry/HP but not hits, wards, attack rolls, training commands, status or cooldown. The native
// first-room arm below uses the production dungeon definitions, normal spawns and actual AI.
import{createServer}from'vite';import assert from'node:assert/strict';import fs from'node:fs';import path from'node:path';import{fileURLToPath}from'node:url';import{createHash}from'node:crypto';
const H=path.dirname(fileURLToPath(import.meta.url)),D=path.join(H,'..'),R=process.env.ASHEN_SOURCE||path.resolve(H,'../../../../..'),tag=process.argv[2]||'local',mode=process.argv[3]||'matrix';assert(/^[a-z0-9-]+$/.test(tag));const hash=s=>createHash('sha256').update(s).digest('hex'),rr=v=>typeof v==='number'?Math.round(v*1e4)/1e4:null;
const vst=await createServer({root:R,configFile:false,appType:'custom',logLevel:'error',server:{middlewareMode:true,watch:null,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
try{
const [C,B,I,F,A,W,E,V]=await Promise.all(['domain/Campaign','game/combat/CombatSystem','game/combat/bindings','data/content','data/auxiliaryArts','game/vfx/warningForecast','data/delves','data/vaultBoons'].map(p=>vst.ssrLoadModule('/src/'+p+'.ts')));const {Campaign}=C,{CombatSystem}=B,{InputController}=I,{content}=F,{forecasts}=W;
const raw=fs.readFileSync(path.join(D,'earned/warehouse.json'),'utf8'),saveKey='ashen_oath_v2';const names=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'],sets=['hearth','vigil','gale','reliquary','astral','breaker'],roles={hearth:'swordsman',vigil:'guardian',gale:'assassin',reliquary:'priest',astral:'mage',breaker:'paladin'};
const mem=b=>{const m=new Map([[saveKey,b]]);return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};const prep=(set,job,count)=>{const store=mem(raw),c=Campaign.load(store);assert(c);if(['swordsman','mage'].includes(job))assert(c.switchClass(job));else assert(c.switchProfession(job));
for(const [slot,id] of Object.entries(c.state.gear.equipped))if(c.state.gear.items.find(x=>x.id===id)?.storyId)assert(c.removeRelic(slot));
let n=0,seen=new Set;for(const it of c.state.gear.items){if(it.storyId||it.setId!==set||seen.has(it.slot)||n===count)continue;assert(c.equipRelic(it.id));seen.add(it.slot);n++;}if(n!==count)return null;assert(c.getLoadout().setCounts[set]===count);return {c,store};};
const sums={};function run(set,job,count,{native=false,n=820,arm='typical'}={}){const ready=prep(set,job,count);if(!ready)return null;const{c,store}=ready,book=c.getLoadout();
let config;if(native){assert(c.enterDelve('dungeon','challenge'));const run=c.state.run,room=c.currentRoom(),battle=c.roomBattle();config={...battle,roomTactic:c.currentRoomTactic(),autoExecute:c.state.settings.autoExecute,width:room.width||1280,difficulty:run.difficulty,waves:room.waves,spawn:{x:176,y:445},seed:E.delveSceneSeed(run.delve,run.room),boons:V.chosenBoons(run),player:book};}
else{const defense=set==='vigil'||set==='gale',elite=set==='reliquary'&&arm!=='grunt',model=defense?content.enemies.ashbone:elite?content.enemies.bellsentinel:content.enemies.ashbone,targets=defense?2:5;
config={player:book,seed:31,difficulty:'standard',width:1600,spawn:{x:535,y:445},enemies:Array.from({length:targets},(_,i)=>({id:'field-'+i,definition:{...model,hp:72000,poise:elite?85:8000,block:0,...(defense?{}:{speed:0,moves:[]})},pack:0,x:(defense?636:609)+i*(defense?28:13),y:440+i*4,...(defense?{}:{authoredMoves:true})}))};}
const sim=new CombatSystem(config),target=new EventTarget();let f=0;Object.defineProperty(target,'performance',{value:{now:()=>f*1000/60}});const io=new InputController(target),held=new Set(),tape=[],r={set,job,count,arm,native,seed:config.seed,gear:{...c.state.gear.equipped},procs:[],hits:{},legacySignatures:{},timed:[],fields:{},inputs:[],normalActions:{},motion:[],maxCombo:0,crits:0,surged:0,broke:0,parried:0,evaded:0,shattered:0,deathFrame:null,won:false};
let lastEdge=-999;const floor=()=>({hp:rr(sim.player.hp),stamina:rr(sim.player.stamina),mana:rr(sim.player.mana),t:rr(sim.snapshot.time),cd:Object.fromEntries(Object.entries(sim.player.cooldowns).filter(([k,v])=>v>.00001).map(([k,v])=>[k,rr(v)]))});let previous=floor(),firstPause=null,recent=[],before;
const waiting=[];function addEv(row){if(r.motion.length<45)r.motion.push(row);}function keyset(keys){for(const k of [...held])if(!keys.includes(k)){held.delete(k);io.setKey(k,false);}for(const k of keys)if(!held.has(k)){io.setKey(k,true);held.add(k);} }
function choose(){const s=sim.snapshot,p=s.player,alive=s.enemies.filter(e=>!e.dead).sort((a,b)=>Math.hypot(a.x-p.x,1.7*(a.y-p.y))-Math.hypot(b.x-p.x,1.7*(b.y-p.y)));if(!alive.length||p.dead)return[];const e=alive[0],dx=e.x-p.x,dy=e.y-p.y,k=[];const range=['mage','elementalist'].includes(job)?125:66;
if(set==='vigil'||set==='gale'){if(arm==='early'){if(f===1)k.push(set==='vigil'?'KeyK':'ShiftLeft');return k;}if(arm==='idle')return [];if(f%2===0&&f-lastEdge>15){const cue=forecasts(s).find(q=>q.cue==='parry'&&q.due>0&&q.due<=.13);if(cue){k.push(set==='vigil'?'KeyK':'ShiftLeft');lastEdge=f;}}if(dx*p.dir<0)k.push(dx>0?'KeyD':'KeyA');if(native&&Math.abs(dx)>range+17)k.push(dx>0?'KeyD':'KeyA');}
else{if(Math.abs(dx)>range||dx*p.dir<0&&Math.abs(dx)>18)k.push(dx>0?'KeyD':'KeyA');if(Math.abs(dy)>10)k.push(dy>0?'KeyS':'KeyW');
 if(arm==='idle')return k;
 if(set==='hearth'){if(f<96)k.push('MouseHeavy');else if(f>160&&f%11===0)k.push('KeyJ');}
 else if(set==='breaker'){if(f%9===0)k.push('KeyJ');if(f>300&&f%113===0)k.push('KeyU');}
 else {if(f%9===0)k.push('KeyJ');if(f%44===2)k.push(['KeyU','KeyI','KeyO','KeyP','Digit1','Digit2'][Math.floor(f/44)%6]);}
}return [...new Set(k)];}
try{for(f=0;f<n;f++){const keys=choose();if(keys.toString()!==[...held].toString())tape.push([f,keys]);keyset(keys);before=floor();sim.update(1/60,io.sample());const sn=sim.snapshot,batch=sim.drainEvents(),now=floor(),degs=[];
for(const e of batch){const m=e.moveId??'',k=e.kind??'';const row={f,t:rr(e.time),type:e.type,phase:e.phase??null,kind:k||null,move:m||null,actor:e.actorId??null,target:e.targetId??null,amt:rr(e.amount),element:e.element??null,crit:!!e.data?.crit,secondary:!!e.data?.secondary};
 if(m.startsWith('set-')||k==='set-resonance'||e.phase==='resonance'){if(e.type==='action')r.procs.push({...row,data:e.data,before,after:now,text:e.text});if(e.type==='hit'){r.hits[m]=(r.hits[m]||0)+1;if(r.timed.length<10)r.timed.push(row);}}
 if(e.type==='parry'){r.parried++;addEv(row);}if(e.type==='action'&&e.phase==='evade'){r.evaded++;addEv(row);}if(e.type==='hit'&&e.actorId==='player'){r.crits+=row.crit?1:0;if(e.data?.shatter)r.shattered++;}
 if(e.type==='action'&&e.phase==='start'&&e.actorId==='player'){r.normalActions[m]=(r.normalActions[m]||0)+1;}
 if(e.kind==='resonance'||e.phase==='set'||e.kind==='set'){if(!m.startsWith('set-'))r.legacySignatures[e.text??m]=(r.legacySignatures[e.text??m]||0)+1;}
 if(e.kind==='poise-break'){r.broke++;addEv(row);}if(e.kind==='blood-moon'&&e.phase==='surge'){r.surged++;addEv(row);}}
 for(const z of [...sn.zones,...sn.projectiles]){const id=z.sourceMove??'';if(!id.startsWith('set-'))continue;const key=id+'|'+z.id;const it=(r.fields[key]??={id,first:[f,rr(sn.time),rr(z.x),rr(z.y),rr(z.life),rr(z.duration)],last:[]});it.last=[f,rr(sn.time),rr(z.x),rr(z.y),rr(z.life)];}
 r.maxCombo=Math.max(r.maxCombo,sn.combo);if(!firstPause&&r.procs.length){const a=sim.checkpoint();sim.update(0,io.sample());const b=sim.checkpoint();firstPause={frame:f,same:JSON.stringify(a)===JSON.stringify(b),extra:sim.drainEvents().map(e=>e.type+':'+e.moveId)};}
 if(sn.player.dead){r.deathFrame=f;break;}if(sn.complete){r.won=true;break;}previous=now;}
r.pauseWithoutTime=firstPause;r.tapeSHA=hash(JSON.stringify(tape));r.end=floor();r.inputChanges=tape.length;r.inputs=tape.slice(0,6);r.n=f;r.fieldCount=Object.keys(r.fields).length;r.fieldExamples=Object.values(r.fields).slice(0,4);delete r.fields;r.simProcs=r.procs.length; r.procCountByMove={};for(const e of r.procs)r.procCountByMove[e.move+':'+e.phase]=(r.procCountByMove[e.move+':'+e.phase]||0)+1;r.procs=r.procs.slice(0,8);return r;
}finally{sim.dispose();io.dispose();}}
const matrix=[],native=[],neg=[];if(mode==='matrix'||mode==='all'){
 for(const set of sets)for(const job of names)for(const count of [2,3,4,5]){const q=run(set,job,count);if(q)matrix.push(q);}
 for(const [set,role]of Object.entries(roles)){for(const arm of set==='reliquary'?['idle','grunt']:set==='gale'||set==='vigil'?['idle','early']:['idle']){const q=run(set,role,4,{arm});if(q)neg.push(q);}}
}
if(mode==='native'||mode==='all'){for(const set of sets)for(const role of [...new Set([roles[set],names[(sets.indexOf(set)+2)%7]])])for(const count of [3,4])native.push(run(set,role,count,{native:true,n:1200}));}
const source=Object.fromEntries(['src/game/combat/CombatSystem.ts','src/game/combat/ContactLinks.ts','src/domain/gear.ts','src/domain/progression.ts'].map(p=>[p,hash(fs.readFileSync(path.join(R,p)))]));
const tables={matrix,native,neg};for(const [k,arr]of Object.entries(tables)){let z={};for(const row of arr){const key=row.set+'/'+row.count;z[key]??=[0,0,0,0,0];z[key][0]++;z[key][1]+=row.simProcs;z[key][2]+=row.parried;z[key][3]+=row.evaded;z[key][4]+=row.broke;}sums[k]=z;}
const ret={source,script:hash(fs.readFileSync(fileURLToPath(import.meta.url))),saveSHA:hash(raw),mode,sums,...tables};fs.writeFileSync(path.join(H,tag+'-'+mode+'.json'),JSON.stringify(ret)+'\n');console.log(tag,JSON.stringify(sums));
}finally{await vst.close();}
