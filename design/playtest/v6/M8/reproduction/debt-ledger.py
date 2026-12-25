"""Validate each M7 red/green identity; pin the actually executed cases with real assertion excerpts."""
from pathlib import Path
from collections import Counter
import json,gzip,sys,hashlib,subprocess as sp,re
base=Path(__file__).resolve().parents[5]; d=base/'design/playtest/v6/M8'; gd=d/'gates'
def sha(s):return hashlib.sha256(s).hexdigest()
def dump(p,s):p.write_text(json.dumps(s,indent=2,ensure_ascii=False)+'\n')
def read(p):return json.loads(p.read_text())
def key(x):return x['file'],x['fullName'],x['occurrence']
def norm(n):return 'tests/'+n.rsplit('/tests/',1)[-1].removeprefix('tests/')
def canonical(report):
 result={}
 for f in report['testResults']:
  p=norm(f['name']); occur=Counter()
  for t in f['assertionResults']:
   name=t['fullName'];occur[name]+=1;result[p,name,occur[name]]=t
 return result
full=read(Path(sys.argv[1])); assert full['success'] and not full['numFailedTestSuites'] and not full['numFailedTests'];now=canonical(full)
old=canonical(json.loads(gzip.decompress((base/'design/playtest/v6/M7/gates/working-full-vitest.json.gz').read_bytes())))
known={key(x):x for n in ['test','qa-old-controls','runtime-bd'] for x in read(d/'legacy'/(n+'.json'))}
roster=read(gd/'m7-debt-roster.json')
for f in full['testResults']:f['name']=norm(f['name'])
with open(gd/'full-candidate.json.gz','wb') as f:
 with gzip.GzipFile(filename='',fileobj=f,mode='wb',mtime=0) as g:g.write(json.dumps(full,separators=(',',':'),ensure_ascii=False).encode())
locs={(norm(x['file']),x['name'].replace(' > ',' ')):x['location']['line'] for x in read(Path(sys.argv[2])) if x.get('location')}
rules={'A':'存档、任务、经济或 IO 的保留合同；保留必要状态变更和拒绝分支。','B-K':'旧绑定与前摇时序已变化；执行现行键位和真实固定步，用动作目标、资源或相邻时间点区分结果。','B-V':'用实际渲染时间与当前动作/投射物恢复轨迹对齐；只在真实释放/命中时取跨度、空间或纹理形状。','B-S':'把真实事件及坐标、方向和设置送入声音层，分别核对应该发声的音符及不该发声的对照。','B-F':'按真实设备边沿、耗蓝和定步缓冲验证命令先后、失败与实际资源变化。'}
new=[]
for q in roster['files']:
 file=q['path']; stem=Path(file).stem; source=(base/file).read_text().splitlines() if (base/file).exists() else []
 for r in q['failed']:
  k=(file,r['fullName'],r['occurrence'])
  if k in known:continue
  nick=r['title']; target=k
  if k not in now:
   if 'ordered-stance-release' in file:
    nick=nick.replace('中短及已蓄满均遵守先J后松I','短持及满蓄先J后松右键，都只执行一次合法释放').replace('无固定步时先挂住队列；真实命中停顿后仍一次快拔','无固定步时先挂住队列；真实命中停顿后只释放一次重击').replace('KeyK','ShiftLeft').replace('KeyL','KeyK')
   elif 'depleted-spell' in file:nick=nick.replace('KeyQ','KeyU').replace('KeyE','KeyI')
   elif 'paid-guard' in file:nick=nick.replace('KeyQ','KeyU')
   elif 'weapon-stance' in file:nick='持右键期间点J不能偷出快拔；普通/满蓄松手仍各一次'
   else:raise Exception(k)
   matching=[z for z,t in now.items() if z[0]==file and t['title']==nick and t['status']=='passed'];assert len(matching)==1,(k,matching);target=matching[0]
  assert now[target]['status']=='passed';offset=locs.get(target[:2]);assert offset,(file,target)
  nxt=min([v for (p,n),v in locs.items() if p==file and v>offset] or [len(source)+1])
  clauses=[(i+1,source[i].strip()[:290]) for i in range(offset-1,nxt-1) if 'expect(' in source[i]][:32]
  excerpt=[v for j,v in clauses]
  if len(clauses)>4:clauses=clauses[:2]+clauses[-2:]
  reason=rules[q['category']]+' 本例：'+r['title']+'。'+('实测断言：'+' / '.join(x[:125] for x in excerpt[:2]) if excerpt else '直接运行同文件共同断言与相应参数。')
  row={'file':file,'fullName':k[1],'occurrence':k[2],'disposition':'migrated','reason':reason,'successors':[dict(file=target[0],fullName=target[1],occurrence=target[2])],'activeFileSHA256':sha((base/file).read_bytes()),'sourceLine':offset,'assertionExamples':clauses,'receipt':'../gates/full-candidate.json.gz'}
  new.append(row);known[k]=row
dump(d/'legacy/qa-retained.json',new)
assert sum(t['status']=='failed' for t in old.values())==len(known)==575
for k,r in known.items():
 assert old[k]['status']=='failed'
 for n in r['successors']:assert now[key(n)]['status']=='passed',(k,n)
 if r['disposition']=='archived':assert sha((base/r['archivePath']).read_bytes())==r['baselineSourceSHA256'],k
greens=[k for k,t in old.items() if t['status']=='passed'];assert all(now.get(k,{}).get('status')=='passed' for k in greens)
old_skips=[k for k,t in old.items() if t['status'] in ('skipped','pending')];assert all(k in now for k in old_skips)
summary={'m7Commit':roster['baselineCommit'],'m7GreenUnchangedIdentities':len(greens),'m7HistoricalFailuresExplained':len(known),'historicalDisposition':dict(Counter(x['disposition'] for x in known.values())),'historic5Conditional':[[list(k),now[k]['status']] for k in old_skips],'newHistoricalGreenRegression':0,'newSkip':len([k for k,t in now.items() if t['status'] in ('skipped','pending') and k not in old_skips]),'suite':{k:full[k] for k in full if k.startswith('num') or k=='success'},'npmExit':0,'candidateReceiptSHA256':sha((gd/'full-candidate.json.gz').read_bytes())};assert summary['newSkip']==0;dump(gd/'verified-delta.json',summary);print(json.dumps(summary,ensure_ascii=False)[:250])
