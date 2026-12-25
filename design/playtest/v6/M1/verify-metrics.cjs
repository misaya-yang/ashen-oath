// Offline verification of the DOM measurements stored with the captures. No game
// or browser changes: reconstruct the union, never just trust the reported percent.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=__dirname,read=n=>JSON.parse(fs.readFileSync(path.join(root,n),'utf8'));
function union(rectangles){
 const xs=[...new Set(rectangles.flatMap(({x,w})=>[x,x+w]))].sort((a,b)=>a-b);
 let area=0;
 for(let i=1;i<xs.length;i++){
  const spans=rectangles.filter(b=>b.x<xs[i]&&b.x+b.w>xs[i-1]).map(b=>[b.y,b.y+b.h]).sort((a,b)=>a[0]-b[0]);let hi=-Infinity;
  for(const [a,b] of spans){area+=(xs[i]-xs[i-1])*Math.max(0,b-Math.max(a,hi));hi=Math.max(hi,b);}
 }
 return area;
}
const summaries={};
for(const phase of ['before','after']){
 const all=read(phase+'-measurements.json');assert.equal(all.length,4);
 for(const run of all){
  assert.equal(run.errors.length+run.outbound.length+run.failed.length,0);
  assert.equal(run.active.player.action,'guardian_normal_1');
  const key=phase+'/'+run.tag+'/'+run.route;summaries[key]={};
  for(const [frame,m] of Object.entries({idle:run.initial,input:run.active})){
   const [w,h]=m.screen,a=m.clippedArena,area=union(m.boxes.map(b=>b.box));
   const pct=100*(a.w*a.h-area)/(w*h);
   assert.ok(Math.abs(pct-m.effectiveViewportAreaPercent)<0.025,'HUD union changed '+key+': '+pct);
   assert.ok(Math.abs(100*a.h/h-m.arenaHeightPercent)<.02,'clipped canvas calculation');
   if(phase==='after') {
    if(run.tag==='desktop')assert.ok(pct>=82,key);
    else {assert.ok(a.h/h>=.45,key);assert.equal(m.core.length,11);}
    assert.ok(m.footInPlayableAperture,key);
   }
   assert.ok(fs.statSync(path.join(root,phase+'-'+run.tag+'-'+run.route+'-'+frame+'.jpg')).size>4096);
   summaries[key][frame]=+pct.toFixed(2);
  }
 }
}
const l=read('legacy-ui/result.json'),t=read('multitouch.json');
assert.equal(l.status,'pass');assert.ok(l.import.oldSourceUnchanged&&l.rehearsal.allSaveKeysByteIdentical);
assert.ok(t.attackUnderSecondFinger.includes('guardian_normal_1'));assert.equal(t.afterTouchCancel,t.settledX);
console.log(JSON.stringify(summaries,null,2));console.log('PASS: idle+input frames for eight paired runs, 0 errors or outgoing requests, one old-save import and true multitouch');
