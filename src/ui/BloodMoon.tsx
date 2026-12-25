import {bloodMoonMove,combatBalance} from '../data/combatBalance';
import {PROFESSION_RULES} from '../data/professions';
import {runtime} from '../game/Runtime';
import type {CombatSnapshot} from '../shared/types';
import './blood-moon.css';

export function BloodMoon({combat,keyLabel,manualKeys}:{combat?:CombatSnapshot|null;keyLabel:string;manualKeys?:readonly string[]}){
  const state=combat?.bloodMoon;
  if(!state)return null;
  const seconds=Math.ceil(state.remaining*10)/10;
  return <section className="blood-moon-hud" aria-label="血月觉醒">
    <div className="blood-moon-title">
      <strong>SSS · 血月觉醒</strong>
      <span>{seconds.toFixed(1)} s</span>
    </div>
    <progress aria-label="血月剩余时间" value={state.remaining} max={combatBalance.bloodMoon.duration}/>
    <small role="status">{state.finisherReady?<><kbd>{keyLabel}</kbd> {bloodMoonMove.name}</>:'绝斩已释放'}</small>
    {state.finisherReady&&manualKeys&&runtime.campaign?.state.settings.directionCommands!==false&&<small className="blood-moon-command">
      {manualKeys.join(' → ')} · 手搓伤害 +{Math.round((PROFESSION_RULES.manualDamage-1)*100)}%
    </small>}
  </section>;
}
