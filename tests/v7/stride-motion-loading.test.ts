import {expect,it,vi} from 'vitest';
import type Phaser from 'phaser';
import manifest from '../../assets/manifest-v2.json';
import {preloadCombatActors,preloadVisuals,releaseRoomPaintings} from '../../src/game/animation/load';

vi.mock('phaser',()=>({default:{WEBGL:2}}));
vi.mock('../../src/game/animation/swordTrimRaster',()=>({swordTrimRasterStatus:()=>null}));

it('loads only the selected gait and court, then returns both to the texture manager on hero and room change',()=>{
  const resident=new Set<string>();
  const add=(key:string)=>resident.add(key);
  const scene={
    game:{renderer:null},
    load:{image:add,spritesheet:add},
    textures:{getTextureKeys:()=>[...resident],exists:(key:string)=>resident.has(key),
      get:()=>({}),remove:(key:string)=>resident.delete(key)},
    cache:{json:{exists:()=>true,get:()=>manifest}},
  } as unknown as Phaser.Scene;
  const focus=()=>[...resident].filter(k=>k.startsWith('actor:steps:')||k.startsWith('bg:v73-court-')).sort();
  preloadVisuals(scene);
  expect(focus()).toEqual([]);
  preloadCombatActors(scene,'swordsman',[],'d_frontier_cross_comb_chief','assassin');
  expect(focus()).toEqual(['actor:steps:assassin','bg:v73-court-comb']);
  // Leaving an arena for the map still keeps this hero's gait ready.
  releaseRoomPaintings(scene);
  expect(focus()).toEqual(['actor:steps:assassin']);
  preloadCombatActors(scene,'mage',[],'d_frontier_cross_keel_chief',undefined,{mode:'dungeon'});
  expect(focus()).toEqual(['actor:steps:mage','bg:v73-court-keel']);
  preloadCombatActors(scene,'mage',[],'d_frontier_cross_masque_chief','elementalist',{mode:'dungeon'});
  expect(focus()).toEqual(['actor:steps:elementalist','bg:v73-court-masque']);
  preloadCombatActors(scene,'swordsman',[],undefined,undefined,{mode:'town'});
  expect(focus()).toEqual([]);
});
