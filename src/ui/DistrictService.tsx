import {runtime} from '../game/Runtime';
import type {LocalDesk} from '../data/districtDesks';
import {CARE,SLING,SOUNDING} from '../data/districtRoster';
import './district-service.css';

export function DistrictServicePanel({desk}:{desk:LocalDesk}){
 const c=runtime.campaign!,s=c.state,service=desk.service;
 if(!service)return null;
 const key=service==='rope'?SLING:service==='sounding'?SOUNDING:CARE,flag=s.flags[key]===true;
 const name=service==='rope'?'卷宗库的回货索':service==='sounding'?'末班灯船 · 选泊位':'白骨军径的白布包';
 const text=service==='rope'?'封蜡卷宗库：清掉压台，拓印，再拉索取证词副本。第二扇门可直接吊到销声吏身后；卷宗架的那场仗和战利品也一起跳过。':service==='sounding'?'下次登上末班灯船，北泊先遇分潮叉手，后面才上盐盾；南泊先打盐盾。两条水道不多拿一份赏。':'下次去白骨军径，把埋旗雪沟清干净，才好从背风处解下凝烬药。军医留了一份，不会反复生药。';
 const status=service==='rope'?(flag?'已系牢，下一次出发会有侧门。':'尚未拴索。'):service==='sounding'?(flag?'北泊已留：双叉先到。':'现在停南泊：盐盾先到。'):(s.claims['district:medicine']?'你带回了空布，伤药已经领过。':flag?'军医已经压好红夹。':'白布包还在救护棚里。');
 const choose=(value:boolean)=>runtime.act(()=>c.districtService(service,value));
 return <section className="district-order" data-district-service={service}>
  {desk.portrait&&<img src={desk.portrait} alt="" className="district-miniature"/>}
  <div><span className="eyebrow">{desk.tag}</span><h3>{name}</h3><p>{text}</p><small aria-live="polite">{status}</small>
  {!(service==='care'&&s.claims['district:medicine'])&&<button data-district-action={service} onClick={()=>choose(!flag)}>{service==='rope'?(flag?'先收起吊索':'请他系好吊索'):service==='sounding'?(flag?'改靠南泊 · 盾先到':'改靠北泊 · 叉先到'):(flag?'把这份先留在营里':'请她把伤药送到壕沟')}</button>}</div>
 </section>;
}
