/* M2+M3, explicitly requested local graphical acceptance. No network other than loopback,
 * no personal browser profile, writes only new M2/M3 test evidence. Exact SHA locks.
 * Default is non-invasive: --plan only, no port or process. --capture explicitly runs tests.
 * Local paths of the two already archived bundles may be supplied instead of /tmp pointers.
 */
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto'),{spawn}=require('node:child_process'),http=require('node:http');
const H=__dirname,R=path.resolve(H,'../../../..'),M2=path.resolve(H,'../M2');
const hash=b=>createHash('sha256').update(b).digest('hex'),arg=process.argv[2]||'--plan';
if(!['--plan','--capture'].includes(arg))throw Error('Use --plan or --capture');
const preM2='f4b4d450b3869b8ab1e7a5825782bc372b372e4bf416f3b3cd54ae8cfe298ea0';
const doneM2='5bf4933e287c9664d4836dac694c2c4cb81bda46c008925171e6e5cf308ef09f';
const pinnedM3='7bf3cfedf8c1d4dadc1b37c7ac50aa510d6585a43ee68731b3a32ca220a52cc3';
const getRoot=(env,name)=>process.env[env]||fs.readFileSync('/tmp/ashen-v6-'+name+'-path','utf8').trim();
const configs=[{root:getRoot('M2_PRE_ROOT','m2-candidate'),sha:preM2,port:8090,name:'earlier-M2'},
 {root:getRoot('M2_FINAL_ROOT','m3-baseline'),sha:doneM2,port:8091,name:'sealed-M2'},
 {root:R,sha:pinnedM3,port:8092,name:'final-M3'}];
const steps=[],add=(version,js,args,env)=>steps.push({version,js,args,env});
for(const [i,tag,sha] of [[0,'before',preM2],[1,'after',doneM2]]){
 add(i,path.join(M2,'capture.cjs'),['after','vault'],{M2_CAPTURE_PREFIX:'rsi-'+tag,M2_EXPECTED_SHA:sha,M2_MATCH_VAULT:'1'});
 add(i,path.join(M2,'capture.cjs'),['after','portrait','guard-portrait'],{M2_CAPTURE_PREFIX:'layout-'+tag,M2_EXPECTED_SHA:sha,M2_REAL_PORTRAIT:'1'});
}
add(1,path.join(M2,'capture.cjs'),['after','portrait','guard-portrait'],{M2_CAPTURE_PREFIX:'fixed-ticks',M2_EXPECTED_SHA:doneM2,M2_CAPTURE_CONTROLS:'1'});
for(const [version,leg] of [[1,'baseline'],[2,'candidate']]){
 const pin=configs[version].sha;
 add(version,path.join(H,'capture-evolution.cjs'),[leg,'frames','motion','blade','dive','frostking','marshal4'],{M3_EXPECTED_SHA:pin});
 add(version,path.join(H,'capture-evolution.cjs'),[leg,'wall','frostking','marshal4'],{M3_EXPECTED_SHA:pin});
}
if(arg==='--plan'){
 console.log(JSON.stringify({mode:'plan only; no processes spawned, network, file writes or GUI',sources:configs.map(c=>({name:c.name,localTestPort:c.port,sha:c.sha??'M3_RELEASE_SHA to be provided when frozen'})),independentRuns:steps.map(c=>({release:configs[c.version].name,part:path.basename(c.js),scenarios:c.args,artifact:c.env.M2_CAPTURE_PREFIX??c.args[0]})),profile:'new per-scenario including muted, local test fixture only; maximum one Chromium process at once',images:'raw local repository M2/M3; no outbound services'},null,2));
 process.exit(0);
}
if(process.env.M3_RELEASE_SHA!==pinnedM3||!process.env.BROWSER_EXECUTABLE||!process.env.PLAYWRIGHT_MODULE)throw Error('Final M3 SHA, existing Playwright and Chromium have to be explicit');
if(configs[2].sha===doneM2||configs[2].sha===preM2)throw Error('Refusing to pass an earlier release off as M3');
const delay=n=>new Promise(ok=>setTimeout(ok,n)),children=[],servers=[];
let interrupted=false;for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>{interrupted=true;for(const ch of [...children,...servers])if(ch.exitCode===null)ch.kill('SIGTERM');});
function get(url){return new Promise((ok,no)=>{const req=http.get(url,res=>{const bufs=[];res.on('data',b=>bufs.push(b));res.on('end',()=>res.statusCode===200?ok(Buffer.concat(bufs)):no(Error('HTTP '+res.statusCode)));});req.setTimeout(1600,()=>req.destroy(Error('local response timed out')));req.on('error',no);});}
function unique(c){const app=path.join(c.root,'build/app'),f=fs.readdirSync(app).filter(n=>/^game-.+\.js$/.test(n));
 if(f.length!==1||hash(fs.readFileSync(path.join(app,f[0])))!==c.sha)throw Error('Wrong release in '+c.name+'; no browser launched');return f[0];}
async function waitHttp(c,server,bundle){for(let i=0;i<35;i++){
 if(server.exitCode!==null)throw Error('Temporary localhost failed or port already in use: '+c.port);
 try{if(hash(await get('http://127.0.0.1:'+c.port+'/app/'+bundle))===c.sha)return;}catch{}await delay(100);}
 throw Error('No matching SHA from localhost: '+c.port);}
async function launch(i,s){
 // No shell, no arbitrary destinations, and no unneeded source is transmitted.
 for(const key of ['M2_CAPTURE_PREFIX','M2_MATCH_VAULT','M2_REAL_PORTRAIT','M2_CAPTURE_CONTROLS','M2_EXPECTED_SHA','M3_EXPECTED_SHA'])if(key in s.env&&s.env[key]===undefined)throw Error('missing '+key);
 const ch=spawn(process.execPath,[s.js,...s.args],{cwd:R,env:{...process.env,...s.env,PLAY_ORIGIN:'http://localhost:'+configs[s.version].port},stdio:'inherit'});children.push(ch);
 return await new Promise((ok,no)=>{let expired=false;const time=setTimeout(()=>{expired=true;ch.kill('SIGTERM');},360000);
 ch.once('error',e=>{clearTimeout(time);no(e);});ch.once('exit',(code,signal)=>{clearTimeout(time);ok({case:i,entry:path.basename(s.js),args:s.args,origin:'localhost:'+configs[s.version].port,code,signal,expired});});});}
(async()=>{const records=[];let file=null;try{
 const builds=configs.map(unique);
 // Never overwrite a previous capture batch. A deliberate re-run must preserve its originals first.
 for(const leg of ['baseline','candidate'])for(const [m,cs] of [['frames',['motion','blade','dive','frostking','marshal4']],['wall',['frostking','marshal4']]])
  for(const n of cs)if(fs.existsSync(path.join(H,leg+'-'+m+'-'+n+'.json')))throw Error('Existing M3 capture: '+[leg,m,n].join('-'));
 for(const key of ['rsi-before-vault','rsi-after-vault','layout-before-portrait','layout-after-portrait','fixed-ticks-portrait-visible'])
  if(fs.existsSync(path.join(M2,key+'-events.json')))throw Error('Existing M2 capture '+key+'; preserve prior batch first');
 for(let i=0;i<configs.length;i++){const c=configs[i],server=spawn('python3',[path.join(c.root,'start.py'),'--port',String(c.port),'--no-browser'],{cwd:c.root,stdio:['ignore','ignore','pipe']});servers.push(server);server.stderr.on('data',b=>{if(server.exitCode!==null)process.stderr.write(b);});await waitHttp(c,server,builds[i]);}
 file=path.join(H,'combined-browser-run.json');if(fs.existsSync(file))throw Error('Result file exists; preserve prior batch first');
 for(const [i,s] of steps.entries()){if(interrupted)break;const record=await launch(i,s);records.push(record);fs.writeFileSync(file,JSON.stringify({captured:new Date().toISOString(),records,interrupted},null,2)+'\n');if(record.code!==0||record.expired)process.exitCode=1;}
 if(records.length!==steps.length)process.exitCode=1;
 }finally{for(const s of servers)if(s.exitCode===null)s.kill('SIGTERM');}})().catch(e=>{console.error(String(e));process.exitCode=1;});
