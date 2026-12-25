// Controlled game keys, actual actor/collision observables. A failed native contact is not replaced.
module.exports=async ({p,r,a,record,obs,keys,read})=>{
 const tr=read('shield-browser-plan.json');if(r.fixtureSHA!==tr.fixtureSha256)throw Error('shield recipe does not match these cold save bytes');let point=await p.evaluate(()=>{const c=document.querySelector('#stage canvas'),b=c.getBoundingClientRect();for(const u of [.50,.43,.57,.36,.65])for(const v of [.62,.52,.68,.56]){const x=b.left+b.width*u,y=b.top+b.height*v;if(document.elementFromPoint(x,y)===c)return [x,y];}return null;});if(!point)throw Error('Cannot direct physical right click to native canvas');await p.mouse.move(...point);r.screenPointer=point;const edge=new Map(tr.edges),held=new Set();let code=[],lastEvent='',startBroken=null,endBroken=null,firstStrain=null,shell=false,peak=0,minSt=null,nearCap=null,firstAction=null,startWorld=null,endWorld=null;
 r.guardFrames=[];r.tickJumps=[];let originSec=r.fixtureData.run?.seconds||0;let exactTick=a.contains?.seconds!=null?Math.round((a.contains.seconds-originSec)*60):0;const correction=r.expected==='c66bb898df9403d0310d29aa1fcaecd1857cfb15565d0bd8f5a1f3118df498c5', rel=correction?'probe/guard-native-scene-plan-'+exactTick+'.json':[2,3,4].includes(exactTick)?'probe/guard-at-initial-tick-'+exactTick+'.json':'shield-browser-plan.json';
 if(correction&&!(exactTick>=0&&exactTick<=4))throw Error('Initial play tick not among the preregistered 0–4; do not substitute a different world state.');
 const guide=read(rel),sequence=guide.edges,limit=guide.maxFrames||tr.maxFrames;
 if(correction&&(guide.sceneSeed!==3111278296||guide.fixtureSha256!==r.fixtureSHA||guide.initialNeutralPhysicsTicks!==exactTick))throw Error('Room seed, cold save SHA or initial physics offset differs from the preregistered physical trace.');
 r.scheduler={profile:rel,startRoomsSeconds:originSec,firstInspectableSeconds:a.contains?.seconds,firstInspectableTick:exactTick,physicalEdgesRelativeToFirstInput:true,note:'Campaign.updateMetrics counts real physics steps including hitstop. Select the prerecorded physical tape only on the exact observed initial offset; no HP, RNG, thresholds, or virtual game state changes.'};
 r.recipe={fixture:tr.fixture,protocol:guide.protocol||tr.protocol,sceneSeed:guide.sceneSeed||null,witness:guide.originTrace||tr.originTrace,edges:sequence,notes:guide.method||guide.notes||null};await record(p,r,'ready',a);
 for(let f=Math.max(0,exactTick);f<limit;){
  if(!a.ready||!a.p?.alive)break;const planned=sequence.filter(([t])=>t<=f-exactTick).at(-1);code=planned?planned[1]:[];await keys(p,held,code);
  let next=f;for(let wait=0;wait<18&&next===f;wait++){await p.clock.runFor(wait===0?10:2);a=await p.evaluate(obs);if(!a.ready||!a.p?.alive)break;next=Math.round((a.contains.seconds-originSec)*60);}
  if(!a.p)break;if(next!==f+1)r.tickJumps.push({from:f,to:next});const eventFrame=f;f=next>f?next:f+1;if(!a.ready&&!a.p?.alive)break;const me=a.p,s=me.st||{},num=k=>Number(k)||0,w=num(s.ward),ratio=w/me.max,br=num(s.guardBroken),strain=num(s.guardChain),ev=a.log.filter(e=>e[2]==='shield-fatigue'||e[2]==='guard-break'),event=ev.at(-1);
  peak=Math.max(peak,ratio);minSt=minSt===null?me.stamina:Math.min(minSt,me.stamina);if(ratio>.345)nearCap??=f;
  const row={f:eventFrame,seenAfterPhysicsTick:f,world:a.world,hp:me.hp,max:me.max,ward:w,ratio,wardTime:num(s.wardTime),stamina:me.stamina,guard:br,chain:strain,pose:me.pose,action:me.act?.id??null,events:ev};
  if(f%9===0||br>0||event&&JSON.stringify(event)!==lastEvent)r.guardFrames.push(row);
  if(event)lastEvent=JSON.stringify(event);
  if(!shell&&w>0){await record(p,r,'live-shell',a);shell=true;}
  if(firstStrain===null&&strain>0){await record(p,r,'real-heavy-strain',a);firstStrain=row;}
  if(startBroken===null&&br>0){startBroken=f;startWorld=a.world;await record(p,r,'stamina-empty',a);}
  if(startBroken!==null&&endBroken===null&&f>startBroken&&br===0){endBroken=f;endWorld=a.world;await record(p,r,'recovery',a);}
  if(endBroken!==null&&f>=endBroken&&firstAction===null&&me.act?.id)firstAction={f,move:me.act.id};
  if(endBroken!=null&&f>endBroken+45)break;
 }
 await keys(p,held,[]);if(!shell&&r.variant==='candidate')r.fail.push('No authentic protective shell in selected cold replay');
 if(r.variant==='candidate'&&peak>.350001)r.fail.push('35% maximum exceeded');if(r.variant==='candidate'&&(startBroken===null||endBroken===null))r.fail.push('No complete natural guard break interval observed; do not claim it visually.');r.guardResult={maxShellFraction:peak,minimumStamina:minSt,firstNearCapFrame:nearCap,firstStrain,startBroken,endBroken,renderedTerminal:{world:a.world,health:a.p?.hp,ability:a.p?.act?.id,pose:a.p?.pose,guard:a.p?.st?.guardBroken||0},worldElapsed:startWorld!==null&&endWorld!==null?endWorld-startWorld:null,firstActionAfter:firstAction,wallFrames:startBroken!==null&&endBroken!==null?endBroken-startBroken:null,caveat:'Fraction measured, lower-grade shells need not reach 35%. Display tick/event counters differ during real hit-stop.'};if(r.variant==='baseline')await record(p,r,'same-tape-end',a);
};
