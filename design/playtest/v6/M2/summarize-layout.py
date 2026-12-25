import json, pathlib
H=pathlib.Path(__file__).resolve().parent
result={}
for sc in ('portrait','guard-portrait'):
 for group in ('before','after'):
  f=H/f'layout-{group}-{sc}-events.json'
  if not f.exists():continue
  d=json.loads(f.read_text());a=d.get('viewportTimeline',[]);take=[v for v in a if v['stage'][3]>=400]
  stable=[v for v in take if v['rect'][3]>=400 and abs(v['stage'][3]-v['rect'][3])<=1]
  if not take or not stable:result[f.stem]={'valid':False,'raw':f.name,'rawSampleCount':len(a),'reason':'Not enough records of actual 405px stage and content'};continue
  period=[v for v in a if abs(v['rect'][3]-v['stage'][3])<=1 and v['stage'][3]>=400]
  # Record all distinct transitions, not just improvement endpoints.
  transitions=[]
  for v in a:
   key=[*(round(x,2) for x in [v['rect'][3],v['stage'][3]]),v['touchPlay'],v.get('overlay')]
   if not transitions or transitions[-1]['geometry']!=key:transitions.append({'wallMs':round(v['wallSinceFirstMs'],1),'gameT':v['t'],'geometry':key})
  result[f.stem]={'valid':True,'raw':f.name,'sha':d['build']['sha256'],'samplesOverSpan':len(a),'wallSpanMsFromFirstToLast':round(a[-1]['wallSinceFirstMs'],1),'firstExpandedStageMs':round(take[0]['wallSinceFirstMs'],1),'sameFrameCanvasHeight':round(take[0]['rect'][3],3),'stageHeight':round(take[0]['stage'][3],3),'firstFullCanvasMs':round(stable[0]['wallSinceFirstMs'],1),'delayAfterExpandedStageMs':round(stable[0]['wallSinceFirstMs']-take[0]['wallSinceFirstMs'],1),'timeline':transitions,'checkpoints':[{kour:vval for kour,vval in {'wanted':t,'ms':round(v['wallSinceFirstMs'],1),'canvasHeight':round(v['rect'][3],2),'stageHeight':round(v['stage'][3],2),'mode':v['touchPlay']}.items()} for t in (0,200,600,1000) for v in [next((p for p in a if p['wallSinceFirstMs']>=t),a[-1])]]}
for n in sorted(H.glob('fixed-ticks-*-visible-events.json')):
 o=json.loads(n.read_text());e=o['captures'][0];result[n.stem]={'sha':o['build']['sha256'],'gameTimeS':e['time'],'visibleH':round(e['visible']['bottom']-e['visible']['top'],4),'canvasH':e['canvas']['h'],'stageH':e['clip']['h'],'absDelta':round(abs(e['canvas']['h']-e['clip']['h']),4),'source':e['file']}
(H/'portrait-rsi.json').write_text(json.dumps({'protocol':'No Playwright clock override for wall-clock check. rAF steps only read game state, stage / canvas bounding boxes. Time relative to first observed Dungeon state; not first paint or frame-rate statistics. Separately fixed-tick PNGs report actual 8-frame geometry. No personal save.','sessions':result},indent=2)+'\n');print([(k,v.get('delayAfterExpandedStageMs'),v.get('absDelta')) for k,v in result.items()])
