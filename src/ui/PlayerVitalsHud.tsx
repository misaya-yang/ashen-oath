import {memo,type CSSProperties} from 'react';
import {PROFESSION_WEAPON_NAMES} from '../data/advancedArts';
import {forgeSouls} from '../data/forgeSouls';
import {content} from '../data/content';
import {PROFESSIONS} from '../data/professions';
import type {StatusBadge} from '../data/v7BuildSystem';
import {MAX_LEVEL,PARAGON_XP_STEP,xpNeeded} from '../domain/progression';
import type {CampaignState} from '../domain/types';
import type {ImprintCue} from '../game/Runtime';
import type {ActorViewState,CombatSnapshot} from '../shared/types';
import type {chargeReadout} from './chargeReadout';
import {num,preview} from './components';
import {BuffReadout} from './EncounterReadout';
import {meterReading} from './hudMeters';
import type {PathId} from './ProfessionSelect';

export type MeterKind='health'|'stamina'|'mana'|'experience'|'poise';

export const VitalMeter=memo(function VitalMeter({
 kind,
 label,
 value,
 maximum,
}:{
 kind:MeterKind;
 label:string;
 value:number;
 maximum:number;
}){
 const {now,max,fill}=meterReading(value,maximum);
 return (
  <div
   className={'bar '+kind+' hud-meter'}
   role={kind==='experience'?'progressbar':'meter'}
   aria-label={label}
   aria-valuemin={0}
   aria-valuemax={max}
   aria-valuenow={now}
  >
   {kind==='health'&&<i className="life-trail" aria-hidden="true" style={{transform:'scaleX('+fill+')'}}/>}
   <i style={{transform:'scaleX('+fill+')'}}/>
  </div>
 );
});

const PlayerMedal=memo(function PlayerMedal({path,level}:{path:PathId;level:number}){
 return (
  <div className="level-medallion">
   <img src={preview('face-'+path)} alt=""/>
   <svg className="oath-crown" viewBox="0 0 108 108" aria-hidden="true">
    <circle cx="54" cy="54" r="46" fill="none" stroke="#473423" strokeWidth="5"/>
    <circle cx="54" cy="54" r="46" fill="none" stroke="#d6b37c" strokeWidth="1.5"/>
    <circle cx="54" cy="54" r="43.5" fill="none" stroke="#90704a" strokeWidth="1"/>
    {[0,45,90,135,180,225,270,315].map(angle=>(
     <g key={angle} transform={'rotate('+angle+' 54 54)'}>
      <path d="M35 12 Q48 10 54 2 Q60 10 73 12 Q61 9 54 13 Q47 9 35 12" fill="#49331e" stroke="#d7b17b" strokeWidth=".95"/>
      <path d="M54 4 L57 8 L54 12 L51 8 Z" fill="#f3dbab"/>
     </g>
    ))}
   </svg>
   <b aria-label={'誓阶 '+level}><span>{level}</span></b>
  </div>
 );
});

const TownExperience=memo(function TownExperience({
 level,
 xp,
 paragonLevel,
 paragonXp,
 points,
}:{
 level:number;
 xp:number;
 paragonLevel:number;
 paragonXp:number;
 points:number;
}){
 const capped=level>=MAX_LEVEL;
 const value=capped?paragonXp:xp;
 const maximum=capped?PARAGON_XP_STEP:xpNeeded(level);
 const name=capped?'铭阶+'+paragonLevel:'经验';
 const suffix=!capped&&paragonLevel?' · 铭阶+'+paragonLevel:'';
 return (
  <>
   <div className="xp-label">
    <span>{name+(capped?' · ':' ')+num(value)+' / '+maximum+suffix}</span>
    <strong>悟点 {points}</strong>
   </div>
   <VitalMeter kind="experience" label={capped?'铭阶经验':'升级经验'} value={value} maximum={maximum}/>
  </>
 );
});

export interface PlayerVitalsHudProps {
 state:CampaignState;
 player:ActorViewState;
 battle:boolean;
 availSp:number;
 weaponId:string;
 mageMarks:readonly string[];
 infusion:CombatSnapshot['mageInfusion'];
 shownMarks:readonly string[];
 statusBadges:readonly StatusBadge[];
 soul?:CombatSnapshot['forgeSoul'];
 combatStatus:string|null;
 risk:boolean;
 wardHud:boolean;
 wardPool:string|null;
 wardAbsorbed:boolean;
 mirror:string|undefined;
 mirrorTip:string|null;
 cue:ImprintCue|null;
 charge:ReturnType<typeof chargeReadout>;
}

export function ForgeSoulStatus({soul}:{soul:NonNullable<CombatSnapshot['forgeSoul']>}){
 return <small className="forge-soul-status" data-soul={soul.id}
 data-state={soul.ready?'ready':soul.pulse?'fired':soul.cooldown?'cooldown':'idle'}
 title={forgeSouls[soul.id].hint}>
 {soul.ready?(soul.id==='sluice'?'落地震波':soul.id==='whiteout'?'轻击穿阵':'出手追刑'):forgeSouls[soul.id].name}
 {(soul.cooldown>0||soul.ready>0)&&<b>{Math.ceil(soul.ready||soul.cooldown)}s</b>}
</small>;
}

export const PlayerVitalsHud=memo(function PlayerVitalsHud({
 state:s,
 player:p,
 battle,
 availSp,
 weaponId,
 mageMarks,
 infusion,
 shownMarks,
 statusBadges,
 soul,
 combatStatus,
 risk,
 wardHud,
 wardPool,
 wardAbsorbed,
 mirror,
 mirrorTip,
 cue,
 charge,
}:PlayerVitalsHudProps){
 const path:PathId=s.profession??s.classId;
 const roleName=s.profession?PROFESSIONS[s.profession].name:content.classes[s.classId].name;
 const townLabel=combatStatus??(s.profession?PROFESSION_WEAPON_NAMES[s.profession]:content.items[weaponId]?.name);
 return (
  <section className={'player-hud '+s.classId}>
   <PlayerMedal path={path} level={s.level}/>
   <div className="player-vitals">
    <div className="vital-label">
     <strong>{roleName}</strong>
     {battle&&soul&&<ForgeSoulStatus soul={soul}/>}
     <span>{num(p.hp)} / {num(p.maxHp)}</span>
    </div>
    <VitalMeter kind="health" label="生命" value={p.hp} maximum={p.maxHp}/>
    <div className="resource-row">
     <span aria-hidden="true">气力</span>
     <VitalMeter kind="stamina" label="气力" value={p.stamina} maximum={p.maxStamina}/>
     <em className="vital-num" aria-hidden="true">{Math.ceil(p.stamina)}</em>
    </div>
    {p.maxMana>0&&(
     <div className="resource-row">
      <span aria-hidden="true">星辉</span>
      <VitalMeter kind="mana" label="星辉" value={p.mana} maximum={p.maxMana}/>
      <em className="vital-num" aria-hidden="true">{Math.ceil(p.mana)}</em>
     </div>
    )}
    {!battle&&(
     <TownExperience
      level={s.level}
      xp={s.xp}
      paragonLevel={s.paragonLevel??0}
      paragonXp={s.paragonXp??0}
      points={availSp}
     />
    )}
    {s.classId==='mage'?(
     (mageMarks.length>0||infusion)&&(
      <div className="stored-power mage-marks" data-infused={!!infusion||undefined} aria-label={'星印 '+shownMarks.join(' ')}>
       <span>星印</span>
       {([['fire','火'],['frost','霜'],['lightning','雷']] as const).map(([id,name])=>(
        <i key={id} data-element={id} data-active={shownMarks.includes(id)||(id==='frost'&&shownMarks.includes('ice'))||undefined}>
         {name}
        </i>
       ))}
       <small>{infusion?'注入 '+infusion.name:mageMarks.length>=3?'满印 · 下一咒增威':mageMarks.length+' / 3'}</small>
      </div>
     )
    ):(
     (p.statuses.swordQi||0)>0&&<div className="stored-power">剑气 {p.statuses.swordQi} / 3</div>
    )}
    {battle?(
     <div className="v7-vitals-status">
      {statusBadges.length>0&&(
       <div className="v7-status-strip" data-status-badges={statusBadges.length} aria-label="构筑状态">
        {statusBadges.map(b=>(
         <span
          key={b.id}
          className="v7-status-badge"
          data-badge-id={b.id}
          data-badge-kind={b.kind}
          style={{'--badge-tone':b.color} as CSSProperties}
          title={b.label}
         >
          <i aria-hidden="true"/>
          <span>{b.label}</span>
          {b.stacks!==undefined&&b.stacks>0?(
           <small>×{b.stacks}</small>
          ):b.remaining!==undefined&&b.remaining>0?(
           <small>{Math.ceil(b.remaining)}s</small>
          ):null}
         </span>
        ))}
       </div>
      )}
      <BuffReadout player={p} action={combatStatus} risk={risk}/>
     </div>
    ):(
     <div className="currency">
      ◇ {num(s.runes)}{' '}
      <span data-combat-status={combatStatus?(risk?'risk':'active'):undefined}>{townLabel}</span>
     </div>
    )}
    {wardHud&&(
     <div className="ward-readout" data-active={!!(wardPool||wardAbsorbed||mirrorTip)}>
      {wardPool&&<span data-ward-pool>霜镜护壳 · 余 {wardPool}</span>}
      <span role="status" aria-atomic="true" data-ward-absorb={wardAbsorbed||undefined} data-mirror-counter={mirror}>
       {mirrorTip||(wardAbsorbed?'霜镜已吸收':'')}
      </span>
     </div>
    )}
    {cue&&(
     <div className="imprint-cue" data-imprint={cue.id}>
      {cue.id==='pursuit'?'追灯印 · 追上一步':'折枝印 · 击中旁敌'}
     </div>
    )}
    {charge&&(
     <div className="charge-readout" data-stage={charge.stage}>
      <strong>{charge.name}</strong>
      <span>{charge.hint}</span>
      <div className="charge-progress" data-prism-meter={charge.prismGate!=null||undefined} aria-hidden="true">
       <i style={{width:charge.fill+'%'}}/>
       {charge.prismGate!=null&&<b data-prism-gate="" style={{left:charge.prismGate+'%'}}/>}
      </div>
     </div>
    )}
   </div>
  </section>
 );
});
