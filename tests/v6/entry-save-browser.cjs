// Real UI and real browser storage in a new disposable profile. Start with
// frozen legacy saves; never attach to a user's session or invoke game commands.
// PLAYWRIGHT_MODULE and BROWSER_EXECUTABLE may point at a preinstalled runner.
// node tests/v6/entry-save-browser.cjs http://localhost:8080/ <evidence-dir>
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url=new URL(process.argv[2] || 'http://localhost:8080/');
if(!['localhost','127.0.0.1'].includes(url.hostname))throw Error('Use a local test origin.');
const out=path.resolve(process.argv[3]||'design/playtest/v6/M1/legacy-ui'),base='ashen_oath_v2';
const raw=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const story=raw('../v2/fixtures/ctq-mage-post-q4.raw.json');
const vault=raw('fixtures/v5-m12-vault-guardian.raw.json');
const checksum=value=>crypto.createHash('sha256').update(value).digest('hex');

(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||undefined});
 try{
  const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,
   storageState:{origins:[{origin:url.origin,localStorage:[
    {name:base,value:story},{name:base+'_vault',value:vault},
   ]}],cookies:[]},
  });
  await context.route('**/*',route=>{
   const u=new URL(route.request().url());
   return ['http:','https:'].includes(u.protocol)&&u.origin!==url.origin?route.abort():route.continue();
  });
  const page=await context.newPage();
  page.setDefaultTimeout(25000);
  const errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  const storage=()=>page.evaluate(key=>Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith(key)).sort().map(k=>[k,localStorage.getItem(k)])),base);
  const waitForScene=name=>page.waitForFunction(scene=>window.__ASHEN__?.snapshot().scene===scene, name);
  const report={url:url.origin,viewport:[1280,720],status:'pending',errors,fixtures:{story:checksum(story),vault:checksum(vault)}};
  try{
   await page.goto(url.href,{waitUntil:'domcontentloaded'});
   await page.locator('#continueGame').waitFor();
   const importButton=page.locator('#importLegacyVault');
   await importButton.waitFor();
   const before=await storage();
   assert.equal(before[base],story);assert.equal(before[base+'_vault'],vault);
   assert.equal(await page.locator('#quickVault').count(),1);
   assert.equal(await page.locator('#practiceGame').count(),1);
   await page.screenshot({path:path.join(out,'01-old-saves-title.jpg'),quality:80});
   await importButton.click();
   const original=JSON.parse(story),source=JSON.parse(vault),newRunes=original.runes+source.runes;
   await page.waitForFunction(([key,runes])=>JSON.parse(localStorage.getItem(key)).runes===runes,[base,newRunes]);
   await importButton.waitFor({state:'hidden'});
   const imported=await storage(),received=JSON.parse(imported[base]);
   assert.equal(imported[base+'_vault'],vault);
   assert.equal(received.level,original.level);assert.equal(received.town,original.town);
   assert.deepEqual(received.inventory,original.inventory);
   assert.deepEqual(received.claims['quest:q4'],true);
   for(const it of source.gear.items)assert(received.gear.items.some(g=>g.id==='v:'+it.id),'lost old relic '+it.id);
   await page.reload({waitUntil:'domcontentloaded'});
   await page.locator('#continueGame').waitFor();
   assert.equal(await importButton.count(),0);
   assert.deepEqual(await storage(),imported);
   report.import={beforeRunes:original.runes,afterRunes:received.runes,
    importedRelics:received.gear.items.filter(g=>g.id.startsWith('v:')).length,reloadPersisted:true,oldSourceUnchanged:true};
   await page.locator('#practiceGame').click();
   await page.locator('button[data-path="elementalist"]').click();
   await waitForScene('Training');
   await page.waitForFunction(()=>window.__ASHEN__?.snapshot().combat?.time>.08);
   await page.keyboard.press('KeyU');await page.waitForTimeout(340);
   assert(await page.evaluate(()=>window.__ASHEN__.events().some(e=>e.type==='action'&&e.actorId==='player')),'no real rehearsal input registered');
   await page.screenshot({path:path.join(out,'02-rehearsal.jpg'),quality:80});
   await page.keyboard.press('Escape');
   await page.getByRole('button',{name:/离开演武场/}).click();
   await waitForScene('Title');
   await page.locator('#continueGame').waitFor();
   const final=await storage();
   assert.deepEqual(final,imported);
   report.rehearsal={job:'elementalist',actualActionRecorded:true,allSaveKeysByteIdentical:true,keysCompared:Object.keys(imported)};
   // Continue using the visible button to check progression survived import.
   await page.locator('#continueGame').click();await waitForScene('Town');
   const active=await page.evaluate(()=>{const s=window.__ASHEN__.snapshot().campaign;return {level:s.level,town:s.town,runes:s.runes,trackedQuest:s.trackedQuest};});
   assert.deepEqual(active,{level:original.level,town:original.town,runes:newRunes,trackedQuest:original.trackedQuest});
   report.continueTown=active;
   assert.deepEqual(errors,[]);
   report.status='pass';
  }catch(error){
   report.status='fail';report.failure=String(error);
   await page.screenshot({path:path.join(out,'failure.jpg'),quality:75,timeout:3000}).catch(()=>{});
   throw error;
  }finally{
   fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');
   console.log(JSON.stringify(report));
   await context.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
