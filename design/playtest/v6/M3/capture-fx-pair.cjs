// Same local product logic and checkpoint twice. Only user-facing rendering Preferences differ.
// This module does not start a process; it is called within the single authorized focus session.
const fs=require('node:fs'),path=require('node:path'),pattern=require('./motion-pattern.cjs');
function observed(){
 const d=window.__ASHEN__,s=d?.snapshot(),c=s?.combat;if(!c||s.scene!=='Dungeon'||s.paused)return {ready:false};
 const camera=d.framing().find(x=>x.scene===s.scene),last=d.events().filter(e=>e.type==='hit'&&e.actorId==='player').at(-1);
 const art=d.art(),geo=(actor)=>{if(!actor)return null;const g=art.find(o=>o.uid===actor.uid);return{uid:actor.uid,feet:[actor.x,actor.y,actor.z],hp:actor.hp,pose:actor.pose,source:g?.sprite,head:g?.geometry?.head,hand:g?.geometry?.inkSockets?.hand??g?.geometry?.hand,tip:g?.geometry?.inkSockets?.tip??g?.geometry?.tip};};
 const a=c.player.action,en=c.enemies.find(x=>x.uid===last?.targetId),rect=document.querySelector('#stage canvas').getBoundingClientRect();
 return{ready:true,t:c.time,settings:{effects:s.campaign.settings.effects,reducedFlash:s.campaign.settings.reducedFlash,muted:s.campaign.settings.muted},camera:{x:camera.left,y:camera.top,w:camera.width,h:camera.height,zoom:camera.zoom},canvas:[rect.x,rect.y,rect.width,rect.height],player:geo(c.player),foe:geo(en),a:a&&{id:a.id,phase:a.phase,elapsed:a.elapsed,startup:a.startup,duration:a.duration,stamp:a.weaponSmear},last:last&&{id:last.id,time:last.time,target:last.targetId,move:last.moveId,amount:last.amount}};
}
module.exports=async function captureFX(p,rec,screen,keyList,pause){
 const kind=rec.name.startsWith('blade')?'blade':'motion',ref=JSON.parse(fs.readFileSync(path.join(__dirname,'candidate-'+kind+'-input.json')));
 const fx=!rec.name.endsWith('-off'),soft=rec.name.endsWith('-default'),held=new Set(),painted=new Map(),targets=kind==='blade'?[['ground_4',0],['ground_4',2],['ground_4',4],['ground_4',5],['ground_6',0],['ground_6',2],['ground_6',4],['sword_heavy',0],['sword_heavy',2],['sword_heavy',3]]:[['dodge',0],['dodge',2],['dodge',4],['dodge',6],['dodge',8],['guardian_crush',0],['guardian_crush',1],['guardian_crush',2],['guardian_crush',4]];
 await p.clock.install({time:new Date('2026-12-22T00:00:00Z')});await p.goto(rec.origin,{waitUntil:'domcontentloaded'});await p.locator('#continueGame').waitFor();await p.clock.pauseAt(new Date(await p.evaluate(()=>Date.now())+200));await p.locator('#continueGame').focus();await p.keyboard.press('Enter');let state={ready:false};
 for(let i=0;i<850&&!state.ready;i++){await p.clock.runFor(16);state=await p.evaluate(observed);if(!state.ready)await pause(9);}
 if(!state.ready)throw Error('Cannot start actual effects test');rec.renderer=await p.evaluate(()=>window.__ASHEN__.renderer());rec.settings=state.settings;
 if(state.settings.effects!==fx||state.settings.reducedFlash!==soft)throw Error('Actual product options differ from selected controls: '+JSON.stringify(state.settings));
 // Match first rendered game tick, not asset-request wall duration. In both settings cases a neutral
 // step is paid until the same actual simulation time, then input edges start on the next frame.
 const initialTime=kind==='blade'?.05:1/30;for(let i=0;state.t<initialTime-.0005&&i<35;i++){await p.clock.runFor(2);state=await p.evaluate(observed);}
 rec.controlTimelineStart={actual:state.t,requested:initialTime};if(Math.abs(state.t-initialTime)>.001)rec.fail.push('Could not align the paired no-input boot tick; verify marks from their recorded pose only.');
 const xr=await p.locator('#stage canvas').boundingBox();await p.mouse.move(xr.x+xr.width*.5,xr.y+xr.height*.55);let seenHit=null,hitLabels=0;
 rec.states=[];rec.realKeys=[];
 for(let i=0,n=kind==='blade'?221:87;i<n;i++){
  const want=pattern(i,kind);if([...held].join('/')!==want.join('/'))rec.realKeys.push([i,want]);await keyList(p,want,held);
  // Advance exactly 1 update request per original physical input profile. Store actual sim time,
  // start cell and hit pause too: do not call pair "matched" unless those facts agree.
  await p.clock.runFor([16,17,17][i%3]);state=await p.evaluate(observed);if(!state.ready)throw Error('Natural combat stopped');
  const id=state.a?.id,k0=state.a?.phase==='active'?id:null;
  if(k0){const n=painted.get(k0)??0;painted.set(k0,n+1);
   if(targets.some(([k,f])=>k===k0&&f===n))await screen(p,rec,k0+'-'+n,{input:i,actual:state,simulationOrigin:{recorded:ref.states[i]}});
  }
  if(seenHit===null&&state.last&&state.foe&&state.last.target!==state.player.uid)seenHit=i;
  if(seenHit!==null&&[0,1,2,5].includes(i-seenHit)){await screen(p,rec,'hit-'+(i-seenHit),{input:i,actual:state,simulationOrigin:{recorded:ref.states[i]}});hitLabels++;}
  rec.states.push({i,t:state.t,a:state.a?.id??null,phase:state.a?.phase??null,e:state.a?.elapsed??null,pose:state.player.pose,foot:state.player.feet,hit:state.last?.id});
 }
 await keyList(p,[],held);const missing=targets.filter(([k,n])=>(painted.get(k)??0)<=n);rec.selectedMissing=missing;
 if(missing.length||hitLabels!==4)rec.fail.push('Missing preregistered active/hit markers; cannot certify complete series.');
};
