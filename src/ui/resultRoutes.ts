import {returnee,requestState,returnees} from '../data/returnees';
import {frontier,frontiers} from '../data/frontiers';
import {GEAR_SETS,GEAR_SLOT_CONFIG} from '../data/gearConfig';
import {nextWatch,towerFloor,watchName} from '../data/tower';
import {content} from '../data/content';
import {townResidentName} from '../data/districtDesks';
import {RIVER_RESCUE_ACTIVE} from '../data/riverRescue';
import {riverBrief,riverRescueCleared,RIVER_STOPS} from '../domain/riverWatch';
import type {Campaign} from '../domain/Campaign';
import {ROOT_IMPRINTS} from '../domain/progression';
import type {RunResult} from '../domain/types';

type Destination={title:string;detail:string};
export interface ResultRoutes{town:Destination;retry:Destination;retryAllowed:boolean;difficulty:string;firstTaken:boolean}

export function resultRoutes(c:Campaign,r:RunResult):ResultRoutes{
 if(r.delve){
  const run=c.state.run;
  const band=r.delve.mode==='tower'?nextWatch(r.delve.band,r.reason==='victory'):0;
  const vaultWin=r.delve.mode==='dungeon'&&r.reason==='victory';
  return {town:{title:'回城整备',detail:'打开行囊中的地窟遗物，穿戴套装或强化装备。'},
   retry:band?{title:'前往第 '+towerFloor(band)+' 层',detail:watchName(band)+'，重新选择赐福和灯火。'}:{title:vaultWin?'刷新个人纪录':'再次挑战',detail:r.delve.mode==='daily'?'重试同一天的房间和词缀。':vaultWin?'带上已有装备与收获，从入口迎战新阵势。':'保留全部收获，从入口重新开始。'},
   retryAllowed:run?.id===r.runId&&run.dungeon===r.dungeon&&c.canEnter(r.dungeon),
   difficulty:content.difficulties[run?.difficulty??c.state.difficulty].name,firstTaken:false};
 }
 const status=c.missionStatus(r.mission),q=content.quests[r.mission],host=townResidentName(q.town,q.host);
 const ready=status==='ready',won=r.reason==='victory',run=c.state.run;
 const retryAllowed=run?.id===r.runId&&run.dungeon===r.dungeon&&c.canEnter(r.dungeon);
 const firstTaken=c.state.claims['first:'+r.dungeon]===true;
 const site=frontier(r.dungeon);
 if(site){
  const set=GEAR_SETS[site.set].name;
  const guest=returnee(site.id),arrived=returnees.find(p=>p.deep===site.id&&requestState(c.state,p)==='waiting');
  const sibling=Object.values(frontiers).find(v=>v.parent===site.parent&&v.id!==site.id&&c.canEnter(v.id));
  const next=guest??arrived,local=next&&content.towns[next.town].name;
  const town=guest&&requestState(c.state,guest)==='ready'?{title:'找'+guest.name+'报平安',detail:local+' · 余烬核心 × 1，图鉴残页 × 3。'}
   :arrived?{title:'有人在等你',detail:local+' · 找'+arrived.name+'听听新消息。'}
   :{title:'回城整备',detail:sibling?'本区另有「'+sibling.name+'」可寻'+GEAR_SETS[sibling.set].name+'套装。':'可在舆图查看本区支路和委托。'};
  const retry={title:'追寻'+set+'套装',detail:guest&&site.preferred?'上路优先补缺，下路指定'+GEAR_SLOT_CONFIG[site.preferred].label+'。挑战难度保底史诗。':site.deep?'挑战难度下，清过险路再通关，定向遗物至少为史诗。':'每次通关必得一件稀有以上的'+set+'遗物。'};
  return {town,retry,retryAllowed,difficulty:content.difficulties[run?.difficulty??c.state.difficulty].name,firstTaken};
 }
 const town:Destination=ready?{
  title:'推进剧情',detail:r.dungeon==='rootcourt'?'向璃灯交付根誓印，开放去灰港的船。'
   :r.dungeon==='belltower'?'向弦生交付声誓印，解封通往沉月水都的水路。':'找'+host+'交付「'+q.title+'」。'
 }:status==='complete'?{
  title:'委托已交付',detail:'不必再交一次。回城整备，从舆图选下一站。'
 }:{
  title:'回城整备',detail:!won?'已获物品保留。整备后可继续当前委托。':'回城找'+host+'确认远征委托。'
 };
 let retry:Destination={title:'重开本次远征',detail:'保留现有收获，从入口重新开始。'};
 if(r.dungeon==='rootcourt'){
  const rescued=c.seventhLampHome(),imprint=ROOT_IMPRINTS.find(o=>o.id===c.rootImprint());
  if(imprint)retry={title:'试'+imprint.name,detail:rescued
   ?'拾炭小径有双怪同阵；树洞只剩伏兵，不再护送。'
   :'拾炭小径有双怪同阵；炭窑下门仍可去救小禾。'};
  else if(!rescued&&c.state.flags.prologueRescued)retry={title:'取回第七盏窗灯',detail:'炭窑下门通藏灯树洞。护送窗灯后再去打赫尔。'};
  else if(!rescued)retry={title:won||ready||status==='complete'?'补救援支路':'再闯缠根庭院',detail:'炭窑下门可以接小禾；护送后还要击败赫尔。'};
  else if(firstTaken)retry={title:'练一轮新打法',detail:r.first&&c.rootImprintOptions().length
   ?'先在这里选刻印，再回拾炭小径试。小禾不再需要护送。'
   :'可找璃灯选刻印后再试。小禾已到家，不再护送。'};
 }
 if(r.dungeon==='belltower'){
  if(c.bellRollRecovered())retry={
   title:won||ready||status==='complete'?'再练钟圣错拍':'再去取声誓印',
   detail:'原页已保留，不会重发。也可走墓市上门的回廊。'
  };
  else retry={
   title:won||ready||status==='complete'?'补取第十三响原页':'再闯哑钟圣堂',
   detail:'封蜡墓市下门通铅封衣室。不拿原页也能交主线。'
  };
 }
 const ferry=riverBrief(c.state,r.dungeon);
 if(ferry&&!ferry.prior&&c.riverRescueStatus(ferry.index)==='promised'){
  retry={title:'重返'+ferry.stop.location,detail:'约定已保留。重新清场后敲铃，从救援第一间再来。'};
 }
 const act=RIVER_STOPS.findIndex(stop=>stop.dungeon===r.dungeon);
 if(!won&&riverRescueCleared(c.state,act)&&run?.events[RIVER_RESCUE_ACTIVE]){
  retry={title:'继续追击'+content.enemies[RIVER_STOPS[act].boss].name.split('·').at(-1),detail:'救援已记下，信物仍在。重开远征可以直接走主线。'};
 }
 if(!retryAllowed)retry={title:'当前不能重开',detail:'先回城找'+host+'确认「'+q.title+'」。'};
 return {town,retry,retryAllowed,difficulty:content.difficulties[run?.difficulty??c.state.difficulty].name,firstTaken};
}
