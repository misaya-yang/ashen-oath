import {describe,expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {skillLaneHint,skillReadout,touchLaneSummary} from '../../src/ui/skillReadout';

const ember=content.skills.cinder_slash, bolt=content.skills.cinder_bolt, rise=content.skills.sky_break;
const vitals=(stamina:number,mana:number,cooldowns:Record<string,number>={})=>({stamina,mana,cooldowns});

describe('hotbar distinguishes cooldown, resources and grounded confirm',()=>{
 it('never announces zero before actual availability and includes bounded numerical noise',()=>{
  for(let i=1;i<60;i++)expect(skillReadout(bolt,vitals(100,100,{[bolt.id]:i/60}))?.label).not.toBe('0.0');
  expect(skillReadout(bolt,vitals(100,100,{[bolt.id]:.10000000000000003}))?.label).toBe('0.1');
  expect(skillReadout(bolt,vitals(100,100,{[bolt.id]:.00000000000000003}))?.label).toBe('0.1');
  expect(skillReadout(bolt,vitals(100,100,{[bolt.id]:0}))).toBeNull();
 });
 it('uses the real resource and reserves the discount for the confirm-only band',()=>{
  const cost=ember.stamina??15;
  expect(skillReadout(ember,vitals(cost-3.01,100))?.state).toBe('resource');
  expect(skillReadout(ember,vitals(cost-3,100))?.state).toBe('confirm');
  expect(skillReadout(ember,vitals(cost-.01,100))?.description).toContain('地面轻击命中');
  expect(skillReadout(ember,vitals(cost,0))).toBeNull();
  expect(skillReadout(rise,vitals((rise.stamina??15)-.01,100))?.state).toBe('resource');
  expect(skillReadout(bolt,vitals(100,(bolt.mana??12)-.01))?.description).toBe('星辉不足');
  expect(skillReadout(bolt,vitals(0,bolt.mana??12))).toBeNull();
  expect(skillReadout(bolt,vitals(0,0,{[bolt.id]:.0167}))?.state).toBe('cooldown');
 });
});

describe('技能提示不把纵深走位误写成已移除的变招（v3 FR4.2）',()=>{
 it.each(['reed_wave','cinder_bolt','sky_break','ashen_step','swallow_blades','moon_thrust','cinder_slash'])(
  '%s 不生成旧的上下组合技徽章或触摸横幅',id=>{
   for(const touch of [true,false])expect(skillLaneHint(content.skills[id],'P',touch)).toBeNull();
   expect(touchLaneSummary([null,skillLaneHint(content.skills[id],'U',true)])).toBeNull();
  });
 it('真实可用的叩星电横向截弓提示随装配/输入方式改变，不显示键盘名在触屏',()=>{
   const spark=content.skills.spark_chain,keyboard=skillLaneHint(spark,'P',false),remap=skillLaneHint(spark,'U',false),touch=skillLaneHint(spark,'P',true);
   expect(keyboard).toMatchObject({axis:'toward',mark:'↔',description:'朝弓手按 A 或 D，再按 P：站在拉弓预警线上时优先尝试截弓'});
   expect(remap?.description).toContain('再按 U：');
   expect(touch?.description).toBe('朝弓手的 ← 或 →，再点本技能：站在拉弓预警线上时优先尝试截弓');
   expect(touchLaneSummary([null,touch,null])).toBe('朝弓手的 ← 或 →，再点本技能');
   expect(skillReadout(bolt,vitals(100,100,{[bolt.id]:3.13}))).toMatchObject({state:'cooldown',label:'3.2'});
 });
});
