/** Optional offline encoder. The checked-in copies need no codec at build/run time.
 * Use libwebp cwebp 1.6.0, then node tools/check-assets.mjs --write. */
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export function deliveryFor({key,path,sha256}){
  const actor=/^actor:(hero_sword_atlas|v3_hero_sword|v3_rootwarden|mage|melee|charger|shield|ranged|rootwarden|toll_sawyer):/.test(key);
  const effect=/^(spell:ink|vault:(apparitions|confluence|crescendo|invocations|omens))$/.test(key);
  const scenery=path.startsWith('assets/prop-')&&path.endsWith('.png');
  const resident=key.startsWith('npc:')&&path.startsWith('assets/npcbody-')&&path.endsWith('.png');
  const atlas=key==='vault:actors'||key==='vault:movement';
  if(!actor&&!effect&&!scenery&&!resident&&!atlas)return;
  const slash=path.lastIndexOf('/');
  const name=path.slice(slash+1).replace(/\.[^.]+$/,'');
  return {
    path:path.slice(0,slash+1)+'stream/'+name+'-'+sha256.slice(0,12)+'.webp',
    quality:resident?88:effect?70:76,alpha:effect?55:scenery||resident?100:68,
  };
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
  const inventory=JSON.parse(readFileSync(resolve(root,'assets/manifest-v2.json'),'utf8'));
  let before=0,after=0,count=0;
  for(const entry of inventory.files){
    const input=resolve(root,entry.path);
    const target=deliveryFor({...entry,sha256:createHash('sha256').update(readFileSync(input)).digest('hex')});
    if(!target)continue;
    const output=resolve(root,target.path);
    mkdirSync(dirname(output),{recursive:true});
    execFileSync('cwebp',['-quiet','-m','5','-sharp_yuv','-q',String(target.quality),'-alpha_q',String(target.alpha),input,'-o',output]);
    before+=readFileSync(input).length;after+=readFileSync(output).length;count++;
  }
  console.log({count,before,after});
}
