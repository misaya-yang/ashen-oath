"""Rebuild per-file ownership for the M7 baseline from immutable Git objects; never changes a test."""
from pathlib import Path
import subprocess as sp, json,gzip,re,hashlib,collections,csv
g=Path(__file__).resolve().parent
repo=g.parents[4]
baseline='e0af548'
commit=sp.check_output(['git','rev-parse',baseline],cwd=repo,text=True).strip()
def at(path):return sp.check_output(['git','show',commit+':'+path],cwd=repo)
def sha(b):return hashlib.sha256(b).hexdigest()
archive=at('design/playtest/v6/M7/gates/working-full-vitest.json.gz')
old=json.loads(gzip.decompress(archive))
audit=at('docs/v6/v2-test-audit.md').decode()
cats={k:c for k,c in re.findall(r'^\|\s*\d+\s*\|\s*`([^`]+)`\s*\|\s*([A-Z-]+)\s*\|',audit,re.M)}
owners={'A':'test','B-K':'entry','B-V':'hud','B-D':'touch','B-F':'review','B-S':'review'}
counts=collections.Counter(); files=[]; skips=[]; jobs=collections.Counter()
for f in sorted(old['testResults'],key=lambda x:x['name']):
 key='tests/'+f['name'].split('/tests/')[-1].removeprefix('tests/')
 unique=collections.Counter(); red=[]; green=[]; pending=[]
 for t in f['assertionResults']:
  n=t['fullName'];unique[n]+=1
  sample={'fullName':n,'title':t['title'],'occurrence':unique[n]}
  if t['status']=='failed':
   trace='\n'.join(t.get('failureMessages',[]))
   loc=re.findall(r'[^\s\n]*(?:tests/)?(?:v[23456]/)?'+re.escape(Path(key).name)+r':(\d+):(\d+)',trace)
   sample['assertionLocation']=loc[0] if loc else None
   red.append(sample)
  elif t['status']=='passed':green.append(sample)
  elif t['status'] in ('skipped','pending'):pending.append(sample)
 if pending:skips.append({'path':key,'skips':pending})
 if red:
  cat=cats[Path(key).name]; owner=owners[cat];counts[cat]+=len(red);jobs[owner]+=1
  files.append({'path':key,'category':cat,'owner':owner,'baselineFileSHA256':sha(at(key)),'redCount':len(red),'greenCount':len(green),'skipCount':len(pending),'failed':red,'preexistingGreen':green})
assert dict(counts)=={'A':21,'B-K':145,'B-V':137,'B-D':138,'B-F':85,'B-S':49},counts
assert len(files)==176 and len(set(f['path'] for f in files))==176
assert sum(len(s['skips']) for s in skips)==5
info={'baselineCommit':commit,'committedReportSHA256':sha(archive),'totals':dict(counts),'assignment':dict(jobs),'files':files,'privateFixtureCases':skips}
(g/'m7-debt-roster.json').write_text(json.dumps(info,ensure_ascii=False,indent=2)+'\n')
with (g/'m7-debt-owners.tsv').open('w') as out:
 w=csv.writer(out,delimiter='\t',lineterminator='\n');w.writerow(['owner','category','file','M7_failed','M7_pass','M7_prior_skips','M7_file_sha256'])
 for f in files:w.writerow([f[k] for k in ('owner','category','path','redCount','greenCount','skipCount','baselineFileSHA256')])
print(dict(counts),dict(jobs),len(files))
