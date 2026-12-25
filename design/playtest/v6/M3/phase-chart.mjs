// Draw only the recorded evidence; this is a laboratory chart, not a game image.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const h=path.dirname(fileURLToPath(import.meta.url)),read=f=>JSON.parse(fs.readFileSync(path.join(h,f),'utf8'));
const curr=read('candidate-native-wall.json'),wip=read('intermediate/before-classic-branch-fix-native-wall.json');
const order=['rootwarden','bellsaint','tidalwidow','frostking','sunbeast','ringless','frontier_night07','frontier_night17','frontier_night27','frontier_night37','frontier_night47','frontier_night57'];
const xml=x=>String(x).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[m]));
const text=(x,y,t,cl='label')=>'<text x="'+x+'" y="'+y+'" class="'+cl+'">'+xml(t)+'</text>';
let svg='<svg xmlns="http://www.w3.org/2000/svg" width="960" height="522" viewBox="0 0 960 522" role="img" aria-labelledby="t d"><title id="t">十二条真实战斗换相的实测时间</title><desc id="d">每一行是同一份离线真实游戏存档的旧候选和修复后结果。横轴是 MacBook Air 上真实的 CPU 单调时间，不是图形帧。虚线代表 1500 毫秒。</desc><style>.title{font:700 20px system-ui,sans-serif;fill:#edf1ef}.label{font:13px system-ui,sans-serif;fill:#e5e8ea}.note{font:12px system-ui,sans-serif;fill:#c5cfd3}.num{font:12px ui-monospace,monospace;fill:#e5e8ea}.axis{font:12px system-ui,sans-serif;fill:#afbdc7}</style><rect width="960" height="522" fill="#151d26"/>';
svg+=text(22,32,'12 个首领 · 从第一帧导演状态到状态解除（Air 原生 CPU 数据）','title')+text(22,57,'同样的已挣得冷档、同样的物理按键。颜色表示生产演出阶段；每端最多存在约一个定时器采样间隙。','note');
const x0=322,k=.31,y0=105,hrow=27.5;
svg+=text(23,88,'已冷读的首领','note')+text(192,88,'首轮集成','note')+text(x0,88,'修复后 / 真实毫秒','note')+text(836,88,'观测时长','note');
const colors={draw:'#8eb0d9',break:'#d2a052',return:'#85baa8'};
for(let i=0;i<order.length;i++){
 const id=order[i],o=wip.results.find(r=>r.id===id),a=curr.results.find(r=>r.id===id),y=y0+hrow*i;
 svg+=text(23,y+11,id,'num')+text(192,y+11,o.first?'有演出':'漏播','label');
 if(!a?.first||!a?.cleared)continue;
 for(let z=0;z<a.stages.length;z++){let s=a.stages[z],st=s.at-a.first.wall,en=(a.stages[z+1]?.at??a.cleared.wall)-a.first.wall;svg+='<rect x="'+(x0+st*k).toFixed(2)+'" y="'+y+'" width="'+((en-st)*k).toFixed(2)+'" height="12" fill="'+colors[s.stage]+'"/>';}
 svg+=text(836,y+11,a.elapsedMs.toFixed(1)+' ms','num');
}
const bot=y0+hrow*12-9;
for(const ms of [0,350,750,1100,1500]){const x=x0+ms*k;svg+='<path d="M'+x+' '+(y0-6)+'V'+bot+'" stroke="#d4e0e8" stroke-opacity=".32" stroke-dasharray="2 4"/>';svg+=text(x-12,bot+20,ms,'axis');}
svg+=text(24,480,'蓝：准备 / 抽离     金：换相 / 破印     绿：还镜。   1500 ms 是目标标记，而非从配置推算的实测值。','note')+text(24,503,'数据：candidate-native-wall.json。此图不提供实际 GPU 颜色、画面上的字、音轨或显示器帧率。','note')+'</svg>';
fs.writeFileSync(path.join(h,'phase-clock.svg'),svg+'\n');console.log('12 real state traces plotted; no screen pixels used.');
