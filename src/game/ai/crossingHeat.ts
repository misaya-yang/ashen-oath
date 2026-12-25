import {FORGE_TRIAL_HEAT,forgeTrial} from '../../data/crossingHeat';
import type {ActorViewState,CombatConfig,EnemyDefinition,ZoneViewState} from '../../shared/types';
import type {Effects} from '../combat/Effects';
import {foot,type Arena} from '../combat/model';

type Trial=keyof typeof forgeTrial;
const trials:ReadonlyMap<string,Trial>=new Map([
  ['frontier_cross_comb','comb'],['frontier_cross_pendulum','pendulum'],['frontier_cross_keel','keel'],
]);

export function furnaceTrial(config:CombatConfig,def:EnemyDefinition|undefined){
  if(config.difficulty!=='challenge'||!(Number(config.vowHeat)>=FORGE_TRIAL_HEAT)||!def?.boss)return;
  const trial=trials.get(def.id);
  if(trial)return {trial,at:1.32};
}

// An environmental reply carries the current attack's elemental identity. The
// player can simply leave the danger. Solving the green cue ends the second
// beat and interrupts the attack for a real punish, without spending a rite.
export function castFurnaceTrial(trial:Trial,arena:Arena,fx:Effects,owner:ActorViewState,
    power:number,dt:number,open:(move:string,text:string)=>void){
  const p=arena.player,phase=owner.phase,info=forgeTrial[trial];
  const cancel=()=>owner.dead||p.dead||owner.phase!==phase||owner.statuses.bossCollapse>0||
    owner.statuses.bossTransition>0||owner.action?.kind==='ritual';
  const inside=(z:ZoneViewState)=>Math.hypot((p.x-z.x)/z.radius,(p.y-z.y)/z.depth)<=1;
  // After two missed reads, cover the direct approach back to the boss.
  // Both counterattacks stay at the original spot once the warning appears.
  function sealGround(){
    if(trial==='keel'||cancel()||p.statuses.stealth>0)return;
    const bees=trial==='comb',reach=bees?122:65;
    const x=p.x+Math.max(-reach,Math.min(reach,(owner.x-p.x)/2)),y=p.y;
    const move=owner.definitionId+'-blaze-'+(bees?'swarm':'knell');
    const delay=dt+(bees ? .86 : 1.02),interval=.81;
    arena.emit('message',{...foot(owner),actorId:owner.uid,moveId:move,kind:'ritual-hint',
      text:bees?'蜂群二蜇 · 上下避开旧巢':'坠钟封路 · 左右跑出钟影'});
    arena.emit('sound',{...foot(owner),actorId:owner.uid,moveId:move,kind:'rite-pulse',amount:1});
    const field=fx.zone({owner,dir:owner.dir,move,color:owner.color,element:'arcane',cancel,
      kind:'ritual-circle',warningContact:'danger',x,y,radius:bees?248:126,depth:bees?76:169,
      delay,duration:delay+(bees?interval:0)+.14,count:bees?2:1,interval,pulse:()=>{
        if(cancel()||!inside(field)||bees&&p.z>=34)return;
        // The knockdown belongs to the final landing. Putting it on the
        // second beat could trap a grounded player under the falling bell.
        arena.hit(p,{attacker:owner,move,dir:owner.dir,element:'arcane',parryable:false,heavy:true,
          amount:Math.round(power*(bees?1.64:2.45)),poise:10,knock:58});
      }});
    field.groundContactAxes={x:field.radius,y:field.depth};
  }
  function cast(reverse:boolean,missed=false){
    if(cancel()||p.statuses.stealth>0)return;
    const move=owner.definitionId+'-blaze-'+(reverse?'return':'call');
    const x=p.x,y=p.y,sign=x<arena.width/2?1:-1;
    const delay=dt+(reverse?1.05:1.16);
    const stamp={owner,dir:owner.dir,move,color:owner.color,element:'arcane',delay,duration:delay+.14,cancel};
    arena.emit('message',{...foot(owner),actorId:owner.uid,moveId:move,kind:'ritual-hint',
      text:info.name+' · '+(reverse?'再'+info.cue:info.cue)});
    arena.emit('sound',{...foot(owner),actorId:owner.uid,moveId:move,kind:'rite-pulse',amount:1});
    function pulse(solved:boolean,struck:boolean){
      if(cancel())return;
      if(solved){
        open(move,trial==='comb'?'蜜蜂反蛰 · 追击金琥':trial==='pendulum'?'铜索绊脚 · 追击迟枢':'锚链脱手 · 追击锈桅');
        return;
      }
      const scale=trial==='comb'?(reverse?2.65:2.18):(reverse?1.94:2.35);
      const stayed=struck&&!(p.invulnerable>0&&(p.action?.id==='dodge'||p.action?.id==='mage_blink'));
      if(struck)arena.hit(p,{attacker:owner,move,dir:owner.dir,element:'arcane',
        parryable:false,amount:Math.round(power*scale),poise:10,knock:58});
      if(!reverse)cast(true,stayed);
      else if(missed&&stayed)sealGround();
    }
    if(trial==='pendulum'){
      const left=38,right=arena.width-left,depth=85;
      fx.zone({...stamp,kind:'ritual-line',x:reverse?right:left,y,
        endX:reverse?left:right,endY:y,radius:right-left,depth,warningContact:'danger',
        dir:reverse?-1:1,pulse:()=>{
          const inLane=Math.abs(y-p.y)*1.45<=depth;
          pulse(inLane&&p.z>=34,inLane&&p.z<34);
        }});
      return;
    }
    const boat=trial==='keel';
    const refuge={x:boat?x+sign*55:x,y:boat?y:y+(y<448?79:-79),radius:boat?75:65,depth:boat?45:41,rect:false};
    const green=fx.zone({...stamp,...refuge,dir:sign,kind:'ritual-safe',safe:true,warningContact:'none',color:'#78f4cf',
      approach:boat?u=>{
        // A fixed pass, never dragged by the player. The warning cutout and
        // the contact ellipse travel together even on the final frame.
        green.x=refuge.x=x+sign*(55+104*Math.sin(u*Math.PI/2));
      }:undefined});
    green.groundContactAxes={x:green.radius,y:green.depth};
    const hazard=fx.zone({...stamp,x,y,kind:'ritual-circle',warningContact:'danger',
      radius:boat?265:305,depth:boat?113:129,pulse:()=>{
        const safe=inside(green);
        pulse(safe&&p.z<=1,!safe&&inside(hazard));
      }});
    hazard.groundContactAxes={x:hazard.radius,y:hazard.depth};
    hazard.warningRefuges=[refuge];
  }
  cast(false);
}
