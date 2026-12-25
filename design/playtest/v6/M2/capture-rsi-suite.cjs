/* Opt-in local acceptance suite. One ephemeral, muted Chromium process at a time.
   Inputs: two test-only localhost production builds and the three fixtures named in capture.cjs.
   All output is limited to this local report. No user profile, remote services or hardware setup. */
const path=require('node:path'),{spawn}=require('node:child_process'),http=require('node:http'),fs=require('node:fs'),crypto=require('node:crypto');
const cwd=path.resolve(__dirname,'../../../..');
const p=process.env.PLAYWRIGHT_MODULE||'playwright';const chrome=process.env.BROWSER_EXECUTABLE;
if(!chrome||!process.env.M2_RELEASE_SHA)throw Error('Set BROWSER_EXECUTABLE, PLAYWRIGHT_MODULE, the expected release digest.');
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const releaseSha=process.env.M2_RELEASE_SHA,releaseFs=path.join(cwd,'build/app'),files=fs.readdirSync(releaseFs).filter(x=>/^game-.*\.js$/.test(x));if(files.length!==1||digest(fs.readFileSync(path.join(releaseFs,files[0])))!==releaseSha)throw Error('Project build is not the requested final digest');
const pre='http://localhost:8087',post='http://localhost:8088';
const server=spawn('python3',[path.join(cwd,'start.py'),'--port','8088','--no-browser'],{cwd,stdio:['ignore','ignore','pipe']});let serverError='';server.stderr.on('data',b=>serverError+=b);
const delay=(ms)=>new Promise(r=>setTimeout(r,ms));
function get(url){return new Promise((ok,no)=>http.get(url,res=>{let s=[];res.on('data',x=>s.push(x));res.on('end',()=>res.statusCode===200?ok(Buffer.concat(s)):no(Error('http '+res.statusCode)));}).on('error',no));}
async function child(origin,env,args){const a=spawn(process.execPath,[path.join(__dirname,'capture.cjs'),'after',...args],{cwd,env:{...process.env,PLAY_ORIGIN:origin,PLAYWRIGHT_MODULE:p,BROWSER_EXECUTABLE:chrome,...env},stdio:'inherit'});return await new Promise(resolve=>a.on('exit',(c)=>resolve(!c)));}
(async()=>{let ok=true;try{
 let live=false;for(let i=0;i<35;i++){if(server.exitCode!==null)throw Error('Isolated local server exited: '+serverError);try{if(digest(await get(post+'/app/'+files[0]))===releaseSha){live=true;break;}}catch{}await delay(150);}if(!live)throw Error('Final build not served on isolated loopback');
 for(const [o,e,args] of [
  [pre,{M2_CAPTURE_PREFIX:'rsi-before',M2_MATCH_VAULT:'1',M2_EXPECTED_SHA:'f4b4d450b3869b8ab1e7a5825782bc372b372e4bf416f3b3cd54ae8cfe298ea0'},['vault']],
  [post,{M2_CAPTURE_PREFIX:'rsi-after',M2_MATCH_VAULT:'1',M2_EXPECTED_SHA:releaseSha},['vault']],
  [pre,{M2_CAPTURE_PREFIX:'layout-before',M2_REAL_PORTRAIT:'1'},['portrait','guard-portrait']],
  [post,{M2_CAPTURE_PREFIX:'layout-after',M2_REAL_PORTRAIT:'1'},['portrait','guard-portrait']],
  [post,{M2_CAPTURE_PREFIX:'fixed-ticks',M2_CAPTURE_CONTROLS:'1'},['portrait','guard-portrait']]
 ]){ok=(await child(o,e,args))&&ok;}
}finally{server.kill('SIGTERM');if(!ok)process.exitCode=1;}})().catch(e=>{console.error(e);process.exitCode=1;});
