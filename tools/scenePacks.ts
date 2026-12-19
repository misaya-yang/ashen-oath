import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import type {Plugin} from 'vite';

// Group only files that are used together. Preserve each exact encoded
// image and every canonical URL for development and download recovery.
function group(key:string){
 if(/^actor:(mage|melee|ranged|charger|shield|toll_sawyer|rootwarden|v3_hero_sword):/.test(key))return key.split(':')[1];
 if(/^npc:(keeper|mentor|merchant|smith|wanderer)$/.test(key)||key==='floor:sanctuary')return 'sanctuary';
 if(key==='npc:ivra'||key==='prop:vault-notice-board')return 'town';
 if(key.startsWith('actor:discipline:'))return 'job-'+key.split(':')[2];
 if(/^role-ink:(guardian|assassin|priest|paladin|elementalist)$/.test(key))return 'job-'+key.split(':')[1];
 if(/^prop:(root|column|grave|fence|waterside|banner|grace)$/.test(key))return 'surface';
 if(/^prop:vault-(portal-open|votive)$/.test(key))return 'doors';
 if(/^prop:(survey-arch|vault-(chest|chest-open|portal-locked|relic))$/.test(key))return 'loot';
 if(/^vault:(guardian-empty|guardian-empty-movement|guardian-shell|flying-shield)$/.test(key))return 'job-guardian';
 if(/^vault:(actors|movement)$/.test(key))return 'movement';
 if(/^vault:(omens|apparitions|invocations)$/.test(key))return 'omens';
 if(/^vault:(brush|cast-and-quake|projectiles)$/.test(key))return 'contact';
 if(key==='spell:ink'||key==='vault:crescendo')return 'magic';
}

export function scenePacks():Plugin{
 const bundles=new Map<string,Buffer>();
 return {name:'scene-packs',apply:'build',
  config(){
   const index:Record<string,[string,number,number,number,string]>={};
   const groups=new Map<string,Array<{path:string;bytes:Buffer;hash:string}>>();
   const {files}=JSON.parse(readFileSync('assets/manifest-v2.json','utf8'));
   const hashes=new Map<string,string>(files.map((f:{path:string;sha256:string})=>[f.path,f.sha256]));
   for(const file of files){
    const name=group(file.key);
    if(!name||file.consumer!=='phaser')continue;
    const path=file.delivery??file.path;
    if(!/\.(webp|png)$/.test(path))continue;
    if(!groups.has(name))groups.set(name,[]);
    groups.get(name)!.push({path,bytes:readFileSync(path),hash:hashes.get(path)!});
   }
   for(const [name,group] of groups){
    if(group.length<2)continue;
    const bytes=Buffer.concat(group.map(i=>i.bytes));
    const file='app/'+name+'-'+createHash('sha256').update(bytes).digest('hex').slice(0,16)+'.bin';
    bundles.set(file,bytes);
    let offset=0;
    for(const item of group){
     index[item.path]=[file,offset,item.bytes.length,bytes.length,item.hash];
     offset+=item.bytes.length;
    }
   }
   return {define:{'import.meta.env.ASHEN_SHEETS':JSON.stringify(index)}};
  },
  transformIndexHtml(_html,ctx){
   if(!ctx.filename.endsWith('/index.html'))return;
   const warm=Object.values(ctx.bundle??{}).find(a=>a.type==='chunk'&&a.name==='warm');
   if(warm)return [{tag:'script',attrs:{type:'module',async:true,src:'./'+warm.fileName},injectTo:'head'}];
  },
  generateBundle(){for(const [fileName,source] of bundles)this.emitFile({type:'asset',fileName,source});}
 };
}
