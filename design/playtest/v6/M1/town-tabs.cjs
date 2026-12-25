// Exercise the public Town → map UI. Only preseed a checked-in v2 progression fixture
// in an isolated context; all navigation, choices and keyboard changes are real inputs.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict'),crypto=require('node:crypto');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=new URL(process.env.ORIGIN||'http://localhost:8080/');
if(!['localhost','127.0.0.1'].includes(origin.hostname))throw Error('Local test origin required');
const dir=process.env.OUTPUT_DIR||__dirname, raw=fs.readFileSync(path.join(__dirname,'../../../../tests/v2/fixtures/ctq-mage-post-q4.raw.json'),'utf8');
const hash=v=>crypto.createHash('sha256').update(v).digest('hex');
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||undefined});
const ctx=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,storageState:{cookies:[],origins:[{origin:origin.origin,localStorage:[{name:'ashen_oath_v2',value:raw}]}]}}),p=await ctx.newPage();p.setDefaultTimeout(8500);
const local=p=>p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith('ashen_oath_v2')).sort().map(k=>[k,localStorage.getItem(k)])));
const report={status:'pending',origin:origin.origin,viewport:[1280,720],inputFixture:'tests/v2/fixtures/ctq-mage-post-q4.raw.json',fixtureSha256:hash(raw),errors:[],failedRequests:[],nonlocal:[]};
p.on('pageerror',e=>report.errors.push(e.message));p.on('request',r=>{const u=new URL(r.url());if(/^https?:$/.test(u.protocol)&&u.origin!==origin.origin)report.nonlocal.push(u.href)});p.on('response',r=>{if(r.status()>=400)report.failedRequests.push(r.status()+' '+r.url())});
const shot=name=>p.screenshot({path:path.join(dir,'town-'+name+'.jpg'),type:'jpeg',quality:80});
const info=()=>p.locator('[role=tabpanel]:visible').evaluate(n=>({id:n.id,tab:n.getAttribute('aria-labelledby'),head:n.querySelector('h2')?.innerText,scrollWidth:n.scrollWidth,clientWidth:n.clientWidth}));
const selected=(s,att)=>p.locator(s+'[aria-pressed=true]').getAttribute(att);
try{
 await p.goto(origin.href,{waitUntil:'networkidle'});await p.locator('#continueGame').click();
 await p.waitForFunction(()=>window.__ASHEN__?.snapshot().scene==='Town');await p.waitForTimeout(300);
 const inTown=await p.evaluate(()=>({scene:window.__ASHEN__.snapshot().scene,town:window.__ASHEN__.snapshot().campaign.town}));
 await p.keyboard.press('Tab');await p.locator('[role=tablist]').waitFor();const initialStorage=await local(p);
 report.started=inTown;report.labels=await p.getByRole('tab').allTextContents();assert.deepEqual(report.labels,['主线','悬赏战册','无尽地窟']);
 const steps={};const story=p.locator('#showStory'),night=p.locator('#showNight'),delve=p.locator('#showDelves');
 await story.click();await p.locator('[data-region]').nth(1).click();await p.waitForTimeout(260);
 const reg=await selected('[data-region]','data-region');const regionDoc=await info();await shot('story');steps.story={...regionDoc,region:reg};
 await story.focus();await p.keyboard.press('ArrowRight');assert.equal(await p.evaluate(()=>document.activeElement.id),'showNight');
 await p.locator('[data-army]').nth(1).click();await p.waitForTimeout(80);const army=await selected('[data-army]','data-army');const seat=await selected('[data-dungeon]','data-dungeon');steps.night={...await info(),army,seat};await shot('bounty');
 await night.focus();await p.keyboard.press('End');assert.equal(await p.evaluate(()=>document.activeElement.id),'showDelves');
 await p.locator('[data-mode=daily]').click();steps.vault={...await info(),mode:await selected('[data-mode]','data-mode')};await shot('delves');
 await delve.focus();await p.keyboard.press('Home');assert.equal(await p.evaluate(()=>document.activeElement.id),'showStory');await p.waitForTimeout(200);
 assert.equal(await selected('[data-region]','data-region'),reg);assert.equal((await info()).head,regionDoc.head);
 await night.click();assert.equal(await selected('[data-army]','data-army'),army);assert.equal(await selected('[data-dungeon]','data-dungeon'),seat);
 await delve.click();assert.equal(await selected('[data-mode]','data-mode'),'daily');report.selected=steps;report.selectionSurvivedTabChanges=true;
 const now=await local(p);report.saveKeysCompared=Object.keys(now);assert.deepEqual(now,initialStorage);report.browsingDidNotChangeSaveBytes=true;
 await p.locator('#closeWorldMap').click();await p.locator('[role=tablist]').waitFor({state:'hidden'});await p.waitForFunction(()=>window.__ASHEN__?.snapshot().scene==='Town');
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.nonlocal,[]);assert.deepEqual(report.failedRequests,[]);report.status='pass';
}catch(error){report.status='fail';report.failure=String(error);report.visibleText=(await p.locator('body').innerText().catch(()=>'' )).slice(0,1000);throw error}
finally{fs.writeFileSync(path.join(dir,'town-tabs.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
