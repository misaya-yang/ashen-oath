"""Summarize genuine captured files/data; a failed observation remains in the report even if a numerical unit passes."""
import json,sys,hashlib
from pathlib import Path
repo=Path(__file__).resolve().parent.parent;D=Path(sys.argv[1]);R=json.loads((D/'run.json').read_text());B=json.loads((repo/'keybook/final.json').read_text())
def sha(b):return hashlib.sha256(b).hexdigest()
records={}; im=[]; verified=[]; problems=[]
for scan in R['cases']:
 z=json.loads((D/(scan['slug']+'.json')).read_text());records[z['slug']]=z
 verified.append(z.get('served')==z['expected'])
 for s in z['images']:
  f=D/s['file'];ok=f.exists() and sha(f.read_bytes())==s['sha'];im.append((f.name,ok))
 for cat in ['checks','errors','external','net']:
  if z.get(cat):problems.append([z['slug'],cat,z[cat]])
runs=[]
for key in [x['set'] for x in B['sets']]+['gale-phone','gale-three','vigil-signed']:
 phone=key=='gale-phone';under=key=='gale-three';s=key.split('-')[0]
 v=records['after-combat-'+('gale' if phone else key)+'-'+('phone' if phone else 'desktop')]; base=records['before-combat-'+s+'-desktop'];W=v.get('battle',{});E=W.get('rawEvents',[]);setE=[e for e in E if (e.get('move') or '').startswith('set-')];after=next((im for im in v['images'] if im['label'] in ['active-field','identical-input-negative']),{});before=next((im for im in base['images'] if im['label']=='matched-old-opportunity'),{})
 r={'set':key,'worn':v.get('plan',{}).get('cardinality'),'review':[None] if not after else [after['file'],before.get('file')],'simFrame':{'candidate':after.get('frameOrElement',{}).get('f'),'baseline':before.get('frameOrElement',{}).get('f')},'sameOffset':v.get('plan',{}).get('off')==base.get('plan',{}).get('off'),'sameRawSHA':v['raw']==base['raw'],'receipt':(W.get('receipt') or {}).get('e'),'quantity':[e for e in setE if e.get('phase') in ['refund','pulse'] or e['type'] in ['heal','projectile']],'hits':[[e.get('move'),e.get('to'),e.get('amount'),e.get('t')] for e in setE if e['type']=='hit'],'camera':after.get('projection'),'enemiesAtOpportunity':len(after.get('frameOrElement',{}).get('alive',[])),'frameJumps':W.get('unexpectedFrameAdvances'),'checks':v['checks'],'errors':v['errors']};runs.append(r)
data={'games':len(records),'success':sum(1 for z in records.values() if not any(z[k] for k in ['checks','errors','external','net'])),'images':len(im),'imagesCorrect':sum(o for _,o in im),'hashesVerified':sum(verified),'before':R['before'],'after':R['after'],'issues':problems,'observed':runs}
(D/'verified-summary.json').write_text(json.dumps(data,ensure_ascii=False,indent=1)+'\n')
print(json.dumps({k:v for k,v in data.items() if k!='observed'},ensure_ascii=False,indent=1));print([(x['set'],x['simFrame'],x['sameOffset']) for x in runs])
