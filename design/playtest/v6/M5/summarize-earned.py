"""Summarize cold retained-player fixtures. Start in R with earned-candidate.json present.
No death discarded from wins or damage; win-only TTK explicitly conditional; raw physical replays separate.
"""
import json, statistics as st
from pathlib import Path
D=Path(__file__).resolve().parent
base=json.loads((D/'earned-baseline.json').read_text())
curr=json.loads((D/'earned-candidate.json').read_text())
baseindex={(x['id'],x['departure'],x['policy']):x for x in base['rows']}
def avg(v): return round(st.mean(v),3) if v else None
def agg(v):
 wins=[x for x in v if x['didWin'] and not x['dead']]
 return {'n':len(v),'win':len(wins),'deadIncludingTrade':sum(x['dead'] for x in v),'timeout':sum(x['timeout'] for x in v),'successRatePct':round(100*len(wins)/max(1,len(v)),2),'winMeanFirstHitToKillSeconds':avg([x['wallFromFirstHit'] for x in wins if x['wallFromFirstHit'] is not None]),'winMeanActionableSeconds':avg([x['eligibleFightSeconds'] for x in wins if x.get('eligibleFightSeconds') is not None]),'winMeanControlToKillSeconds':avg([x['wallFromControl'] for x in wins]),'allEndOr120Seconds':avg([x['wallFromControl'] for x in v]),'allAccumulatedPlayerHPLossPct':avg([100*x['injury'] for x in v]),'winsOnlyAccumulatedPlayerHPLossPct':avg([100*x['injury'] for x in wins]),'allPhased':sum(x['phaseAt'] is not None for x in v),'noHitWins':sum(x['didWin']and x['playerDamage']==0 for x in v)}
groups=[];switches=[];legacy=[];per=[];locked=[]
for nm,doc in [('M4',base),('M5',curr)]:
 for stage in ['legacy-standard','fresh-standard','fresh-challenge']:
  for policy in ['attack','defense']:
   rows=[x for x in doc['rows'] if x['mode']=='same-reactive-controller' and x['departure']==stage and x['policy']==policy]
   groups.append({'version':nm,'status':stage,'strategy':policy,**agg(rows)})
   if nm=='M5':
    for x in rows:
     k=(x['id'],x['departure'],x['policy'])
     a=baseindex[k]
     def outcome(x):return 'trade' if x['dead'] and x['didWin'] else 'win' if x['didWin'] else 'death' if x['dead'] else '120s'
     if stage=='legacy-standard':
      names=['start','end','policy','seed','firstHit','phaseAt','seconds','calls','wallFromControl','playerDamage']
      legacy.append({'id':x['id'],'policy':policy,'sameOriginalBytes':x['sourceHash']==a['sourceHash'],'sameReadouts':[n for n in names if x[n]!=a[n]],'baselineOutcome':outcome(a),'candidateOutcome':outcome(x)})
     else:
      per.append({'id':x['id'],'diff':x['sourceDifficulty'],'policy':policy,'class':x['equipment']['job'],'level':[a['equipment']['heroLevel'],x['equipment']['heroLevel']],'hp':[a['start']['b']['hp'],x['start']['b']['hp']],'sameGear':a['equipment']['equipment']==x['equipment']['equipment'] and a['equipment']['forge']==x['equipment']['forge'] and a['equipment']['gear']==x['equipment']['gear'],'outcomes':[outcome(a),outcome(x)],'wonTTKFirstSec':[v['wallFromFirstHit'] if outcome(v)=='win' else None for v in (a,x)],'actionableTTK':[v.get('eligibleFightSeconds') if outcome(v)=='win' else None for v in (a,x)],'unplayableOathFrames':[v.get('oathFrozenFramesAfterFirstHit') for v in (a,x)],'allControlToEndSec':[a['wallFromControl'],x['wallFromControl']],'injuryPct':[round(100*a['injury'],2),round(100*x['injury'],2)],'phaseSnapshots':[a['phaseAt'],x['phaseAt']]})
   replay=[x for x in doc['rows'] if x['mode']=='same-physical-tape' and x['departure']==stage and x['policy']==policy]
   if replay:locked.append({'version':nm,'status':stage,'strategy':policy,**agg(replay)})
t={'method':['All twelve authentic profiles start from the same original bytes across variants. Standard/challenge use retreat and actual renewed route with fought approach rooms; archived in-progress rooms separately measure frozen v5 restore.','Every ability strictly through physically allowed default keys. The adaptive sample takes a decision every 144ms on a 60Hz time grid. All results stop after 120s, death or defeat. The frame stopwatch includes presentation and hitstop; simulation clock is separately archived.', 'All-policy damage is sum of actually lost health across every frame / initial maxHP. Partial heals or recovery may make this number exceed 100%. Initial wound is not counted twice.', 'Paired frozen input replays repeat original input until its end then release all controls. Those results test deterministic/compatibility differences, not 40–75s skill targets.'], 'originalBaseline':'c08c364','candidate':'See gates/environment.json and pinned browser witness.','freshDepartures':{nm:{'total':len(d['departureReceipts']),'reached':sum(bool(x.get('candidateHash')) for x in d['departureReceipts']),'incomplete':[[x['id'],x['diff'],x['blocker']] for x in d['departureReceipts'] if x['blocker']]} for nm,d in [('M4',base),('M5',curr)]},'summary':groups,'replayedOriginalInputs':locked,'originalActiveSavesCompatibility':legacy,'freshEach':per}
(D/'earned-summary.json').write_text(json.dumps(t,indent=1,ensure_ascii=False)+'\n')
lines=['# 实际旧档玩家装备：12名首领的对照','', '每格为胜/总 · 胜局首击至击杀秒 · 所有参测局累计损血。死亡和120秒截尾仍在胜率、受伤分母中。原档多为旧法师，不等于七职推荐装矩阵。','', '|关卡/策略|M4 (c08c364)|M5 (本轮)|','|---|---:|---:|']
for status in ['legacy-standard','fresh-standard','fresh-challenge']:
 for policy in ['attack','defense']:
  zs=[next(q for q in groups if q['version']==n and q['status']==status and q['strategy']==policy) for n in ['M4','M5']]
  lines+=['|%s · %s|%s|%s|'%(status,policy,*[f"{x['win']}/{x['n']} · {x['winMeanFirstHitToKillSeconds']}s · {x['allAccumulatedPlayerHPLossPct']}%" for x in zs])]
lines+=['','## 各新开局','', '|首领|难度|实际职业/等级 (前→后)|先手攻击：结局 / 胜局秒 (前→后)|攻防：结局 / 胜局秒 (前→后)|攻防累计掉血(%) (前→后)|','|---|---|---|---|---|---|']
for x in [v for v in per if v['policy']=='defense']:
 a=next(z for z in per if z['id']==x['id'] and z['diff']==x['diff'] and z['policy']=='attack')
 def fmt(w):return ' → '.join(k+(f' {v:.1f}s' if v!=None else '') for k,v in zip(w['outcomes'],w['wonTTKFirstSec']))
 lines+=['|%s|%s|%s %s|%s|%s|%s|'%(x['id'],x['diff'],x['class'],'→'.join(map(str,x['level'])),fmt(a),fmt(x),' → '.join(map(str,x['injuryPct'])))]
lines+=['','[原始M4逐秒输入](earned-baseline.json) · [原始M5逐秒输入](earned-candidate.json) · [同旧键位重放及24个旧在途档全程差异](earned-summary.json)。每个新开局使用正常撤退和重试入口；途中有真实击杀/交互；无直接改血、技能、营地等级或测试仓库内任何用户档。','']
(D/'EARNED-PLAYTEST.md').write_text('\n'.join(lines))
