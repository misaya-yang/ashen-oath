// npm/playwright is not a runtime dependency. Run against a local build in a
// brand-new private context; never read or change the player's live save.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=process.env.ORIGIN||'http://localhost:8080';
if(!['127.0.0.1','localhost'].includes(new URL(origin).hostname))throw Error('Use a loopback URL');
(async()=>{
 const b=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
 try{
 const cx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
 const p=await cx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
 await p.goto(origin,{waitUntil:'domcontentloaded'});await p.locator('#practiceGame').tap();await p.locator('[data-practice-class=guardian]').tap();
 const core=p.locator('.v6-touch [data-core-touch]:visible'),stick=p.locator('.v6-stick'),drawer=p.locator('#touch-arts-drawer');
 await stick.waitFor();await p.waitForFunction(()=>window.__ASHEN__.snapshot().combat?.time>1);
 assert.equal(await core.count(),11);const toggle=p.locator('.v6-drawer-toggle'),center=async(e)=>{const r=await e.boundingBox();assert.ok(r);return{x:r.x+r.width/2,y:r.y+r.height/2};};
 const cdp=await cx.newCDPSession(p);const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const t=await center(toggle);await touch('touchStart',[{...t,id:10}]);await touch('touchMove',[{x:t.x,y:t.y-36,id:10}]);await touch('touchEnd',[]);assert.ok(await drawer.isVisible());
 await toggle.tap();assert.ok(!await drawer.isVisible());const s=await center(stick),atk=await center(p.locator('.v6-actions [data-core-touch=light]'));
 const start=await p.evaluate(()=>window.__ASHEN__.snapshot().combat.player.x);
 const move={x:s.x+33,y:s.y,id:1};
 await touch('touchStart',[{...s,id:1}]);await touch('touchMove',[move]);await p.waitForTimeout(220);
 await touch('touchStart',[move,{...atk,id:2}]);await p.waitForTimeout(120);
 const held=p.locator('.v6-actions [data-core-touch=light]');assert.ok(await held.isVisible());assert.ok(await stick.getAttribute('data-held'));
 const actions=await p.evaluate(()=>window.__ASHEN__.events().filter(e=>e.actorId==='player'&&e.type==='action'&&e.phase==='start').map(e=>e.moveId));
 assert.ok(actions.length,'A second simultaneous touch must commit the attack on press');
 await touch('touchCancel',[]);await p.waitForTimeout(140);assert.equal(await stick.getAttribute('data-held'),null);
 const stopped=await p.evaluate(()=>window.__ASHEN__.snapshot().combat.player.x);
 assert.ok(stopped>start+2,'joystick moves while attack pointer is independent');
 await p.waitForTimeout(700);const coast=await p.evaluate(()=>window.__ASHEN__.snapshot().combat.player.x);await p.waitForTimeout(220);
 const still=await p.evaluate(()=>window.__ASHEN__.snapshot().combat.player.x);assert.ok(Math.abs(still-coast)<1,'no stuck direction after capture cancellation');
 const sizes=[];for(const [width,height] of [[390,844],[844,390],[390,844]]){
  await p.setViewportSize({width,height});await p.waitForTimeout(150);
  sizes.push(await p.evaluate(()=>{const stage=document.querySelector('#stage').getBoundingClientRect(),canvas=document.querySelector('#stage canvas').getBoundingClientRect();
   return {w:innerWidth,h:innerHeight,stage:Math.round(stage.height),canvas:Math.round(canvas.height),hint:[...document.querySelectorAll('.v6-turn-tip')].some(el=>el.getClientRects().length>0),keys:[...document.querySelectorAll('.v6-touch [data-core-touch]')].filter(e=>e.getClientRects().length>0).length};}));
 }for(const m of sizes){assert.ok(m.canvas>=m.h*.45);assert.equal(m.keys,11);assert.equal(m.hint,m.h>m.w);}
 assert.deepEqual(errors,[]);const result={initialX:start,afterTouchCancel:stopped,settledX:still,attackUnderSecondFinger:actions,swipeAndTapDrawer:true,sizes,errors};
 console.log(JSON.stringify(result));if(process.env.OUTPUT)fs.writeFileSync(process.env.OUTPUT,JSON.stringify(result,null,2)+'\n');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
