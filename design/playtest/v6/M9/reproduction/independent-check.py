"""Read emitted runtime evidence only. Fail if native gate/fixtures/branches or baseline green IDs are lost."""
import gzip, json, hashlib
from pathlib import Path
import statistics as S
P=Path(__file__).resolve().parents[1]
def load(path):
 x=P/path
 with (gzip.open(x,'rt') if x.suffix=='.gz' else x.open()) as f:return json.load(f)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def percent(n,d):return round(100*n/d,2) if d else None
def stat(vals):return round(S.median(vals),4) if vals else None
probes={}
for v in ['before','after']:
 b=load('boss-'+v+'/run.json')
 assert len(b['rows'])==12 and len({q['name'] for q in b['rows']})==12
 for q in b['rows']:
  assert not q['errors'] and not q['origins'] and q['releasePhases']==[1,2] and q['requests']
  for ph in (1,2):
   for k in ['windup','release','recovery']:
    f=q['images']['p'+str(ph)+'-'+k]
    assert sha(P/('boss-'+v)/f['file'])==f['sha'] and f['actor'][8]==ph
 for mode in ['company','endless']:
  a=load(mode+'-'+v+'/run.json');assert not a['errors'] and not a['external']
  assert sha(P/(mode+'-'+v)/'playthrough.mp4')==a['film']['sha']
  for t in a['images']: assert sha(P/(mode+'-'+v)/t['file'])==t['sha256']
  if mode=='endless':
   z=a['settlement'];assert z['after']==z['afterReload'] and z['delta']==(24 if v=='before' else 0)
   probes.setdefault('hp',{})[v]=z
  else:
   assert a['realElite'] and a['film']['nominalSeconds']>=34
   rows=[]
   for w in [1,2,3]:
    s=[i for i in a['samples'] if i[1]==w];last=s[-1][3][2];n=a['entered'][str(w+1)]
    paid=[{'at':round(ev[2],3),'kind':ev[-2],'amount':ev[-1]} for ev in a['events'] if ev[0]==w and ev[3]=='heal']
    assert n['hp']-last==(0 if v=='after' else min(24,n['max']-last)); rows.append(dict(wave=w,maxEnemies=max(sum(z[2]>0 for z in i[4]) for i in s),minHP=min(i[3][2] for i in s),gateHP=last,nextHP=n['hp'],heals=paid))
   probes.setdefault('company',{})[v]={'frames':a['film']['frames'],'seconds':round(a['film']['nominalSeconds'],3),'doors':rows}
 data=load('runtime/field-'+v+'.json.gz')['controlled'];assert len(data)==252 and all(x['complete'] for x in data)
 digs={k:[] for k in ['job','difficulty','wave','gear','policy']}
 def group(rows):
  es=[e for r in rows for e in r['entities'].values() if e.get('killed') and e.get('first') is not None]
  return dict(trials=len(rows),completed=sum(q['complete'] for q in rows),medianSeconds=stat([q['seconds'] for q in rows]),oneHitPct=percent(sum(e['hits']==1 for e in es),len(es)),killed=len(es),medianHpLoss=stat([q['heroStart']-q['heroEnd'] for q in rows]))
 for key in digs:
  for x in sorted({n[key] for n in data}):digs[key].append({'which':x,**group([n for n in data if n[key]==x])})
 probes.setdefault('sim',{})[v]={'overall':group(data),'groups':digs}
g=load('runtime/attack-matrix.json.gz');moves=[m for u in g['units'] for m in u['moves']]
assert all(m['result']['observed']['startup'] and m['result']['observed']['strike'] and (m['result']['observed'].get('active') or m['result']['observed'].get('terminal')) and (m['result']['observed'].get('recovery') or m['result']['observed'].get('terminal')) for m in moves)
probes['attack']={'roster':g['provenance'],'measuredHit':sum(bool(m['result']['observed'].get('touch')) for m in moves),'withoutPlayerDamage':sum(not bool(m['result']['observed'].get('touch')) for m in moves)}
# The local starting page is rendered with both codecs and no external origin. All hashes point to original files.
(P/'independent-summary.json').write_text(json.dumps(probes,indent=1,ensure_ascii=False)+'\n')
