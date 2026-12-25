"""Independent earned-kit sensitivity: retain per-boss and per-job wins, true HP loss and both time definitions."""
import argparse, collections, json, pathlib, statistics
D=pathlib.Path(__file__).resolve().parent
arg=argparse.ArgumentParser();arg.add_argument('tag');arg.add_argument('seeds',nargs='+',type=int);arg.add_argument('--output-tag',help='preserve the seed-7 calibration report when adding held-out diagnostics');a=arg.parse_args()
files=[json.loads((D/f'{a.tag}-{n}.json').read_text()) for n in a.seeds]
assert all(f['seed']==n and f['cadence']==144 and f['horizon']==120 and f['originalControllerSha']==files[0]['originalControllerSha'] and f['physicalFightByteSha']==files[0]['physicalFightByteSha'] and f['inputSource']==files[0]['inputSource'] and len(f['gearRecords'])==84 for n,f in zip(a.seeds,files))
data=sum((f['runs'] for f in files),[]);idx=lambda r:(r['seed'],r['job'],r['site'],r['difficulty'],r['policy'])
assert len(data)==len(set(map(idx,data)))==168*len(files)
name={s['site']:s['name'] for s in files[0]['rooms']}
mean=lambda a:round(statistics.fmean(a),3) if a else None
def block(rr):
 w=[r for r in rr if r['outcome']=='win'];n=len(rr)
 return {'n':n,'win':len(w),'deaths':sum(r['outcome']=='death' for r in rr),'mutual':sum(r['outcome']=='mutual' for r in rr),'censored':sum(r['outcome']=='censored' for r in rr),'cleanAll':sum(not r['hpLoss'] for r in rr),'winContactWallSeconds':mean([r['effective'] for r in w]),'winActiveSeconds':mean([r['effective']-r['phaseTicks']/60 for r in w]),'winFullWallSeconds':mean([r['wall'] for r in w]),'allToOutcomeOrCensorWallSeconds':mean([r['wall'] for r in rr]),'allHpLostPct':mean([r['hpLoss']*100 for r in rr]),'winHpLostPct':mean([r['hpLoss']*100 for r in w]),'cleanWins':sum(not r['hpLoss'] for r in w),'timedParries':sum(r['parries'] for r in rr),'evades':sum(r['evades'] for r in rr)}
def grid(rows):return {d+'/'+p:block([r for r in rows if r['difficulty']==d and r['policy']==p]) for d in ('standard','challenge') for p in ('attack','timed')}
report={'seeds':a.seeds,'fixedPolicySha':files[0]['originalControllerSha'],'fightSha':files[0]['physicalFightByteSha'],'sourceHashes':files[0]['inputSource'],'all':grid(data),'byBoss':{site:grid([r for r in data if r['site']==site]) for site in name},'byJob':{job:grid([r for r in data if r['job']==job]) for job in dict.fromkeys(r['job'] for r in data)},'bySeed':{str(seed):grid([r for r in data if r['seed']==seed]) for seed in a.seeds},'byBossAndSeed':{f'{s}/{n}':grid([r for r in data if r['site']==s and r['seed']==n]) for n in a.seeds for s in name}}
def fmt(x):
 t=x['winActiveSeconds'];return f"{x['win']}/{x['n']} · {t:.1f}s · {x['allHpLostPct']:.1f}% · {x['censored']}超" if t is not None else f"0/{x['n']} · 无胜局 · {x['allHpLostPct']:.1f}% · {x['censored']}超"
text=['# 保证配装／完整默认技书：独立物理输入 '+a.tag+'，seeds '+','.join(map(str,a.seeds)),'','每格：胜/全，胜局首次接触至死亡扣不可操作转阶段的秒数，全体实际累计掉血占初始HP百分比（可超过100%，不算过杀），120秒存活截尾数。JSON 同时保留首击至死的含演出墙钟、完整进场墙钟、死亡与截尾分母。无药水、援护、随机词条、按首领定制键位或自动处决。不同于仅白板测试，本组包含正式序章/标题给予的默认技能，不能将两组变化全部归因装备。','','|组|标准硬刚|标准读招|挑战硬刚|挑战读招|','|---|---|---|---|---|']
for k,g in [('所有主线',report['all']),*[(name[s],v) for s,v in report['byBoss'].items()],*report['byJob'].items()]:text.append('|'+k+'|'+'|'.join(fmt(x) for x in g.values())+'|')
nm=a.output_tag or a.tag
(D/(nm+'-summary.md')).write_text('\n'.join(text)+'\n');(D/(nm+'-summary.json')).write_text(json.dumps(report,ensure_ascii=False,indent=1)+'\n')
