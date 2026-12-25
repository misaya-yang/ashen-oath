// Focused cosmetic RSI acceptance, distinct from the archived full capture. No renderer/clock override
// in the first four cases. One disposable Chromium process; twelve new contexts; one local-only server.
// No personal browser, cloud or external network. Default --plan has no side effects.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{spawn}=require('node:child_process'),{createHash}=require('node:crypto');
const H=__dirname,R=path.resolve(H,'../../../..'),port=8093,origin='http://127.0.0.1:'+port;
const sha=x=>createHash('sha256').update(x).digest('hex'),pin=process.env.M3_RSI_SHA||'';
const read=f=>JSON.parse(fs.readFileSync(path.join(H,f),'utf8')),pause=t=>new Promise(r=>setTimeout(r,t));
const cases=[['portrait','marshal','../M2/marshal-save.json'],['portrait','guard','../../../../tests/v2/fixtures/vestry-first-mage-double-cut.raw.json'],['natural','frostking','frostking-contact-earned.json'],['natural','marshal4','marshal4-contact-earned.json'],['quote','frostking','frostking-earned.json'],['quote','marshal4','marshal4-earned.json'],...['blade','dash'].flatMap(n=>['off','default','full'].map(fx=>['effects',n+'-'+fx,n==='blade'?'../../../../tests/v2/fixtures/first-rootcourt-path-entry.raw.json':'../M2/ten-mob-vault-save.json']))];
if((process.argv[2]||'--plan')==='--plan'){console.log(JSON.stringify({purpose:'Two 390×844 sessions native first visible size + acknowledged compositor frames; two no-input 1280×720 native wall-clock phases; two 1280×720 quotations at ~0.7833s via original real battle controls; actual blade/dash effects OFF vs shipped defaults (effects on, reducedFlash on) vs full (effects on, reducedFlash off) with source save/key timeline identical. Previous evidence is immutable.',browserInstances:1,localOnly:origin,storedOnly:'design/playtest/v6/M3/focus-<twelve SHA digits>/',buildSHA:pin||'must provide exact new production SHA at --capture',cases:cases.map(([type,name,fixture])=>({type,name,fixture,hash:sha(fs.readFileSync(path.join(H,fixture)))}))},null,2));process.exit(0);}
if(process.argv[2]!=='--capture'||!/^[0-9a-f]{64}$/.test(pin)||pin==='7bf3cfedf8c1d4dadc1b37c7ac50aa510d6585a43ee68731b3a32ca220a52cc3'||!process.env.PLAYWRIGHT_MODULE||!process.env.BROWSER_EXECUTABLE)throw Error('New pinned build, existing local browser/Playwright paths and --capture are required.');
const part=fs.readdirSync(path.join(R,'build/app')).filter(x=>/^game-[\w-]+\.js$/.test(x));
if(part.length!==1||sha(fs.readFileSync(path.join(R,'build/app',part[0])))!==pin)throw Error('Production entry does not match requested SHA');
const dest=path.join(H,'focus-'+pin.slice(0,12));if(fs.existsSync(dest))throw Error('Refusing to overwrite previous evidence: '+dest);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE);let browser,server;
const save=(n,d)=>fs.writeFileSync(path.join(dest,n),JSON.stringify(d,null,2)+'\n');
const get=()=>new Promise((r,j)=>{const req=http.get(origin+'/app/'+part[0],s=>{const b=[];s.on('data',x=>b.push(x));s.on('end',()=>s.statusCode===200?r(sha(Buffer.concat(b))):j(Error('HTTP '+s.statusCode)))});req.on('error',j);req.setTimeout(1200,()=>req.destroy(Error('timeout')));});
function initialTrace(mode){
 const arr=[],eventIds=new Set(),eventList=[];window.__evidenceFocus={samples:arr,events:eventList,done:false,timeOrigin:performance.timeOrigin};
 const rect=r=>r&&[r.x,r.y,r.width,r.height], started=performance.now();let first=null,hadPhase=false,release=null;
 function take(t){const d=window.__ASHEN__,v=d?.snapshot(),c=v?.combat,stage=document.querySelector('#stage'),ca=stage?.querySelector('canvas'),cr=ca?.getBoundingClientRect(),sr=stage?.getBoundingClientRect();
  const live=!!(v?.scene==='Dungeon'&&v?.screen==='play'&&!v?.paused&&c&&cr&&sr),touchPlay=stage?.hasAttribute('data-touch-play')||false;
  const pt=mode==='portrait',active=live&&!stage?.inert&&(pt?touchPlay:true),bt=c?.bossTransition;
  const row={i:arr.length,raf:t,observed:performance.now(),scene:v?.scene??null,screen:v?.screen??null,paused:v?.paused??null,t:c?.time??null,playVisible:active};
  if(pt){row.canvas=rect(cr);row.stage=rect(sr);row.touchPlay=touchPlay;row.inert=stage?.inert||false;
   row.visible=cr&&sr?[Math.max(cr.left,sr.left,0),Math.max(cr.top,sr.top,0),Math.max(0,Math.min(cr.right,sr.right,innerWidth)-Math.max(cr.left,sr.left,0)),Math.max(0,Math.min(cr.bottom,sr.bottom,innerHeight)-Math.max(cr.top,sr.top,0))]:null;
  }else if(c&&v.scene==='Dungeon'){const boss=c.enemies.find(e=>e.boss);row.boss={id:boss?.definitionId,phase:boss?.phase,hp:boss?.hp};row.heroHp=c.player?.hp;
   row.bt=bt?{e:bt.elapsed,k:bt.stage,scale:bt.scale,zoom:bt.zoom,id:bt.bossId}:null;
   if(bt)hadPhase=true;if(hadPhase&&!bt&&release===null)release=t;
   for(const e of d.events())if((e.type==='phase'&&e.phase==='2'||e.type==='sound'&&e.kind==='oath-phase-impact')&&!eventIds.has(e.id)){eventIds.add(e.id);eventList.push({sample:row.i,raf:t,eventId:e.id,sim:e.time,type:e.type,kind:e.kind,actor:e.actorId,phase:e.phase});}
  }
  arr.push(row);if(active&&first===null)first=t;
  if((pt&&first!==null&&t-first>=1200)||(!pt&&release!==null&&t-release>=280)||t-started>27000||arr.length>1500){window.__evidenceFocus.done=true;return;}requestAnimationFrame(take);
 }
 requestAnimationFrame(take);
}
function monitor(p,rec){p.on('pageerror',e=>rec.errors.push(String(e)));p.on('console',m=>{const s=m.text();if(/shader.*(error|link|fail)|GL_INVALID|webgl.*(error|failed)|context lost/i.test(s))rec.shader.push(s.slice(0,220));});p.on('response',async r=>{const u=new URL(r.url());if(r.status()>=400)rec.http.push([r.status(),u.pathname]);if(u.origin===origin&&/\/game-[\w-]+\.js$/.test(u.pathname)){try{rec.served=sha(await r.body());}catch(e){rec.errors.push(String(e));}}});}
function readQuote(){
 const d=window.__ASHEN__,v=d?.snapshot(),c=v?.combat,ca=d?.framing().find(x=>x.scene===v.scene),stage=document.querySelector('#stage'),canvas=stage?.querySelector('canvas'),boss=c?.enemies.find(x=>x.boss&&!x.dead),bb=(el)=>{const r=el?.getBoundingClientRect();return r?{x:r.x,y:r.y,left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}:null;};
 const sel='.boss-hud,.boss-callout,.blood-moon-hud,.toast,.location-hud,.dungeon-minimap,.player-hud,.hotbar,.field-controls,.touch-overlay,.portrait-battle';
 const obstacles=[...document.querySelectorAll(sel)].filter(n=>{const b=n.getBoundingClientRect(),s=getComputedStyle(n);return b.width&&b.height&&s.display!=='none'&&s.visibility!=='hidden'&&s.opacity!== '0'}).map(n=>({node:n.className,rect:bb(n)}));
 return{ready:v?.scene==='Dungeon'&&!!c&&v?.screen==='play'&&!v.paused,sim:c?.time,boss:boss?.definitionId,playerFoot:c?.player&&[c.player.x,c.player.y,c.player.z],bossFoot:boss&&[boss.x,boss.y,boss.z],phase:c?.bossTransition||null,camera:ca&&{left:ca.left,top:ca.top,width:ca.width,height:ca.height,zoom:ca.zoom},stage:bb(stage),canvas:bb(canvas),quote:d?.phaseVoice?.()??null,obstacles};
}
function quoteGeometry(o){
 const voice=(Array.isArray(o.quote)?o.quote:[]).find(x=>x.visible&&x.alpha>.55&&x.text),r=voice?.cssBounds;
 const clip=o.stage&&o.canvas?{left:Math.max(0,o.stage.left,o.canvas.left),right:Math.min(1280,o.stage.right,o.canvas.right),top:Math.max(0,o.stage.top,o.canvas.top),bottom:Math.min(720,o.stage.bottom,o.canvas.bottom)}:null;
 if(!r||!clip)return {visible:false,why:'No opaque native text or aperture readback'};
 const distances=o.obstacles.map(x=>{const b=x.rect;return{node:x.node,distance:Math.hypot(Math.max(0,r.left-b.right,b.left-r.right),Math.max(0,r.top-b.bottom,b.top-r.bottom))};}).sort((a,b)=>a.distance-b.distance);
 const minEdge=Math.min(r.left-clip.left,clip.right-r.right,r.top-clip.top,clip.bottom-r.bottom);
 return {visible:true,text:voice.text,alpha:voice.alpha,box:r,aperture:clip,minEdgeGap:minEdge,minDOMGap:distances[0],distances};
}
const map={KeyD:'d',KeyA:'a',KeyW:'w',KeyS:'s',KeyJ:'j',KeyK:'k',KeyL:'l',KeyU:'u',KeyI:'i',KeyO:'o',KeyP:'p',KeyG:'g',KeyY:'y',KeyF:'f',KeyH:'h',KeyQ:'q',Space:'Space',ShiftLeft:'ShiftLeft',Digit1:'1',Digit2:'2',Digit3:'3'};
async function keyList(p,keys,held){const want=new Set(keys);for(const k of [...held])if(!want.has(k)){if(k==='MouseHeavy')await p.mouse.up({button:'right'});else await p.keyboard.up(map[k]||k);held.delete(k);}for(const k of want)if(!held.has(k)){if(k==='MouseHeavy')await p.mouse.down({button:'right'});else await p.keyboard.down(map[k]||k);held.add(k);}}
async function screen(p,rec,name,meta){const file=rec.type+'-'+rec.name+'-'+name+'.png',raw=await p.screenshot({path:path.join(dest,file),timeout:16000});rec.image.push({file,sha256:sha(raw),meta});}
async function native(p,rec,ctx){
 let cdp,film=[],fallback=null;
 await p.goto(origin,{waitUntil:'domcontentloaded'});await p.locator('#continueGame').waitFor();
 if(rec.type==='portrait'){
  // CDP mirrors the actual compositor. Passive measurements are separated from its wall clock
  // and title/transfer frames are retained. Do not mistake a later still for a load frame.
  cdp=await ctx.newCDPSession(p);
  cdp.on('Page.screencastFrame',e=>{if(film.length<180)film.push({at:e.metadata.timestamp*1000,meta:e.metadata,b64:e.data});void cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});});
  try{await cdp.send('Page.startScreencast',{format:'jpeg',quality:78,maxWidth:390,maxHeight:844,everyNthFrame:1});}catch(e){fallback=String(e);}
 }
 await p.evaluate(initialTrace,rec.type);await p.locator('#continueGame').focus();await p.keyboard.press('Enter');
 await p.waitForFunction(()=>window.__evidenceFocus?.done,undefined,{timeout:40000,polling:125});
 const obs=await p.evaluate(()=>window.__evidenceFocus);rec.trace=obs;
 if(cdp){try{await cdp.send('Page.stopScreencast');}catch{}await cdp.detach();}
 const a=obs.samples,ix=a.findIndex(z=>z.playVisible);if(ix<0)throw Error('No visible/living play state');rec.renderer=await p.evaluate(()=>window.__ASHEN__.renderer());
 if(rec.type==='portrait'){
  const rows=a.filter(x=>x.playVisible),first=rows[0],fitted=rows.find(x=>Math.abs(x.canvas[3]-x.stage[3])<=1&&x.visible[3]>=400);
  rec.measurement={firstVisibleIndex:ix,firstVisible:first,firstFit:fitted??null,firstFitDelayMs:fitted?fitted.raf-first.raf:null,matchingFirst:!!fitted&&fitted.i===first.i,firstEight:rows.slice(0,8).map(z=>[z.i,z.raf-first.raf,z.visible[2],z.visible[3],z.canvas[3],z.stage[3]]),last:rows.at(-1),imagesAreCompositorFrames:!fallback,filmError:fallback};
  const ts=obs.timeOrigin+first.raf,near=film.filter(z=>z.at>=ts-115&&z.at<=ts+480),nearest=near.length?near:film.slice(-3);
  rec.film=[];for(const [i,x]of nearest.entries()){const file=rec.type+'-'+rec.name+'-compositor-'+String(i+1).padStart(2,'0')+'.jpg',bytes=Buffer.from(x.b64,'base64');fs.writeFileSync(path.join(dest,file),bytes);rec.film.push({file,sha256:sha(bytes),msFromFirstVisibleRAF:x.at-ts,meta:x.meta});}
  await screen(p,rec,'settled',{actualAfterMs:rows.at(-1).raf-first.raf});
  if(!fitted||fitted.i!==first.i)rec.fail.push('First gameplay sample already needs full-height canvas; do not substitute later stabilized frame.');
 }else{
  const i=a.findIndex(z=>!!z.bt),j=i<0?-1:a.findIndex((z,k)=>k>i&&z.scene==='Dungeon'&&!z.bt);
  if(i<1||j<=i){rec.fail.push('No bracketed native phase + return');return;}
  const delta=(x,y)=>a[x].raf-a[y].raf,q=a.slice(i,j);
  rec.measurement={before:a[i-1],first:a[i],last:q.at(-1),clear:a[j],firstToFirstClearMs:delta(j,i),sampledDurationBoundsMs:[delta(j-1,i),delta(j,i-1)],sampleStages:[...new Set(q.map(z=>z.bt.k))],playerHpBounds:[Math.min(...q.map(z=>z.heroHp)),Math.max(...q.map(z=>z.heroHp))],phaseObservations:q.length,rafGapsMs:q.slice(1).map((z,k)=>z.raf-q[k].raf),recordedPulses:obs.events.filter(e=>e.kind==='oath-phase-impact').length};
  const vo=a.findIndex(z=>z.playVisible&&z.bt),end=vo<0?-1:a.findIndex((z,k)=>k>vo&&z.playVisible&&!z.bt);
  rec.measurement.visiblePlayOnly={firstActiveRAF:vo,lastActiveRAF:end<0?null:end-1,firstVisibleClearRAF:end,firstVisibleToClearMs:vo>=0&&end>=0?delta(end,vo):null,
   sampledElapsedAtFirstVisible:vo>=0?a[vo].bt.e:null,stages:[...new Set(q.filter(z=>z.playVisible).map(z=>z.bt.k))]};
  if(rec.measurement.sampleStages.length<3||rec.measurement.recordedPulses!==1)rec.fail.push('Not all 3 stages / one authentic sound event observed on native rAF');
 }
}
async function quoted(p,rec){
 const fixed=new Date('2026-12-22T00:00:00Z');await p.clock.install({time:fixed});await p.goto(origin,{waitUntil:'domcontentloaded'});await p.locator('#continueGame').waitFor();await p.clock.pauseAt(new Date(await p.evaluate(()=>Date.now())+220));
 await p.locator('#continueGame').focus();await p.keyboard.press('Enter');let initial;
 for(let i=0;i<900;i++){await p.clock.runFor(16);initial=await p.evaluate(readQuote);if(initial.ready)break;await pause(8);}
 if(!initial?.ready)throw Error('Cold restore could not reach gameplay');rec.renderer=await p.evaluate(()=>window.__ASHEN__.renderer());
 const ref=read('candidate-frames-'+rec.name+'.json'),schedule=read('baseline-prep.json').scenarios.find(s=>s.id===rec.name).keyChanges,held=new Set();let k=0,last=null,seen=false,ended=false,lastShot=null;
 const targets=[['draw',.15],['break',.45],['quote',.7833333],['return',1.18]];rec.keys=[];
 for(let f=0;f<400&&!ended;f++){
  while(k<schedule.length&&schedule[k][0]<=f){const [tick,keys]=schedule[k++];await keyList(p,keys,held);rec.keys.push([f,tick,keys]);}
  await p.clock.runFor([16,17,17][f%3]);const a=await p.evaluate(readQuote);if(!a.ready)continue;
  if(a.phase){seen=true;
   while(targets.length&&a.phase.elapsed>=targets[0][1]-.004){
    const [label,refE]=targets.shift();if(label==='quote'){rec.voiceGeometry=quoteGeometry(a);if(!rec.voiceGeometry.visible||rec.voiceGeometry.minEdgeGap<5.4||(rec.voiceGeometry.minDOMGap?.distance??999)<5.4)rec.fail.push('Native quote missing, clipped, or within the 6px HUD margin (CSS subpixel tolerance .6px), inspect the original.');}await screen(p,rec,label,{targetElapsed:refE,actual:a,firstCandidate:ref.frames.find(x=>x.label===({draw:'push',break:'shock',return:'release'}[label]||label))?.file});lastShot=a;
   }
  }else if(seen&&last){await screen(p,rec,'restored',{actual:a});ended=true;}last=a.phase;
 }
 await keyList(p,[],held);if(!seen||targets.length||!ended)rec.fail.push('Controlled reproduction missing a requested stage; no visual pass.');
 if(!lastShot)rec.fail.push('no captured quote');
}
(async()=>{const results=[];try{
 server=spawn('python3',[path.join(R,'start.py'),'--port',String(port),'--no-browser'],{cwd:R,stdio:['ignore','ignore','pipe']});
 let online=false;for(let i=0;i<45;i++){if(server.exitCode!==null)throw Error('Local process stopped: port may be occupied');try{online=(await get())===pin;}catch{}if(online)break;await pause(100);}if(!online)throw Error('loopback does not serve exact build');
 fs.mkdirSync(dest);browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
 for(const [type,name,fi] of cases){const raw=fs.readFileSync(path.join(H,fi),'utf8'),o=JSON.parse(raw);o.settings={...o.settings,muted:true,...(type==='effects'?{effects:!name.endsWith('-off'),reducedFlash:name.endsWith('-default')}:{})};const portrait=type==='portrait',ctx=await browser.newContext({viewport:portrait?{width:390,height:844}:{width:1280,height:720},hasTouch:portrait,isMobile:portrait,deviceScaleFactor:1,storageState:{cookies:[],origins:[{origin,localStorage:[{name:'ashen_oath_v2',value:JSON.stringify(o)}]}]}});
 const rec={type,name,origin,fixture:fi,sourceSHA:sha(raw),release:pin,served:null,errors:[],shader:[],http:[],external:[],image:[],fail:[]};
 await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(/^http(s)?:$/.test(u.protocol)&&u.origin!==origin){rec.external.push(u.href);return route.abort();}return route.continue();});
 try{const p=await ctx.newPage();p.setDefaultTimeout(15000);monitor(p,rec);if(type==='quote')await quoted(p,rec);else if(type==='effects')await require('./capture-fx-pair.cjs')(p,rec,screen,keyList,pause);else await native(p,rec,ctx);if(rec.served!==pin)rec.fail.push('Browser did not receive pinned product');}catch(e){rec.errors.push(String(e));}finally{await ctx.close();save(type+'-'+name+'.json',rec);const pass=!rec.fail.length&&!rec.errors.length&&!rec.shader.length&&!rec.http.length&&!rec.external.length;results.push({type,name,pass,fail:rec.fail,errors:rec.errors});save('run.json',{release:pin,entry:part[0],browser:'Air local Chromium/SwiftShader: no physical GPU FPS claim',results});console.log(type,name,pass?'recorded':'see limitations',JSON.stringify(rec.measurement?{native:rec.measurement.firstToFirstClearMs,firstFitDelay:rec.measurement.firstFitDelayMs}:null),rec.errors,rec.fail);if(!pass)process.exitCode=1;}
 }
 }finally{if(browser)await browser.close();if(server&&server.exitCode===null)server.kill('SIGTERM');}})().catch(e=>{console.error(e);process.exitCode=1;});
