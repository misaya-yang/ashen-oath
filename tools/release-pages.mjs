// Produce a tested, attributable static tree. Publishing remains a separate action.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, realpathSync, writeFileSync} from 'node:fs';
import {basename, dirname, isAbsolute, join, relative, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=realpathSync(fileURLToPath(new URL('..',import.meta.url)));
process.chdir(root);
const args=process.argv.slice(2);
if(!isAbsolute(args[0]??'')||args.length!==1&&!(args.length===3&&args[1]==='--shell'))
 throw Error('npm run release:pages -- /absolute/NEW/site [--shell /path/to/chrome-headless-shell]');
const output=join(realpathSync(dirname(args[0])),basename(args[0]));
const rel=relative(root,output);
if(!rel.startsWith('..'+sep)&&!isAbsolute(rel))throw Error('Choose an output outside the checkout');
const frames=output+'-frames';
if(existsSync(output)||existsSync(frames))throw Error('Choose a new site and evidence directory');
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const head=git('rev-parse','HEAD');
function requireSameTree(){
 if(head!==git('rev-parse','HEAD')||git('status','--porcelain=v1','--untracked-files=all'))
  throw Error('Release sources changed or are uncommitted. Inspect git status, then verify the intended commit.');
}
function run(bin,...args){execFileSync(bin,args,{stdio:'inherit'});}
requireSameTree();
run(process.execPath,process.env.npm_execpath,'run','verify');
requireSameTree();
run(process.execPath,'tools/stage-pages.mjs',output);
run(process.env.PYTHON??(process.platform==='win32'?'python':'python3'),'tools/play-v7.py',output,frames,...args.slice(1));
requireSameTree();
const sha=name=>createHash('sha256').update(readFileSync(join(output,name))).digest('hex');
const receipt={commit:head,entry:sha('index.html'),manifest:sha('assets/manifest-v2.json')};
writeFileSync(join(output,'release.json'),JSON.stringify(receipt)+'\n',{flag:'wx'});
console.log('Candidate ready for visual review',receipt,frames);
