import {describe,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {restoreCampaign} from '../../src/save/migrate';
import {levelOf,volumePercent} from '../../src/shared/audioMix';
import {vaultStorage} from '../../src/save/storage';

describe('travel desk audio preferences',()=>{
 it('preserves the original mix for old saves and rejects nonnumeric or nonfinite imported levels',()=>{
  const before=Campaign.create('mage','standard',null).state;
  const old=restoreCampaign(JSON.parse(JSON.stringify(before)),null)!;
  expect(old.settings).toEqual(before.settings);
  expect(levelOf(old.settings,'musicVolume')).toBe(1);
  expect(levelOf(old.settings,'effectsVolume')).toBe(1);
  expect(volumePercent(undefined)).toBe(100);
  expect(volumePercent(NaN)).toBe(100);
  const edited=restoreCampaign({...before,settings:{...before.settings,effectsVolume:'15',musicVolume:Infinity}},null)!;
  expect(edited.settings).toEqual(before.settings);
  const clipped=restoreCampaign({...before,settings:{...before.settings,effectsVolume:-3,musicVolume:143}},null)!;
  expect(clipped.settings.effectsVolume).toBe(0);
  expect(clipped.settings.musicVolume).toBe(100);
 });
 it('keeps two independent saved buses and lets the master mute preserve both levels',()=>{
  const saves=new Map<string,string>();
  const storage={getItem:(key:string)=>saves.get(key)??null,setItem:(key:string,value:string)=>{saves.set(key,value);}};
  const main=Campaign.create('mage','standard',storage);
  const vault=Campaign.create('swordsman','standard',vaultStorage(storage));
  main.setSettings({musicVolume:0,effectsVolume:57,muted:true});
  vault.setSettings({musicVolume:25,effectsVolume:0,muted:false});
  const loaded=Campaign.load(storage)!;
  expect(loaded.state.settings).toMatchObject({musicVolume:0,effectsVolume:57,muted:true});
  loaded.setSettings({muted:false});
  expect(levelOf(loaded.state.settings,'musicVolume')).toBe(0);
  expect(levelOf(loaded.state.settings,'effectsVolume')).toBeCloseTo(.57*.57);
  expect(Campaign.load(vaultStorage(storage))!.state.settings).toMatchObject({musicVolume:25,effectsVolume:0,muted:false});
 });
});
