import type {Crossing} from '../../data/crossings';
import type {GraphBeat,GraphMove} from './BossMoveGraph';

// The opening warrant alternates with the previous local victory. The first
// seal attacks early, the last seal leaves a slower hazard behind. Both
// commitments reveal their whole lane before contact and can be interrupted.
export function rematchMoves(site:Crossing,first:boolean,power:number,color:string):GraphMove[]{
  const beat=(id:string,attack:GraphBeat['attack'],pose:GraphBeat['pose'],windup:number,
      range:number,scale:number,extras:Partial<GraphBeat>={}):GraphBeat=>({
    id,attack,pose,windup,range,damage:Math.round(power*scale),depth:45,color,
    active:.17,recovery:.84,missRecovery:1.18,...extras,
  });
  const sweep=(id:string,windup=.53)=>beat(id,'melee','return',windup,192,.96);
  const snare=(id:string)=>beat(id,'melee','snare',.71,171,.89,
    {unparryable:true,footprint:'throw',missRecovery:1.37});
  const leap=(id:string,mov:number,windup:number,unparryable=false)=>beat(id,'charge','lunge',windup,mov,.95,{
    move:mov,active:.38,depth:39,wallRecovery:1.5,...(unparryable?{unparryable:true}:{}),
  });
  const mark=(id:string,radius:number,windup:number)=>beat(id,'slam','overhead',windup,870,.87,
    {radius,targeted:true,unparryable:true});
  const arc=(id:string,count:number)=>beat(id,'bolt','brace',.62,820,.72,
    {speed:522,projectiles:count,spread:count===2?.36:.19});
  const sweepLine=(id:string)=>beat(id,'beam','brace',.72,690,.96,{depth:88,active:.27});
  const ripple=(id:string,radius:number)=>beat(id,'ring','crown',.73,radius,.91,
    {active:.59,radius,unparryable:true,footprint:'crown-gaps'});

  function counter(kind:'pressure'|'outreach',name:string,counterHint:string,
      start:GraphBeat,reply?:GraphBeat,close?:GraphBeat):GraphMove{
    const lead=reply?{...start,recovery:.2,missRecovery:undefined,next:close?
      [{to:close.id,when:'near' as const},{to:reply.id}]:[{to:reply.id}]}:start;
    const chase=kind==='outreach';
    return {id:site.id+'-'+kind,name,counterHint,starts:lead.id,reacts:kind,
      window:chase?[282,Math.min(573,lead.range+92)]:[0,Math.min(260,lead.range)],
      earliest:chase?.56:.99,phases:[1,2],weight:1,cooldown:chase?6.1:6.8,
      beats:[lead,...(reply?[reply]:[]),...(close?[close]:[])]};
  }
  switch(site.slug){
    case 'comb':return [
      first?counter('pressure','护蜜挑刺','退开蜂刺 · 再迎斜扑',snare('needle'),leap('sting',242,.57)):
        counter('pressure','落蜡追蜂','穿过蜡环 · 从蜂针中间切入',ripple('wax',248),arc('wings',2),sweep('tail')),
      counter('outreach','归蜂折翼','让开斜扑 · 近身引出尾针',leap('wings',451,.73,true),
        arc('swarm',first?3:5),sweep('tail',.54)),
    ];
    case 'pendulum':return [
      first?counter('pressure','短摆催钟','纵移让开钟摆 · 近身招架回摆',
        {...sweep('swing',.66),unparryable:true},sweep('reverse',.55)):
        counter('pressure','缓落铜钟','先离开铜钟 · 再穿环隙',mark('bell',94,.94),ripple('toll',307)),
      counter('outreach','追针校钟','离开落点 · 侧身让过时针',mark('weight',108,first?.72:1.03),
        {...sweepLine('needle'),unparryable:true},snare('clasp')),
    ];
    case 'keel':return [
      first?counter('pressure','抛锚过舷','让出船头 · 近身提防锚钩',
        leap('prow',193,.68,true),mark('anchor',103,.8),snare('hook')):
        counter('pressure','沉钩封港','脱出铁钩 · 离开落锚点',snare('hook'),mark('anchor',120,.87)),
      counter('outreach','裂潮拍岸','迎着两股潮水间的空隙进身',arc('tide',2),leap('keel',first?472:524,.66),sweep('oar')),
    ];
    case 'whiteout':return [
      first?counter('pressure','猎羽绕旗','穿过雪隙 · 靠近旗根防刺',ripple('snow',281),arc('feather',5),sweep('shaft')):
        counter('pressure','寒羽折枝','冰枪落地再碎 · 别回原位',
          {...mark('spear',99,.82),afterimage:'fracture',recovery:1.04}),
      counter('outreach','断风三羽','走出冰层 · 避开折返箭羽',
        {...mark('frost',89,.84),afterimage:'fracture'},arc('flight',first?3:5),sweep('pole')),
    ];
    case 'sluice':return [
      first?counter('pressure','热钱脱模','纵移让出火路 · 诱锤撞墙',
        {...leap('stamp',328,.74,true),afterimage:'wake'}):
        counter('pressure','铸钳开合','先移出钱印 · 近身提防铜钳',
          mark('seal',112,.92),sweepLine('pour'),snare('tongs')),
      counter('outreach','送金入窑','火路会复燃 · 跳过或诱撞墙',
        {...leap('pour',first?533:490,.82,true),afterimage:'wake',active:.49}),
    ];
    case 'masque':return [
      first?counter('pressure','青衣过镜','穿环隙 · 迈出镜线',
        {...ripple('mirror',263),afterimage:'split',recovery:1.12}):
        counter('pressure','袖底藏人','横移离影 · 近身提防袖钩',
          {...mark('shadow',76,.86),afterimage:'split'},arc('fan',3),snare('sleeve')),
      counter('outreach','镜里折扇','横移离开镜线 · 提防追身刺',
        {...mark('mirror',72,.73),afterimage:'split'},leap('stitch',first?467:528,.67),sweep('fan')),
    ];
  }
}
