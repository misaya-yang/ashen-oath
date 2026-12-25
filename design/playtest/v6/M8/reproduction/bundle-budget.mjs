// Cold title budget. An entry-only number is not a first screen: include
// every mandatory child module plus the real first roster, even when lazy.
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';import {createHash} from 'node:crypto';import {init,parse} from 'es-module-lexer';
await init;
const home=path.resolve(import.meta.dirname,'..'),root=path.resolve(home,'../../../..');
const hash=b=>createHash('sha256').update(b).digest('hex'),gz=b=>zlib.gzipSync(b,{level:9}).length;
function measure(label,dir){
 const html=fs.readFileSync(path.join(dir,'index.html'),'utf8'),manifestFile=path.join(dir,'.vite/manifest.json'),m=fs.existsSync(manifestFile)?JSON.parse(fs.readFileSync(manifestFile)):null;
 const paths=Array.from(html.matchAll(/(?:src|href)="(?:\.\/|\/)?(app\/[^"]+\.js)"/g),match=>match[1]);
 const dep=rel=>{const t=fs.readFileSync(path.join(dir,rel),'utf8');return parse(t)[0].filter(i=>i.d===-1&&i.n&&i.n.startsWith('.')).map(i=>path.posix.normalize(path.posix.join(path.posix.dirname(rel),i.n)));};
 const sources=n=>{const done=new Set();function visit(i){if(done.has(i))return;done.add(i);for(const j of dep(i))visit(j);}for(const i of n)visit(i);return Array.from(done);};
 const records=i=>{const b=fs.readFileSync(path.join(dir,i));return {name:i,raw:b.length,gzip9:gz(b),sha256:hash(b)};};
 const firstScreen=sources(m?[...paths,m['src/ui/Title.tsx'].file]:paths).sort().map(records),entry=records(paths.find(p=>/\/game-[\w-]+\.js$/.test(p)));
 const forbidden=firstScreen.filter(a=>/\/(?:phaser-|load-|combat-core-|town-map-|town-panels-|night-warbook-|lore-codex-|expedition-results-|impactBank-)/.test(a.name));
 if(m&&forbidden.length)throw Error('An engine, map or panel leaked to the title: '+forbidden.map(x=>x.name));
 const groups=!m?{}:Object.fromEntries(['src/ui/Title.tsx','src/ui/JourneyPaths.tsx','src/game/PhaserHost.tsx','src/ui/WorldMap.tsx','src/ui/Panels.tsx','src/ui/NightBoard.tsx','src/ui/Lore.tsx','src/ui/Results.tsx','src/game/audio/impactBank.ts'].map(id=>{if(!m[id]?.file)throw Error('Missing '+id);return [id,records(m[id].file)];}));
 return {label,entry,firstScreen,staticRaw:firstScreen.reduce((n,x)=>n+x.raw,0),staticGzip9:firstScreen.reduce((n,x)=>n+x.gzip9,0),groups};
}
const args=process.argv.slice(2),file=args[0];if(args.length!==5)throw Error('node bundle-budget.mjs OUTPUT m12-before/BUILD m12-shipped/BUILD m7/BUILD m8/BUILD');
const rows=['M12 pre-development 7c6b054','M12 shipped 9c0f1c4','M7 e0af548','M8 candidate'].map((s,i)=>measure(s,path.resolve(args[i+1]))),target=rows.at(-1),delta=rows.slice(0,-1).map(x=>({against:x.label,entryPercentLess:100*(1-target.entry.gzip9/x.entry.gzip9),mandatoryGzipPercentLess:100*(1-target.staticGzip9/x.staticGzip9)}));
if(rows[0].entry.name!=='app/game-FnLFwOus.js'||rows[1].entry.name!=='app/game-Bz8w1Mba.js'||rows[2].entry.name!=='app/game-CjYM1z6G.js'||delta.some(x=>x.mandatoryGzipPercentLess<25))throw Error('Did not reproduce historical bundle or missed first screen target');
const data={method:'Exact production bytes of actual module graph parsed by es-module-lexer; gzip level 9 per URL, not re-compressed together. M8 includes dynamically loaded, always-visible first roster. Excludes fonts, images, idle prefetch and browser request policies; see real network separately.',tools:{node:process.version,lock:hash(fs.readFileSync(path.join(root,'package-lock.json')))},rows,delta};fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');console.log(JSON.stringify(rows.map(r=>[r.label,r.entry.gzip9,r.staticGzip9])));console.log(JSON.stringify(delta));
