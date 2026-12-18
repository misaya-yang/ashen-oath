/** Offline WebP encodes for the character picker. Normal builds use the checked-in files. */
import {execFileSync} from 'node:child_process';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mkdirSync,readFileSync} from 'node:fs';

const baseSkills=new Set([
  'clear_edge','ninefold_sky','glass_orbit','storm_step','sword_altar','sun_needle','needle_rain',
  'silent_wheel','iron_vow','furnace_bloom','arc_gate','glacier_fan',
  'ashen_step','cinder_bolt','cinder_slash','ember_hook','falling_sun','hearth_pillar','ice_mirror',
  'ice_spire','kiln_fan','oath_wake','reed_wave','returning_wave','rime_bolt','rime_step','root_shatter',
  'sky_break','spark_chain','swallow_blades','winter_well',
]);
export function musterCopy({key,path}){
  if(key.startsWith('vault:bust:'))return {path:'assets/muster/face-'+key.split(':')[2]+'.webp',width:136,height:136};
  if(key.startsWith('overhaul:cutin:'))return {path:'assets/muster/'+path.split('/').pop(),width:352,height:176};
  if(key.startsWith('vault:skill:')||(key.startsWith('skill:')&&baseSkills.has(key.slice(6))))
    return {path:'assets/muster/art-'+path.split('/').pop(),width:64,height:64};
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
  const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
  const inventory=JSON.parse(readFileSync(resolve(root,'assets/manifest-v2.json'),'utf8'));
  mkdirSync(resolve(root,'assets/muster'),{recursive:true});
  for(const item of inventory.files){
    const target=musterCopy(item);
    if(target)execFileSync('cwebp',['-quiet','-m','5','-q',target.width===352?'68':'80',
      '-resize',String(target.width),String(target.height),resolve(root,item.path),'-o',resolve(root,target.path)]);
  }
}
