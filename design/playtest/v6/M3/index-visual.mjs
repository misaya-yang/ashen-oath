// Index only browser-originated raw screens. Do not mix visual or offline clock evidence.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
const H=path.dirname(fileURLToPath(import.meta.url)),sh=b=>createHash('sha256').update(b).digest('hex'),load=f=>JSON.parse(fs.readFileSync(path.join(H,f)));
const pins={baseline:'5bf4933e287c9664d4836dac694c2c4cb81bda46c008925171e6e5cf308ef09f',candidate:'7bf3cfedf8c1d4dadc1b37c7ac50aa510d6585a43ee68731b3a32ca220a52cc3'},cs=['motion','blade','dive','frostking','marshal4'],all=[],w=[];
for(const [which,pin] of Object.entries(pins)){
 for(const name of cs){const file=which+'-frames-'+name+'.json',m=load(file);if(m.served.sha256!==pin||m.errors.length||m.external.length||m.shader.length||m.failedHttp.length)throw Error('Invalid run: '+file);
 const original=m.frames.map(f=>{const b=fs.readFileSync(path.join(H,f.file));if(sh(b)!==f.sha256||b.readUInt32BE(16)!==1280||b.readUInt32BE(20)!==720)throw Error('PNG missing or mismatched: '+f.file);return {file:f.file,bytes:b.length,sha256:f.sha256,label:f.label,t:f.sample.time,elapsed:f.sample.transition?.elapsed??null,zoom:f.sample.zoom};});
 all.push({leg:which,name,measurements:file,source:pin,realPNG:original.length,submittedControls:m.keyEdges.length,renderer:m.renderer,fixture:m.fixture,fixtureSHA:m.earnedSHA,frames:original});}
 for(const name of cs.slice(-2)){const f=which+'-wall-'+name+'.json',q=load(f);w.push({run:f,source:q.served.sha256,expected:pin,rafObservations:q.wallTrace?.length??0,reached:q.reachedSecondPhase,reason:q.errors});}
}
fs.writeFileSync(path.join(H,'browser-proof.json'),JSON.stringify({evidence:'Controlled performance clock affects only still-frame sampling; SwiftShader WebGL raster embedded in the complete, original 1280×720 viewport. Natural rAF experiment records failures, never supplies substitutes for frames, never use these frames to claim real-device FPS. No personal browser profile.',totals:Object.fromEntries(Object.keys(pins).map(x=>[x,all.filter(c=>c.leg===x).reduce((a,c)=>a+c.realPNG,0)])),firstCandidate:all,nativeWallFirstAttempt:w},null,2)+'\n');
