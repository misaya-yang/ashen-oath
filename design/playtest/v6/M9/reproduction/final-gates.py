from pathlib import Path
import gzip,json,hashlib,sys
P=Path(__file__).resolve().parents[1];G=P/'gates';G.mkdir(exist_ok=True)
if len(sys.argv)!=3:raise SystemExit('python3 final-gates.py <vitest-json> <built-site>')
report=Path(sys.argv[1]).read_bytes();now=json.loads(report);base=json.load(gzip.open(P.parent/'M8/gates/full-candidate.json.gz'));build=Path(sys.argv[2]);sha=lambda b:hashlib.sha256(b).hexdigest()
def rows(r):
 out={};seen={}
 for f in r['testResults']:
  for t in f['assertionResults']:
   base=f['name'].replace('\\','/').split('tests/',1)[-1]+' :: '+t['fullName'];ordinal=seen.get(base,0);seen[base]=ordinal+1;k=base+' #'+str(ordinal+1)
   out[k]=t['status']
 return out
rb,rn=rows(base),rows(now);moved=[(k,v,rn.get(k)) for k,v in rb.items() if rn.get(k)!=v]
assert now['success'] and rn and not moved and all(s in ('passed','pending','skipped') for s in rn.values())
with (G/'full.json.gz').open('wb') as oo:
 with gzip.GzipFile(fileobj=oo,mode='wb',mtime=0,compresslevel=9) as z:z.write(report)
o={'M8PassedStillPassing':sum(v=='passed' for v in rb.values()),'changesToM8Identities':moved,'newPassing':sum(v=='passed' and k not in rb for k,v in rn.items()),'total':now['numTotalTests'],'pass':now['numPassedTests'],'failed':now['numFailedTests'],'originalPending':now['numPendingTests'],'pending':[k for k,v in rn.items() if v in ('skipped','pending')],'index':sha((build/'index.html').read_bytes()),'gameJS':{f.name:sha(f.read_bytes()) for f in (build/'app').glob('game-*.js')},'source':'Raw Vitest JSON, compressed without path or stdout rewriting'}
(G/'verified.json').write_text(json.dumps(o,indent=1,ensure_ascii=False)+'\n');print(str(o)[:400])
