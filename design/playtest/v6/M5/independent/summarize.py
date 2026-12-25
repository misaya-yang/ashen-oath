#!/usr/bin/env python3
"""Report paired finite benchmark conditions without treating seven deliberately chosen jobs as a random sample of humans."""
from pathlib import Path
import argparse,json,statistics as st,collections,itertools

P=Path(__file__).resolve().parent
ARM=('attack','timed');DIF=('standard','challenge');JOBS=('swordsman','mage','assassin','priest','paladin','elementalist','guardian')
BOSS0=('rootcourt','belltower','tidalwell','bonepass','sunworks','hollowthrone');BOSS=BOSS0+tuple('frontier_night'+str(i)+'7' for i in range(6))
rnd=lambda x: None if x is None else round(float(x),3)
def avg(v):return rnd(st.fmean(v)) if v else None
def med(v):return rnd(st.median(v)) if v else None
def bounds(v):return [rnd(min(v)),rnd(max(v))] if v else [None,None]
def group(rows):
    wins=[r for r in rows if r['outcome']=='win']; cnt=collections.Counter(r['outcome'] for r in rows);tim=[r['effective'] for r in wins if r['effective'] is not None];wall=[r['wall'] for r in wins];world=[r['worldFromContact'] for r in wins if r['worldFromContact'] is not None]; hp=[r['hpLoss']*100 for r in rows];vh=[r['hpLoss']*100 for r in wins]; clean=sum(x==0 for x in hp);o={'n':len(rows),'win':len(wins),'death':cnt['death'],'mutual':cnt['mutual'],'censoredAt120':cnt['censored'],'winPct':rnd(100*len(wins)/len(rows)),'clean':clean,'trueInjuryMeanPctAll':avg(hp),'trueInjuryMeanPctWins':avg(vh),'nominalHitInjuryAllPct':avg([100*r['eventInjury'] for r in rows]),'meanWinWall':avg(wall),'meanWinContactWall':avg(tim),'meanWinActiveWithoutOath':avg([r['effective']-r['phaseTicks']/60 for r in wins if r['effective'] is not None]),'perWinIn40to75WithoutOath':sum(40<=r['effective']-r['phaseTicks']/60<=75 for r in wins if r['effective'] is not None),'medianWinContactWall':med(tim),'winContactWallRange':bounds(tim),'winContact40to75Count':sum(40<=t<=75 for t in tim),'meanWinWorldFromContact':avg(world),'meanAllWallToOutcomeOrCensor':avg([r['wall'] for r in rows]),'parryPress':sum(r['keyParries'] for r in rows),'parrySuccess':sum(r['parries'] for r in rows),'dodgePress':sum(r['keyDodges'] for r in rows),'nativeEvadeEvents':sum(r['evades'] for r in rows)};return o

def pairs(aa,dd):
    idx=lambda r:(r['site'],r['seed'],r['difficulty'],r['job']);m={idx(r):r for r in aa};assert len(m)==len(dd); counter=collections.Counter(); gain=[];secs=[]
    for d in dd:
        a=m[idx(d)]; aw=a['outcome']=='win'; dw=d['outcome']=='win';counter[['neither','defenseOnly','attackOnly','both'][2*aw+dw]]+=1;gain.append((a['hpLoss']-d['hpLoss'])*100)
        if aw and dw and a['effective'] is not None and d['effective'] is not None:secs.append(d['effective']-a['effective'])
    return {'n':len(dd),'defenseOnlyWins':counter['defenseOnly'],'attackOnlyWins':counter['attackOnly'],'bothWin':counter['both'],'neitherWins':counter['neither'],'meanSavedHPPctPoints':avg(gain),'medianTimeShiftPairedWins':med(secs)}
def fmt(x,d=1):return '—' if x is None else f'{x:.{d}f}'
def get(rows,**kw):return [r for r in rows if all(r[k]==v for k,v in kw.items())]
def sec(s):
    x=s['meanWinContactWall'];return fmt(x)
def rowstats(a):return f"{a['win']}/{a['n']} · {sec(a)}s · {fmt(a['trueInjuryMeanPctAll'])}% · {a['censoredAt120']}超"
def main():
    ap=argparse.ArgumentParser();ap.add_argument('tag');ap.add_argument('seeds',nargs='+',type=int);ap.add_argument('--output-tag', help='write a separately labelled report without overwriting the single-seed calibration');args=ap.parse_args();data=[json.loads((P/f'{args.tag}-{seed}.json').read_text()) for seed in args.seeds];assert all(d['pr']==data[0]['pr'] and d['protocol']==data[0]['protocol'] and d['cadence']==144 and d['horizon']==120 for d in data);assert all(d['inputSource']==data[0]['inputSource'] for d in data);rows=sum((d['runs'] for d in data),[]);
    ids={(r['seed'],r['site'],r['job'],r['policy'],r['difficulty'])for r in rows};assert len(rows)==len(ids)==336*len(data)
    name={r['site']:r['name'] for r in data[0]['rooms']}; report={'cohort':'7 fixed jobs × 12 bosses × 2 difficulties × 2 strategies per seed; exact finite-count comparisons, no fabricated human confidence intervals','seeds':args.seeds,'policySha':data[0]['pr'],'sourceSha':data[0]['inputSource'],'groups':{},'perBoss':{},'perClass':{},'bySeed':{},'perBossSeed':{}}
    lines=[f'# M5 独立逐首领审计 · {args.tag} '+','.join(map(str,args.seeds)),'','每格：**胜/全 · 实际首接触至首领死亡的胜局平均墙钟秒 · 全部样本实际累计掉血% · 120s 截尾数**。平均时长不是含阵亡与超时的混合均值；七职业同权，非玩家人口胜率。单次近战防御行为只依照屏幕本该画出的金/红信号。所有原始数值（含每局、胜者损血、逐击实际扣血（同帧回血前）、进场完整用时、有效世界时钟、真实死亡数）在配套 JSON 可复算。','', '## 全局与公平性','', '|组|普通标准：硬刚|普通标准：攻防|挑战：硬刚|挑战：攻防|','|---|---|---|---|---|'];
    for family,bt in [('story',BOSS0),('night',BOSS[6:])]:
        gr=[r for r in rows if r['site'] in bt]; cells=[]
        for diff in DIF:
            a,b=[get(gr,difficulty=diff,policy=p) for p in ARM];s1,s2=group(a),group(b);pa=pairs(a,b);report['groups'][family+'/'+diff]={'attack':s1,'timed':s2,'paired':pa};cells += [rowstats(s1),rowstats(s2)]
        lines.append('|'+('主线' if family=='story' else '军主')+'|'+'|'.join(cells)+'|')
    lines+=['','## 逐首领（禁止只报全体平均）','','|首领|标准硬刚|标准攻防|挑战硬刚|挑战攻防|','|---|---|---|---|---|']
    for boss in BOSS:
        cells=[]
        for diff in DIF:
            a,b=[get(rows,site=boss,difficulty=diff,policy=p) for p in ARM];s1,s2=group(a),group(b);report['perBoss'][boss+'/'+diff]={'name':name[boss],'attack':s1,'timed':s2,'paired':pairs(a,b)};cells+=[rowstats(s1),rowstats(s2)]
        lines.append('|'+name[boss]+'|'+'|'.join(cells)+'|')
    lines+=['','## 七职业','','|职业|标准硬刚|标准攻防|挑战硬刚|挑战攻防|','|---|---|---|---|---|']
    for job in JOBS:
        cells=[]
        for diff in DIF:
            a,b=[get(rows,job=job,difficulty=diff,policy=p) for p in ARM];s1,s2=group(a),group(b);report['perClass'][job+'/'+diff]={'attack':s1,'timed':s2,'paired':pairs(a,b)};cells+=[rowstats(s1),rowstats(s2)]
        lines.append('|'+job+'|'+'|'.join(cells)+'|')
    for seed in args.seeds:
        for family,bt in [('story',BOSS0),('night',BOSS[6:])]:
            gr=[r for r in rows if r['site'] in bt and r['seed']==seed];
            for diff in DIF:report['bySeed'][f'{seed}/{family}/{diff}']={p:group(get(gr,difficulty=diff,policy=p)) for p in ARM}
        for boss,diff in itertools.product(BOSS,DIF):
            report['perBossSeed'][f'{seed}/{boss}/{diff}']={p:group(get(rows,difficulty=diff,policy=p,site=boss,seed=seed)) for p in ARM}
    nm=(args.output_tag or args.tag)+'-summary';(P/(nm+'.json')).write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');(P/(nm+'.md')).write_text('\n'.join(lines)+'\n');print('summarised',len(rows),'paired mode replays; output:',nm)
if __name__=='__main__':main()
