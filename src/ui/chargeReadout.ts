import {professionChargeProfiles} from '../data/professions';
import {CHARGE_SECONDS,clamp} from '../game/combat/motions';
import type {ActorViewState} from '../shared/types';

export function chargeReadout(p:ActorViewState){
  const action=p.action;
  if(p.dead||!action||action.id!=='sword_charge'&&action.id!=='mage_charge'&&!action.id.endsWith('_gather'))return null;
  const profile=p.profession?professionChargeProfiles[p.profession]:undefined;
  const mage=p.classId==='mage',age=action.elapsed,cap=mage?clamp((p.mana-6)/8,0,1):1;
  const progress=clamp(age/CHARGE_SECONDS,0,1),ready=progress>=1-1e-6&&cap>=1;
  if(mage&&(p.mana<6||p.poseTime===0&&age>0))return null;
  const hint=profile?(ready?'松开释放'+profile.full:(mage&&cap<1?'星辉不足以满蓄；':'')+'松开释放'+profile.weak+'，或继续蓄力'):ready?(mage?'松开释放贯日':'松开释放叠潮剑气'):
    mage?(cap<1?'星辉不足以满蓄；松开放棱光':'松开出棱光，或继续蓄力'):
      '松开发压锋断石，或继续蓄力';
  return {name:profile?.name??(mage?'合棱凝光':'抱锋'),stage:ready?'full':cap<1?'limited':'gather',
    fill:100*Math.min(progress,cap),hint,prismGate:mage?100:undefined};
}
