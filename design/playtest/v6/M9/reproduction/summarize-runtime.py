"""Rebuild the runtime delivery tables from observed ticks. Python standard library only."""
import csv,gzip,json,math,statistics as stats
from collections import Counter
from pathlib import Path
base=Path(__file__).resolve().parents[1]/'runtime'
def read(k): return json.loads(gzip.decompress((base/(k+'.json.gz')).read_bytes()))
def write(name,rows):
 with (base/name).open('w') as f: csv.writer(f,lineterminator='\n').writerows(rows)
def med(v):return stats.median(v) if v else 0
def p90(v):return sorted(v)[math.ceil(len(v)*.9)-1] if v else 0
d={k:read('field-'+k) for k in ['before','after']}; b,a=(d[k]['controlled'] for k in ['before','after'])
dims=['job','gear','difficulty','wave','policy']
def score(rows):
 c=[r['seconds'] for r in rows if r['complete']];k=[e for r in rows for e in r['entities'].values() if e['killed'] and e['first'] is not None];t=[(e['kill']-e['first'])/60 for e in k]
 return [len(rows),len(c),len(k),med(c),p90(c),med(t),p90(t),sum(e['hits']==1 for e in k)*100/max(1,len(k)),med([r['damage'] for r in rows]),sum(r['damage'] for r in rows)/len(rows),max(r['maxBlow'] for r in rows)]
cols=['runs','clears','observedKills','clearMedianSec','clearP90Sec','hitToKillMedianSec','hitToKillP90Sec','oneDamageEventPercent','hpSpentMedian','hpSpentMean','maxSingleBlow']
slices=[('all',None)]+[(k,v) for k in dims for v in sorted(set(r[k] for r in a))]
write('durability-marginals.csv',[['group','condition','build',*cols],*[[k,v,name,*score([r for r in ds if k=='all' or r[k]==v])] for k,v in slices for name,ds in [('M8',b),('M9',a)]]])
write('durability-cells.csv',[[*dims,'build',*cols],*[[*[r[k] for k in dims],na,*score([r])] for na,ds in [('M8',b),('M9',a)] for r in ds]])
roles=[['tier','kind','nM8','nM9','hpMedianM8','hpMedianM9','hitsMedianM8','hitsMedianM9','ttkP90M8','ttkP90M9']]
for q in sorted(set((z['tier'],z['kind']) for r in a for z in r['entities'].values())):
 co=[[z for r in rs for z in r['entities'].values() if (z['tier'],z['kind'])==q and z['killed'] and z['first']!=None] for rs in (b,a)]
 roles.append([*q,*[len(c) for c in co],*[med([z['maxHP'] for z in c]) for c in co],*[med([z['hits'] for z in c]) for c in co],*[p90([(z['kill']-z['first'])/60 for z in c]) for c in co]])
write('durability-roles.csv',roles)
cp=[['wave','input','maxActors','nearPairsM8','nearPairsM9','minFootM8','minFootM9','meanSyncM8','meanSyncM9','p90M8','p90M9','maxM8','maxM9']]
for o,n in zip(d['before']['crowds'],d['after']['crowds']):
 assert (o['wave'],o['pattern'])==(n['wave'],n['pattern'])
 cp.append([o['wave'],o['pattern'],n['largest'],*[z[k] for k in ['overlapSamples','minFootDistance','coherentPairsMean','coherentPairsP90','coherentPairsMax'] for z in (o,n)]])
write('crowd-pairs.csv',cp)
for o,n in zip(b,a):assert all(o[k]==n[k] for k in [*dims,'seed','foeCount'])
st=score(b);et=score(a);slow=sum(n['frames']>o['frames'] for o,n in zip(b,a));fast=sum(n['frames']<o['frames'] for o,n in zip(b,a))
rows=['# M9 无尽耐久与独立步态','',
'M8 2335ab0 对 M9 固定构建。七职业 × 两套真实装备（Lv19 通关配装 / Lv22 破势套）× 三难度 × 三波次（1/6/12）× 强攻/带防守，两版本各252场。起始满生命/法力是刻意标准化，不当作连续生存十二波。输入经过 InputController，移动、出招、命中、护盾、实际耗命和死亡归账来自 CombatSystem。真实连续过门/冷读另见独立浏览器录像。','',
'指标 | M8 | M9','---|---:|---:']
for i,z in enumerate(['试次','实际过波','可核伤害及击杀','清场中位秒','清场P90秒','首伤→击杀中位秒','首伤→击杀P90秒','仅一次伤害事件即死（%）','每场失血中位','每场平均失血','单例最大承伤']):
 rows.append(f'{z} | {st[i]:.2f} | {et[i]:.2f}')
rows+=['',f'逐条件：{slow} 次变慢、{fast} 次变快、{len(b)-slow-fast} 次完全相同。不能把一次伤害事件等同于一次按键（技能可多段）。首伤当帧击杀按0秒，不把找目标期间算进TTK。不宣称每个职业每场都变慢；独立浏览器的真实元素套有新阵容下更快的反例。两个配装均来自通关账户且测试波次非Boss，不能从全部过波推出新手/长期生存胜率。','',
'## 群体移动','',
'原来已有错翼、让枪线、前卫与法师的协作；但同侧未出手的援军共享站距、巡航速度与接近曲线，长水平接近容易一起平移。现从稳定 UID 派生个人站距、落脚偏好、步幅、停走周期与步速；有权通过的冲锋线仍让，已经许诺的攻击与预警不改。初次早期主线的教学入口、护送和 Boss 伴演仍保留特殊编排。','',
'4波 × 静止、切线、穿阵，540个60Hz物理帧，每6帧读脚点、真实速度、朝向、姿态、决策、目标与攻击。只比较无承诺攻击/硬直且在移动的至少3人；两者速度向量余弦>.985、100ms速度矢量长度差<1.1px记同向同速。脚位重合阈值为不同近地层实体椭圆距离<18px。这是测量指标，不是游戏决策的一部分。','',
f'第1波静止玩家：同向同速配对均值 {cp[1][7]*100:.2f}%→{cp[1][8]*100:.2f}%；总计 {sum(q[8]<q[7] for q in cp[1:])}/12 段减弱，其余存在持平或上升，不能声称永不协同。阈值内过近脚点帧对：M8 {sum(q[3] for q in cp[1:])}，M9 {sum(q[4] for q in cp[1:])}。','',
'## 查原始依据','',
'- durability-cells.csv：504行独立试次；marginals：按职业、装备、难度、策略和波次；roles：普通/精英和职责的体力、吃到几段、首伤到击杀 P90。crowd-pairs.csv：12组多人移动同条件对比。field-before/after.json.gz 含每战、敌人/奖励资格/起始HP/实战首击、终击、伤害次数/死活和每人轨迹；不是把设定HP除以理论DPS。','- 实机关联：M7 破势链原副本 34连/11暴击→M9 43/10，无尽21/3→16/2，军主42/4不变。保留真正末击、余烬消散后开门、已付暴击数、换房和读档不再出旧攻击。法师潮井以原脚本会实际杀完；开场攻击错开3帧才留下真实逃兵 steps/reserve2-102。原支付/计数断言未改，不假填逃跑。','- 在对应 checkouts 用 reproduction/field-trials.mjs 接两个参数给出源码根目录和输出目录，并以 before/after 区分；此脚本用 Python 标准库读原始快照重建所有表。']
(base/'FIELD-TRIALS.md').write_text('\n'.join(rows)+'\n')
j=read('attack-matrix');P=j['provenance'];m=[(u,x) for u in j['units'] for x in u['moves']]
def items(x):
 r=x['result'];o=r['observed'];t=o.get('touch',{})
 return [r['path'],o['wind'],o['strike'],t.get('f',''),t.get('amount',''),o.get('recovery',{}).get('frame',''),o.get('terminal',{}).get('f',''),o.get('ended',''),r['phase'],r['range']]
write('attack-matrix.csv',[['deployment','title','class','enemy','move','name','type','visualFamily','path','windFrame','releaseFrame','hitFrame','damage','recoveryFrame','selfDetonateFrame','endFrame','phase','initialDistance'],*[[u['key'],u['name'],u['tier'],u['enemy'],x['id'],x['name'],x['kind'],x['material'],*items(x)] for u,x in m]])
types=sorted(set(u['tier'] for u in j['units'])); cats=Counter(x['kind'] for u,x in m); hits=sum('touch' in x['result']['observed'] for u,x in m)
write('attack-coverage-by-tier.csv',[['roster','definitions','beats','withRealHit','noDirectHit','controlledSecondary'],*[[tag,sum(u['tier']==tag for u in j['units']),len(q:=[x for u,x in m if u['tier']==tag]),sum('touch' in x['result']['observed'] for x in q),sum('touch' not in x['result']['observed'] for x in q),sum(x['result']['path']!='original sequence' for x in q)] for tag in types]])
rows=['# M9 敌方主动攻击目录','',
 f"源枚举覆盖 {P['rosterRooms']} 个主线、区域、地窟、塔和无尽部署房间/波次，加上六执誓者、六军主、部将、夜猎、三位地窟首领及援军工厂。{P['definitions']} 个实际出场变体，{P['beats']} 个招式/图分支条目，敌人ID × 招式ID 去重后 {len(set((u['enemy'],x['id']) for u,x in m))} 项。共享招式不会冒充全新的美术。",'',
 f"{hits} 项产生真实的玩家伤害事件，{P['beats']-hits} 项未直接扣血（落空、闪开、召唤或仪式等），记录不假填命中。{P['withReleaseAndRecovery']} 项真实起手→释放→收势；另 {P['authoredSelfDetonations']} 个粉罐/爆破手确实原地自爆死亡，没有伪造不存在的恢复帧。",'',
 f"{P['conditionalStart']} 项把有条件相连的后续段受控地作为独立图入口起招，使用原距离/物理、释放实例、命中/落空和恢复。其他项同样只隔离了候选招式的随机选择，仍从它的原图入口跟进。原始脚点、目标、时间、区域和弹道可检验。不是1551条独立浏览器录像，更不宣称自由游戏里自然施放了所有后续分支。",'',
 '逐类型：'+'，'.join(k+' '+str(v) for k,v in sorted(cats.items()))+'。凡主动战斗图之外的地图机制、护甲词缀、箭上自带的附魔不单独算一份新的招式。','',
 '原可读的危险轮廓、逃生通道、受击区域继续可见。额外特效从真实武器、实际飞行或一个活动碰撞区落点出发；只有真实扣血/实际格挡才画受击效果。新画笔为原创，离线，无额外外部素材或许可证，不声称每个动作均独立手绘了整张图集。','',
 'attack-matrix.csv 可用表格软件筛选敌人和招式；attack-matrix.json.gz 保留详细过渡、守卫与实际伤害。attack-coverage-by-tier.csv 按出场归类。reproduction/attack-catalog.mjs 在对应 checkout 重建。逐帧原始记录格式见 attack-frames.json.gz 的 cols（角色位置除以16是世界单位）。浏览器原机长段和首领样图在上级报告。']
(base/'ATTACK-COVERAGE.md').write_text('\n'.join(rows)+'\n')
