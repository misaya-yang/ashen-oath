// Reproduce on localhost with a *fresh, disposable* Chromium context for each viewport + scene.
// Uses public menu/pointer/keyboard input only. __ASHEN__.snapshot is an observation and never written.
// Set PLAYWRIGHT_MODULE (optional if installed), BROWSER_EXECUTABLE, OUTPUT_DIR and ORIGIN as needed.
const { chromium }=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),path=require('node:path');
const phase=process.argv[2];if(!['before','after'].includes(phase)) throw Error('Usage: node capture.cjs before|after');
const origin=process.env.ORIGIN||'http://localhost:8080/', dir=process.env.OUTPUT_DIR||__dirname;
const write=(file,data)=>fs.writeFileSync(path.join(dir,file),JSON.stringify(data,null,2)+'\n');
const shot=(p,name)=>p.screenshot({path:path.join(dir,phase+'-'+name+'.jpg'),type:'jpeg',quality:88});
async function clickFirst(p,sels,touch){for(const s of sels){const e=typeof s==='string'?p.locator(s).first():s;if(await e.isVisible()){if(touch)await e.tap();else await e.click();return true;}}throw Error('No visible control: '+String(sels));}
const measure=()=>{
 const W=innerWidth,H=innerHeight,r=(n)=>n.getBoundingClientRect(),empty={l:0,r:0,t:0,b:0};
 const intersect=(a,b)=>{const v={l:Math.max(a.l,b.l),t:Math.max(a.t,b.t),r:Math.min(a.r,b.r),b:Math.min(a.b,b.b)};return v.r>v.l&&v.b>v.t?v:empty};
 const rect=(n)=>{const v=r(n);return{l:v.left,t:v.top,r:v.right,b:v.bottom}};
 const number=n=>Number(n.toFixed(2));const dims=v=>({x:number(v.l),y:number(v.t),w:number(v.r-v.l),h:number(v.b-v.t)});
 function visible(n){if(!n.getClientRects().length)return false;for(let p=n;p;p=p.parentElement){const s=getComputedStyle(p);if(s.visibility==='hidden'||s.display==='none'||Number(s.opacity)<.03)return false;}return r(n).width>0&&r(n).height>0;}
 const vw={l:0,t:0,r:W,b:H};const canvas=document.querySelector('#stage canvas');if(!canvas)throw Error('No live canvas');
 let arena=intersect(vw,rect(canvas));for(let a=canvas.parentElement;a;a=a.parentElement){const s=getComputedStyle(a);if(['hidden','clip','auto','scroll'].includes(s.overflowX)||['hidden','clip','auto','scroll'].includes(s.overflowY))arena=intersect(arena,rect(a));}
 const boxes=[];const sel='.hud > *, .game-fullscreen-control > button, .ui-root > .toast, .portrait-battle, .touch-meter > summary, .touch-controls button, .touch-controls [role="slider"], .touch-controls [role="application"], .v6-turn-tip, .v6-stick, .portrait-orientation, [data-orientation-tip]';
 const seen=new Set();for(const n of document.querySelectorAll(sel)){if(seen.has(n)||!visible(n))continue;seen.add(n);const v=intersect(arena,rect(n));if(v===empty)continue;boxes.push({name:n.className||n.id||n.tagName,box:dims(v),v});}
 const xs=[...new Set(boxes.flatMap(b=>[b.v.l,b.v.r]))].sort((a,b)=>a-b);let covered=0;for(let i=0;i<xs.length-1;i++){const l=xs[i],rr=xs[i+1];const ys=boxes.filter(b=>b.v.l<rr&&b.v.r>l).map(b=>[b.v.t,b.v.b]).sort((a,b)=>a[0]-b[0]);let sum=0,end=-Infinity;for(const[t,b]of ys){if(b>end){sum+=b-Math.max(t,end);end=b;}}covered+=(rr-l)*sum;}
 const totals=(sel)=>[...document.querySelectorAll(sel)].filter(visible).map(n=>({name:n.getAttribute('aria-label')||n.innerText?.trim()||n.className,cls:n.className,...dims(rect(n))}));
 const state=window.__ASHEN__.snapshot(),c=state.combat;const cam=window.__ASHEN__.framing?.().find(c=>c.scene===state.scene);const encoded=cam?{left:cam.left,top:cam.top,width:cam.width,height:cam.height,zoom:cam.zoom}:null;const hero=c?.player,fr=rect(canvas);const foot=hero&&cam?{x:number(fr.l+(hero.x-cam.left)/cam.width*(fr.r-fr.l)),y:number(fr.t+(hero.y-cam.top)/cam.height*(fr.b-fr.t))}:null;
 return{screen:[W,H],dpr:devicePixelRatio,coarse:matchMedia('(pointer: coarse)').matches,stage:dims(rect(document.querySelector('#stage'))),canvasRaw:dims(rect(canvas)),clippedArena:dims(arena),arenaHeightPercent:number((arena.b-arena.t)/H*100),hudUnionPixels:number(covered),effectiveViewportAreaPercent:number(((arena.r-arena.l)*(arena.b-arena.t)-covered)/W/H*100),boxes:boxes.map(({v,...x})=>x),field:totals('.field-controls'),camera:encoded,heroFootCss:foot,footInPlayableAperture:foot?foot.x>=arena.l&&foot.x<arena.r&&foot.y>=arena.t&&foot.y<arena.b:null,aux:totals('.hotbar.has-auxiliary .auxiliary-hotbar'),core:totals('.touch-controls [data-core-touch]'),touchButtons:totals('.touch-controls button'),sticks:totals('[data-touch-stick],.touch-joystick,.touch-stick,.v6-stick'),training:state.training,scene:state.scene,frameTime:c?.time,player:{hp:c?.player?.hp,x:c?.player?.x,y:c?.player?.y,pose:c?.player?.pose,action:c?.player?.action?.id??null},enemies:c?.enemies.map(e=>({uid:e.uid,hp:e.hp})),saveKeys:Object.keys(localStorage).filter(k=>k.startsWith('ashen_oath_v2'))};
};
async function run(b,w,h,touch,route){const tag=touch?'portrait':'desktop';const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch,deviceScaleFactor:1});
 const p=await ctx.newPage();p.setDefaultTimeout(9000);const errors=[],outbound=[],failed=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{const u=new URL(r.url());if(/^https?:/.test(u.protocol)&&u.origin!==new URL(origin).origin)outbound.push(u.href)});p.on('response',r=>{if(r.status()>=400)failed.push([r.status(),r.url()])});
 try{await p.goto(origin,{waitUntil:'networkidle'});await p.locator('.hero-hall').waitFor();await p.evaluate(()=>document.fonts.ready);
 const title=await p.locator('.hero-hall header nav button,.hall-enter button').allTextContents();const titleChecks={};if(route==='vault')await shot(p,tag+'-title');
 if(phase==='after'&&route==='vault'){
  titleChecks.primaryRects=await p.locator('.hall-enter button').evaluateAll(a=>a.map(n=>{const r=n.getBoundingClientRect();return{text:n.innerText,inside:r.left>=0&&r.top>=0&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5,x:r.x,y:r.y,w:r.width,h:r.height}}));titleChecks.horizontalOverflow=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  if(!touch){await p.locator('#practiceGame').focus();await p.keyboard.press('Enter');await p.locator('[data-practice-class="swordsman"]').waitFor();titleChecks.professionFocus=await p.evaluate(()=>document.activeElement?.getAttribute('data-practice-class'));await p.keyboard.press('Escape');await p.locator('#practiceGame').waitFor();titleChecks.practiceFocusRestored=await p.evaluate(()=>document.activeElement?.id);await p.locator('#hero-0').focus();await p.keyboard.press('ArrowRight');await p.waitForTimeout(80);titleChecks.rosterNext=await p.evaluate(()=>({focus:document.activeElement?.id,selected:document.querySelector('.hall-roster [aria-pressed=true]')?.id,scene:window.__ASHEN__?.snapshot().scene}));await p.locator('#hero-2').hover();titleChecks.afterHoverSelected=await p.locator('.hall-roster [aria-pressed=true]').getAttribute('id');await p.keyboard.press('Enter');titleChecks.rosterEnterScene=await p.evaluate(()=>window.__ASHEN__?.snapshot().scene);}
 }
 if(route==='training'){await clickFirst(p,['#practiceGame',p.getByRole('button',{name:'演武场',exact:true})],touch);await clickFirst(p,['[data-practice-class="guardian"]'],touch);}
 else{const direct=await p.locator('.hall-enter #quickVault').isVisible();if(direct)await clickFirst(p,[p.getByRole('button',{name:/铁壁守卫.*新角色/})],touch);await clickFirst(p,['#quickVault',p.getByRole('button',{name:/暮灯地窟/}).first()],touch);if(!direct){await clickFirst(p,['[data-class="guardian"]'],touch);await clickFirst(p,['#beginVault','#beginMainVault',p.getByRole('button',{name:/踏入地窟|进入地窟|开始刷宝|进入战场/}).first()],touch);}}
 const scene=route==='training'?'Training':'Dungeon';await p.waitForFunction(v=>{const x=window.__ASHEN__?.snapshot();return x?.scene===v&&x?.combat?.enemies?.length>0&&!x?.paused},scene,{timeout:18000});await p.waitForTimeout(450);
 const initial=await p.evaluate(measure);await shot(p,tag+'-'+route+'-idle');
 if(touch){const attack=p.locator('.touch-main:visible, [aria-label*="按住蓄力"]:visible, [aria-label*="轻击"]:visible').first();if(await attack.isVisible())await attack.tap();else throw Error('No visible attack on touch');}
 else{await p.keyboard.down('KeyD');await p.waitForTimeout(250);await p.keyboard.up('KeyD');await p.keyboard.down('KeyJ');await p.waitForTimeout(85);await p.keyboard.up('KeyJ');}await p.waitForTimeout(55);
 const active=await p.evaluate(measure);await shot(p,tag+'-'+route+'-input');
 const interactions={};
 if(phase==='after'&&touch&&route==='training'){
   const tip=p.getByRole('button',{name:'关闭横屏提示'});interactions.landscapeTipShown=await tip.isVisible();if(interactions.landscapeTipShown){await tip.tap();interactions.landscapeTipDismissed=!(await tip.isVisible());}
   const toggle=p.locator('.v6-drawer-toggle'),drawer=p.locator('#touch-arts-drawer');if(await toggle.isVisible()){
     interactions.drawerHiddenBefore=!(await drawer.isVisible());await toggle.tap();interactions.drawerExpanded=await drawer.isVisible();if(interactions.drawerExpanded){interactions.drawerNames=await drawer.locator('button:visible').allTextContents();await shot(p,tag+'-drawer');}await toggle.tap();interactions.drawerClosed=!(await drawer.isVisible());
   }const stick=p.locator('[data-core-touch="move"]');if(await stick.isVisible()){
     const r=await stick.boundingBox(),x=r.x+r.width*.5,y=r.y+r.height*.5,session=await ctx.newCDPSession(p);const pos=()=>p.evaluate(()=>{const c=window.__ASHEN__.snapshot().combat;return{x:c.player.x,y:c.player.y,t:c.time}});
     const start=await pos();await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+r.width*.36,y,id:1}]});await p.waitForTimeout(420);await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(120);const end=await pos();interactions.touchDrag={start,end,deltaX:+(end.x-start.x).toFixed(2),released:!(await stick.getAttribute('data-held'))};await session.detach();
   }
 }else if(phase==='after'&&!touch&&route==='training'){
   const button=p.locator('.field-controls [aria-keyshortcuts=F1]').first();if(await button.isVisible()){
    const state=()=>button.getAttribute('aria-expanded');interactions.helpBefore=await state();await p.keyboard.press('F1');await p.waitForTimeout(90);interactions.helpAfterF1=await state();await p.keyboard.press('F1');await p.waitForTimeout(90);interactions.helpAfterSecondF1=await state();
   }
   const meter=p.locator('.desktop-meter');if(await meter.isVisible()){
    const summary=meter.locator('summary');interactions.meterFolded=!(await meter.evaluate(e=>e.open));await summary.click();interactions.meterOpened=await meter.locator('.training-bench').isVisible();await summary.click();interactions.meterClosed=!(await meter.locator('.training-bench').isVisible());
   }
   const slots=p.locator('.hud .auxiliary-hotbar [data-combat-slot]');if(await slots.count()){
    const sample=()=>slots.evaluateAll(a=>a.map(n=>({slot:n.dataset.combatSlot,skill:n.dataset.combatSkill,key:n.querySelector('kbd')?.innerText,w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height,opacity:getComputedStyle(n).opacity,idle:n.hasAttribute('data-aux-idle'),state:n.dataset.skillState})));
    interactions.auxBefore=await sample();await p.waitForTimeout(550);const chosen=interactions.auxBefore.find(x=>x.key==='2')||interactions.auxBefore[0];if(chosen.key){await p.keyboard.press(chosen.key);await p.waitForTimeout(200);interactions.auxAfter=await sample();}
   }
 }

 console.log(phase,tag,route,scene,'arena',active.arenaHeightPercent,'%', 'free',initial.effectiveViewportAreaPercent,'%', 'touch',active.touchButtons.length,'hud',initial.boxes.map(x=>x.name),'age',active.frameTime,active.player);
 return{tag,route,title,titleChecks,initial,active,interactions,errors,failed,outbound:[...new Set(outbound)]};
 }catch(e){console.error('FAILED',phase,tag,route,e.message,await p.locator('body').innerText().catch(()=>''));await shot(p,tag+'-'+route+'-FAILED').catch(()=>{});throw e}finally{await ctx.close()}}
(async()=>{const opts={headless:true};if(process.env.BROWSER_EXECUTABLE)opts.executablePath=process.env.BROWSER_EXECUTABLE;const b=await chromium.launch(opts);let records=[];try{for(const [w,h,t] of [[1280,720,false],[390,844,true]].filter(([, ,t])=>!process.env.VIEWPORT||process.env.VIEWPORT===(t?'portrait':'desktop')))for(const route of ['vault','training']){records.push(await run(b,w,h,t,route));write(phase+'-measurements.json',records);}}finally{await b.close();}})().catch(e=>{console.error(e.message);process.exitCode=1});
