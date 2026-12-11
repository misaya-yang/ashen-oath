"""Observe WebAudio master and native awakening casts from each release's displayed key in disposable game profiles."""
import argparse, base64, functools, json, re, threading
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from preset_keys import preset_keys
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--chromium',required=True)
p.add_argument('--build',type=Path,required=True);p.add_argument('--output',type=Path,required=True)
p.add_argument('--baseline',action='store_true');p.add_argument('--jobs',default='swordsman,mage,paladin,assassin,guardian,priest,elementalist')
p.add_argument('--clips',type=Path);o=p.parse_args();build=o.build.resolve()
class Handler(SimpleHTTPRequestHandler):
    def translate_path(self,path):
        rel=Path(super().translate_path(path)).relative_to(build)
        return str((ROOT if rel.parts[:1]==('assets',) else build)/rel)
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(build)))
server.handle_error=lambda *_:None
threading.Thread(target=server.serve_forever,daemon=True).start()
OBS=r"""(()=>{
const connect=AudioNode.prototype.connect,start=OscillatorNode.prototype.start,set=AudioParam.prototype.setValueAtTime,
  taps=[],seen=new WeakMap(),frequencies=new WeakMap();let current,parts=[],recorder;
AudioParam.prototype.setValueAtTime=function(v,t){frequencies.set(this,v);return set.call(this,v,t)};
AudioNode.prototype.connect=function(dst,...args){
 const x=connect.call(this,dst,...args);
 if(dst===this.context.destination){
   if(!current||current.ctx!==this.context)current={ctx:this.context,tap:this.context.createMediaStreamDestination()};
   if(seen.get(this)!==current){seen.set(this,current);connect.call(this,current.tap);}
 }return x
};
OscillatorNode.prototype.start=function(...args){if(recorder&&recorder.state==='recording')taps.push([Math.round(frequencies.get(this.frequency)??this.frequency.value),this.type]);return start.apply(this,args)};
window.__audioArmed=()=>!!current&&current.ctx.state==='running';
window.__beginAudio=()=>{parts=[];taps.length=0;recorder=new MediaRecorder(current.tap.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:128000});recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};recorder.start(100)};
window.__endAudio=async()=>{
 await new Promise(resolve=>{recorder.onstop=resolve;recorder.stop()});const blob=new Blob(parts,{type:'audio/webm'});
 const pcm=await current.ctx.decodeAudioData(await blob.arrayBuffer());
 let peak=0,squares=0,clipped=0;
 for(let k=0;k<pcm.numberOfChannels;k++){const t=pcm.getChannelData(k);for(const v of t){peak=Math.max(peak,Math.abs(v));squares+=v*v;if(Math.abs(v)>=.999)clipped++;}}
 const data=await new Promise(r=>{const reader=new FileReader();reader.onload=()=>r(reader.result.split(',')[1]);reader.readAsDataURL(blob)});
 return {data,taps:taps.slice(),duration:pcm.duration,pcmRate:pcm.sampleRate,channels:pcm.numberOfChannels,peak,
    rms:Math.sqrt(squares/(pcm.length*pcm.numberOfChannels)),clipped};
};
})();"""
formation={'swordsman':707,'mage':237,'paladin':371,'assassin':2231,'guardian':302,'priest':1171,'elementalist':417}
finish={'swordsman':1337,'mage':732,'paladin':278,'assassin':2447,'guardian':296,'priest':406,'elementalist':831}
result={'build':re.search(r'app/game-([\w-]+)\.js',(build/'index.html').read_text())[1],'jobs':{}}
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=o.chromium,headless=True,args=['--mute-audio','--use-angle=metal','--autoplay-policy=no-user-gesture-required'])
    result['browser']=browser.version
    jobs=o.jobs.split(',')
    for who,muted in [(k,False) for k in jobs]+([] if o.baseline else [('guardian',True)]):
        page=browser.new_page(viewport={'width':1024,'height':640})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.add_init_script(OBS)
        page.goto(f'http://127.0.0.1:{server.server_port}',wait_until='domcontentloaded')
        page.get_by_role('button',name='进入演武场',exact=False).click()
        page.locator(f'[data-practice-class="{who}"]').click()
        page.wait_for_function("window.__ASHEN__?.snapshot().scene==='Training' && window.__audioArmed()")
        if muted:
            page.keyboard.press('Escape');page.get_by_role('checkbox',name='静音',exact=True).check()
            page.keyboard.press('Escape');page.wait_for_function("window.__ASHEN__.snapshot().paused===false")
            page.wait_for_timeout(450)
        awake=preset_keys(page).awakening
        page.evaluate('window.__beginAudio()');page.keyboard.down(awake);page.wait_for_timeout(55);page.keyboard.up(awake)
        move={'swordsman':'oath_wake','mage':'falling_sun'}.get(who,who+'_awakening')
        page.wait_for_function("(m)=>window.__ASHEN__.events().some(e=>e.moveId===m&&e.kind==='awakening'&&e.phase==='dissolve')",arg=move,timeout=12000)
        page.wait_for_timeout(260)
        events=page.evaluate("(m)=>window.__ASHEN__.events().filter(e=>e.moveId===m&&e.kind==='awakening').map(e=>[e.phase,e.data?.beat??null,e.element??null])",move)
        recording=page.evaluate('window.__endAudio()')
        key=who+('_muted' if muted else '')
        data=recording.pop('data')
        if o.clips and not muted:
            o.clips.mkdir(parents=True,exist_ok=True)
            (o.clips/(key+'.webm')).write_bytes(base64.b64decode(data))
        taps=recording.pop('taps');freq=[f for f,w in taps]
        assert [e[0] for e in events]==['formation','volley','volley','volley','volley','finisher','dissolve'],(key,events)
        assert not errors,(key,errors)
        if muted:assert not taps and recording['peak']<.001,(taps,recording)
        elif o.baseline:assert all(f in freq for f in [125,440,659,880,1650,175,96]),(key,taps)
        else:
            assert formation[who] in freq and finish[who] in freq,(key,taps)
            assert not (125 in freq and 440 in freq and 659 in freq and 880 in freq),(key,taps)
            if who=='elementalist':assert all(n in freq for n in [173,1613,786]),(key,taps)
        if not muted:assert .008<recording['peak']<.999 and recording['rms']>.001 and not recording['clipped'],(key,recording)
        result['jobs'][key]={'move':move,'realReceipts':events,'masterOpusDecoded':recording,'oscillatorStarts':taps,'pageErrors':errors}
        print(key, len(taps), round(recording['peak'],4),flush=True)
        o.output.parent.mkdir(parents=True,exist_ok=True);o.output.write_text(json.dumps(result,ensure_ascii=False,indent=1)+'\n')
        page.close()
    browser.close()
server.shutdown()
