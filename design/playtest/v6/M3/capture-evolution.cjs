/* Real disposable local game, not renderer mock. "frames" pauses the browser clock for honest
 * full-frame PNG comparisons. "wall" never alters Date/performance/rAF and measures inside
 * the page during real wall time. Playwright sends actual keys. Diagnostics are read-only. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const spec=process.argv[2],kind=process.argv[3],names=process.argv.slice(4),server=process.env.PLAY_ORIGIN||'http://localhost:8080',pin=process.env.M3_EXPECTED_SHA;
if(!['baseline','candidate'].includes(spec)||!['frames','wall'].includes(kind)||!names.length||!pin)throw Error('usage: M3_EXPECTED_SHA=… PLAY_ORIGIN=http://localhost:... node capture-evolution.cjs baseline|candidate frames|wall rootwarden [marshal…] [motion]');
if(!['localhost','127.0.0.1','[::1]'].includes(new URL(server).hostname))throw Error('Only local production origins allowed');
const motionFrame=require('./motion-pattern.cjs'),motionTypes=['motion','dive','blade'];const H=__dirname, prep=JSON.parse(fs.readFileSync(path.join(H,'baseline-prep.json'))).scenarios,sha=s=>crypto.createHash('sha256').update(s).digest('hex');const pause=t=>new Promise(r=>setTimeout(r,t));
const keymap={KeyD:'d',KeyA:'a',KeyW:'w',KeyS:'s',KeyH:'h',KeyQ:'q',KeyJ:'j',KeyK:'k',KeyL:'l',KeyU:'u',KeyI:'i',KeyO:'o',KeyP:'p',KeyG:'g',KeyY:'y',KeyF:'f',Space:'Space',ShiftLeft:'ShiftLeft',Digit1:'1',Digit2:'2',Digit3:'3',MouseHeavy:'mouse:right'};
function read(){
 const v=window.__ASHEN__,s=v?.snapshot(),c=s?.combat;if(!c)return {ready:false};
 const boss=c.enemies.find(e=>e.boss&&!e.dead),player=c.player,bt=c.bossTransition,events=v.events(),ev=events.slice(-8).map(e=>({id:e.id,time:e.time,type:e.type,phase:e.phase,kind:e.kind,move:e.moveId,who:e.actorId,target:e.targetId,damage:e.amount,feel:e.data?.feel}));const ca=v.framing().find(a=>a.scene===s.scene);
 const box=document.querySelector('#stage canvas')?.getBoundingClientRect(); const aperture=box&&{x:box.x,y:box.y,w:box.width,h:box.height};const art=v.art(),compact=a=>{if(!a)return null;const geo=art.find(x=>x.uid===a.uid);return{uid:a.uid,id:a.definitionId,phase:a.phase,pose:a.pose,action:a.action&&{id:a.action.id,phase:a.action.phase,smear:a.action.weaponSmear||null},feet:[a.x,a.y,a.z],hp:a.hp,maxHp:a.maxHp,dir:a.dir,shape:geo&&{foot:[geo.geometry.footX,geo.geometry.footY],head:geo.geometry.head,hand:geo.geometry.hand,tip:geo.geometry.tip,ink:geo.geometry.inkSockets,turn:geo.geometry.rotation,texture:geo.sprite?.texture,frame:geo.sprite?.frame,scale:[geo.sprite?.scaleX,geo.sprite?.scaleY]}};};
 const recentHit=events.slice().reverse().find(e=>e.type==='hit'&&e.actorId===player.uid&&e.targetId!==player.uid);const hitTarget=c.enemies.find(e=>e.uid===recentHit?.targetId); const q=bt?{actorId:bt.actorId,bossId:bt.bossId,elapsed:bt.elapsed,stage:bt.stage,scale:bt.scale,zoom:bt.zoom,focus:bt.focus}:null;
 let actual=performance.now();return{wall:actual,time:c.time,ready:s.scene==='Dungeon'&&!s.paused&&!!document.querySelector('#stage canvas'),hp:player.hp,player:compact(player),boss:compact(boss),hitTarget:compact(hitTarget),transition:q,ev,aperture,zoom:ca?.zoom,left:ca?.left,top:ca?.top,width:ca?.width,height:ca?.height};
}
function readTiming(){
 const v=window.__ASHEN__,s=v?.snapshot(),c=s?.combat;if(!c||s.scene!=='Dungeon'||s.paused)return {ready:false};
 const b=c.enemies.find(e=>e.boss),bt=c.bossTransition;
 const focus=bt?{bossId:bt.bossId,elapsed:bt.elapsed,stage:bt.stage,scale:bt.scale,zoom:bt.zoom,focus:bt.focus}:null;
 const ev=v.events().slice(-6).map(e=>({id:e.id,time:e.time,type:e.type,kind:e.kind,phase:e.phase}));
 const cam=v.framing().find(a=>a.scene===s.scene);
 return {wall:performance.now(),time:c.time,ready:true,hp:c.player.hp,boss:b?{id:b.definitionId,phase:b.phase}:null,transition:focus,zoom:cam?.zoom,ev};
}
function summarizeWall(trace){
 const rows=trace||[],i=rows.findIndex(x=>x.state),j=i<0?-1:rows.findIndex((x,k)=>k>i&&!x.state);
 const gaps=rows.slice(1).map((x,k)=>x.wall-rows[k].wall).sort((a,b)=>a-b);
 const gap=q=>gaps.length?gaps[Math.min(gaps.length-1,Math.floor((gaps.length-1)*q))]:null;
 return {frames:rows.length,presentIntervalMs:i>=0&&j>=0?[rows[j-1].wall-rows[i].wall,rows[j].wall-(rows[i-1]?.wall??rows[i].wall)]:null,
  firstPresentToFirstRemovedMS:i>=0&&j>=0?rows[j].wall-rows[i].wall:null,rafGapMs:{p50:gap(.5),p95:gap(.95),max:gap(1)}};
}
function observeWall(reader){const samples=[];let lastId=-1;window.__m3Wall=samples;
 function sample(t){const a=reader();if(a.ready){let e=a.ev.filter(x=>x.id>lastId);if(e.length)lastId=e.at(-1).id;samples.push({wall:t,game:a.time,playerHp:a.hp,boss:a.boss?.id,bossPhase:a.boss?.phase,state:a.transition,zoom:a.zoom,events:e});}
  if(!window.__m3Stop&&samples.length<4800)requestAnimationFrame(sample);}
 requestAnimationFrame(sample);}
async function main(){const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
 try{for(const name of names){const info=prep.find(x=>x.id===name);const movie=motionTypes.includes(name);if(movie&&kind==='wall')throw Error('Native wall capture is for boss phase shots; use frames for movement.');if(!movie&&!info)throw Error('No earned fixture '+name);const file=name==='motion'?'../M2/ten-mob-vault-save.json':name==='blade'?'../../../../tests/v2/fixtures/first-rootcourt-path-entry.raw.json':name+'-earned.json',blob=fs.readFileSync(path.join(H,file),'utf8'),o=JSON.parse(blob);o.settings={...o.settings,muted:true};const ctx=await browser.newContext({viewport:{width:1280,height:720},storageState:{cookies:[],origins:[{origin:server,localStorage:[{name:'ashen_oath_v2',value:JSON.stringify(o)}]}]}}),p=await ctx.newPage(),held=new Set(),done=new Set(),keyEdges=[],samples=[],out={run:spec,method:kind,fixture:file,earnedSHA:sha(blob),served:{},errors:[],failedHttp:[],external:[],shader:[],keyEdges,frames:[],samples};const pref=spec+'-'+kind+'-'+name,fileOut=path.join(H,pref+'.json');const write=()=>fs.writeFileSync(fileOut,JSON.stringify(out,null,2)+'\n');
 p.on('pageerror',e=>out.errors.push(String(e)));p.on('console',m=>{if(/shader.*(link|error|fail)|context lost|GL_INVALID/i.test(m.text()))out.shader.push(m.text().slice(0,240));});p.on('response',async r=>{let u=new URL(r.url());if(r.status()>=400)out.failedHttp.push([r.status(),u.pathname]);if(u.origin===server&&/\/game-.*\.js$/.test(u.pathname))out.served={name:u.pathname,sha256:sha(await r.body())};});p.on('request',r=>{let u=new URL(r.url());if(/^https?:/.test(u.protocol)&&u.origin!==server)out.external.push(u.href);});
 function keyboard(key,val){key=keymap[key]||key;if(key==='mouse:right')return val?p.mouse.down({button:'right'}):p.mouse.up({button:'right'});return val?p.keyboard.down(key):p.keyboard.up(key);}
 async function set(keys){const k=new Set(keys);for(const x of [...held])if(!k.has(x)){await keyboard(x,false);held.delete(x);}for(const x of k)if(!held.has(x)){await keyboard(x,true);held.add(x);}}
 async function shot(label,obj){if(done.has(label))return;done.add(label);const f=pref+'-'+label+'.png';await p.screenshot({path:path.join(H,f)});out.frames.push({file:f,label,sample:obj,sha256:sha(fs.readFileSync(path.join(H,f)))});write();}
 try{
  if(kind==='frames')await p.clock.install({time:new Date('2026-12-22T00:00:00Z')});await p.goto(server,{waitUntil:'domcontentloaded'});await p.locator('#continueGame').waitFor({timeout:30000});
  if(kind==='frames')await p.clock.pauseAt(new Date(await p.evaluate(()=>Date.now())+220));
  await p.locator('#continueGame').focus();await p.keyboard.press('Enter');let initial;
  for(let i=0;i<900;i++){if(kind==='frames')await p.clock.runFor(16);initial=await p.evaluate(read);if(initial.ready)break;await pause(10);}
  if(!initial.ready||out.served.sha256!==pin)throw Error('Simulation unavailable or unrecognized release '+JSON.stringify(out.served));out.renderer=await p.evaluate(()=>window.__ASHEN__.renderer());out.boot=initial;
  if(kind==='wall')await p.evaluate('('+observeWall.toString()+')('+readTiming.toString()+')');
  if(movie){const rect=await p.locator('#stage canvas').boundingBox();if(!rect)throw Error('No canvas for real pointer');await p.mouse.move(rect.x+rect.width*.5,rect.y+rect.height*.52);}
  const edges=info?.keyChanges||[];let curr=[],posePrev=initial.player?.pose,zPrev=initial.player?.feet[2]||0,seen2=null,lastAction='',commandAt=0,steps=0;
  while(steps<460&&((kind==='frames'&&steps<390)||kind==='wall')){
   // Native mode anchors the recorded physical key timeline against elapsed monotonic wall time, independent of hit-stop.
   // Nothing in the app is forced to a particular pose, hp, cinematic time or event.
   let now=await p.evaluate(kind==='wall'?readTiming:read);if(!now.ready)break;
   const ft=kind==='frames'?steps:Math.max(0,Math.floor((now.wall-initial.wall)*.06));
   if(movie){curr=motionFrame(ft,name);}else{
    // Keep short tap press/release edges even when one slow display catches up on several ticks.
    while(commandAt<edges.length&&edges[commandAt][0]<=ft){
     curr=edges[commandAt][1];await set(curr);keyEdges.push({step:steps,ft,authored:edges[commandAt][0],game:now.time,keys:[...held]});commandAt++;
    }
   }
   const before=[...held];await set(curr);if(before.join('/')!==[...held].join('/'))keyEdges.push({step:steps,ft,game:now.time,keys:[...held]});
   if(kind==='frames')await p.clock.runFor([16,17,17][steps%3]);else await pause(6);
   const s=await p.evaluate(kind==='wall'?readTiming:read);if(!s.ready)break;samples.push(s);
   if(kind==='frames'){
    const action=s.player.action,phaseEvent=s.ev.find(x=>x.type==='phase'&&x.phase==='2'&&x.who===s.boss?.uid);
    if(!movie){
      if(!done.has('before')&&steps===7)await shot('before',s);
      if(!seen2&&(s.transition||phaseEvent||s.boss?.phase===2)){
        seen2={step:steps,sim:s.time,wall:s.wall};await shot('onset',s);}
      if(seen2){const passed=(steps-seen2.step)/60;
        for(const [n,t] of [['push',.18],['shock',.45],['quote',.78],['release',1.18],['restored',1.6]])if(passed>=t)await shot(n,s);
        if(passed>=1.75)break;}
    }else{
     if(!done.has('before')&&steps===8)await shot('before',s);
     if(s.player.pose==='dodge'&&posePrev!=='dodge'){out.dodgeStart=steps;await shot('dodge-first',s);}
     if(out.dodgeStart&&[3,6,9,13,17,24].includes(steps-out.dodgeStart))await shot('dodge-plus-'+(steps-out.dodgeStart),s);
     if(s.player.pose==='dodge'&&posePrev==='dodge'&&!done.has('dodge-middle'))await shot('dodge-middle',s);
     if(s.player.feet[2]>0&&zPrev===0){out.jumpStep=steps;await shot('jump-first',s);}
     if(out.jumpStep&&[2,5].includes(steps-out.jumpStep))await shot('jump-plus-'+(steps-out.jumpStep),s);
     if(steps>40&&s.player.feet[2]===0&&zPrev>0)await shot('landing',s);
     if(action?.phase==='active'&&action.id!==lastAction){await shot('active-'+action.id.replace(/[^a-z0-9_-]/ig,''),s);lastAction=action.id;}
     if(!done.has('hit')&&s.ev.some(e=>e.type==='hit'&&e.who==='player'&&Math.abs(e.time-s.time)<.03)){await shot('hit',s);seen2={step:steps};}
     if(seen2&&steps-seen2.step===1)await shot('hit-plus-one',s);
     if(seen2&&steps-seen2.step===2)await shot('hit-plus-two',s);
     if(seen2&&steps-seen2.step===5)await shot('hit-plus-five',s);
     if(action?.phase==='active'&&(action.smear||['ground_4','ground_6','sword_heavy','guardian_short_charge'].includes(action.id))&&s.player.feet[2]===0){
      const k='smear-'+action.id;if(!done.has(k+'-0')){out.smearStart=out.smearStart||{};out.smearStart[k]=steps;await shot(k+'-0',s);}
      const d=steps-out.smearStart[k];if(d>=1&&d<=4)await shot(k+'-'+d,s);
     }
     if(name==='dive'&&s.ev.some(e=>e.type==='land'&&e.who==='player'&&(e.move==='grave_dive'||s.player.action?.id==='grave_dive')&&Math.abs(e.time-s.time)<.032)&&!done.has('heavy-landing')){await shot('heavy-landing',s);out.landStep=steps;}
     if(out.landStep&&[2,5].includes(steps-out.landStep))await shot('heavy-landing-plus-'+(steps-out.landStep),s);
     if(steps>226)break;
    }
   }else{if(!seen2&&(s.boss?.phase===2||s.transition))seen2={wall:s.wall};if(seen2&&s.wall-seen2.wall>=2100)break;}
   if(kind==='frames'){posePrev=s.player.pose;zPrev=s.player.feet[2];}steps++;
  }
  await set([]);if(kind==='wall'){out.wallTrace=await p.evaluate(()=>{window.__m3Stop=true;return window.__m3Wall});out.wallMeasurement=summarizeWall(out.wallTrace);}
  out.reachedSecondPhase=!!seen2&&!movie;out.lastInputStep=steps;
  if(!movie&&!out.reachedSecondPhase)out.errors.push('No real phase transition observed, no cinematic pass');
  if(out.errors.length||out.failedHttp.length||out.external.length||out.shader.length)process.exitCode=1;
 }catch(e){out.errors.push(String(e));process.exitCode=1;}finally{write();console.log(pref,'shots',out.frames.length,'phase',out.reachedSecondPhase,'errors',out.errors);await ctx.close();}
 }}finally{await browser.close();}}
main().catch(e=>{console.error(e);process.exitCode=1});
