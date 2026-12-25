#!/usr/bin/env python3
"""One preregistered readout. Rows are distinct game encounters, not independent people.
Run only AFTER the owner freezes the game, with both seed-23/71 raw files complete.
No input simulation, parameter or outcome is modified here.
"""
from collections import Counter
from pathlib import Path
import argparse,hashlib,json,statistics
D=Path(__file__).resolve().parent
SEEDS=(23,71);JOBS=('swordsman','mage','assassin','priest','paladin','elementalist','guardian')
STORY=('rootcourt','belltower','tidalwell','bonepass','sunworks','hollowthrone');NIGHT=tuple(f'frontier_night{i}7' for i in range(6));KEYS=('site','difficulty','seed','job','policy');POLICIES=('attack','timed');LEVELS=('standard','challenge')
def load(tag, sites):
    data=[]; hashes={}; per_runs=[]; games={}; rooms={}; identities=set()
    for seed in SEEDS:
        path=D/f'{tag}-{seed}.json';raw=path.read_bytes();f=json.loads(raw);assert f['seed']==seed and f['cadence']==144 and f['horizon']==120
        assert {r['site'] for r in f['rooms']}==set(sites)
        r=f['runs'];assert len(r)==len(sites)*len(JOBS)*len(POLICIES)*len(LEVELS);data.extend(r)
        per_runs.append(f.get('originalControllerSha',f['pr']));hashes[str(seed)]=hashlib.sha256(raw).hexdigest();rooms.update({r['site']:r['name'] for r in f['rooms']})
        for x in r:
            k=tuple(x[key] for key in KEYS);assert k not in identities and x['job'] in JOBS and x['seed']==seed and x['difficulty'] in LEVELS and x['policy'] in POLICIES;identities.add(k)
            assert 0<x['frames']<=7200 and abs(x['wall']-x['frames']/60)<.0001 and 0<=x['endingHeroHp']<=x['heroMaxHp'] and 0<=x['endingBossHp']<=x['bossMaxHp']
            if x['outcome']=='win':assert x['endingHeroHp']>0 and x['endingBossHp']==0 and x['effective'] is not None
            elif x['outcome']=='censored':assert x['frames']==7200 and x['endingHeroHp']>0 and x['endingBossHp']>0
            elif x['outcome']=='death':assert x['endingHeroHp']==0 and x['endingBossHp']>0
            elif x['outcome']=='mutual':assert x['endingHeroHp']==x['endingBossHp']==0
            else:raise AssertionError(x['outcome'])
        if games:assert games==f['inputSource']
        games=f['inputSource']
    assert len(set(per_runs))==1;return data,rooms,{'sealedController':per_runs[0],'rawFileSha256':hashes,'runtime':games}
def mean(x):return round(statistics.fmean(x),3) if x else None
def block(rows):
    w=[r for r in rows if r['outcome']=='win'];active=[r['effective']-r['phaseTicks']/60 for r in w];hp=[100*r['trueHpLoss']/r['heroMaxHp'] for r in rows]
    return {'n':len(rows),'outcomes':dict(Counter(r['outcome'] for r in rows)),'wins':len(w),'winActiveSecs':mean(active),'individualWinsInside40to75':sum(40<=s<=75 for s in active),'winContactWallSecs':mean([r['effective'] for r in w]),'allWallToOutcomeOrCensor':mean([r['wall'] for r in rows]),'allTrueInjuryPct':mean(hp),'winnerTrueInjuryPct':mean([100*r['trueHpLoss']/r['heroMaxHp'] for r in w]),'cleanWins':sum(not r['trueHpLoss'] for r in w),'atFullFinalHealthAfterTakingHits':sum(r['endingHeroHp']==r['heroMaxHp'] and r['trueHpLoss']>0 for r in rows),'guardsLanded':sum(r['parries'] for r in rows),'evadeActions':sum(r['evades'] for r in rows)}
def facts(xs):
    idof=lambda r:(r['site'],r['difficulty'],r['job'],r['seed']);by=[{idof(r):r for r in xs if r['policy']==p} for p in POLICIES];a,b=by;assert a.keys()==b.keys();vals=Counter((a[k]['outcome']=='win',b[k]['outcome']=='win') for k in a)
    return {'attack':block(list(a.values())),'timed':block(list(b.values())),'paired':{'attackOnly':vals[True,False],'timedOnly':vals[False,True],'both':vals[True,True],'neither':vals[False,False]}}
def varied(rows):
    # If only an unused RNG counter differs, it is not meaningful out-of-sample diversity.
    key=lambda r:(r['site'],r['difficulty'],r['job'],r['policy']);a,b=[{key(r):r for r in rows if r['seed']==s} for s in SEEDS]
    assert a.keys()==b.keys();cols=('outcome','frames','trueHpLoss','endingBossHp','endingHeroHp','parries','evades','playerHits');return {col:sum(a[k][col]!=b[k][col] for k in a) for col in cols}|{'pairs':len(a),'anyMeasuredDifference':sum(any(a[k][c]!=b[k][c] for c in cols) for k in a)}
def frm(x):
    t=x['winActiveSecs'];return f"{x['wins']}/{x['n']} · {t:.1f}s · {x['allTrueInjuryPct']:.1f}%" if t is not None else f"0/{x['n']} · 无胜局 · {x['allTrueInjuryPct']:.1f}%"
def main():
    p=argparse.ArgumentParser();p.add_argument('--candidate',default='candidate-final');p.add_argument('--route',default='candidate-story-route-final');args=p.parse_args();report={};written=['# 封版后才启封的独立 23 / 71 号回放','','本页不混入调参的 seed 7。速度是胜局双方首个实际伤害接触到首领死亡、扣除不可操作转阶段；损血是全部参战样本逐帧实际生命减少累计，不把终局回满当无伤。死亡、双亡和120s仍存活都不算胜。两个种子和七个固定职业不代表玩家人口。','']
    for profile,pre,post,sites in [('剧情保证装备及序章技书','baseline-story-route',args.route,STORY),('推荐誓阶初始装备/原有默认技书','baseline',args.candidate,STORY+NIGHT)]:
        old,rooms,oldmeta=load(pre,sites);new,_,newmeta=load(post,sites);assert newmeta['sealedController']==oldmeta['sealedController'];assert oldmeta['runtime']!=newmeta['runtime'];name=profile;rec={'before':oldmeta,'after':newmeta,'byBoss':{},'byDifficulty':{},'byJob':{},'holdout23vs71Differences':{'before':varied(old),'after':varied(new)}};report[name]=rec
        written += ['## '+name,'','同一冻结控制器。每格为 **胜/全 · 胜局平均有效秒 · 全部累计掉血%**；原始逐局结局和对应源码/控制器 SHA 都在相邻 JSON。','','|难度/首领|M4 读招|M5 硬刚|M5 读招|未胜(死亡/同归/截尾，M5读招)|','|---|---|---|---|---|']
        for mode in LEVELS:
            for site in ['*',*sites]:
                pick=lambda rs:[r for r in rs if r['difficulty']==mode and (r['site']==site or site=='*')];before=facts(pick(old));after=facts(pick(new));summary={'before':before,'after':after};nm='全部' if site=='*' else rooms[site]
                if site=='*':rec['byDifficulty'][mode]=summary
                else:rec['byBoss'][f'{mode}/{site}']=summary
                outcomes=after['timed']['outcomes'];loss='/'.join(str(outcomes.get(k,0)) for k in ('death','mutual','censored'));written+=['|'+('标准' if mode=='standard' else '挑战')+' · '+nm+'|'+'|'.join([frm(before['timed']),frm(after['attack']),frm(after['timed']),loss])+'|']
            for job in JOBS:
                select=lambda rs:[r for r in rs if r['difficulty']==mode and r['job']==job];rec['byJob'][f'{mode}/{job}']={'before':facts(select(old)),'after':facts(select(new))}
        v=rec['holdout23vs71Differences']['after'];written+=['',f"两颗新种子相比，{v['pairs']} 对同场/职业/策略回放，有 {v['anyMeasuredDifference']} 对在任一观测战斗结果有分别；结局不同 {v['outcome']} 对。其余不能说是两种不同玩法。",'']
    (D/'heldout-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=1)+'\n');(D/'heldout-report.md').write_text('\n'.join(written)+'\n');print('held-out proof corroborated: no seed7 mixed in; source and raw SHA receipts recorded')
if __name__=='__main__':main()
