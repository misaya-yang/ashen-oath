// Isolated browser acceptance: exercise only real key/touch UI after boot.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('fs'),assert=require('assert/strict'),path=require('path');
const dir=process.env.OUT||'test-results/river',url=process.env.TEST_URL||'http://127.0.0.1:4199',shell=process.env.BROWSER_EXECUTABLE;
const selected=process.argv.slice(2),routes=selected.length?selected:['answer','divert'].flatMap(s=>Array.from({length:6},(_,i)=>s+'-'+i)).concat(['answer-0-touch']);const loops=Number(process.env.MAX_STEPS||600);
const nap=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await chromium.launch({executablePath:shell,headless:true,args:['--mute-audio',...(process.platform==='darwin'?['--use-angle=metal','--use-gl=angle','--enable-gpu']:[])]});
try{for(const trial of routes){
 if(trial==='title-check'){
  const raw=fs.readFileSync(path.join(dir,'title-check.json'),'utf8');
  const c=await b.newContext({storageState:{cookies:[],origins:[{origin:url,localStorage:[{name:'ashen_oath_v2',value:raw}]}]}});
  try{
   const p=await c.newPage();await p.clock.install();await p.goto(url,{waitUntil:'domcontentloaded'});
   const btn=p.locator('#continueGame');await btn.waitFor();await p.clock.pauseAt(new Date((await p.evaluate('Date.now()'))+64));
   await btn.click({force:true});let under=null;
   const state=()=>p.evaluate(()=>{const s=window.__ASHEN__?.snapshot();return s?.combat&&{t:s.combat.time,hp:s.combat.player.hp,x:s.combat.player.x,enemies:s.combat.enemies.filter(e=>!e.dead).map(e=>e.x),card:!!document.querySelector('[data-chapter-card]'),paused:s.paused};});
   for(let f=0;f<300;f++){await p.clock.runFor(48);under=await state();if(under?.card&&under.enemies.length)break;}
   assert(under?.card&&under.enemies.length&&under.paused,'missing chapter over real enemies');
   await p.keyboard.down('d');await p.keyboard.press('j');await p.clock.runFor(850);await p.keyboard.up('d');const still=await state();assert.deepEqual(under,still);
   await p.screenshot({path:path.join(dir,'title-freeze.jpg'),quality:80});
   await p.keyboard.press('Space');await p.clock.runFor(320);const resumed=await state();assert(!resumed.card&&!resumed.paused&&resumed.t>under.t);
   fs.writeFileSync(path.join(dir,'title-freeze.json'),JSON.stringify({under,still,resumed},null,2));console.log(trial,'pass',{hp:under.hp,enemyCount:under.enemies.length});
  }finally{await c.close();}continue;
 }
 const [reply,nn,device]=trial.split('-'),i=Number(nn),mobile=device==='touch',log=[],errors=[];
 const raw=fs.readFileSync(path.join(dir,reply+'-'+i+'.json'),'utf8');
 const ctx=await b.newContext({viewport:mobile?{width:844,height:390}:{width:1280,height:720},deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile,storageState:{cookies:[],origins:[{origin:url,localStorage:[{name:'ashen_oath_v2',value:raw}]}]}});
 const page=await ctx.newPage();page.setDefaultTimeout(14000);page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
 const record=(msg,obj)=>{log.push({msg,...obj});fs.writeFileSync(path.join(dir,trial+'-play.json'),JSON.stringify({trial,log,errors},null,2));console.log(trial,msg,JSON.stringify(obj||{}).slice(0,550));};
 const shot=async name=>page.screenshot({path:path.join(dir,trial+'-'+name+'.jpg'),quality:79,timeout:4000}).catch(()=>{});
 // Observe only: input acts through the DOM, never the internal simulation or save.
 const read=()=>page.evaluate(()=>{
  const s=window.__ASHEN__?.snapshot(),p=s?.combat?.player,r=s?.campaign?.run;return !s||!p||!r?null:{
   paused:s.paused,room:r.room,route:s.campaign.route,t:s.combat.time,x:p.x,y:p.y,hp:p.hp,cap:p.maxHp,direction:p.dir,action:p.action?.id,flasks:p.flasks,hit:p.damageTaken,door:s.interaction,
   hint:document.querySelector('.location-hud')?.getAttribute('data-river-hint')||document.querySelector('.location-hud')?.innerText||'',foes:s.combat.enemies.filter(e=>!e.dead).map(e=>({uid:e.uid,x:e.x,y:e.y,hp:e.hp,id:e.definitionId,windup:e.action?.phase})),time:r.seconds,
   tags:Object.keys(r.events).filter(k=>r.events[k]&&k.startsWith('river')),escort:r.riverEscortX?.[r.room],earned:r.earned,claimed:Object.keys(s.campaign.claims).filter(k=>k.startsWith('river:rescued')),
   status:document.querySelector('[data-story-stage]')?.getAttribute('data-story-stage'),card:document.querySelector('[data-chapter-card]')?.getAttribute('data-chapter-card')};
 });
 const cdp=mobile?await ctx.newCDPSession(page):null;
 let held=new Set(),stick=null;
 async function movement(want){
  const n=new Set(want);
  if(!mobile){for(const k of held)if(!n.has(k))await page.keyboard.up(k);for(const k of n)if(!held.has(k))await page.keyboard.down(k);held=n;return;}
  if(n.size===held.size&&[...n].every(k=>held.has(k)))return;
  if(!n.size){if(stick)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});stick=null;held=n;return;}
  if(!stick){
   const box=await page.locator('[data-core-touch=move]').boundingBox();assert(box,'no live touch joystick');
   stick={x:box.x+box.width/2,y:box.y+box.height/2,d:box.width*.38};
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:stick.x,y:stick.y,id:1}]});
  }
  const dx=Number(n.has('d'))-Number(n.has('a')),dy=Number(n.has('s'))-Number(n.has('w'));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:stick.x+stick.d*dx,y:stick.y+stick.d*dy}]});held=n;
 }
 const toward=(s,x,y,dx=23,dy=16)=>[...(Math.abs(x-s.x)>dx?[x>s.x?'d':'a']:[]),...(Math.abs(y-s.y)>dy?[y>s.y?'s':'w']:[])];
 const step=async (ms=170)=>page.clock.runFor(ms);
 const buttons={e:'.v6-interact button',j:'[data-core-touch=light]',u:'[data-core-touch=slot1]',i:'[data-core-touch=slot2]',o:'[data-core-touch=slot3]',p:'[data-core-touch=slot4]',g:'[data-core-touch=light]',q:'[data-core-touch=heal]',h:'[data-core-touch=parry]',k:'[data-core-touch=dodge]'};
 const tap=async loc=>{if(mobile){await movement([]);await loc.tap({force:true});}else await loc.click({force:true});};
 const use=async label=>{if(!mobile){await page.keyboard.press(label);return;}const loc=page.locator(buttons[label]).first();if(await loc.isVisible())await tap(loc);else if(label==='e')throw Error('touch action not offered');};
 try{
 await page.clock.install();await page.goto(url,{waitUntil:'domcontentloaded'});await tap(page.locator('#continueGame'));await page.waitForFunction(()=>!!window.__ASHEN__?.snapshot().combat?.player);
 let base=await read();record('at-bell-room',{room:base.room,startingHp:base.hp,level:JSON.parse(raw).level,controls:mobile?'touch-only':'keyboard'});
 if(mobile){await movement(['d']);await step(300);await movement([]);const next=await read();assert(next.x>base.x+15,'touch joystick did not move');record('touch-joystick',{from:base.x,to:next.x});}
  const part='river-'+(i+1),keys=new Set(),doneKey='river:rescued:'+['rootcourt','belltower','tidalwell','bonepass','sunworks','hollowthrone'][i];
 let heard=false,lastRoom='',swings=0,defends=0,prevTerritory=false,idleWatch=0;const encountered=new Set();
 for(let n=0;n<loops;n++){
  let s=await read();if(!s){if(n%20===0)await nap(50);await step(100);continue;}
  if(s.hp<=0){await shot('defeat');throw Error('hero fell; '+JSON.stringify(s).slice(0,430));}
  if(s.card){if(!prevTerritory){const before={hp:s.hp,t:s.t};await step(320);const after=await read();assert.equal(after.hp,before.hp);assert.equal(after.t,before.t);record('title-freeze',{before,after:{hp:after.hp,t:after.t}});prevTerritory=true;}if(mobile)await tap(page.locator('[data-chapter-card]'));else await page.keyboard.press('Space');await step(50);continue;}
  if(s.status){
   await movement([]);const choice=page.locator('[data-story-choice="'+reply+'"]');
   if(await choice.count()){await step(500);await tap(choice);heard=true;record('chose',{reply});}
   else {const skip=page.locator('[data-story-skip]');if(await skip.count())await tap(skip);else if(mobile)throw Error('missing touch story advance');else await page.keyboard.press('Space');}
   await step(80);continue;
  }
  if(s.paused){await nap(20);await step(50);continue;}
  if(!s.room.startsWith(part)){
   if(s.claimed.includes(doneKey)){
    // An input can take effect after hitstop or on the very frame the next
    // room loads. Check the durable receipts as well as the live input log.
    const stations=s.tags.filter(id=>id.startsWith(part+'-')&&/-[123]$/.test(id)).sort();
    const required=['approach-1','approach-2','landing-1','landing-2'].map(id=>part+'-'+id);
    if(i===5&&JSON.parse(raw).inventory.ferry_twin_weight)required.push(part+'-approach-3');
    assert.deepEqual(stations,required.sort(),'unconfirmed station on the return trip');
    assert.equal(s.room,base.room,'wrong main-road reentry point');
    assert.equal(encountered.size,6,'incomplete field roster');
    record('returned-original',{room:s.room,stations,earned:s.earned,remainingHP:s.hp,swings,defends,encountered:[...encountered],steps:n});break;
   }
   if(s.door?.id==='river-bell'){await movement([]);await use('e');await step(100);continue;}
   if(n%70===0)record('approaching-bell',{x:s.x,y:s.y,door:s.door?.id,room:s.room});
   await movement(toward(s,9999,438));await step(100);continue;
  }
  for(const e of s.foes)encountered.add(s.room+'/'+e.uid+':'+e.id);
  if(s.room!==lastRoom){lastRoom=s.room;record('playable-room',{room:s.room,foes:s.foes,position:[s.x,s.y]});await shot(s.room);idleWatch=0;}
  if(s.claimed.includes(doneKey)&&!keys.has('victory')){keys.add('victory');record('earned-in-field',{t:s.t,hp:s.hp,claimed:s.claimed,earned:s.earned});await shot('rescued');}
  const one=s.tags.includes(s.room+'-1'),two=s.tags.includes(s.room+'-2'),three=s.tags.includes(s.room+'-3'),ix=reply==='answer'?[400,491]:[500,395];
  const objective=s.door?.id.startsWith(s.room+'-')?s.door:null;
  if(s.hp<s.cap*.52&&s.flasks>0&&n%5===0)await use('q');
  if(objective&&(!one&&objective.id.endsWith('-1')||one&&(!two&&objective.id.endsWith('-2')||i===5&&!three&&objective.id.endsWith('-3')))&&(!s.foes.length||!one||objective.id.endsWith('-3'))){
   await movement([]);await use('e');await step(210);const next=await read();
   if(next&&next.tags.includes(objective.id)&&!s.tags.includes(objective.id)){if(objective.id.endsWith('-1'))await shot(s.room+'-use');record('physical-action',{room:s.room,id:objective.id,action:objective.name,combatFoes:s.foes.length,pos:[s.x,s.y],t:s.t});idleWatch=0;}
   else idleWatch++;
   if(idleWatch<3)continue;
  }
  if(one&&i===5&&!three&&s.hint.includes('赶到东岸锁紧')){await movement(toward(s,860,502,16,10));await step(145);continue;}
  if(s.foes.length){
   idleWatch=0;const e=s.foes.slice().sort((a,b)=>Math.hypot(a.x-s.x,(a.y-s.y)*1.65)-Math.hypot(b.x-s.x,(b.y-s.y)*1.65))[0];
   const walk=toward(s,e.x,e.y,66,20);if(!walk.length&&((e.x>s.x)!==(s.direction===1)))walk.push(e.x>s.x?'d':'a');
   await movement(walk);
   if(Math.abs(e.x-s.x)<420&&Math.abs(e.y-s.y)<76){
    if(n%7===0){await use('h');defends++;}
    if(n%17===1){await use('k');defends++;}
    const attack=['j','u','j','i','j','o','j','p','j','g'][n%10];
    await use(attack);swings++;
    if(!keys.has('fight:'+s.room)&&n%5===0){keys.add('fight:'+s.room);await step(120);await shot(s.room+'-combat');}
   }
   await step(155);if(n%150===0)record('fight',{foes:s.foes.length,hp:s.hp,x:s.x,y:s.y,elapsed:s.t});continue;
  }
  let at;
  if(!one)at=[508,ix[0]];
  else if((s.escort!==undefined||s.hint.includes('贴近'))&&!s.tags.includes(s.room+'-escorted'))at=[Math.min(1005,(s.escort??420)+102),445];
  else if(!two)at=[1035,ix[1]];
  else if(i===5&&reply==='divert'&&s.room.endsWith('approach')&&!three)at=[860,502];
  else at=[1238,449];
  if(s.door?.kind==='door'&&s.door.open){await movement([]);await use('e');await step(90);continue;}
  await movement(toward(s,...at,19,15));await step(136);
  if(n%100===0)record('field-step',{x:s.x,y:s.y,at:at,escort:s.escort,tags:s.tags,foes:s.foes.length});
  if(n===loops-1)throw Error('step budget exhausted: '+JSON.stringify(s).slice(0,690));
 }
 assert(log.some(x=>x.msg==='returned-original'),'did not return to original bell room');assert(keys.has('victory'),'no victory receipt');assert(heard,'did not start at choice');assert.equal(errors.length,0,errors.join('; '));record('pass',{});
 }catch(e){record('FAIL',{error:String(e),state:await read().catch(()=>null),body:(await page.locator('body').innerText().catch(()=>'')).slice(-300)});await shot('failed');process.exitCode=1;}
 finally{await ctx.close();}
}}
finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
