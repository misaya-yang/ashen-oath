import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import {deliveryFor} from './pack-delivery.mjs';
import {musterCopy} from './pack-muster.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const file = name => readFileSync(resolve(root, name));
const json = name => JSON.parse(file(name));
const sha = raw => createHash('sha256').update(raw).digest('hex');
const manifestName = 'assets/manifest-v2.json';
const foeMeta = 'src/game/animation/motion-data.json';
const trimRoot = 'assets/sprites_v2/hero_sword/trim-v1/';
const trimIndex = trimRoot+'index.json';

function dimensions(buffer, fileName) {
  if (buffer.subarray(0,4).toString('hex') === '89504e47') {
    return [buffer.readUInt32BE(16), buffer.readUInt32BE(20)];
  }
  if (buffer.toString('ascii',8,12) === 'WEBP') {
    for (let pos=12; pos+8<buffer.length;) {
      const kind=buffer.toString('ascii',pos,pos+4), length=buffer.readUInt32LE(pos+4), at=pos+8;
      if(kind==='VP8X')return [buffer.readUIntLE(at+4,3)+1,buffer.readUIntLE(at+7,3)+1];
      if(kind==='VP8L'){
        const bits=buffer.readUInt32LE(at+1);
        return [(bits&16383)+1,((bits>>>14)&16383)+1];
      }
      if(kind==='VP8 ')return [buffer.readUInt16LE(at+6)&16383,buffer.readUInt16LE(at+8)&16383];
      pos=at+length+(length%2);
    }
  }
  throw new Error('无法读取 PNG/WebP 尺寸 '+fileName);
}

function inspectAtlas(entry, data, slots) {
  const [w,h,ax,ay,height]=data.layout;
  assert(w>0&&h>0&&ax>=0&&ax<=w&&ay>=0&&ay<=h&&height>0,entry.key+' 脚点无效');
  assert.equal(entry.width%w,0,entry.key+' 图集列有裁切');
  assert.equal(entry.height%h,0,entry.key+' 图集行有裁切');
  assert(entry.width/w*entry.height/h>=slots,entry.key+' 图集容量不足');
  assert(entry.width<=4096&&entry.height<=4096,entry.key+' 超出4096纹理边界');
  assert.equal(data.grips.length,slots,entry.key+' 每帧需要握点');
  const length=entry.key.startsWith('hero:knight')?3:4;
  assert(data.grips.every(g=>g.length===length&&g.every(Number.isFinite)),entry.key+' 握点或剑角无效');
  if(data.tips){
    assert.equal(data.tips.length,slots,entry.key+' 剑尖轨迹缺帧');
    assert(data.tips.every(g=>g.length===2&&g.every(Number.isFinite)),entry.key+' 剑尖坐标无效');
  }
  entry.frameWidth=w;entry.frameHeight=h;entry.frames=slots;
}

function inventory(){
  const spriteRoot='assets/sprites_v2';
  const supplements=readdirSync(resolve(root,spriteRoot),{withFileTypes:true}).filter(d=>d.isDirectory())
    .map(d=>spriteRoot+'/'+d.name+'/supplement-v21.json').filter(p=>existsSync(resolve(root,p))).sort();
  const swordSource=spriteRoot+'/hero_sword/manifest.json';
  const sourceFiles=[foeMeta,'src/game/animation/sword-sockets.json',swordSource,...supplements];
  if(existsSync(resolve(root,trimIndex)))sourceFiles.push(trimIndex);
  const manifest={version:2,release:'2.1',animationSources:sourceFiles.map(path=>({path,sha256:sha(file(path))})),files:[]};
  const ids=new Set(),paths=new Set();
  const add=(consumer,key,path,kind='image')=>{
    assert(!ids.has(key)&&!paths.has(path),'重复资源 '+key);
    ids.add(key);paths.add(path);
    const raw=file(path);assert(raw.length>0,key+' 资源为空');
    const entry={key,path,consumer,kind,bytes:raw.length,sha256:sha(raw)};
    if(kind!=='font'&&kind!=='audio'){[entry.width,entry.height]=dimensions(raw,path);}
    manifest.files.push(entry);return entry;
  };
  const scalar=(key,path)=>add('phaser',key,'assets/'+path);
  const regions=['sanctuary','ashwood','bellcrypt','drowned','frostpeak','sunforge','throne'];
  const world=json('src/data/world-content.json'),catalog=json('src/data/combat-content.json');
  scalar('bg:title','title-hd.webp');
  for(const district of ['rootcourt','belltower','tidalwell','bonepass','sunworks','hollowthrone'])scalar('bg:survey-'+district,'world/survey-'+district+'.webp');
  scalar('prop:survey-arch','world/survey-arch.webp');
  scalar('bg:herl-rootcourt','world/herl-rootcourt-stage.webp');
  scalar('bg:bell-vault','world/bell-vault-stage.webp');
  scalar('bg:bell-vestry','world/bell-vestry-stage.webp');
  for(const region of regions){
    scalar('bg:'+region,'bg-'+region+'-hd.webp');
    scalar('floor:'+region,'world/floor-'+region+'.webp');
  }
  for(const town of Object.keys(world.towns).filter(k=>k!=='sanctuary')){
    const painting=scalar('bg:'+town,'world/town-'+town+'-stage.webp');
    assert.deepEqual([painting.width,painting.height],[1536,790],town+' 城镇投影尺寸错误');
  }
  for(const id of ['grave','root','column','waterside','grace','fence'])scalar('prop:'+id,'prop-'+id+'.png');
  for(const id of ['cage','desk','banner','wheel'])scalar('prop:'+id,'world/prop-'+id+'.webp');
  scalar("prop:return-light","world/return-light.webp");
  const sealDesk=scalar('prop:lead-seal-desk','world/lead-seal-desk.webp');
  const openDesk=scalar('prop:lead-seal-desk-open','world/lead-seal-desk-open.webp');
  assert.deepEqual([openDesk.width,openDesk.height],[sealDesk.width,sealDesk.height],'铅封工作台开闭尺寸必须一致');
  for(const id of ['charcoal-kiln','charcoal-camp'])scalar('prop:'+id,'world/'+id+'.webp');
  for(const id of ['keeper','smith','mentor','merchant','wanderer','knight'])scalar('npc:'+id,'npcbody-'+id+'.png');
  scalar('npc:ivra','world/ivra-lamplighter.webp');
  scalar('npc:xiaohe','world/xiaohe-girl.webp');
  for(const id of ['harbor-trader','harbor-coach','moon-smith','moon-coach','frost-smith','frost-trader'])
    scalar('npc:'+id,'world/'+id+'.webp');
  for(const [id,art] of Object.entries({
    'harbor-coiler':'harbor-coiler','tide-sounder':'tide-sounder','frost-medic':'frost-medic',
    scribe:'gray-scribe',pilot:'moon-pilot',standard:'snow-standard'
  }))scalar('npc:'+id,'world/'+art+'.webp');
  // New hero sheets include their painted weapons. Loading the obsolete weapon
  // textures makes an accidental second weapon possible and wastes residency.
  const characters=new Map();
  const sword=json(swordSource);
  characters.set('hero_sword',{frameWidth:sword.frameWidth,frameHeight:sword.frameHeight,actions:{...sword.actions}});
  for(const path of supplements){
    const data=json(path),previous=characters.get(data.id);
    assert(data.id&&data.actions,'角色资源表不完整 '+path);
    characters.set(data.id,{...previous,...data,actions:{...previous?.actions,...data.actions}});
  }
  for(const role of ['hero_sword','mage','melee','charger','ranged','shield','rootwarden','rootnode','toll_sawyer'])
    assert(characters.has(role),'2.1正式角色资源缺失 '+role);
  assert(characters.get('hero_sword').actions.attack_06,'第六段女剑士原画尚未交付');
  for(const [id,data] of characters){
    for(const [action,sheet] of Object.entries(data.actions)){
      const path=sheet.file||spriteRoot+'/'+sheet.sheet;
      const entry=add('phaser','actor:'+id+':'+action,path,'spritesheet');
      const w=data.frameWidth||512,h=data.frameHeight||512,n=sheet.frameCount;
      // An explicitly authored transition pose may borrow the active frames of
      // an existing action. Full motion sheets still need multiple real frames.
      const singleStartup=sheet.poseOnly===true&&n===1&&sheet.loop===false&&sheet.frames?.[0]?.phase==='startup';
      assert(Number.isInteger(n)&&(sheet.poseOnly===true?singleStartup:n>=2),'角色动作帧数无效 '+id+'/'+action);
      assert.equal(entry.width%w,0,'角色图集列不完整 '+path);
      assert.equal(entry.height%h,0,'角色图集行不完整 '+path);
      assert(entry.width/w*entry.height/h>=n,'角色图集容量不足 '+path);
      assert(entry.width<=4096&&entry.height<=4096,'角色图集超过纹理边界 '+path);
      assert.equal(sheet.frames.length,n,'角色逐帧元数据不完整 '+path);
      if(sheet.file)for(const [i,frame] of sheet.frames.entries()){
        for(const socket of ['hand','tip','foot'])assert(Array.isArray(frame[socket])&&frame[socket].length===2&&frame[socket].every(Number.isFinite),'挂点缺失 '+path+'/'+i+'/'+socket);
      }
      Object.assign(entry,{frameWidth:w,frameHeight:h,frames:n,character:id,action});
    }
  }
  if(sourceFiles.includes(trimIndex)){
    const t=json(trimIndex),originals=manifest.files.filter(f=>f.key.startsWith('actor:hero_sword:'));
    const expected=new Set(originals.flatMap(s=>Array.from({length:s.frames},(_,i)=>s.key+'/'+i)));
    const actual=new Set();
    assert.equal(t.version,1,'剑士裁边索引版本');
    assert.equal(t.logicalSheetCount,originals.length,'剑士原图集数量');
    assert.equal(t.logicalFrameCount,expected.size,'剑士逻辑帧数量');
    assert.deepEqual(t.sourceCanvas,{width:512,height:512},'剑士原画布改变');
    assert.deepEqual(t.sourceLogicalSheetSHA256,Object.fromEntries(originals.map(f=>[f.key,f.sha256])),'裁边资源不是当前原画');
    for(const [i,p] of t.pages.entries()){
      assert.equal(p.key,'actor:hero_sword_atlas:trim-v1-'+i);
      assert.equal(p.image,trimRoot+'sword-cells-'+i+'.png');
      const entry=add('packed-runtime',p.key,p.image,'image');
      assert.deepEqual([entry.width,entry.height,entry.sha256,entry.bytes],[p.width,p.height,p.sha256,p.pngBytes],p.key+' 尺寸或哈希漂移');
      assert(p.width<=4096&&p.height<=4096);
      const placed=[];
      for(const [k,v] of Object.entries(p.atlas.frames)){
        assert(!actual.has(k)&&expected.has(k),k+' 重复或非原定义逻辑动作');
        actual.add(k);
        const {x,y,w,h}=v.frame,s=v.spriteSourceSize;
        assert(v.trimmed===true&&v.rotated===false);
        assert.deepEqual(v.sourceSize,{w:512,h:512});
        assert([x,y,w,h,s.x,s.y].every(Number.isInteger)&&x>=1&&y>=1&&w>0&&h>0&&x+w<p.width&&y+h<p.height);
        assert(s.x>=0&&s.y>=0&&s.w===w&&s.h===h&&s.x+w<=512&&s.y+h<=512);
        assert(!placed.some(a=>x<a.x+a.w&&a.x<x+w&&y<a.y+a.h&&a.y<y+h),k+' 内容矩形重叠');
        placed.push(v.frame);
      }
    }
    assert.equal(t.maxTextureDimension,Math.max(...t.pages.flatMap(p=>[p.width,p.height])));
    assert.deepEqual([...actual].sort(),[...expected].sort(),'四页未覆盖原全部动作');
  }
  const newRoot='assets/sprites_v3/packed';
  const packed=existsSync(resolve(root,newRoot))?readdirSync(resolve(root,newRoot),{withFileTypes:true})
    .filter(f=>f.isDirectory()).flatMap(f=>readdirSync(resolve(root,newRoot,f.name))
      .filter(name=>name.endsWith('.json')).map(name=>newRoot+'/'+f.name+'/'+name)).sort():[];
  for(const path of packed){
    const meta=json(path),n=meta.frames.length,{frameWidth:w,frameHeight:h,pivot}=meta;
    assert(['hero_sword','rootwarden'].includes(meta.role)&&path===newRoot+'/'+meta.role+'/'+meta.action+'.json');
    assert(meta.image===meta.action+'.webp'&&n>=2&&w>0&&h>0&&meta.bodyHeight>0,'v3 actor meta '+path);
    const entry=add('phaser','actor:v3_'+meta.role+':'+meta.action,newRoot+'/'+meta.role+'/'+meta.image,'spritesheet');
    const [cols,rows]=meta.grid;
    assert(n<=cols*rows&&entry.width===w*cols&&entry.height===h*rows&&entry.width<=4096&&entry.height<=4096,'v3 atlas dimensions '+path);
    for(const [i,f] of meta.frames.entries()){
      assert(['startup','active','recovery'].includes(f.phase)&&Number.isInteger(f.ms)&&f.ms>=1&&f.ms<=600,'v3 frame timing '+path+'/'+i);
      for(const socket of ['foot','hand','tip','emit']){
        const pt=f[socket];assert(pt?.length===2&&pt.every(Number.isFinite)&&pt[0]>=0&&pt[0]<w&&pt[1]>=0&&pt[1]<h,
          'v3 painted socket '+path+'/'+i+'/'+socket);
      }
      assert(Math.hypot(pivot[0]-f.foot[0],pivot[1]-f.foot[1])<=2,'v3 anchor '+path+'/'+i);
    }
    for(const [beat,tr] of Object.entries(meta.tracks??{}))for(const [phase,frames] of Object.entries(tr))
      assert(beat&&['startup','active','recovery'].includes(phase)&&frames.length&&frames.every(i=>Number.isInteger(i)&&i>=0&&i<n),
        'v3 beat track '+path+'/'+beat+'/'+phase);
    Object.assign(entry,{frameWidth:w,frameHeight:h,frames:n,character:meta.role,action:meta.action});
    manifest.animationSources.push({path,sha256:sha(file(path))});
  }
  for(const [name,data] of Object.entries(json(foeMeta))){
    if(name==='mage')continue;
    const entry=add('phaser','motion:'+name,'assets/motion/'+name+'.webp','spritesheet');
    inspectAtlas(entry,data,49);
  }
  for(const [key,file,cols,rows,size,frames] of [
    ['invocations','invocations',3,2,384,6],['boss-poses','boss-poses',3,2,384,6],
    ['crescendo','crescendo',4,3,384,12], ['omens','omens',3,2,384,6],
    ['apparitions','apparitions',3,2,512,6], ['confluence','confluence',3,2,512,6],
    ['actors','actors',8,6,256,44], ['movement','movement',5,8,256,40], ['brush','brush',2,2,512,4], ['guardian-empty','guardian-empty',2,1,256,2],
    ['projectiles','projectiles',4,2,256,8], ['cast-and-quake','cast-and-quake',3,1,256,3],
    ['enemy-roles','enemy-roles',2,2,384,4], ['guardian-empty-movement','guardian-empty-movement',3,2,256,6],
  ]){
    const sheet=add('phaser','vault:'+key,'assets/vault/'+file+'.webp','spritesheet');
    assert.deepEqual([sheet.width,sheet.height],[cols*size,rows*size],'vault '+key+' sheet bounds');
    Object.assign(sheet,{frameWidth:size,frameHeight:size,frames});
  }
  const nightSource='src/game/animation/night-sockets.json',nightSockets=json(nightSource);
  manifest.animationSources.push({path:nightSource,sha256:sha(file(nightSource))});
  for(let i=0;i<6;i++){
    const court=scalar('bg:night-court-'+i,'armies/court-'+i+'.webp');
    assert.deepEqual([court.width,court.height],[1774,887],'逐夜主场地平线变更');
    add('ui','army:lord-'+i,'assets/armies/lord-'+i+'.webp');
    for(const [unit,fileName,edge,role] of [['lord','rig',384,i],['lead','lead',256,i+6]]){
      const key='actor:night-'+unit+'-'+i;
      const sheet=add('phaser',key,'assets/armies/'+fileName+'-'+i+'.webp','spritesheet');
      assert.deepEqual([sheet.width,sheet.height],[edge*3,edge*2],key+' 动作表裁切异常');
      const marks=nightSockets[role];
      assert.equal(marks.length,6,key+' 动作锚点缺帧');
      assert(marks.every(m=>m.length===7&&m.every(n=>Number.isFinite(n)&&n>=0&&n<edge)),key+' 动作锚点超出边界');
      Object.assign(sheet,{frameWidth:edge,frameHeight:edge,frames:6});
    }
  }
  const officerSource='src/game/animation/officer-sockets.json',officerSockets=json(officerSource);
  manifest.animationSources.push({path:officerSource,sha256:sha(file(officerSource))});
  for(let i=0;i<6;i++)for(let j=0;j<7;j++){
    const id=''+i+j,key='actor:officer-'+id;
    const sheet=add('phaser',key,'assets/armies/officer-'+id+'.webp','spritesheet');
    assert.deepEqual([sheet.width,sheet.height],[1280,320],key+' 图集尺寸异常');
    assert.equal(officerSockets[id].length,4,key+' 副将锚点缺帧');
    assert(officerSockets[id].every(m=>m.length===7&&m.every(n=>Number.isFinite(n)&&n>=0&&n<320)),key+' 锚点越界');
    Object.assign(sheet,{frameWidth:320,frameHeight:320,frames:4});
  }
  const seals=add('phaser','prop:night-seals','assets/armies/seals.webp','spritesheet');
  assert.deepEqual([seals.width,seals.height],[576,576],'战场物件图集尺寸错误');
  Object.assign(seals,{frameWidth:192,frameHeight:192,frames:9});
  const receiver=add('phaser','stage:light:d_rootcourt_path','assets/world/rootcourt-path-light.webp','image');
  assert.deepEqual([receiver.width,receiver.height],[840,212],'Rootcourt receiving light bounds');
  for(const role of ['swordsman','mage','paladin','assassin','guardian','priest','elementalist']){
    const sheet=add('phaser','role-ink:'+role,'assets/overhaul/role-ink/'+role+'.webp','spritesheet');
    assert.deepEqual([sheet.width,sheet.height],[768,512],role+' 职业笔触图集尺寸错误');
    Object.assign(sheet,{frameWidth:256,frameHeight:256,frames:6});
  }
  const marchFile='src/game/animation/regional-frames.json',marchCells=json(marchFile);
  manifest.animationSources.push({path:marchFile,sha256:sha(file(marchFile))});
  for(const region of ['sentinel','oracle','ram']){
    const sheet=add('phaser','actor:'+region+'-march','assets/vault/'+region+'-march.webp','spritesheet');
    assert.deepEqual([sheet.width,sheet.height],[1536,1024],region+' 地区动作图集尺寸错误');
    const march=marchCells[sheet.key];
    assert.equal(march.length,6);
    assert(march.every(frame=>frame.length===11&&frame.every(Number.isFinite)));
    for(const [left,top,right,bottom,x,y] of march)
      assert(left>=0&&top>=0&&right<=1536&&bottom<=1024&&x>0&&x<right-left&&y>0&&y<bottom-top,region+' 非法角色帧');
    Object.assign(sheet,{frameWidth:512,frameHeight:512,frames:6});
  }
  for(const job of ['mage','paladin','assassin','guardian','priest','elementalist']){
    const sheet=add('phaser','actor:steps:'+job,'assets/vault/steps/'+job+'.webp','spritesheet');
    assert.deepEqual([sheet.width,sheet.height],[1024,768],job+' 行进姿势图集布局');
    Object.assign(sheet,{frameWidth:256,frameHeight:256,frames:12});
  }
  const registration='src/game/animation/discipline-frames.json',cells=json(registration);
  manifest.animationSources.push({path:registration,sha256:sha(file(registration))});
  for(const job of ['paladin','assassin','guardian','priest','elementalist']){
    const sheet=add('phaser','actor:discipline:'+job,'assets/vault/actions/'+job+'.webp','spritesheet');
    assert.deepEqual([sheet.width,sheet.height,cells[job].length],[1152,1152,16],job+' 职业动作帧布局');
    for(const frame of cells[job]){
      assert(frame.length===8&&frame.every(n=>Number.isInteger(n)&&n>0&&n<288),job+' 职业动作锚点越界');
    }
    Object.assign(sheet,{frameWidth:288,frameHeight:288,frames:16});
  }
  for(const key of ['nave','belfry','lagoon','apse','moonchannel','ramfoundry','votive','gargoyle','arch','reliquary','pier','paving','flying-shield'])add('phaser','vault:'+key,'assets/vault/'+key+'.webp');
  for(const key of ['chest','chest-open','altar','portal-open','portal-locked','notice-board','votive','relic'])
    add('phaser','prop:vault-'+key,'assets/vault/props/'+key+'.webp');
  for(const key of ['paladin-banner','priest-banner','assassin-echo','guardian-shell'])
    add('phaser','vault:'+key,'assets/vault/skills/'+key+'.webp');
  for(const key of ['paladin','assassin','guardian','priest','elementalist'])
    add('ui','vault:portrait:'+key,'assets/vault/portraits/'+key+'.webp');
  for(const key of ['swordsman','mage','paladin','assassin','guardian','priest','elementalist']){
    const bust=add('ui','vault:bust:'+key,'assets/vault/busts/'+key+'.webp');
    assert.deepEqual([bust.width,bust.height],[448,448],key+' 职业半身像尺寸错误');
  }
  const spell=add('phaser','spell:ink','assets/spells/materials.webp','spritesheet');
  assert.equal(spell.width,1024);assert.equal(spell.height,1024);
  Object.assign(spell,{frameWidth:256,frameHeight:256,frames:16});
  for(const d of Object.values(world.dungeons)){
    assert(ids.has('bg:'+d.region),'副本背景未注册 '+d.id);
    for(const room of d.rooms)for(const object of room.objects||[])assert(ids.has('prop:'+object.prop),'互动对象未注册 '+d.id+'/'+object.prop);
  }
  for(const key of Object.keys(catalog.classes))add('ui','select:'+key,key==='swordsman'?'assets/sprites_v2/hero_sword/ui/select.webp':'assets/characters/'+key+'-select.webp');
  for(const id of Object.keys(catalog.skills))add('ui','skill:'+id,'assets/skills/'+id+'.webp');
  add('ui','flask','assets/icon-flask.webp');
  for(const id of ['swordsman','mage','paladin','assassin','guardian','priest','elementalist']){
    const art=add('ui','overhaul:cutin:'+id,'assets/overhaul/cutin-'+id+'.webp');
    assert.deepEqual([art.width,art.height],[1024,512],id+' 觉醒立绘尺寸错误');
  }
  for(const id of ['iron','dust','core','elixir','seal','staff']){
    const art=add('ui','overhaul:gear:'+id,'assets/overhaul/gear-'+id+'.webp');
    assert.deepEqual([art.width,art.height],[192,192],'装备与材料图标尺寸错误 '+id);
  }
  add('ui','vault:cover','assets/vault/ui/eclipse.webp');
  for(const mode of ['dungeon','endless','daily']){
    const track=add('ui','vault:route:'+mode,'assets/vault/ui/'+mode+'.webp');
    assert.deepEqual([track.width,track.height],[1254,408],mode+' 远征横幅尺寸错误');
  }
  for(const job of ['paladin','assassin','guardian','priest','elementalist']){
    for(let slot=1;slot<=8;slot++){
      const art=add('ui','vault:skill:'+job+':'+slot,'assets/skills/vault/'+job+'-'+slot+'.webp');
      assert.deepEqual([art.width,art.height],[128,128],job+' 职业招式图标尺寸错误');
    }
  }
  for(const slot of ['weapon','coat','greaves','boots','charm','crystal']){
    const icon=add('ui','reliquary:'+slot,'assets/reliquary/'+slot+'.webp');
    assert.deepEqual([icon.width,icon.height],[192,192],slot+' 铭装图标尺寸错误');
  }
  const forge=add('ui','workshop:forge','assets/ui/reliquary-forge.webp');
  assert.deepEqual([forge.width,forge.height],[1320,440],'锻炉横幅尺寸错误');
  const crossingGate=add('ui','v7:river-gate','assets/v7/river-gate.webp');
  assert.deepEqual([crossingGate.width,crossingGate.height],[1536,864],'V7 灰港断桥尺寸错误');
  const morning=add('ui','v7:river-morning','assets/v7/river-morning.webp');
  assert.deepEqual([morning.width,morning.height],[1536,864],'V7 灰港早市尺寸错误');
  const sangjiu=add('phaser','npc:sangjiu','assets/v7/sangjiu-walk.webp','spritesheet');
  assert.deepEqual([sangjiu.width,sangjiu.height],[864,288],'桑九步行图集应为四格一行');
  Object.assign(sangjiu,{frameWidth:216,frameHeight:288,frames:4});
  const bell=scalar('prop:river-bell','v7/river-bell.webp');
  assert.deepEqual([bell.width,bell.height],[384,448],'V7 渡铃支架与钟身锚点尺寸错误');
  for(const id of ['keeper','smith','mentor','wanderer','xiaohe','aether','sangjiu']){
    const sheet=add('ui','v7:expr:'+id,'assets/v7/expr-'+id+'.webp');
    assert.deepEqual([sheet.width,sheet.height],[1024,1024],'V7 核心人物表情图集尺寸错误 '+id);
  }
  for(const id of ['rootwarden','bellsaint','tidalwidow','frostking','sunbeast','ringless']){
    const art=add('ui','v7:boss:'+id,'assets/v7/boss-'+id+'.webp');
    assert.deepEqual([art.width,art.height],[512,512],'V7 主线首领亮相立绘尺寸错误 '+id);
  }
  for(const id of ['rekindle','break','shared_dawn']){
    const art=add('ui','v7:ending:'+id,'assets/v7/ending-'+id+'.webp');
    assert.deepEqual([art.width,art.height],[1280,720],'V7 终局全屏原画尺寸错误 '+id);
  }
  for(const id of ['tidalwell','bonepass','sunworks','hollowthrone']){
    const arena=scalar('bg:v7-arena-'+id,'v7/arena-'+id+'.webp');
    assert.deepEqual([arena.width,arena.height],[1536,768],'V7 主线首领决战场原画尺寸错误 '+id);
  }
  for(const slug of ['comb','pendulum','keel','whiteout','sluice','masque']){
    const socketPath='src/game/animation/cross-'+slug+'.json';
    const poses=json(socketPath);
    const sheet=add('phaser','actor:cross-'+slug,'assets/crossings/'+slug+'.webp','spritesheet');
    assert.deepEqual([sheet.width,sheet.height,poses.length],[1280,960,12],slug+' 守将动作表布局');
    for(const [i,pose] of poses.entries()){
      assert(pose.length===7&&pose.every(n=>Number.isInteger(n)&&n>=0&&n<320)&&pose[1]>pose[2],
        slug+' 守将身体或武器挂点越界 '+i);
    }
    Object.assign(sheet,{frameWidth:320,frameHeight:320,frames:12});
    manifest.animationSources.push({path:socketPath,sha256:sha(file(socketPath))});
    const art=scalar('bg:v73-court-'+slug,'v7/court-'+slug+'.webp');
    assert.deepEqual([art.width,art.height],[1774,887],slug+' 炉纹决战场地平线变更');
  }
  const v7Props=add('phaser','v7:props-atlas','assets/v7/props-atlas.webp','spritesheet');
  assert.deepEqual([v7Props.width,v7Props.height],[1280,512],'V7 互动机关图集尺寸错误');
  Object.assign(v7Props,{frameWidth:256,frameHeight:256,frames:10});
  add('ui','font:ashen','assets/ashen-serif.woff','font');
  const fontPages=readdirSync(resolve(root,'assets/fonts')).filter(name=>/^ashen-[a-z0-9-]+\.woff2$/.test(name)).sort();
  const fontCss=file('src/ui/ashen-fonts.css').toString('utf8');
  const usedFonts=Array.from(fontCss.matchAll(/\/assets\/fonts\/(ashen-[a-z0-9-]+\.woff2)/g),m=>m[1]).sort();
  assert.deepEqual(fontPages,usedFonts,'离线 WOFF2 与字体样式引用不一致');
  assert(fontPages.includes('ashen-hall.woff2'),'名册字体缺失');
  for(const name of fontPages){
    const path='assets/fonts/'+name;
    assert.equal(file(path).toString('ascii',0,4),'wOF2',name+' 字体格式错误');
    add('ui','font:'+name.slice(0,-6),path,'font');
  }
  // The five music programmes are raw local streams. The optional phase rhythm
  // is a one-shot from the boss arrangement, not a sixth song or a Foley variant.
  let scoreBytes=0;
  for(const id of ['town','dungeon','vault','boss','ending']){
    const path='assets/audio/bgm/bgm-'+id+'.ogg',raw=file(path);
    assert.equal(raw.toString('ascii',0,4),'OggS',path);
    const h=raw.indexOf('OpusHead');assert(h>=0&&h<100&&raw[h+9]===2,path+' must be stereo Ogg/Opus');
    assert.equal(raw.readUInt32LE(h+12),48000,path+' expected a 48 kHz master');
    const track=add('webaudio','bgm:'+id,path,'audio');
    assert(track.bytes<=800000,path+' exceeds 800 kB');scoreBytes+=track.bytes;
  }
  assert(scoreBytes<=4000000,'offline score exceeds the 4 MB budget');
  const phaseDrum='assets/audio/bgm/boss-phase-drum.ogg';
  assert.equal(file(phaseDrum).toString('ascii',0,4),'OggS',phaseDrum);
  add('webaudio','bgm-hit:phase-drum',phaseDrum,'audio');
  const impacts=json('src/game/audio/impact-samples.json');
  for(const [group,clips] of Object.entries(impacts)){
    assert.equal(clips.length,3,group+' 需要三种实际采样');
    for(const [n,clip] of clips.entries()){
      const path='assets/audio/sfx/'+clip;
      assert.equal(file(path).toString('ascii',0,4),'OggS');
      add('webaudio','sfx:'+group+':'+n,path,'audio');
    }
  }
  // Keep all authoring checks and visibility hashes on the originals. A change
  // to a source invalidates the transport filename, even with --write.
  for(const original of [...manifest.files]){
    const preview=musterCopy(original);
    if(preview){
      const thumb=add('ui','muster:'+original.key,preview.path);
      assert.deepEqual([thumb.width,thumb.height],[preview.width,preview.height],original.key+' 选角预览尺寸不匹配');
      thumb.sourceSha256=original.sha256;
    }
    const delivery=deliveryFor(original);
    if(!delivery)continue;
    const copy=add('transport','transport:'+original.key,delivery.path);
    assert.deepEqual([copy.width,copy.height],[original.width,original.height],original.key+' 传输图尺寸不匹配');
    assert(copy.bytes<original.bytes,original.key+' 传输图未减小');
    original.delivery=copy.path;
  }
  manifest.files.sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
  return manifest;
}
try {
  const built=inventory();
  if(process.argv.includes('--write')){
    writeFileSync(resolve(root,manifestName),JSON.stringify(built,null,2)+'\n');
  } else {
    const saved=json(manifestName);
    for(const f of built.files){
      const stored=saved.files.find(s=>s.key===f.key);
      assert.deepEqual(stored,f,'清单与实际文件不匹配 '+f.path);
    }
    assert.deepEqual(saved,built,'资源清单条目或动画锚点已变更');
    const masks=json('src/game/animation/visibility-data.json');
    const foreground=new Set(['prop:cage','prop:lead-seal-desk','prop:lead-seal-desk-open','npc:wanderer']);
    const authored=built.files.filter(f=>f.consumer==='phaser'&&(f.key.startsWith('actor:')||['vault:actors','vault:movement','vault:boss-poses','vault:enemy-roles','vault:guardian-empty','vault:guardian-empty-movement'].includes(f.key)||foreground.has(f.key)));
    assert.deepEqual([masks.columns,masks.rows],[24,24],'实战遮挡采样尺寸漂移');
    assert.deepEqual(Object.keys(masks.bakedFrom??{}).sort(),authored.map(f=>f.key).sort(),'实战遮挡预烘索引过期；请运行 tools/bake_visibility.py');
    for(const f of authored){
      assert.equal(masks.bakedFrom[f.key],f.sha256,'实战遮挡预烘未与原图同步 '+f.key);
      assert.equal(Buffer.from(masks.sheets[f.key]??'','base64').length,72*(f.frames??1),'实战遮挡预烘帧数不匹配 '+f.key);
    }
  }
  const shots=built.files.filter(f=>f.kind==='spritesheet');
  console.log('已校验 '+built.files.length+' 个实际资源，'+shots.length+' 张图集，'+shots.reduce((n,f)=>n+f.frames,0)+' 个载入帧。');
} catch(error){console.error(error.message);process.exitCode=1;}
