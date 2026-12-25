// Compare observed live Phaser sprite scale and real pixels, never a value imported from motion code.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
const H=path.dirname(fileURLToPath(import.meta.url)),load=x=>JSON.parse(fs.readFileSync(path.join(H,x))),sh=b=>createHash('sha256').update(b).digest('hex');
const m=['baseline','candidate'].map(k=>load(k+'-frames-dive.json'));const rows=[];
for(const marker of ['jump-first','jump-plus-2','heavy-landing','heavy-landing-plus-2','heavy-landing-plus-5']){
 const a=m[1].frames.find(z=>z.label===marker),b=m[0].frames.find(z=>z.label===marker);
 for(const v of [a,b])if(sh(fs.readFileSync(path.join(H,v.file)))!==v.sha256)throw Error('Broken real PNG: '+v.file);
 const p=a.sample.player,q=b.sample.player;if(p.shape.texture!==q.shape.texture||p.shape.frame!==q.shape.frame)throw Error('Different source art');
 rows.push({marker,baseline:b.file,candidate:a.file,baselineTime:b.sample.time,candidateTime:a.sample.time,playerFeetBefore:q.feet,playerFeetAfter:p.feet,originalCel:p.shape.texture+'/'+p.shape.frame,before:q.shape.scale,after:p.shape.scale,observedMultipliers:p.shape.scale.map((v,i)=>v/q.shape.scale[i]),cameraBefore:[b.sample.left,b.sample.top,b.sample.zoom],cameraAfter:[a.sample.left,a.sample.top,a.sample.zoom]});
}
fs.writeFileSync(path.join(H,'spring-browser.json'),JSON.stringify({evidence:'Real unaltered Chromium rendered production frames & diagnostic live sprite readbacks, same artwork/cel. Compare entry of the physical move, not all absolute game times. The 0.88×1.14 launch also registered absolute game time, aperture and player coordinates exactly. Landing is measured at first observed ground contact in each version, which differed by one sim tick. This is not a physical GPU frame-rate test.',rows},null,2)+'\n');
