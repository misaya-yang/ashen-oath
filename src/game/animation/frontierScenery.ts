import type {CrossingSlug} from '../../data/crossings';

/** One distant painting per room. Only the middle silhouette and its reflected
 * light move together. The paving and the near fringe remain world anchored. */
const sets={
  wick:    ['bg:survey-rootcourt','#ffce79',-14,12],
  kilns:   ['bg:ashwood','#ff853e',-37,24,'prop:charcoal-kiln'],
  rope:    ['vault:belfry','#ffdea3',23,28],
  choir:   ['bg:bellcrypt','#c4ddff',-10,-4,'vault:reliquary'],
  raft:    ['vault:moonchannel','#a2ffc5',-5,9],
  locks:   ['bg:drowned','#90eaff',88,-17,'prop:wheel'],
  beacon:  ['bg:frostpeak','#ecfaff',45,68,'prop:grace','prop:column'],
  tusk:    ['bg:survey-bonepass','#a6edff',12,-21],
  ladle:   ['bg:sunforge','#ffae53',-56,23],
  piston:  ['vault:ramfoundry','#ff763a',-29,-12,'vault:reliquary'],
  veil:    ['bg:throne','#f4e1ff',24,-42],
  eclipse: ['vault:apse','#ff9c60',-19,3],
  after_wick:   ['bg:herl-rootcourt','#ffad63',-28,17,'prop:charcoal-camp'],
  after_rope:   ['vault:belfry','#f2d08b',17,-41,'prop:wheel'],
  after_raft:   ['bg:greyharbor','#8af7f4',36,-30,'prop:waterside'],
  after_beacon: ['bg:frostwatch','#cfe4ff',42,-58,'prop:charcoal-camp','prop:banner'],
  after_ladle:  ['bg:survey-sunworks','#ff9537',-51,13,'prop:wheel'],
  after_veil:   ['bg:moonquay','#fff4c8',16,22,'prop:desk'],
} as const;
// The same journey can cross a threshold more than once. In particular,
// the fish auction is under cover, but the pursuit ends on the open quay.
const sheltered:Partial<Record<keyof typeof sets,Record<string,string>>>={
  after_wick:{road:'bg:bell-vestry',stable:'bg:bell-vestry'},
  after_rope:{hull:'bg:bell-vault',road:'bg:bell-vault',risk:'bg:survey-belltower'},
  after_raft:{risk:'vault:lagoon',net:'vault:lagoon',auction:'vault:lagoon'},
  after_beacon:{risk:'bg:survey-bonepass'},
  after_ladle:{cool:'vault:nave',fire:'vault:ramfoundry',risk:'vault:ramfoundry'},
  after_veil:{road:'bg:bell-vestry',book:'bg:bell-vestry',chief:'bg:bell-vestry'},
};
const openViews:ReadonlyMap<string,string>=new Map([
  ['d_frontier_after_wick_risk','bg:ashwood'],
  ['d_frontier_after_raft_road','bg:survey-tidalwell'],
  ['d_frontier_after_beacon_ridge','bg:frostpeak'],
  ['d_frontier_after_veil_roof','bg:throne'],
]);
// The route moves through a different foreground and horizon at the fork.
// Borrow painted landmarks without requesting a whole chapter at once.
type Backdrop=keyof typeof sets;
// Each court's horizon is the rear edge of the playable stonework in the
// 1774 × 887 source. Only the court needs this two-plane projection.
type CrossingStage={color:string;horizon:number;rooms:Record<string,Backdrop>;skies?:Record<string,string>};
const crossingStages:Record<CrossingSlug,CrossingStage>={
  comb:{color:'#ffbf53',horizon:416,rooms:{
    hives:'wick',press:'kilns',road:'after_wick',risk:'wick',hollow:'wick',thorn:'kilns',grove:'after_wick',chief:'wick'
  }},
  pendulum:{color:'#d3c8ff',horizon:441,skies:{procession:'bg:survey-belltower',dial:'bg:bell-vault'},rooms:{
    procession:'veil',rope:'rope',loft:'choir',road:'rope',risk:'piston',dial:'rope',bier:'choir',chief:'rope'
  }},
  keel:{color:'#7cfbe5',horizon:434,skies:{pier:'bg:survey-tidalwell',rib:'vault:lagoon'},rooms:{
    pier:'after_rope',bilge:'raft',winch:'locks',road:'after_raft',risk:'raft',rib:'after_rope',plank:'locks',chief:'raft'
  }},
  whiteout:{color:'#98ecff',horizon:448,rooms:{
    tracks:'after_beacon',drift:'beacon',ridge:'tusk',road:'after_beacon',risk:'beacon',relay:'tusk',ravine:'after_beacon',chief:'tusk'
  }},
  sluice:{color:'#ffa468',horizon:449,skies:{road:'bg:sunforge',risk:'vault:ramfoundry'},rooms:{
    wage:'after_ladle',sieve:'ladle',prints:'piston',vault:'after_ladle',road:'kilns',risk:'locks',cast:'piston',chief:'ladle'
  }},
  masque:{color:'#f3b2ec',horizon:453,skies:{ticket:'bg:survey-hollowthrone',road:'bg:bell-vestry'},rooms:{
    ticket:'veil',wing:'veil',road:'after_veil',risk:'eclipse',booth:'choir',mirror:'veil',chorus:'eclipse',chief:'veil'
  }},
};
const journeys:Record<string,readonly [approach:Backdrop,passage:Backdrop,keep:Backdrop,tint:string]>={
  ford:['wick','after_raft','raft','#fcbd67'],rafters:['kilns','after_wick','ladle','#fb8150'],
  tithe:['rope','after_veil','choir','#bed9fa'],mint:['choir','piston','rope','#f9be61'],
  brackish:['after_raft','locks','raft','#7cffe0'],saltfleet:['locks','after_raft','after_rope','#acd1ff'],
  truce:['beacon','tusk','after_beacon','#f2b0a0'],herb:['after_beacon','beacon','tusk','#a6ffdf'],
  rail:['ladle','kilns','piston','#fe956e'],solstice:['piston','locks','eclipse','#fbda89'],
  census:['after_veil','veil','choir','#d2a7ff'],renounce:['veil','choir','eclipse','#fff0af']
};
export function frontierScene(sceneId?:string){
  const night=sceneId?.match(/^d_frontier_night([0-5])([0-7])_(.+)$/);
  if(night){
    const army=+night[1],rank=+night[2],room=night[3];
    const keep:Backdrop[][]=[
      ['wick','kilns','after_wick'],['rope','after_rope','choir'],['raft','locks','after_raft'],
      ['beacon','tusk','after_beacon'],['ladle','piston','after_ladle'],['veil','eclipse','after_veil']
    ];
    const chief=room==='chief',ward=room==='ward',pos=chief?rank+2:ward?rank+1:+room.slice(4)+rank;
    const id=keep[army][pos%3];
    const [sky,color,rise,wind,...props]=sets[id];
    if(chief&&rank===7){
      // Horizon in the source painting. Keep the back walking lane in front
      // of the distant wall while allowing the sky to move more slowly.
      const horizon=[506,527,555,484,508,484][army];
      return {id,sky:'bg:night-court-'+army,horizon,color,standard:keep[army][2],rise,wind,
        props:[],seed:army*47,chief,room,interior:false,staging:false};
    }
    return {id,sky,color,standard:keep[army][2],rise,wind,props,seed:rank*103+army*47+pos,chief,room,
      interior:sky.startsWith('vault:'),staging:false};
  }
  const crossing=sceneId?.match(/^d_frontier_cross_([a-z]+)_([a-z]+)$/);
  if(crossing&&Object.hasOwn(crossingStages,crossing[1])){
    const slug=crossing[1] as CrossingSlug,room=crossing[2];
    const {rooms,color,horizon,skies}=crossingStages[slug];
    if(!Object.hasOwn(rooms,room))return;
    const id=rooms[room],chief=room==='chief';
    const [outside,,rise,wind,...props]=sets[id];
    let seed=17;
    for(const ch of slug+room)seed=(Math.imul(seed,31)+ch.charCodeAt(0))>>>0;
    const sky=chief?'bg:v73-court-'+slug:skies?.[room]??outside;
    const interior=sky.startsWith('vault:')||sky.startsWith('bg:bell-')||id==='after_ladle';
    return {id,slug,sky,color,rise,wind,seed,chief,room,interior,standard:rooms.chief,props:chief?[]:props,
      staging:!chief&&(!!sheltered[id]||sky.startsWith('bg:bell-'))&&!sky.startsWith('vault:')&&!sky.startsWith('bg:survey-'),
      horizon:chief?horizon:undefined};
  }
  const result=sceneId?.match(/^d_frontier_((?:after_)?[a-z]+)_(.+)$/);
  if(!result)return;
  const route=Object.hasOwn(journeys,result[1])?journeys[result[1]]:undefined;
  if(!route&&!Object.hasOwn(sets,result[1]))return;
  const id=route?route[result[2]==='chief'||result[2]==='risk'?2:['pass','pursuit','clue'].includes(result[2])?1:0]:result[1] as Backdrop;
  const [outside,color,rise,wind,...props]=sets[id];
  const room=result[2],chambers=sheltered[id];
  const inside=chambers&&Object.hasOwn(chambers,room)?chambers[room]:undefined;
  const open=openViews.get(sceneId??'');
  const sky=inside??open??outside;
  const interior=!!inside||id==='after_ladle';
  const staging=!!chambers&&!open&&!sky.startsWith('vault:')&&!sky.startsWith('bg:survey-');
  let seed=17;
  for(const ch of route?result[1]+room:room)seed=(Math.imul(seed,31)+ch.charCodeAt(0))>>>0;
  const still=interior&&id!=='after_ladle';
  return {id,sky,color:route?.[3]??color,standard:route?.[2],rise:still?-9:rise,wind:still?4:wind,props,seed,chief:room==='chief',room,interior,staging};
}
type Place=NonNullable<ReturnType<typeof frontierScene>>;
type Ctx=CanvasRenderingContext2D;
const tau=Math.PI*2;
function glow(c:Ctx,x:number,y:number,w:number,h:number,color:string){
  c.save();c.translate(x,y);c.scale(w,h);
  const light=c.createRadialGradient(0,0,0,0,0,1);
  light.addColorStop(0,color);light.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=light;c.fillRect(-1,-1,2,2);c.restore();
}
export function paintMote(c:Ctx){glow(c,12,12,12,12,'#ffffff');glow(c,12,12,4,4,'#ffffff');}

/** Bake the entire middle distance once, including gradient metal, edge
 * highlights and contact shadows. No Graphics or canvas updates per frame. */
export function paintFrontier(c:Ctx,w:number,place:Place,material?:CanvasImageSource,source?:CanvasImageSource,column?:CanvasImageSource){
  const {id,chief,seed,color,interior,room}=place;
  const black='#16131b',gold='#b18956',iron='#403239';
  const anchor=w*(chief||id==='eclipse'?.5:.29+(seed%39)/100);
  const line=(path:string,col:string|CanvasGradient,size:number)=>{
    c.strokeStyle=col;c.lineWidth=size;c.stroke(new Path2D(path));
  };
  const shape=(path:string,col:string|CanvasGradient)=>{
    c.fillStyle=col;c.fill(new Path2D(path));
  };
  const metal=(x:number,width:number,dark=black,light=gold)=>{
    const g=c.createLinearGradient(x,0,x+width,0);
    [dark,iron,light,iron,dark].forEach((col,i)=>g.addColorStop([0,.14,.34,.58,1][i],col));
    return g;
  };
  const ring=(x:number,y:number,r:number,col:string,stroke:number)=>{
    c.beginPath();c.arc(x,y,r,0,tau);c.lineWidth=stroke;c.strokeStyle=col;c.stroke();
  };
  const beam=(x:number,y:number,length:number,depth:number,tilt=0)=>{
    c.save();c.translate(x,y);c.rotate(tilt);
    const g=c.createLinearGradient(0,0,0,depth);
    g.addColorStop(0,'#8c6647');g.addColorStop(.11,'#573828');g.addColorStop(.81,'#2a1c19');g.addColorStop(1,'#110f15');
    c.fillStyle=g;c.fillRect(0,0,length,depth);
    for(let i=4;i<depth;i+=4){
      c.fillStyle=i%8?'#1a11178c':'#ab805f6b';
      c.fillRect(length*.04*(i%7),i,length*.65,1);
    }
    for(const px of [10,length-10])ring(px,depth*.5,2,black,3);
    c.restore();
  };
  // Sample the room's own painted stone inside each silhouette. Preserve the
  // alpha of the metalwork and apply local light after the weathering pass.
  const patina=(strength:number)=>{
    if(!material)return;
    c.save();c.resetTransform();
    c.globalCompositeOperation='source-atop';c.globalAlpha=strength;
    c.drawImage(material,0,108,1750,320,0,0,w,380);c.restore();
  };
  c.lineJoin='round';
  glow(c,anchor,365,295,30,'#100d19df');
  glow(c,anchor,404,250,42,color+'3c');
  if(id==='wick'||id==='veil'){
    const veil=id==='veil';
    for(let k=-1;k<3;k++){
      const start=anchor-400+800*k;
      c.save();c.translate(start,0);
      line('M0 -12 Q400 238 800 -12',black,6);
      line('M0 -15 Q400 235 800 -15','#89604b',1.5);
      for(let i=1;i<10;i++){
        const u=i/10,x=800*u,y=500*u*(1-u)-12;
        const h=48+Math.sin((seed%37+i)*5)*28;
        c.save();c.translate(x,y);
        if(place.slug==='comb'&&room!=='hollow'&&i%3===2){
          // A woven skep suspended from its own sling. Wax and the warm
          // opening sit below the coils, well above the combat lanes.
          line('M0 0 V'+h,black,3);
          c.translate(0,h);c.rotate(.08*Math.cos(i+seed));c.scale(.84,.84);
          const reed=metal(-45,88,'#20141a','#b57938');
          shape('M-42 54 Q-45 17 -25 1 Q0 -20 25 1 Q45 17 42 54 Q0 68 -42 54Z',reed);
          for(let n=0;n<8;n++){
            const span=Math.round(42*Math.sqrt(1-((n-7)/8)**2)),y=n*8-3;
            line(`M${-span} ${y} q${span} 13 ${span*2} 0`,black,5);
            line(`M${-span} ${y-2} q${span} 13 ${span*2} 0`,reed,4);
          }
          line('M-38 55 L0 -7 L38 55 M-29 59 L0 -7 L29 59','#43241b',3);
          shape('M-9 58 Q-12 35 2 36 Q16 37 12 58Z',black);
          glow(c,1,54,26,16,'#ff9417c0');
          shape('M-7 57 Q2 54 10 57 Q5 61 4 70 Q1 77 -1 64Z','#ffc257');
          glow(c,0,58,55,31,'#ff9c246c');
        }else if(place.slug==='masque'&&room==='ticket'&&i%2===1){
          line('M0 0 V'+h,black,2);c.translate(0,h);c.rotate(Math.sin(i+seed)*.24);
          const porcelain=metal(-24,51,'#483447','#f3ddbd');
          shape('M-24 -3 Q-11 -14 0 -5 Q11 -14 24 -3 Q22 36 0 43 Q-22 36 -24 -3Z',porcelain);
          shape('M-20 4 Q-7 1 -4 13 Q-15 15 -20 4 M20 4 Q7 1 4 13 Q15 15 20 4',black);
          line(i%4===1?'M-10 25 Q0 36 10 25':'M-10 31 Q0 21 10 31','#53222e',2);
          line('M-16 15 L-12 23 -10 16 M16 15 L12 23 10 16','#7b4c45',1);
        }else if(veil){
          c.rotate(.14+.11*Math.sin(i));c.scale(1,1+h/100);
          const silk=c.createLinearGradient(-12,0,16,0);
          silk.addColorStop(0,'#746e7c');silk.addColorStop(.67,'#e8dece');silk.addColorStop(1,'#807a89');
          shape('M-11 0 L12 0 Q17 47 9 86 L6 75 L0 107 L-3 82 L-11 97 Q-5 44 -11 0',silk);
          line('M1 6 V47 M1 18 l-6 8 6 11 6 -11 -6 -8','#724449',1.7);
        }else{
          line('M0 0 V'+h,black,2);c.translate(0,h);
          c.scale(i===5&&chief?1.55:.82,.94);
          glow(c,0,14,66,82,'#ff902497');
          shape('M-14 3 L0 -6 L14 3 L9 26 L0 32 L-9 26Z',black);
          shape('M-9 5 H9 L6 23 H-6Z','#ffaa42');
          line('M-4 3 L-3 24 M4 3 L3 24','#713412',2);
          glow(c,0,16,11,20,'#fff7ae');glow(c,0,13,33,36,'#ffb73582');
        }
        c.restore();
      }
      c.restore();
    }
    return;
  }
  c.save();c.translate(id==='eclipse'?w/2:anchor,365);
  if(id!=='eclipse')c.scale(chief?1:.8,chief?1:.8);
  if(place.standard){
    // Travelling pennants. A torn seal at the lower entrance and two
    // suspended braziers make the captain's hall visible on approach.
    for(const side of [-1,1]){
      c.save();c.translate(side*308,-150);c.scale(side,1);
      beam(-51,-68,137,9);beam(44,-88,254,11,Math.PI*.5);
      const tint=c.createLinearGradient(0,-66,0,108);
      tint.addColorStop(0,black);tint.addColorStop(.44,color+'8f');tint.addColorStop(1,'#241717');
      shape('M-30 -60 H31 L29 70 15 51 8 97 -14 83 -21 102Z',tint);
      line('M-22 -54 V22 L0 51 22 22 V-54 M0 -29 L15 -3 0 28 -15 -3Z',color,1.5);
      if(chief||room==='risk'){
        line('M-46 -68 L-60 20 M-46 -68 L-35 20',iron,3);
        line('M-45 -67 L-59 17 M-45 -67 L-34 17',gold,.8);
        ring(-46,-67,5,gold,1.4);
        glow(c,-47,9,54,67,color+'72');
        shape('M-71 17 Q-47 22 -24 17 Q-32 35 -47 36 Q-66 34 -71 17',metal(-72,48));
        line('M-71 17 Q-46 24 -24 17 M-63 27 Q-46 33 -32 27',gold,1.3);
        shape('M-63 17 Q-72 7 -55 -4 Q-60 9 -52 4 Q-46 2 -49 -20 Q-32 -7 -40 7 L-32 0 Q-23 18 -44 20Z',color+'c9');
        glow(c,-47,12,17,15,'#fff5bddd');
      }
      c.restore();
    }
  }
  switch(id){
    case 'after_wick': {
      // Open post, timber stable and burned-out wagon, with the horse tack
      // and axles picked out by the last coals under the cauldron.
      for(const x of [-326,-118,186,315]){
        beam(x,0,interior?480:278,29,-Math.PI/2);
        for(let j=0;j<4;j++)line(`M${x-2} ${-132+j*4} l32 -3`,'#b0966b',3);
      }
      beam(-346,-97,680,17);beam(-348,-242,690,28);
      beam(-318,-139,125,19,-.79);beam(212,-216,123,18,.8);
      if(!interior&&room!=='risk'){
        shape('M-379 -240 L-244 -332 H194 L382 -240Z','#21191b');
        for(let i=-11;i<=10;i++){
          const offset=i*11;
          beam(i*21,-332,Math.hypot(107,offset),27,Math.atan2(107,offset));
        }
        beam(-391,-249,780,25);
      }else if(room==='risk'){
        beam(-301,-280,515,28,.38);
        beam(119,-92,292,28,-.56);
      }
      line('M-315 -119 Q-194 -38 -102 -118 Q53 -32 200 -119','#b08c56',5);
      for(const x of [48,176]){
        c.save();c.translate(x,-61);
        for(let i=0;i<10;i++){c.rotate(tau/10);beam(-4,0,58,8);}
        ring(0,0,56,black,15);ring(0,0,55,'#82523d',8);ring(0,0,9,black,9);c.restore();
      }
      beam(-18,-117,259,24);beam(209,-111,229,16,.34);
      patina(.44);
      if(source)c.drawImage(source,-331,-159,339,169);
      glow(c,-253,-21,116,59,'#fb642482');glow(c,-251,-13,37,9,'#ffbd53');
      if(chief||interior){
        line('M-216 -219 V-179',black,3);
        shape('M-233 -179 H-199 L-203 -140 H-229Z',black);
        shape('M-228 -172 H-205 L-208 -146 H-225Z','#ffbe6d');
        glow(c,-216,-159,87,99,'#ff8e30de');glow(c,-216,-159,14,19,'#fffad9');
      }
      break;
    }
    case 'after_rope': {
      // The same slung keel is seen from the scaffold and from under the hull.
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        beam(329,1,516,34,-Math.PI/2);beam(221,-291,151,21,.71);
        line('M-75 -92 L337 -380 L768 -524 M241 -84 L339 -380 M234 -84 L327 -380','#1b1416',9);
        line('M-75 -94 L337 -382 L768 -526 M241 -86 L339 -382 M234 -86 L327 -382','#b9925a',2);
        c.restore();
      }
      beam(-363,-315,745,22);
      c.save();
      if(room==='hull'){c.translate(0,-214);c.scale(1,-1);}
      shape('M-315 -163 Q-55 -74 318 -164 L234 -64 Q24 -2 -244 -63Z','#2c1a18');
      for(let i=0;i<5;i++)line(`M${-311+i*16} ${-157+i*19} Q0 ${-68+i*16} ${315-i*16} ${-156+i*19}`,'#805139',7);
      for(let j=-5;j<=5;j++)beam(j*43,-49-j*j,78,11,-1.57+j*.13);
      line('M-312 -160 Q0 -70 313 -160',gold,5);
      c.restore();
      if(chief||room==='risk'){
        line('M0 -318 V-257',black,10);ring(0,-247,13,gold,7);
        shape('M-83 -126 Q-43 -153 -46 -208 Q0 -260 46 -208 Q43 -153 83 -126Z',metal(-85,181));
        line('M-76 -136 H76 M-47 -199 H47','#d49854',4);
      }
      patina(.45);
      if(source)c.drawImage(source,279,-135,122,151);
      if(chief||room==='risk')glow(c,0,-114,160,14,'#ffc05d8f');
      break;
    }
    case 'after_raft': {
      for(const side of [-1,1]){
        const canvas=side<0?'#3f716f':'#804735';
        c.save();c.translate(261*side,0);
        for(const x of [-167,164])beam(x,0,284,16,-Math.PI/2);
        beam(-182,-106,379,19);
        shape('M-198 -206 Q-90 -224 -6 -314 L161 -258 L202 -201 L164 -183 L150 -204 L124 -174 L90 -198 Q-37 -170 -198 -206',canvas);
        for(let j=-4;j<=4;j++){
          line(`M${j*16} ${-291+Math.abs(j)*10} Q${j*29} -222 ${j*41} -194`,'#e2cc9a7a',5);
        }
        line('M-196 -206 Q-60 -246 -5 -314 L161 -258 L198 -205','#d8b783',3);
        for(let j=-5;j<=5;j++){
          c.save();c.translate(j*26,-176+7*Math.cos(j));c.rotate(-.29);
          line('M0 -28 V2','#d5bd96',1.5);
          shape('M-9 -5 L0 1 L8 -5 L2 6 Q16 23 0 38 Q-14 19 -2 5Z',metal(-9,21,'#293542','#abc6c6'));
          c.restore();
        }
        c.restore();
      }
      const hang=room==='net'?147:59;
      line(`M-530 -545 L-405 -434 Q0 ${-hang} 405 -434 L530 -545`,black,8);
      line(`M-530 -548 L-405 -437 Q0 ${-hang-3} 405 -437 L530 -548`,'#be9664',2);
      for(let j=-14;j<=14;j++){
        const x=j*26,y=-434+(434-hang)*.5*(1-(x/405)**2);
        line(`M${x-161} -524 L${x} ${y} L${x+161} -524`,'#c5a778ba',1.6);
        if(j%3===0)ring(x,y,6,'#6d5335',4);
      }
      if(room==='net'){
        // The two brass pans tilt under unequal catches.
        beam(-11,-2,224,22,-Math.PI/2);beam(-143,-234,284,15,.18);
        ring(0,-203,13,gold,5);
        for(const side of [-1,1]){
          c.save();c.translate(side*123,-121+side*22);
          line('M-49 0 L0 -80 L49 0',gold,3);
          shape('M-54 0 Q0 66 54 0Z',metal(-54,108));
          line('M-54 0 H54',gold,5);c.restore();
        }
      }else if(room==='auction'){
        for(let j=0;j<4;j++)beam(-121+j*19,-19-j*19,242-j*38,21);
        beam(-65,-71,82,20,-Math.PI/2);beam(48,-71,82,20,-Math.PI/2);
        beam(-98,-159,196,22);
        for(const x of [-55,0,55]){
          c.fillStyle=metal(x-19,38);c.fillRect(x-19,-201,38,42);
          ring(x,-180,12,gold,2);
        }
      }
      patina(.4);
      if(room==='auction')glow(c,0,-153,136,112,'#ffad52a6');
      if(source)c.drawImage(source,-247,-91,174,127);
      glow(c,-275,-128,104,54,'#efa3479a');glow(c,195,-122,144,47,'#81e8f755');
      break;
    }
    case 'after_beacon': {
      for(const x of [-267,299]){
        c.save();c.translate(x,0);
        shape('M-189 3 L-19 -209 L116 -173 L205 -2Z',metal(-231,445,'#253443','#755043'));
        shape('M-167 -23 L-19 -209 L116 -173 L135 -139 Q55 -134 -19 -183Z','#d9e5e9');
        shape('M-98 -1 L-29 -159 L26 0Z','#171419');
        line('M-238 0 L-25 -217 L132 0 M-21 -211 L231 1','#3d2f28',4);
        line('M-233 0 L-21 -213 L136 0','#c6b798',1.6);
        glow(c,-34,-34,75,48,'#ff902893');c.restore();
      }
      if(column&&!interior)c.drawImage(column,-387,-307,156,323);
      beam(-110,-4,172,19,-.85);beam(112,-4,174,19,-2.29);
      c.save();c.translate(0,-191);
      for(const radius of [74,86,99]){ring(0,0,radius,black,8);ring(0,0,radius,gold,3);}
      for(let i=0;i<32;i++){
        c.rotate(tau/32);line(i%4?'M0 -75 V-83':'M0 -67 V-108',gold,3);
        if(i%8===0)shape('M0 -107 L11 -26 L0 -11 L-11 -25Z',metal(-14,29));
      }
      c.restore();patina(.31);
      if(source)c.drawImage(source,75,-117,258,129);
      if(room==='road'){
        for(let i=-2;i<=2;i++)glow(c,153+i*8,-27-6*Math.cos(i),13,72-18*Math.abs(i),'#59d9ffbd');
      }
      glow(c,0,-192,52,45,'#92ecfaae');glow(c,0,-192,7,19,'#ddfffe');
      break;
    }
    case 'after_ladle': {
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        c.fillStyle=metal(182,59);c.fillRect(182,-485,59,493);
        for(let i=0;i<8;i++)beam(172,-37-i*53,83,14);
        line('M119 -103 L209 -165 M125 -323 L212 -247',black,23);
        c.restore();
      }
      c.fillStyle=metal(-53,106);c.fillRect(-53,-507,106,339);
      c.fillStyle=metal(-184,368);c.fillRect(-184,-109,368,106);
      c.save();c.translate(0,-205);
      for(const radius of [119,104,72]){
        ring(0,0,radius,black,24);ring(0,0,radius,'#8f4b28',14);
      }
      ring(0,0,43,black,72);
      ring(0,0,41,'#833e23',52);
      line('M-20 -20 H20 V20 H-20Z M-36 -36 H36 V36 H-36Z M-47 0 L-58 -11 M47 0 L58 11 M0 -47 L11 -58 M0 47 L-11 58',gold,5);
      for(let j=0;j<40;j++){c.rotate(tau/40);line('M0 -80 V-96',j%5?gold:black,5);}
      c.restore();patina(.36);
      if(source)c.drawImage(source,165,-201,169,214);
      const cooling=room==='cool';
      glow(c,0,-130,149,144,cooling?'#81d9ff87':'#ff5819ce');
      glow(c,0,-91,199,18,cooling?'#b1faff':'#ffda46');
      ring(0,-205,115,cooling?'#a6d8f4':'#ffae38',3);
      if(room==='road'||room==='wage'||chief){
        // Perspective and staggered bronze edges keep the billets grounded.
        glow(c,-208,0,184,19,'#130d15e3');
        for(let i=0;i<6;i++){
          const x=-306+i*37+5*Math.sin(i*17+seed);
          const height=3+Math.abs(Math.round(5*Math.cos(i*9.9+seed)));
          for(let j=0;j<height;j++){
            const ax=x+Math.sin(j*7+i)*3,ay=-j*5;
            c.fillStyle=metal(ax-18,36,iron,'#b37241');
            c.beginPath();c.ellipse(ax,ay,18,5,0,0,tau);c.fill();
            c.strokeStyle='#241619';c.lineWidth=.85;c.stroke();
            if(j===height-1){
              c.fillStyle='#955130';c.beginPath();c.ellipse(ax,ay-3,17,4,0,0,tau);c.fill();
              c.strokeStyle='#ebb667';c.stroke();
            }
          }
        }
        patina(.35);
      }
      break;
    }
    case 'after_veil': {
      c.save();c.scale(chief?1:1.25,chief?1:1.25);c.translate(0,-320);
      if(!interior){
        shape('M-1500 -159 H1500 V32 H-1500Z','#15131c');
        for(let i=-29;i<=29;i++){
          const x=i*46;
          c.fillStyle=metal(x,46,black,'#514b5a');c.fillRect(x,-146,46,171);ring(x+23,23,19,black,10);ring(x+23,23,18,'#70677a',2);
        }
      }
      beam(-1318,27,2712,28);
      for(let i=-5;i<=5;i++)beam(i*301,49,270,24,Math.PI/2);
      if(room==='risk'){
        for(let k=-2;k<=2;k++){
          c.save();c.translate(k*301+26,137);
          const paper=c.createLinearGradient(0,0,0,156);
          paper.addColorStop(0,'#d9b683');paper.addColorStop(1,'#79554b');
          c.fillStyle=paper;c.fillRect(0,0,275,156);
          if(k===-1||k===1){
            c.save();c.translate(k<0?58:276,k<0?7:20);c.scale(k<0?1:-.86,1);
            c.fillStyle='#3b2530';c.beginPath();c.ellipse(128,81,18,28,-.4,0,tau);c.fill();
            shape('M71 156 Q79 104 135 101 Q185 105 208 156','#3b2530');c.restore();
          }
          for(let i=0;i<=6;i++)line(`M${i*46} 0 v156`,black,6);
          for(let i=0;i<=4;i++)line(`M0 ${i*39} h275`,black,5);
          c.restore();
        }
      }
      patina(.39);
      // Brush marks for 木、石、白、王、田、文、丁、方 avoid a font dependency.
      const names=[
        'M-9 -4 H9 M0 -10 V10 M0 -4 L-9 8 M0 -4 L9 7','M-9 -8 H9 M-1 -8 Q-3 1 -10 4 M-4 0 H7 V8 H-4Z',
        'M-1 -10 L-5 -6 M-7 -6 H7 V8 H-7Z M-7 1 H7','M-8 -8 H8 M0 -8 V8 M-7 0 H7 M-9 8 H9',
        'M-8 -8 H8 V8 H-8Z M0 -8 V8 M-8 0 H8','M-1 -10 L1 -7 M-9 -5 H9 M-5 -3 Q-2 4 9 9 M6 -4 Q2 5 -9 9',
        'M-9 -7 H9 M1 -7 V8 L-4 7','M-1 -10 L1 -7 M-9 -5 H9 M-1 -4 Q-1 4 -8 9 M-1 0 H6 L4 8 L1 8',
      ];
      for(let j=-11;j<=11;j++){
        c.save();c.translate(j*107+40,56+Math.sin(j)*12);
        line('M0 -22 V22',black,3);
        glow(c,0,55,66,74,'#ffb6656f');
        const silk=c.createLinearGradient(-21,0,21,0);
        silk.addColorStop(0,'#bb8660');silk.addColorStop(.52,'#fff8ce');silk.addColorStop(1,'#c29a72');
        shape('M-13 21 Q-29 51 -13 78 H13 Q29 51 13 21Z',silk);
        line('M-14 21 H14 M-14 78 H14',black,5);line('M0 81 V104','#a13021',4);
        c.translate(0,50);line(names[(j+seed+12)%names.length],'#542e25',2.2);c.restore();
      }
      c.restore();
      if(interior&&source)c.drawImage(source,-124,-101,249,111);
      break;
    }
    case 'kilns':
      if(source)for(const x of [-442,442,0]){
        const size=x?370:560,door=x-64*size/560;
        c.drawImage(source,x-size/2,22-size*.584,size,size*.584);
        glow(c,door,-35,size*.12,53,'#ff6413d4');glow(c,door,-26,size*.08,17,'#ffbc4b');
        glow(c,door,4,size*.24,25,'#ff710c88');
      }
      break;
    case 'rope':
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        line('M-44 -265 Q236 -97 650 -395 L1020 -686 M-44 -265 Q285 -5 695 -253 L1230 -574',black,9);
        line('M-44 -267 Q236 -99 650 -397 L1020 -688',gold,2);
        c.restore();
      }
      if(place.slug==='pendulum'&&room==='dial'){
        c.translate(0,-241);
        for(const r of [119,146,156]){ring(0,0,r,black,8);ring(0,-1,r,gold,2);}
        for(let j=0;j<60;j++){
          c.rotate(tau/60);
          line(j%5?'M0 -127 V-137':'M0 -117 V-142',j%5?'#876144':gold,j%5?1.6:4);
        }
        c.rotate(.32);
        shape('M-9 -200 H9 L4 152 L24 179 L0 213 L-24 179 L-4 152Z',metal(-24,48));
        ring(0,0,23,iron,14);ring(0,0,22,gold,3);patina(.44);
        glow(c,0,179,40,60,'#ffae4669');
        break;
      }
      c.rotate(-.18);
      line('M0 -600 V-252',black,21);ring(0,-265,25,iron,11);
      shape('M-116 -79 Q-64 -104 -62 -210 Q-60 -245 0 -248 Q60 -245 62 -210 Q64 -104 116 -79 L115 -63 Q0 -42 -115 -63Z',metal(-102,224,black,'#886444'));
      line('M-101 -86 Q0 -64 101 -86 M-62 -200 Q0 -186 62 -200',gold,4);
      line('M-19 -57 L-33 -95 -15 -113 -24 -151 -9 -126 -8 -98 3 -64',black,6);
      for(let i=-4;i<=4;i++){
        const y=-109-i*i*.6;
        ring(i*16,y,4,gold,1.5);line('M'+i*16+' '+(y-4)+' v-18',gold,1.8);
      }
      ring(0,-53,11,iron,15);patina(.52);glow(c,0,-71,132,16,'#ff994e6b');
      break;
    case 'choir':
      for(let i=-12;i<=12;i++){
        const x=i*26,h=260-11*Math.abs(i)+62*Math.cos(i*.72);
        c.fillStyle=metal(x-13,26,black,'#9a9093');c.fillRect(x-13,-h,26,h);
        c.fillStyle=black;c.fillRect(x-9,-h+10,18,7);c.fillRect(x-8,-68,16,13);
        c.fillStyle=gold;c.fillRect(x-12,-h+6,24,3);c.fillRect(x-12,-53,24,3);
      }
      for(let j=0;j<3;j++){
        c.fillStyle=iron;c.fillRect(-335-j*15,-40+j*15,670+j*30,17);
        c.fillStyle=gold;c.fillRect(-335-j*15,-40+j*15,670+j*30,2);
      }
      patina(.43);
      if(source)for(const x of [-225,0,225])c.drawImage(source,x-132,-115,264,138);
      glow(c,0,-96,292,142,'#809fff51');
      break;
    case 'raft':
      for(let j=-2;j<3;j++){
        const x=j*368;
        for(let i=0;i<34;i++){
          const a=x+64*Math.cos(i*4),b=a-23-21*Math.sin(i),h=24+(i*47)%93;
          line('M'+a+' 1 Q'+a+' -37 '+b+' -'+h,'#152728',2);
          if(i%5===0)line('M'+b+' -'+h+' l-4 -16','#4a4434',5);
        }
      }
      line('M-35 -5 V-215 M-44 -176 L115 -136',black,8);
      shape('M-30 -174 Q32 -156 111 -136 Q146 -84 115 -38 Q54 -59 -33 -47 Q-10 -106 -30 -174',metal(-85,238,black,'#a79173'));
      line('M-20 -166 L103 -135 M-19 -53 Q45 -64 107 -46','#382e2c',3);
      for(let i=0;i<3;i++)line('M-138 '+(-18+i*9)+' l280 -2',i===0?'#71513c':iron,10);
      for(const x of [-96,96])line('M'+x+' -23 v28','#967657',5);
      line('M-18 -114 Q56 -110 122 -93 M-25 -78 Q66 -83 122 -61','#453e39',2);
      patina(.32);
      glow(c,-64,-40,61,79,color+'b1');glow(c,-64,-40,8,11,'#fef9ac');
      break;
    case 'locks':
      for(const x of [-258,0,258]){
        c.save();c.translate(x,0);
        for(let i=-5;i<=5;i++){
          c.fillStyle=metal(i*20-10,20,'#071720','#455663');
          c.fillRect(i*20-10,-232,20,x?210:137);
        }
        for(const a of [-126,126]){
          c.fillStyle=metal(a-16,32);c.fillRect(a-16,-264,32,270);
        }
        for(const h of [-220,x?-46:-116]){
          c.fillStyle=metal(-113,226);c.fillRect(-113,h,226,12);
          line('M-111 '+h+' h222',gold,2);
        }
        if(source)c.drawImage(source,-47,-298,94,116);
        c.restore();
      }
      patina(.46);
      for(const x of [-258,0,258])glow(c,x,-15,135,x?34:105,'#8fdafd9c');
      break;
    case 'beacon':
      for(const x of [-450,0,450]){
        c.save();c.translate(x,0);if(x)c.scale(.54,.54);
        if(column)c.drawImage(column,-130,-216,246,245);
        if(source){
          c.save();
          c.clip(new Path2D('M-100 -370 H132 V-227 H87 Q84 -192 35 -177 L33 -155 H-64Z'));
          c.drawImage(source,-91,-350,248,228);
          c.restore();
        }
        glow(c,0,-241,128,102,'#ff9544be');glow(c,0,-239,57,41,'#fff6ba');c.restore();
      }
      break;
    case 'tusk':
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        for(let j=0;j<3;j++){
          c.save();c.translate(268+j*129,0);c.scale(1-j*.21,1-j*.21);
          const ivory=c.createLinearGradient(-49,0,51,0);
          ivory.addColorStop(0,'#556674');ivory.addColorStop(.35,'#c1c9bf');ivory.addColorStop(1,'#263645');
          shape('M-58 8 Q53 -164 -166 -323 Q73 -237 46 6Z',ivory);
          line('M-56 4 Q48 -164 -164 -321','#c3e6e6',3);
          line('M-21 -74 L8 -62 17 -71 47 -65 M15 -62 L-1 -33','#516270',3);
          glow(c,0,0,114,41,'#203446ea');c.restore();
        }
        c.restore();
      }
      patina(.37);
      break;
    case 'ladle':
    case 'piston': {
      const hammer=id==='piston';
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        const x=hammer?90:side===1?117:74,y=hammer?-181:side===1?-141:-175;
        for(let i=0;i<26;i++)ring(x+i*6,y-i*15,8,black,5);
        c.restore();
      }
      if(hammer){
        c.fillStyle=metal(-55,110);c.fillRect(-55,-508,110,288);
        shape('M-141 -233 H141 V-138 L99 -107 H-99 L-141 -138Z',metal(-141,282));
        line('M-134 -144 H134 M-134 -220 H134',gold,6);
        shape('M-125 0 L-83 -45 H83 L125 0Z',iron);
        for(const x of [-109,-54,0,54,109])ring(x,-182,13,black,6);
        patina(.49);
        if(source)c.drawImage(source,-144,-107,288,121);
        glow(c,0,-82,185,48,'#ff6816ef');glow(c,0,-87,111,10,'#ffef92');
      }else{
        c.rotate(.19);
        shape('M-115 -184 H127 L73 -49 H-77Z',metal(-128,248));
        line('M-111 -177 H121 M-81 -71 H80',black,10);
        for(let j=-3;j<=3;j++)line('M'+j*28+' -170 l'+(-j*7)+' 96',iron,5);
        patina(.49);
        line('M-108 -185 H125 Q150 -184 178 15','#ff8d26',10);
        line('M-108 -185 H125 Q150 -184 178 15','#ffe992',3);
        glow(c,0,-185,156,33,'#ff6c29dc');glow(c,178,0,87,58,'#ff7716');
      }
      break;
    }
    case 'eclipse':
      c.translate(0,-297);
      for(const r of [114,124,153]){
        ring(0,0,r,'#1e1416',6);ring(0,0,r-2,gold,1.8);
      }
      for(let i=0;i<36;i++){
        c.rotate(tau/36);line(i%3?'M0 -124 V-136':'M0 -111 V-164',gold,i%3?2:4);
        if(i%6===0)ring(0,-153,10,gold,3);
      }
      break;
  }
  c.restore();
}
