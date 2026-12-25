// Native UI only: isolated profile -> continue a pinned earned town save -> map -> endless.
// All snapshots/journals are read only. Output images are the actual Chromium viewport.
const fs=require('fs'),path=require('path'),http=require('http'),crypto=require('crypto');
const root=path.resolve(__dirname,'../../../../..'),home=path.dirname(__dirname),variant=process.argv[2],build=path.resolve(process.env.DNF_BUILD||root+'/build'),out=path.join(home,'company-'+variant);
if(!['before','after'].includes(variant))throw Error('Specify before or after; choose the corresponding independently frozen DNF_BUILD');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),sleep=ms=>new Promise(r=>setTimeout(r,ms)),round=x=>Math.round((x||0)*100)/100,fixture='design/playtest/v6/M7/earned/astral-town.json',raw=fs.readFileSync(root+'/'+fixture,'utf8'),enc=JSON.parse(raw);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ogg':'audio/ogg','.woff2':'font/woff2','.wav':'audio/wav'};
const server=http.createServer((q,r)=>{const f=decodeURIComponent(new URL(q.url,'http://localhost').pathname.slice(1)||'index.html'),dir=f.startsWith('assets/')?root:build,file=path.resolve(dir,f);if(!file.startsWith(dir+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){r.writeHead(404).end();return;}r.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(r);});
const rec={variant,fixture,fixtureSHA:sha(raw),fullBuildGame:fs.readdirSync(build+'/app').filter(n=>/^game-.+\.js$/.test(n)).map(n=>[n,sha(fs.readFileSync(build+'/app/'+n))]),journey:[],snapshots:[],events:[],samples:[],images:[],external:[],errors:[],video:'actual screenshots from input loop; 144ms per sampled decision during continuous play, rearranged only to remove loading process waits'},held=new Set();let browser,ctx,p,origin,nframes=0,video=process.env.NO_VIDEO!=='1';
const spool=require('./recording-spool.cjs').recordingSpool(video),tmp=spool.location;fs.mkdirSync(out,{recursive:true});
function read(){const read=window.__ASHEN__,s=read?.snapshot(),c=s?.combat,hero=c?.player,r=s?.campaign?.run,a=x=>x&&({id:x.uid,def:x.definitionId,max:x.maxHp,hp:x.hp,x:x.x,y:x.y,z:x.z,dir:x.dir,pose:x.pose,ai:x.aiState,role:x.enemyRole,elite:x.elite,target:x.target,vel:[x.vx,x.vy],companySteps:x.companySteps,dead:x.dead,action:x.action?.id,elapsed:x.action?.elapsed,opening:x.statuses?.opening||0,company:x.companyCue?.beat,cd:x.cooldowns,mana:x.mana,stamina:x.stamina});return {screen:s?.screen,scene:s?.scene,paused:s?.paused,interaction:s?.interaction,campaignRoom:r?.room,wave:r?.delve?.wave,persistedHP:r?.checkpoint?.player.hp,coins:s?.campaign?.runes,earned:r?.earned,paid:r?.slain,width:c?.width,time:c?.time,settings:s?.campaign?.settings,companySteps:r?.companySteps,player:a(hero),actors:c?.enemies.map(a)||[],log:(read?.events?.()||[]).map(e=>[e.id,e.time,e.type,e.actorId,e.targetId,e.moveId,e.phase,e.kind,e.amount]),panels:s?.panels};}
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
const a=x=>[x.id,x.def,round(x.hp),round(x.x),round(x.y),x.dir,x.ai,x.pose,x.action||null,round(x.elapsed),x.company||null,x.role||null,!!x.elite,x.target?[round(x.target.x),round(x.target.y)]:null,x.vel?.map(round)];rec.samples.push([i,s.wave,round(s.time),s.player&&a(s.player),s.actors.map(a)]);}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
browser=await require(process.env.PLAYWRIGHT_MODULE).chromium.launch({executablePath:process.env.M8_BROWSER,args:['--mute-audio','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});ctx=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,storageState:{cookies:[],origins:[{origin,localStorage:[{name:'ashen_oath_v2',value:raw}]}]}});await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.protocol.startsWith('http')&&u.origin!==origin){rec.external.push(u.href);return r.abort();}return r.continue();});p=await ctx.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>rec.errors.push(String(e)));
let s=await startup(true);if(s.scene!=='Town')throw Error('Town not loaded');await wait(x=>x.scene==='Town'&&!x.paused);for(let q=0;q<400&&!await p.getByRole('button',{name:/舆图/}).first().isVisible();q++){await clock(18);await sleep(5);}rec.town=await p.locator('body').innerText();console.log('town',rec.town.slice(0,600));await nativeTap(p.getByRole('button',{name:/舆图/}).first());for(let q=0;q<120&&!await p.locator('#showDelves').isVisible();q++){await clock(30);await sleep(3);}await nativeTap(p.locator('#showDelves'));await nativeTap(p.locator('[data-mode="endless"]'));await p.locator('#delve-difficulty').selectOption('standard');await nativeTap(p.locator('#enterDelve'));s=await wait(s=>s.wave===1&&s.scene==='Dungeon'&&s.player&&!s.paused);rec.journey.push(['native start',compact(s)]);await image('01-first-wave',s);
rec.scenario='Same earned town, fresh departure in both versions. Standard / level 22 Elementalist; 3 naturally generated waves. Timed stand, reverse, cut through, then self-directed physical attacks and approach; no simulation writes, no revival/heal command.';
rec.tracks=['decision','wave','engine time','player','array of individual foes'];rec.actorFields=['uid','definition','hp','x','y','facing','current brain state','pose','move','moveElapsed','tacticalCue','role','elite','targetXY','velocityXY'];
rec.settings=enc.settings;rec.flags=s.companySteps;let lastWave=0;const phaseSeen=new Set(),waveStartHP={},cleared={},entered={},cut={};const slots=enc.books[enc.classId].equipped;let verifiedElite=false;
for(let i=0;i<950;i++){
 if(!s.player||s.paused||s.scene!=='Dungeon'){await set([]);await clock(144);s=await ss();continue;}
 const pl=s.player,w=s.wave;if(pl.dead)throw Error('Native death before third wave: '+JSON.stringify(compact(s)));
 if(w!==lastWave){entered[w]=compact(s);waveStartHP[w]=pl.hp;cut[w]=0;rec.journey.push(['next wave '+w,compact(s)]);lastWave=w;}
 if(w===4)break;
 const living=s.actors.filter(a=>!a.dead&&a.hp>0),moving=[],press=[];const elite=living.some(x=>x.elite);if(elite)verifiedElite=true;
 let phase='',t=s.time;
 if(living.length){
   if(t<2.45){phase='stand';}
   else if(t<4.8){phase='cut-right';moving.push('d');if(pl.y<475)moving.push('s');}
   else if(t<6.9){phase='reverse';moving.push('a');if(pl.y>382)moving.push('w');}
   else if(t<8.4){phase='cross';moving.push('d');if(pl.y<450)moving.push('s');}
   else{
    phase='fight';const n=living.slice().sort((a,b)=>Math.hypot(a.x-pl.x,(a.y-pl.y)*1.7)-Math.hypot(b.x-pl.x,(b.y-pl.y)*1.7))[0],dx=n.x-pl.x,dy=n.y-pl.y;
    if(Math.abs(dx)>118||Math.abs(dx)>10&&pl.dir!==Math.sign(dx))moving.push(dx>0?'d':'a');if(Math.abs(dy)>9)moving.push(dy>0?'s':'w');
    if(Math.abs(dx)<330&&Math.abs(dy)<57){const choose=[2,0,1,3,4].find(k=>slots[k]&&!(pl.cd?.[slots[k]]>.01));press.push(i%4===0||choose==null?'j':['u','i','o','p','g'][choose]);}
   }
 }else{
   phase='clear';if(!cleared[w]){cleared[w]=compact(s);rec.journey.push(['clear '+w,compact(s)]);await image('wave-'+w+'-clear',s);}
   if(s.interaction?.kind==='door'&&s.interaction.open)press.push('e');
   else{if(pl.x<(s.width||1280)-110)moving.push('d');if(Math.abs(pl.y-449)>9)moving.push(pl.y<449?'s':'w');}
 }
 observe(i,s);const key=w+'-'+phase;if(!phaseSeen.has(key)){phaseSeen.add(key);if(['cut-right','reverse','fight'].includes(phase))await image('wave-'+key,s);}
 if(elite&&!phaseSeen.has('elite-'+w)&&s.time>1){await image('wave-'+w+'-elite',s);phaseSeen.add('elite-'+w);}
 rec.snapshots.push([i,w,phase,moving,press]);await set([...moving,...press]);await clock(18);await set(moving);await clock(126);await film();s=await ss();
}
await set([]);rec.cleared=cleared;rec.entered=entered;rec.realElite=verifiedElite;
if(!entered[4]||!cleared[3]||!verifiedElite)throw Error('Did not reach 4 from 1, clear 3 or see a real elite: '+JSON.stringify([Object.keys(entered),s.wave,verifiedElite]));
// The elite can drop a real healing dew after last kill, while walking to the door. Audit the
// final physical frame at the gate rather than misclassifying the pickup as a wave transition.
rec.doors=[];for(const w of [1,2,3]){const last=rec.samples.filter(sample=>sample[1]===w).at(-1),hp=last[3][2],next=entered[w+1].hp,heals=rec.events.filter(e=>e[0]===w&&e[3]==='heal');
 rec.doors.push({from:w,when:last[2],hpLeaving:hp,next,hpDelta:next-hp,heals});
 if(variant==='after'&&hp!==next||variant==='before'&&next-hp!==Math.min(24,entered[w+1].max-hp))throw Error('Unaccounted wave transition: '+JSON.stringify(rec.doors.at(-1)));}
})().catch(e=>{console.error(e);rec.errors.push(String(e));process.exitCode=1;}).finally(async()=>{save();if(p&&rec.errors.length)await p.screenshot({path:out+'/failure.jpg',type:'jpeg',quality:75,timeout:6000}).catch(()=>{});if(ctx)await ctx.close();if(browser)await browser.close();if(server.listening)await new Promise(r=>server.close(r));try{
 const film=spool.finish(nframes,path.join(out,'playthrough.mp4'),rec.errors.length>0);
 if(film)rec.film=film;
}catch(err){rec.errors.push(String(err));process.exitCode=1;}
save();console.log(variant,rec.journey,rec.errors);});
