// Native UI only: isolated profile -> continue a pinned earned town save -> map -> endless.
// All snapshots/journals are read only. Output images are the actual Chromium viewport.
const fs=require('fs'),path=require('path'),http=require('http'),crypto=require('crypto');
const root=path.resolve(__dirname,'../../../../..'),home=path.dirname(__dirname),variant=process.argv[2],build=path.resolve(process.env.DNF_BUILD||root+'/build'),out=path.join(home,'endless-'+variant);
if(!['before','after'].includes(variant))throw Error('Specify before or after; choose the corresponding independently frozen DNF_BUILD');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),sleep=ms=>new Promise(r=>setTimeout(r,ms)),round=x=>Math.round((x||0)*100)/100,fixture='design/playtest/v6/M7/earned/astral-town.json',raw=fs.readFileSync(root+'/'+fixture,'utf8'),enc=JSON.parse(raw);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ogg':'audio/ogg','.woff2':'font/woff2','.wav':'audio/wav'};
const server=http.createServer((q,r)=>{const f=decodeURIComponent(new URL(q.url,'http://localhost').pathname.slice(1)||'index.html'),dir=f.startsWith('assets/')?root:build,file=path.resolve(dir,f);if(!file.startsWith(dir+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){r.writeHead(404).end();return;}r.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(r);});
const rec={variant,fixture,fixtureSHA:sha(raw),fullBuildGame:fs.readdirSync(build+'/app').filter(n=>/^game-.+\.js$/.test(n)).map(n=>[n,sha(fs.readFileSync(build+'/app/'+n))]),journey:[],snapshots:[],events:[],samples:[],images:[],external:[],errors:[],video:'actual screenshots from input loop; 144ms per sampled decision during continuous play, rearranged only to remove loading process waits'},held=new Set();let browser,ctx,p,origin,nframes=0,video=process.env.NO_VIDEO!=='1';
const spool=require('./recording-spool.cjs').recordingSpool(video),tmp=spool.location;fs.mkdirSync(out,{recursive:true});
function read(){const read=window.__ASHEN__,s=read?.snapshot(),c=s?.combat,hero=c?.player,r=s?.campaign?.run,a=x=>x&&({id:x.uid,def:x.definitionId,max:x.maxHp,hp:x.hp,x:x.x,y:x.y,z:x.z,dir:x.dir,pose:x.pose,ai:x.aiState,dead:x.dead,action:x.action?.id,elapsed:x.action?.elapsed,opening:x.statuses?.opening||0,company:x.companyCue?.beat,cd:x.cooldowns,mana:x.mana,stamina:x.stamina});return {screen:s?.screen,scene:s?.scene,paused:s?.paused,interaction:s?.interaction,campaignRoom:r?.room,wave:r?.delve?.wave,persistedHP:r?.checkpoint?.player.hp,coins:s?.campaign?.runes,earned:r?.earned,paid:r?.slain,width:c?.width,time:c?.time,player:a(hero),actors:c?.enemies.map(a)||[],log:(read?.events?.()||[]).map(e=>[e.id,e.time,e.type,e.actorId,e.targetId,e.moveId,e.phase,e.kind,e.amount]),panels:s?.panels};}
const ss=()=>p.evaluate(read),save=()=>fs.writeFileSync(out+'/run.json',JSON.stringify(rec,null,1)+'\n');
async function clock(t){await p.clock.runFor(t);}
async function nativeTap(n){await n.focus();await p.keyboard.press('Enter');await clock(32);}
async function wait(f,n=900){for(let i=0;i<n;i++){const s=await ss();if(f(s))return s;await clock(16);await sleep(2);}throw Error('Native state missing '+JSON.stringify((await ss())).slice(0,340));}
async function set(w){const n=new Set(w);for(const k of [...held])if(!n.has(k)){await p.keyboard.up(k);held.delete(k);}for(const k of n)if(!held.has(k)){await p.keyboard.down(k);held.add(k);}}
const compact=s=>({room:s.campaignRoom,wave:s.wave,hp:s.player?.hp,max:s.player?.max,mp:s.player?.mana,st:s.player?.stamina,time:s.time,cp:s.persistedHP,coins:s.coins,earned:s.earned,paid:s.paid});
async function image(name,s){const file=name+'.jpg',buf=await p.screenshot({path:out+'/'+file,type:'jpeg',quality:82,timeout:10000});rec.images.push({file,sha256:sha(buf),...compact(s)});}
async function film(){if(!video)return;await p.screenshot({path:path.join(tmp,String(nframes++).padStart(5,'0')+'.jpg'),type:'jpeg',quality:65,timeout:10000});}
async function startup(initial){if(initial){await p.clock.install({time:new Date('2026-12-22T09:00:00Z')});await p.goto(origin,{waitUntil:'domcontentloaded'});await p.locator('#continueGame').waitFor();await p.clock.pauseAt(new Date(await p.evaluate(()=>Date.now())+180));}
else{await p.reload({waitUntil:'domcontentloaded'});for(let z=0;z<950&&!await p.locator('#continueGame').isVisible();z++){await clock(16);await sleep(3);}}
await nativeTap(p.locator('#continueGame'));return wait(s=>s.screen==='play'&&!s.paused&&(s.scene==='Town'||s.scene==='Dungeon'&&s.player));}
// Runtime history is a 512-entry sliding window shared across rooms; CombatSystem event IDs
// restart in each room. Preserve only the new suffix, never reassign previous-room event IDs.
let previousLog=[];
function observe(i,s){const cur=s.log.map(e=>JSON.stringify(e));let keep=Math.min(previousLog.length,cur.length);
 while(keep>0){const off=previousLog.length-keep;if(previousLog[off]===cur[0]&&previousLog.slice(off).every((q,j)=>q===cur[j]))break;keep--;}
 for(const e of s.log.slice(keep))rec.events.push([s.wave,...e]);previousLog=cur;
const a=x=>[x.id,x.def,round(x.hp),round(x.x),round(x.y),x.dir,x.ai,x.pose,x.action||null,round(x.elapsed),x.company||null];rec.samples.push([i,s.wave,round(s.time),s.player&&a(s.player),s.actors.map(a)]);}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
browser=await require(process.env.PLAYWRIGHT_MODULE).chromium.launch({executablePath:process.env.M8_BROWSER,args:['--mute-audio','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});ctx=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,storageState:{cookies:[],origins:[{origin,localStorage:[{name:'ashen_oath_v2',value:raw}]}]}});await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.protocol.startsWith('http')&&u.origin!==origin){rec.external.push(u.href);return r.abort();}return r.continue();});p=await ctx.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>rec.errors.push(String(e)));
let s=await startup(true);if(s.scene!=='Town')throw Error('Town not loaded');await wait(x=>x.scene==='Town'&&!x.paused);for(let q=0;q<400&&!await p.getByRole('button',{name:/舆图/}).first().isVisible();q++){await clock(18);await sleep(5);}rec.town=await p.locator('body').innerText();console.log('town',rec.town.slice(0,600));await nativeTap(p.getByRole('button',{name:/舆图/}).first());for(let q=0;q<120&&!await p.locator('#showDelves').isVisible();q++){await clock(30);await sleep(3);}await nativeTap(p.locator('#showDelves'));await nativeTap(p.locator('[data-mode="endless"]'));await p.locator('#delve-difficulty').selectOption('standard');await nativeTap(p.locator('#enterDelve'));s=await wait(s=>s.wave===1&&s.scene==='Dungeon'&&s.player&&!s.paused);rec.journey.push(['native start',compact(s)]);await image('01-first-wave',s);
const start=s.player.hp;let wounded=false,lastAlive,pre,after,ret=false;const slots=enc.books[enc.classId].equipped;
for(let i=0;i<1100;i++){
 if(s.wave===2&&s.player&&!s.paused&&s.time>.12&&s.scene==='Dungeon'&&s.campaignRoom!==pre?.campaignRoom){after=s;break;}
 if(s.wave===2||!s.player||s.paused||s.scene!=='Dungeon'){await set([]);await clock(144);s=await ss();continue;}
 if(s.player.dead)throw Error('Character died before gate (no retry or heal in this run)');
 observe(i,s);const living=s.actors.filter(a=>!a.dead&&a.hp>0),pl=s.player;
 if(!wounded&&pl.hp<=start-27){wounded=true;rec.journey.push(['real incoming damage',compact(s)]);await image('02-hurt',s);}
 const moving=[],press=[];
 if(living.length){lastAlive=s;const n=living.sort((a,b)=>Math.hypot(a.x-pl.x,(a.y-pl.y)*1.7)-Math.hypot(b.x-pl.x,(b.y-pl.y)*1.7))[0],dx=n.x-pl.x,dy=n.y-pl.y; if(wounded||i>150){if(Math.abs(dx)>132||Math.abs(dx)>10&&pl.dir!==Math.sign(dx))moving.push(dx>0?'d':'a');if(Math.abs(dy)>10)moving.push(dy>0?'s':'w');
 if(Math.abs(dx)<300&&Math.abs(dy)<44){const choose=[2,0,1].find(k=>slots[k]&&!(pl.cd?.[slots[k]]>.01));press.push(i%3===0||choose==null?'j':['u','i','o'][choose]);}}
 }else{
 if(!pre){pre=s;rec.journey.push(['cleared, before door',compact(s)]);await image('03-cleared-before-door',s);}
 if(s.interaction?.kind==='door'&&s.interaction.open){press.push('e');if(!ret){rec.journey.push(['native gate',compact(s)]);ret=true;}}
 else{if(pl.x<(s.width||1280)-110)moving.push('d');if(Math.abs(pl.y-449)>9)moving.push(pl.y<449?'s':'w');}
 }
 rec.snapshots.push([i,moving,press]);await set([...moving,...press]);await clock(18);await set(moving);await clock(126);await film();s=await ss();
 if(i%100===0)console.log(variant,i,s.scene,s.wave,s.player?.hp,s.player?.x,s.actors.filter(x=>!x.dead).length);
}
await set([]);if(!pre||!after||!wounded)throw Error('Not enough real injury -> native clear -> next gate proof: '+JSON.stringify([!!wounded,!!pre,!!after,compact(s)]));rec.journey.push(['next wave',compact(after)]);await image('04-next-wave',after);
await p.keyboard.press('Escape');s=await wait(x=>x.paused&&x.panels.length>0);const slot=await p.evaluate(()=>JSON.parse(localStorage.getItem('ashen_oath_v2'))),saved=slot.run;rec.journey.push(['native pause; persisted', {panel:s.panels,wave:saved?.delve?.wave,hp:saved?.checkpoint?.player.hp,mana:saved?.checkpoint?.player.mana,stamina:saved?.checkpoint?.player.stamina,earned:saved?.earned}]);
s=await startup(false);await image('05-real-reload',s);rec.journey.push(['real browser reload and native continue',compact(s)]);if(s.wave!==2||s.player.hp!==saved?.checkpoint?.player.hp)throw Error('Reload HP or wave does not match written slot');
rec.settlement={old:pre.player.hp,after:after.player.hp,delta:after.player.hp-pre.player.hp,cap:after.player.max,afterReload:s.player.hp,deadBeforeExit:false,externals:rec.external.length};
if(variant==='before'&&rec.settlement.delta!==Math.min(24,after.player.max-pre.player.hp)||variant==='after'&&rec.settlement.delta!==0)throw Error('Unexpected observed HP difference '+JSON.stringify(rec.settlement));
})().catch(e=>{console.error(e);rec.errors.push(String(e));process.exitCode=1;}).finally(async()=>{save();if(p&&rec.errors.length)await p.screenshot({path:out+'/failure.jpg',type:'jpeg',quality:75,timeout:6000}).catch(()=>{});if(ctx)await ctx.close();if(browser)await browser.close();if(server.listening)await new Promise(r=>server.close(r));try{
 const film=spool.finish(nframes,path.join(out,'playthrough.mp4'),rec.errors.length>0);
 if(film)rec.film=film;
}catch(err){rec.errors.push(String(err));process.exitCode=1;}
save();console.log(variant,rec.journey,rec.errors);});
