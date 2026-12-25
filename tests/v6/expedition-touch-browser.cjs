// Real production UI only; runs with an isolated copy of a checked-in test save.
// PLAYWRIGHT_MODULE / BROWSER_EXECUTABLE may point to an existing local runner.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://localhost:8080/');
if (!['localhost','127.0.0.1'].includes(origin.hostname)) throw Error('Use a loopback URL.');
const fixture = fs.readFileSync(path.resolve(__dirname,'../../design/playtest/v6/M7/earned/astral-town.json'),'utf8');

(async () => {
  const browser = await chromium.launch({headless:true, executablePath:process.env.BROWSER_EXECUTABLE || undefined});
  try {
    const context = await browser.newContext({
      viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true,
      storageState:{cookies:[],origins:[{origin:origin.origin,localStorage:[{name:'ashen_oath_v2',value:fixture}]}]},
    });
    await context.route('**/*', route => {
      const u = new URL(route.request().url());
      return ['http:','https:'].includes(u.protocol) && u.origin !== origin.origin ? route.abort() : route.continue();
    });
    const page = await context.newPage(), errors=[], tested=[];
    page.setDefaultTimeout(15000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (r.status()>=400) errors.push(r.status()+' '+new URL(r.url()).pathname); });
    await page.goto(origin.href,{waitUntil:'domcontentloaded'});
    await page.locator('#continueGame').tap();
    await page.waitForFunction(() => window.__ASHEN__?.snapshot()?.scene === 'Town');
    await page.getByRole('button',{name:/舆图/}).first().tap();
    await page.locator('#showDelves').tap();
    await page.locator('[data-mode=endless]').tap();
    await page.locator('#enterDelve').tap();
    await page.waitForFunction(() => {
      const s=window.__ASHEN__?.snapshot(); return s?.scene==='Dungeon' && s.combat?.time>0.1;
    });
    const room = () => page.evaluate(() => { const r=window.__ASHEN__.snapshot().campaign.run; return r.dungeon+':'+r.room; });
    const entry = await room();
    for (const [button,title] of [['远征路线','本次远征'],['行囊','行囊与锻造']]) {
      await page.locator('.v6-drawer-toggle').tap();
      const tool=page.locator('#touch-arts-drawer').getByRole('button',{name:button,exact:true});
      const rect=await tool.boundingBox();
      assert(rect && rect.width>=44 && rect.height>=44,button+' must have a finger-sized touch target');
      await tool.tap();
      const dialog=page.locator('.native-dialogue').getByRole('dialog',{name:title,exact:true});
      await dialog.waitFor();
      assert(await page.evaluate(() => window.__ASHEN__.snapshot().paused));
      await dialog.getByRole('button',{name:'关闭面板'}).tap();
      await dialog.waitFor({state:'hidden'});
      await page.waitForFunction(() => !window.__ASHEN__?.snapshot().paused);
      assert.equal(await room(),entry,'Closing a travel panel must resume the same room');
      tested.push({title,width:rect.width,height:rect.height});
    }
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({entry,tested,errors}));
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode=1; });
