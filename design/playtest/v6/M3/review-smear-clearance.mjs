// Independent M2/M3 integration check on emitted heavy-blade paint geometry; not a screenshot.
// Node 24: node design/playtest/v6/M3/review-smear-clearance.mjs
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {WeaponSmear} from '../../../../src/game/vfx/weaponSmear.ts';
import {WeaponReadoutClearance} from '../../../../src/game/vfx/weaponReadoutClearance.ts';

const intent={id:'sword_heavy',phase:'startup',weaponSmear:'heavy',elapsed:0};
function review(dir,quiet){
  const smear=new WeaponSmear(),clearance=new WeaponReadoutClearance();
  const player={profession:'swordsman',action:{...intent,dir}};
  const bands=[];
  const pen={fillStyle(){return this;},fillTriangle(...xy){bands.push(xy);return this;},lineStyle(){return this;},lineBetween(){return this;}};
  const rig=(x,y)=>({inkSockets:{tip:{x:dir*x,y},hand:{x:0,y:0}}});
  smear.draw(pen,player,rig(80,0),quiet,clearance);
  player.action={...player.action,elapsed:1/60,phase:'active'};
  smear.draw(pen,player,rig(0,80),quiet,clearance);
  // Point-in-emitted-triangle oracle, not the production box/triangle collision implementation.
  const inside=(x,y,triangle)=>{
    const sides=[0,2,4].map(i=>{const j=(i+2)%6;return(x-triangle[j])*(triangle[i+1]-triangle[j+1])-(triangle[i]-triangle[j])*(y-triangle[j+1]);});
    return sides.every(s=>s>1e-7)||sides.every(s=>s< -1e-7);
  };
  let sampled=0,missed=0;
  for(let y=-3;y<=85;y+=3)for(let x=-83;x<=83;x+=3){
    if(!bands.some(face=>inside(x,y,face)))continue;
    sampled++;if(!clearance.crosses(x,y+4,2,8))missed++;
  }
  const row={dir,quiet,emittedTriangles:bands.length,sampled,missed,
    innerLabelBlocked:clearance.crosses(dir*10,73,6,18),centreSpaceOpen:!clearance.crosses(dir*8,9,2,6),
    farSideOpen:!clearance.crosses(-dir*42,55,3,8)};
  assert(sampled>250&&missed===0&&row.innerLabelBlocked&&row.centreSpaceOpen&&row.farSideOpen);
  return row;
}
const checks=[1,-1].flatMap(d=>[false,true].map(q=>review(d,q)));
const result={method:'Presentation geometry only. Controlled 80px radius, 90-degree/one-frame swing; test reads actual ink triangles separately from the product clearance mask. Counts cover positions, not unique game frames.',
  sampled:checks.reduce((n,c)=>n+c.sampled,0),checks};
writeFileSync(new URL('independent-smear-clearance.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result));
