"""M9 real-Chrome frame, allocation and cold-shader regression probe (read-only game input)."""
import argparse,functools,json,threading,statistics,re
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from preset_keys import preset_keys
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
p=argparse.ArgumentParser();p.add_argument("--chromium",required=True);p.add_argument("--build",type=Path,required=True);p.add_argument("--scenario",choices=["drill-swordsman","drill-mage","wave-swordsman","wave-mage","boss"],required=True);p.add_argument("--seconds",type=float,default=18);p.add_argument("--output",type=Path,required=True);a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
 def translate_path(self,path):
  name=Path(super().translate_path(path));rel=name.relative_to(a.build.resolve())
  return str(ROOT/rel) if rel.parts[:1]==("assets",) else str(name)
 def log_message(self,*args):pass
server=ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(a.build.resolve())))
threading.Thread(target=server.serve_forever,daemon=True).start()
INIT="""(() => {
 window.__perfFrames=[];window.__longTasks=[];let last=0,active=true;
 function frame(t){if(active&&last)window.__perfFrames.push({t,dt:t-last});last=t;if(active)requestAnimationFrame(frame)}requestAnimationFrame(frame);
 try{new PerformanceObserver(list=>{for(const e of list.getEntries())window.__longTasks.push({start:e.startTime,duration:e.duration})}).observe({type:'longtask',buffered:true})}catch{}
 window.__resetPerf=()=>{window.__perfFrames=[];window.__longTasks=[];last=0};
 window.__shaderStalls=[];const shaderInfo=new WeakMap(),linkStacks=new WeakMap();
 for(const C of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){if(!C)continue;
  const link=C.prototype.linkProgram;C.prototype.linkProgram=function(program){const shaders=this.getAttachedShaders(program)||[];shaderInfo.set(program,shaders.map(s=>this.getShaderSource(s)||''));linkStacks.set(program,new Error().stack);return link.call(this,program)};
  const get=C.prototype.getProgramParameter;C.prototype.getProgramParameter=function(program,param){const begin=performance.now(),result=get.call(this,program,param),duration=performance.now()-begin;if(param===this.LINK_STATUS&&duration>2){const sources=shaderInfo.get(program)||[];window.__shaderStalls.push({t:begin,duration,sources:sources.map(s=>s.slice(0,5000)),stack:linkStacks.get(program)})}return result};
 }
})();"""
def q(v,n):
 if not v:return 0
 s=sorted(v);return s[round((len(s)-1)*n)]
def summary(entries):
 v=[e["dt"] for e in entries]
 return {"count":len(v),"seconds":sum(v)/1000,"meanMs":statistics.mean(v) if v else 0,"fps":1000/statistics.mean(v) if v else 0,"p50Ms":q(v,.5),"p95Ms":q(v,.95),"p99Ms":q(v,.99),"maxMs":max(v,default=0),"over20Ms":sum(x>20 for x in v),"over34Ms":sum(x>34 for x in v),"over50Ms":sum(x>50 for x in v),"worst":sorted(entries,key=lambda e:-e["dt"])[:8]}
def allocations(profile):
 out={}
 def visit(n):
  f=n["callFrame"];k=(f.get("functionName") or "(anonymous)",f["url"]+":"+str(f.get("lineNumber",0)+1));out[k]=out.get(k,0)+n.get("selfSize",0)
  for c in n.get("children",[]):visit(c)
 visit(profile["head"])
 return [{"function":k[0],"location":k[1],"bytes":v} for k,v in sorted(out.items(),key=lambda x:-x[1])[:40] if v]
def nodes(profile):
 out={}
 for n in profile["nodes"]:
  if n.get("hitCount"):
   f=n["callFrame"];k=(f.get("functionName") or "(anonymous)",f["url"]+":"+str(f.get("lineNumber",0)+1));out[k]=out.get(k,0)+n["hitCount"]
 return [{"function":k[0],"location":k[1],"selfSamples":v} for k,v in sorted(out.items(),key=lambda x:-x[1])[:40]]
def tap(page,key):page.keyboard.press(key,delay=24)
def drill(page,seconds,who,physical):
 # Walk past the stationary drill bodies and face away: all casts and fields
 # still run, without resetting a dead target or fabricating combat state.
 page.keyboard.down("KeyD");page.wait_for_timeout(4200);page.keyboard.up("KeyD")
 keys=["KeyU","KeyI","KeyO","KeyP"]
 for i in range(int(seconds*10)):
  if i%2==0:tap(page,keys[(i//2)%4])
  if i%45==20:tap(page,physical.awakening)
  if i%3==0:tap(page,"KeyJ")
  page.wait_for_timeout(76)
def fight(page,seconds,who,physical):
 end=page.evaluate("performance.now()")+seconds*1000;i=0;held=set()
 while page.evaluate("performance.now()")<end:
  s=page.evaluate("window.__ASHEN__.snapshot()");f=s.get("combat")
  if not f or s.get("scene")=="Results":break
  p=f["player"];alive=[e for e in f["enemies"] if not e["dead"] and not e.get("statuses",{}).get("temporary")]
  if p["dead"] or f["complete"]:break
  if not alive:
   for key in held:page.keyboard.up(key)
   held=set();page.wait_for_timeout(72);continue
  target=min(alive,key=lambda e:abs(e["x"]-p["x"])+abs(e["y"]-p["y"])*1.5)
  dx=target["x"]-p["x"];dy=target["y"]-p["y"];distance=(dx*dx+(dy*1.5)**2)**.5
  danger=next((e for e in alive if (e.get("action") or {}).get("phase")=="startup" and abs(e["x"]-p["x"])<240 and (e["action"]["startup"]-e["action"]["elapsed"])<.14),None)
  if danger and not p["cooldowns"].get("dodge"):
   wanted={"KeyW" if p["y"]>430 else "KeyS"};tap(page,physical.dodge)
  else:
   wanted=set();reach=115 if who=="swordsman" else 270
   if abs(dx)>reach or dx*p["dir"]<0:wanted.add("KeyD" if dx>0 else "KeyA")
   elif who=="mage" and abs(dx)<90:wanted.add("KeyA" if dx>0 else "KeyD")
   if abs(dy)>14:wanted.add("KeyS" if dy>0 else "KeyW")
   if i%2==0:
    slots=s["campaign"]["books"][who]["equipped"];key=next((k for j,k in enumerate(["KeyU","KeyI","KeyO","KeyP"]) if slots[j] and slots[j]!="ashen_step" and not p["cooldowns"].get(slots[j])),None)
    tap(page,key or "KeyJ")
   if i%70==30:tap(page,physical.awakening)
  for key in held-wanted:page.keyboard.up(key)
  for key in wanted-held:page.keyboard.down(key)
  held=wanted;i+=1;page.wait_for_timeout(72)
 for key in held:page.keyboard.up(key)
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=a.chromium,headless=True,args=["--no-sandbox","--use-angle=metal","--autoplay-policy=no-user-gesture-required","--disable-gpu-shader-disk-cache"])
 context=browser.new_context(viewport={"width":1280,"height":720});context.add_init_script(INIT)
 page=context.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
 who="mage" if "mage" in a.scenario else "swordsman"
 if a.scenario.startswith("wave") or a.scenario=="boss":
  name="first-rootcourt-chief-thorn.raw.json" if a.scenario=="boss" else ("bmsv-mage-first-kiln.raw.json" if who=="mage" else "learned-hook-first-path.raw.json")
  fixture=json.loads((ROOT/"tests/v2/fixtures"/name).read_text());fixture["settings"]={**fixture.get("settings",{}),"effects":True,"reducedFlash":False,"reducedShake":False,"muted":False,"damageNumbers":True}
  if a.scenario.startswith("wave"):
   fixture["run"]["chapterOneWaves"]=True;fixture["run"]["checkpoint"]=None;fixture["run"]["slain"][fixture["run"]["room"]]=[];fixture["run"]["roomEnemies"][fixture["run"]["room"]]=[]
  page.add_init_script("if(!localStorage.getItem('ashen_oath_v2'))localStorage.setItem('ashen_oath_v2',"+json.dumps(json.dumps(fixture))+")")
 page.goto(f"http://127.0.0.1:{server.server_port}",wait_until="networkidle")
 if a.scenario.startswith("drill"):
  page.get_by_role("button",name="进入演武场",exact=False).click();page.locator(f'[data-practice-class="{who}"]').click();page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Training'")
  page.keyboard.press("Escape");page.get_by_role("button",name="装配连段练习").click();page.wait_for_function("window.__ASHEN__.snapshot().combat?.enemies?.[0]?.uid==='drill-center'")
 else:
  page.locator("#continueGame").click();page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Dungeon'")
 page.wait_for_timeout(1800)
 physical=preset_keys(page)
 cdp=context.new_cdp_session(page);cdp.send("Performance.enable");cdp.send("Profiler.enable");cdp.send("Profiler.start");cdp.send("HeapProfiler.enable");cdp.send("HeapProfiler.startSampling",{"samplingInterval":16384});page.wait_for_timeout(700)
 # Warm actual shader paths before the steady-state sample. Cold-start costs
 # remain available in the earlier focused probes, not hidden or relabelled.
 if a.scenario.startswith("drill"):drill(page,3,who,physical)
 else:fight(page,3,who,physical)
 page.evaluate("window.__resetPerf()");before=cdp.send("Performance.getMetrics")
 if a.scenario.startswith("drill"):drill(page,a.seconds,who,physical)
 else:fight(page,a.seconds,who,physical)
 after=cdp.send("Performance.getMetrics");allocation=cdp.send("HeapProfiler.stopSampling")["profile"];profile=cdp.send("Profiler.stop")["profile"]
 result=page.evaluate("""() => ({entries:window.__perfFrames,longTasks:window.__longTasks,shaderStalls:window.__shaderStalls,game:window.__ASHEN__.performance(),renderer:window.__ASHEN__.renderer(),scenes:window.__ASHEN__.scenes(),audio:window.__ASHEN__.audio(),combat:window.__ASHEN__.snapshot().combat,heap:performance.memory?{used:performance.memory.usedJSHeapSize,total:performance.memory.totalJSHeapSize}:null})""")
 result["raf"]=summary(result["entries"]);result["profileTop"]=nodes(profile);result["allocationTop"]=allocations(allocation);result["scenario"]=a.scenario;result["errors"]=errors
 def metrics(m):return {x["name"]:x["value"] for x in m["metrics"]}
 result["cdpBefore"]=metrics(before);result["cdpAfter"]=metrics(after)
 (a.output/"result.json").write_text(json.dumps(result,ensure_ascii=False,indent=2));(a.output/"profile.json").write_text(json.dumps(profile));page.screenshot(path=str(a.output/"final.jpg"),type="jpeg",quality=88)
 print(json.dumps({"scenario":a.scenario,"raf":result["raf"],"game":result["game"],"objects":result["combat"] and result["combat"].get("objects"),"longTasks":result["longTasks"],"shaderStalls":result["shaderStalls"],"heap":result["heap"],"cdpDelta":{k:result["cdpAfter"].get(k,0)-result["cdpBefore"].get(k,0) for k in ["TaskDuration","ScriptDuration","LayoutDuration","RecalcStyleDuration","JSHeapUsedSize"]},"profileTop":result["profileTop"][:18],"allocationTop":result["allocationTop"][:20],"errors":errors},ensure_ascii=False,indent=2))
 browser.close()
 assert not errors,errors
 assert result["renderer"].get("maxTextures")==4,result["renderer"]
 standard=[]
 for stall in result["shaderStalls"]:
  for source in stall["sources"]:
   if "#define SHADER_NAME STANDARD__" in source:
    found=re.search(r"GetTexture(\d+)_Tint__FRAGMENT",source)
    if found:standard.append(int(found.group(1)))
 assert all(count<=4 for count in standard),standard
server.shutdown()
