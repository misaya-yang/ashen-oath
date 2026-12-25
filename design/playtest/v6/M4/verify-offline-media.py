"""Read the exact installed release over its own loopback-only Python HTTP handler.
Compare local SHA and actually decode the streams with FFmpeg (CPU PCM, never
an audio output device). This is a packaging/codec check, not a listening test.
Run from the project root after npm run build.
"""
import array, base64, hashlib, http.client, importlib.util, json, math, shutil, subprocess, sys, threading
from functools import partial
from pathlib import Path
ROOT=Path(__file__).resolve().parents[4]
OUT=Path(__file__).resolve().parent/'gates'/'offline-media.json'
def hexsha(b):return hashlib.sha256(b).hexdigest()
def rms(a):return round(math.sqrt(sum(x*x for x in a)/max(1,len(a)))/32768,6)
def quality(ffmpeg,b,stereo,is_score):
 rate=24000;ch=2 if stereo else 1
 cmd=[ffmpeg,'-nostdin','-v','error','-i','pipe:0','-f','s16le','-acodec','pcm_s16le','-ac',str(ch),'-ar',str(rate),'pipe:1']
 raw=subprocess.run(cmd,input=b,stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True).stdout
 samples=array.array('h');samples.frombytes(raw)
 if sys.byteorder!='little':samples.byteswap()
 if not samples:raise ValueError('empty decoded PCM')
 duration=len(samples)/ch/rate;signal=rms(samples)
 entry={'decodedFramesAt24000':len(samples)//ch,'seconds':round(duration,5),'pcm16RMS':signal,'decodedPCM_SHA256':hexsha(raw)}
 if is_score:
  # Compare the single edge at the loop boundary with the score's *own*
  # first/last 1/8-second derivative distribution. A measured seam ≠ a listener's opinion.
  sides=[]
  for c in range(ch):
   a=samples[c:rate*ch//8:ch];z=samples[len(samples)-rate*ch//8+c::ch]
   transient=sorted(abs(a[i]-a[i-1]) for i in range(1,len(a)))
   transient.extend(abs(z[i]-z[i-1]) for i in range(1,len(z)));transient.sort()
   sides.append({'boundaryStepFullScale':round(abs(a[0]-z[-1])/32768,6),'localP99StepFullScale':round(transient[int(len(transient)*.99)]/32768,6),
    'opening125msRMS':rms(a),'ending125msRMS':rms(z)})
  entry['loopEdgeAt24kNotOriginalRate']=sides
 assert signal>.0001 and duration>.025, (signal,duration)
 return entry
def run():
 spec=importlib.util.spec_from_file_location('ashen_release_launcher',ROOT/'start.py')
 loader=importlib.util.module_from_spec(spec);spec.loader.exec_module(loader)
 ffmpeg=shutil.which('ffmpeg');assert ffmpeg,'Developer verification needs ffmpeg; it is not a game dependency.'
 index=json.loads((ROOT/'assets/manifest-v2.json').read_text())
 server=loader.GameAssetServer(('127.0.0.1',0),partial(loader.GameRequestHandler,directory=str(ROOT)))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 rows=[]
 try:
  conn=http.client.HTTPConnection(*server.server_address,timeout=8)
  conn.request('GET','/');r=conn.getresponse();page=r.read();assert r.status==200
  import re
  game=re.search(r'(?:\./|/)(app/game-[\w-]+\.js)',page.decode()).group(1)
  conn.request('GET','/'+game);e=conn.getresponse();asset=e.read();assert e.status==200
  # Audit files as selected by the emitted Vite entry, not just their development counterparts.
  # The score URLs resolve against import.meta.url; SFX are base64 in one deferred bank.
  js=asset.decode('utf8'); app=Path(game).parent.as_posix()
  bank_ref,=set(re.findall(r'[\x22\x27`]\./(impactBank-[\w-]+\.js)[\x22\x27`]',js)); conn.request('GET','/'+app+'/'+bank_ref)
  resp=conn.getresponse();bank=resp.read(); assert resp.status==200
  bank_pcm={url.lstrip('/'):base64.b64decode(data,validate=True) for url,data in re.findall(r'[\x22\x27`](/assets/audio/sfx/[^\x22\x27`]+?\.ogg)[\x22\x27`]:[\x22\x27`]data:audio/ogg;base64,([A-Za-z0-9+/=]+)[\x22\x27`]',bank.decode('utf-8'))}
  packed={}
  for m in re.finditer(r'new URL\([\x22\x27`]((?:bgm-(?:town|dungeon|vault|boss|ending)|boss-phase-drum)-[\w-]+\.ogg)[\x22\x27`],import\.meta\.url\)',js):
   emitted=m[1]; kind=re.match(r'(bgm-(?:town|dungeon|vault|boss|ending)|boss-phase-drum)-',emitted)[1]
   assert kind not in packed,kind;addr='/'+app+'/'+emitted;conn.request('GET',addr);rec=conn.getresponse();clip=rec.read()
   assert rec.status==200 and rec.getheader('Content-Type','').split(';')[0]=='audio/ogg',(addr,rec.status)
   assert 'immutable' in rec.getheader('Cache-Control',''),addr
   packed['assets/audio/bgm/'+kind+'.ogg']=(addr,clip)
  assert len(packed)==6 and len(bank_pcm)==len([r for r in index['files'] if '/sfx/' in r['path']]),(len(packed),len(bank_pcm))
  for item in index['files']:
   if item['kind']!='audio':continue
   f=item['path'];conn.request('GET','/'+f);response=conn.getresponse();buf=response.read()
   assert response.status==200 and response.getheader('Content-Type','').split(';')[0]=='audio/ogg',(f,response.status,response.headers)
   assert len(buf)==item['bytes'] and hexsha(buf)==item['sha256']==hexsha((ROOT/f).read_bytes()),f
   delivered=packed[f][1] if f in packed else bank_pcm[f]
   assert buf==delivered,'Canonical file and actual player payload differ: '+f
   ship=packed[f][0] if f in packed else '/'+app+'/'+bank_ref+'#'+f.rsplit('/',1)[-1]
   info=quality(ffmpeg,delivered,'/bgm/bgm-' in f,'/bgm/bgm-' in f)
   rows.append({'asset':f,'servedPlayerURL':ship,'releaseKey':item['key'],'status':response.status,'sha256':hexsha(buf),'sourceBytes':len(buf),**info})
  conn.close()
 finally:
  server.shutdown();server.server_close()
 bgm=[i for i in rows if '/bgm/bgm-' in i['asset']]; sfx=[i for i in rows if '/sfx/' in i['asset']]
 assert len(bgm)==5 and len(sfx)>=54 and len({i['decodedPCM_SHA256'] for i in rows})==len(rows)
 out={'scope':'Shipped release loader (local stdlib server on an ephemeral loopback port), GET to every registered audio path, headers/size/hash compared; genuine FFmpeg CPU decode to PCM. No browser, output device or external service. Loop edge is a 24kHz measurement, not an ear audit.',
 'sfxBank':app+'/'+bank_ref,'sfxBankSHA256':hexsha(bank),'entry':game,'entrySHA256':hexsha(asset),'bgmCount':len(bgm),'sfxCount':len(sfx),'bgmBytes':sum(i['sourceBytes'] for i in bgm),
 'sfxBytes':sum(i['sourceBytes'] for i in sfx),'ffmpegVersion':subprocess.check_output([ffmpeg,'-version'],text=True).splitlines()[0],
 'records':rows}
 OUT.parent.mkdir(exist_ok=True);OUT.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
 print('actual codec+HTTP checked:',len(rows),game,out['entrySHA256'])
if __name__=='__main__':run()
