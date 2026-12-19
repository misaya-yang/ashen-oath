import {attachPack} from './sheetPacks';
import {queueCompact} from './compactSheets';
import {takeCombatSheet} from './combatWarmup';
import {registerRegionalFrames} from './regionalFrames';
import Phaser from 'phaser';
import type { ClassId, EnemyDefinition, ProfessionId } from '../../shared/types';
import { content } from '../../data/content';
import { firstExpedition, rigSheets } from './rigSheets';
import motionData from './motion-data.json';
import {resolveDisplayFrame,isSwordTrimPage,isOriginalSwordSheet,rememberSwordTrimFailure,swordTrimComplete,swordTrimPages,usesSwordTrim,type SwordTrimFailure} from './swordTrim';
import {VAULT_ACTORS,VAULT_BOSS_POSES,VAULT_ENEMY_ROLES,VAULT_MOVEMENT,VAULT_ROOM} from './vaultArt';
import {roomPaintings} from './roomPaintings';
import {frontierScene} from './frontierScenery';
import {prepareSwordTrimRaster} from './swordTrimRaster';

export interface Atlas {layout:number[];grips:number[][];tips:number[][]}
export const motions:Readonly<Record<string,Atlas>>=motionData;
interface LoadEntry {consumer:string;sha256?:string;key:string;path:string;bytes:number;delivery?:string;kind:string;frameWidth?:number;frameHeight?:number;frames?:number}
interface AssetList {files:LoadEntry[]}
const manifestKey='ashen-v2-assets';
/** The boot manifest is already resident before any expedition. Count bytes
 * received, including partial atlas downloads, not one vote per file. */
export function sceneDownload(scene:Phaser.Scene,report:(fraction:number)=>void){
  const manifest=scene.cache.json.get(manifestKey) as AssetList;
  const entries=new Map(manifest.files.map(f=>[f.path,f]));
  const files=new Map<Phaser.Loader.File,{size:number;received:number}>();
  let total=0,received=0;
  const add=(_key:string,_type:string,_loader:Phaser.Loader.LoaderPlugin,file:Phaser.Loader.File)=>{
    const entry=entries.get(String(file.url));
    if(entry)attachPack(file,entry.sha256,fraction=>{if(scene.load.inflight?.has(file))update(file,fraction*.95);});
    const size=entry?.bytes??1;
    files.set(file,{size,received:0});total+=size;
  };
  const update=(file:Phaser.Loader.File,fraction:number)=>{
    const item=files.get(file);
    if(!item||!Number.isFinite(fraction))return;
    const next=Math.min(1,fraction)*item.size;
    if(next<=item.received)return;
    received+=next-item.received;item.received=next;
    report(received/total);
  };
  const finish=(file:Phaser.Loader.File)=>update(file,1);
  const loader=scene.load;
  loader.on('addfile',add);loader.on('fileprogress',update);loader.on('load',finish);
  return ()=>{loader.off('addfile',add);loader.off('fileprogress',update);loader.off('load',finish);};
}
const manifestPending=new WeakSet<Phaser.Loader.LoaderPlugin>();
const trimPending=new WeakSet<Phaser.Loader.LoaderPlugin>();
const firstReceiver='stage:light:d_rootcourt_path';
export const isOptionalRoomPainting=(key:string)=>key===firstReceiver;
const roomTextures=new Set([...Object.values(roomPaintings).flatMap(x=>[x.texture,...x.props??[]]),firstReceiver]);
export function releaseRoomPaintings(scene:Phaser.Scene,keep:ReadonlySet<string>=new Set()){
  for(const key of roomTextures)if(!keep.has(key)&&scene.textures.exists(key))scene.textures.remove(key);
}
// Profession ink has the same lifetime as its actor, not the Boot scene.
const isActorBound=(key:string)=>/^(actor|motion|hero|hand|role-ink):/.test(key);
const addCurated=(keys:Set<string>,id:string)=>{for(const sheet of Object.values(rigSheets['v3_'+id]??{}))keys.add(sheet.key);};
function queueOriginal(scene:Phaser.Scene,data:AssetList,keep:(key:string)=>boolean):void{
  for(const e of data.files){
    if(e.consumer!=='phaser'||!keep(e.key)||scene.textures.exists(e.key))continue;
    if(e.kind==='spritesheet'&&e.frameWidth&&e.frameHeight&&e.frames){
      const path=e.delivery??e.path,config={frameWidth:e.frameWidth,frameHeight:e.frameHeight,endFrame:e.frames-1};
      const image=takeCombatSheet(path);
      if(queueCompact(scene,e.key,path,e.sha256,config,image))continue;
      if(image&&Math.floor(image.naturalWidth/e.frameWidth)*Math.floor(image.naturalHeight/e.frameHeight)>=e.frames&&
        scene.textures.addSpriteSheet(e.key,image,config))continue;
      scene.load.spritesheet(e.key,path,config);
    }else scene.load.image(e.key,e.delivery??e.path);
  }
}
function queueSwordTrim(scene:Phaser.Scene,data:AssetList):void{
  const loader=scene.load;
  // A pack is one residency decision. No actor may draw from partly loaded physical pages.
  if(trimPending.has(loader)||swordTrimComplete(scene))return;
  const pages=swordTrimPages.filter(page=>!scene.textures.exists(page.key));
  trimPending.add(loader);
  let switching=false;
  const fail=(key:string,reason:SwordTrimFailure)=>{
    if(switching||!rememberSwordTrimFailure(scene.game,key,reason))return;
    switching=true;
    // The failed file is still in Phaser's processing lifecycle. Add the
    // original atlas files before that loader checks for an empty queue.
    queueOriginal(scene,data,isOriginalSwordSheet);
  };
  const onError=(file:Phaser.Loader.File)=>{
    if(isSwordTrimPage(file.key))fail(file.key,'download');
  };
  const onAdd=(key:string,type:string,_loader:Phaser.Loader.LoaderPlugin,file:Phaser.Loader.File)=>{
    if(type!=='image')return;
    const p=pages.find(page=>page.key===key);if(!p)return;
    const decodeError=file.onProcessError,processComplete=file.onProcessComplete;
    // Phaser 4 does not emit loaderror for Blob/Image decoding failures.
    // Observe only our individual ImageFiles, never globally patch Phaser.
    file.onProcessError=function(){fail(key,'decode');decodeError.call(this);};
    file.onProcessComplete=function(){
      const info=this.data as HTMLImageElement;
      if(info.naturalWidth!==p.width||info.naturalHeight!==p.height){
        fail(key,'dimensions');decodeError.call(this);return;
      }
      processComplete.call(this);
    };
  };
  const clear=()=>{
    loader.off('loaderror',onError);loader.off('addfile',onAdd);loader.off('complete',clear);
    scene.events.off('shutdown',clear);trimPending.delete(loader);
    if(switching)for(const page of swordTrimPages)dropActorTexture(scene,page.key);
  };
  // Add/ProcessError hooks must already be attached when atlas queues each ImageFile.
  loader.once('complete',clear);scene.events.once('shutdown',clear);
  loader.on('loaderror',onError);loader.on('addfile',onAdd);
  for(const page of pages){
    const copy=data.files.find(f=>f.key===page.key)?.delivery;
    loader.atlas(page.key,copy??page.image,page.atlas);
  }
}
function queue(scene:Phaser.Scene,keep:(key:string)=>boolean):void{
  const files=(data:AssetList)=>{
    const wantsTrim=swordTrimPages.some(page=>keep(page.key));
    if(wantsTrim&&usesSwordTrim(scene)){
      if(prepareSwordTrimRaster(scene.game))queueSwordTrim(scene,data);
      else rememberSwordTrimFailure(scene.game,'sword-trim-raster','renderer');
    }
    queueOriginal(scene,data,wantsTrim&&!usesSwordTrim(scene)?key=>keep(key)||isOriginalSwordSheet(key):keep);
  };
  if(scene.cache.json.exists(manifestKey)){files(scene.cache.json.get(manifestKey) as AssetList);return;}
  scene.load.once('filecomplete-json-'+manifestKey,(_k:string,_t:string,data:AssetList)=>files(data));
  if(!manifestPending.has(scene.load)){
    manifestPending.add(scene.load);
    scene.load.once('filecomplete-json-'+manifestKey,()=>manifestPending.delete(scene.load));
    scene.load.json(manifestKey,'assets/manifest-v2.json');
  }
}
const titleBackdropKeys=new Set(['bg:sanctuary']);
/** Title and the character picker do not need the expedition texture catalogue. */
declare global {
 interface Window {ashenOpening?:Promise<[AssetList,HTMLImageElement]|null>}
}
export function preloadTitleVisuals(scene:Phaser.Scene):void{
 const opening=window.ashenOpening;
 if(!opening){queue(scene,key=>titleBackdropKeys.has(key));return;}
 delete window.ashenOpening;
 const request=opening;
 class Opening extends Phaser.Loader.File {
  override load(){
   const loader=this.loader;
   void request.then(result=>{
    if(!loader.inflight.has(this))return;
    if(!result){loader.nextFile(this,false);return;}
    const [data,image]=result;
    const bg=Array.isArray(data?.files)&&data.files.find(f=>f.key==='bg:sanctuary');
    if(!bg||!image.naturalWidth){loader.nextFile(this,false);return;}
    scene.cache.json.add(manifestKey,data);
    const path=bg.delivery??bg.path;
    if(new URL(path,document.baseURI).href===image.src)scene.textures.addImage(bg.key,image);
    else scene.load.image(bg.key,path);
    loader.nextFile(this,true);
   });
  }
 }
 scene.load.addFile(new Opening(scene.load,{type:'opening',cache:false,key:manifestKey,url:'assets/manifest-v2.json'}));
}
export function preloadVisuals(scene:Phaser.Scene):void{queue(scene,key=>!isActorBound(key)&&!roomTextures.has(key));}
function addRig(scene:Phaser.Scene,keys:Set<string>,id:string):void{
  if(id==='hero_sword'&&usesSwordTrim(scene)){
    for(const page of swordTrimPages)keys.add(page.key);
  }else if(rigSheets[id]){
    for(const sheet of Object.values(rigSheets[id]))keys.add(sheet.key);
  }else keys.add('motion:'+id);
}
// Map and results overlays can be opened several times in one expedition.
// Keep just this hero's sheets until a different loadout or the hall is entered.
const currentHero=new WeakMap<Phaser.Game,ReadonlySet<string>>();
export function releaseEnemies(scene:Phaser.Scene){
 releaseActorTextures(scene,currentHero.get(scene.game));
}
const registered=new WeakMap<Phaser.Textures.Texture, string[]>();
function dropActorTexture(scene:Phaser.Scene,key:string):void{
  if(!scene.textures.exists(key))return;
  const texture=scene.textures.get(key);
  for(const name of registered.get(texture)??[])if(scene.anims.exists(name))scene.anims.remove(name);
  registered.delete(texture);scene.textures.remove(key);
}
export function releaseActorTextures(scene:Phaser.Scene,keep:ReadonlySet<string>=new Set()):void{
  for(const key of scene.textures.getTextureKeys())if(isActorBound(key)&&!keep.has(key))dropActorTexture(scene,key);
}
export interface SceneTextureScope {
  mode:'town'|'dungeon'|'training';
  regionKey?:string;
  floorKey?:string;
  panorama?:string;
  npcs?:readonly string[];
  props?:readonly string[];
  includeConfluence?:boolean;
}
const CORE_PROPS=['prop:vault-portal-open','prop:vault-votive'];
const SURFACE_PROPS=['prop:root','prop:column','prop:grave','prop:fence','prop:waterside','prop:banner','prop:grace'];
const COMBAT_ONLY_PROPS=new Set([
  'prop:vault-portal-locked','prop:vault-chest','prop:vault-chest-open','prop:vault-relic','prop:survey-arch',
]);
// Keep playable weapon, projectile and ground effects available on the
// first input in town. Enemy telegraphs and large set pieces stay scoped.
const PLAYER_VFX=['spell:ink','vault:brush','vault:projectiles','vault:cast-and-quake','vault:crescendo'] as const;
const BATTLE_VFX=['vault:omens','vault:apparitions','vault:invocations'] as const;
/** Warm only the sheets used by every class on a combat route. */
export function combatPreloads(scene:Phaser.Scene){
  const manifest=scene.cache.json.get(manifestKey) as AssetList;
  const wanted=new Set<string>([...PLAYER_VFX,...BATTLE_VFX]);
  return manifest.files.filter(f=>wanted.has(f.key)&&!scene.textures.exists(f.key))
    .map(f=>f.delivery??f.path);
}
const VAULT_SCENERY_BASE=['vault:paving','vault:arch','vault:reliquary','vault:gargoyle','vault:pier'] as const;
const VAULT_BOSS_IDS=new Set(['vault-castellan','vault-choirmaster','vault-beast']);
const VAULT_SPECIALIST_IDS=new Set(['vault-summoner','vault-bombardier']);
const VAULT_FOE_IDS=new Set([
  'vault-marauder','vault-sentinel','vault-marksman','vault-acolyte','vault-hound',
  'vault-castellan','vault-choirmaster','vault-beast','vault-summoner','vault-bombardier',
]);
const isScopedWorldKey=(key:string)=>
  !titleBackdropKeys.has(key)&&(/^(bg|floor|npc|prop):/.test(key)||key.startsWith('vault:'));
function releaseUnusedScoped(scene:Phaser.Scene,keep:ReadonlySet<string>):void{
  for(const key of scene.textures.getTextureKeys()){
    if(isScopedWorldKey(key)&&!keep.has(key))scene.textures.remove(key);
  }
}
export function preloadCombatActors(scene:Phaser.Scene,job:ClassId,enemies:readonly EnemyDefinition[],roomSceneId?:string,profession?:ProfessionId,scope?:SceneTextureScope):void{
  const painting=roomSceneId?roomPaintings[roomSceneId]:undefined;
  const frontier=frontierScene(roomSceneId);
  const roomKeep=new Set(painting?[painting.texture,...painting.props??[]]:[]);
  if(frontier){
    roomKeep.add(frontier.sky);
    for(const prop of frontier.props)roomKeep.add(prop);
  }
  if(roomSceneId==='d_rootcourt_path')roomKeep.add(firstReceiver);
  releaseRoomPaintings(scene,roomKeep);
  const keep=new Set<string>(),visited=new Set<string>();
  const combat=scope?.mode!=='town';
  keep.add('role-ink:'+(profession??job));
  if(profession){
    keep.add('actor:discipline:'+profession);
    keep.add(VAULT_ACTORS);
    keep.add(VAULT_MOVEMENT);
    if(profession==='guardian'){
      keep.add('vault:guardian-empty');keep.add('vault:guardian-empty-movement');
      keep.add('vault:guardian-shell');keep.add('vault:flying-shield');
    }else if(profession==='assassin')keep.add('vault:assassin-echo');
    else if(profession==='paladin')keep.add('vault:paladin-banner');
    else if(profession==='priest')keep.add('vault:priest-banner');
  }else{
    addRig(scene,keep,job==='swordsman'?'hero_sword':'mage');
    if(combat&&job==='swordsman')addCurated(keep,'hero_sword');
  }
  currentHero.set(scene.game,new Set(keep));
  const visit=(d:EnemyDefinition)=>{
    if(visited.has(d.id))return;
    visited.add(d.id);
    const native=firstExpedition[d.id];
    if(VAULT_FOE_IDS.has(d.visualId)||d.visualId==='votive')keep.add(VAULT_ACTORS);
    if(VAULT_BOSS_IDS.has(d.visualId))keep.add(VAULT_BOSS_POSES);
    if(VAULT_SPECIALIST_IDS.has(d.visualId))keep.add(VAULT_ENEMY_ROLES);
    if(d.visualId.startsWith('actor:'))keep.add(d.visualId);
    else if(native&&rigSheets[native]){addRig(scene,keep,native);addCurated(keep,native);}
    else keep.add('motion:'+d.visualId.replace(/^(enemy|boss)[:-]/,''));
    for(const move of d.moves){
      if(move.summon&&content.enemies[move.summon])visit(content.enemies[move.summon]);
      if(move.kind==='ritual'&&move.mechanic==='root'){
        if(rigSheets.rootnode)addRig(scene,keep,'rootnode');else keep.add('motion:caster');
      }
    }
  };
  for(const d of enemies)visit(d);
  releaseActorTextures(scene,keep);
  if(!scope){
    queue(scene,key=>keep.has(key)||roomKeep.has(key)||(!isActorBound(key)&&!roomTextures.has(key)));
    return;
  }
  for(const key of titleBackdropKeys)keep.add(key);
  for(const key of CORE_PROPS)keep.add(key);
  for(const key of roomKeep)keep.add(key);
  if(roomSceneId===VAULT_ROOM){
    keep.add(scope.panorama?'vault:'+scope.panorama:'vault:nave');
    for(const key of VAULT_SCENERY_BASE){
      if(scope.panorama&&(key==='vault:arch'||key==='vault:reliquary'))continue;
      keep.add(key);
    }
  }else{
    for(const key of SURFACE_PROPS)keep.add(key);
    if(!combat)keep.add('prop:vault-notice-board');
    if(scope.regionKey&&!painting&&!frontier)keep.add('bg:'+scope.regionKey);
    if(scope.floorKey&&!painting&&!['greyharbor','moonquay','frostwatch'].includes(scope.regionKey??''))keep.add('floor:'+scope.floorKey);
  }
  if(roomSceneId==='d_rootcourt_path')keep.add('prop:charcoal-camp');
  else if(roomSceneId==='d_rootcourt_kiln')keep.add('prop:charcoal-kiln');
  for(const npc of scope.npcs??[])keep.add(npc);
  for(const prop of scope.props??[])keep.add(prop);
  for(const key of PLAYER_VFX)keep.add(key);
  if(combat){
    for(const key of COMBAT_ONLY_PROPS)keep.add(key);
    for(const key of BATTLE_VFX)keep.add(key);
    if(scope.includeConfluence)keep.add('vault:confluence');
  }
  releaseUnusedScoped(scene,keep);
  queue(scene,key=>keep.has(key));
}
/** Preview selections use the same manifests and can also load an explicit comparison group. */
export function preloadPreviewActors(scene:Phaser.Scene,roles:readonly string[]):void{
  const keep=new Set<string>();
  for(const role of roles)addRig(scene,keep,role==='swordsman'?'hero_sword':role);
  releaseActorTextures(scene,keep);queue(scene,key=>keep.has(key));
}
/** Register only resident textures, once per texture lifetime. Game playback samples frames on the simulation clock. */
export function registerClips(scene:Phaser.Scene):void{
  registerRegionalFrames(scene);
  function register(key:string,clips:ReadonlyArray<readonly [string,number,number,number,boolean]>){
    if(!scene.textures.exists(key))return;
    const texture=scene.textures.get(key);if(registered.has(texture))return;
    const names:string[]=[];
    for(const [id,start,n,fps,loop] of clips){
      const name=key+'/'+id;
      if(!texture.has(String(start+n-1)))throw new Error('动作清单超过实际图集：'+name);
      if(!scene.anims.exists(name))scene.anims.create({key:name,frames:scene.anims.generateFrameNumbers(key,{start,end:start+n-1}),frameRate:fps,repeat:loop?-1:0});
      names.push(name);
    }
    registered.set(texture,names);
  }
  for(const role of Object.values(rigSheets))for(const sheet of Object.values(role))
    register(sheet.key,[[sheet.id,0,sheet.frames.length,sheet.fps,sheet.loop]]);
  if(usesSwordTrim(scene)&&swordTrimComplete(scene)){
    const textures=swordTrimPages.map(page=>scene.textures.get(page.key));
    if(!textures.some(texture=>registered.has(texture))){
      const names:string[]=[];
      for(const sheet of Object.values(rigSheets.hero_sword)){
        const name=sheet.key+'/'+sheet.id;
        const frames=sheet.frames.map((_,i)=>resolveDisplayFrame(scene,sheet.key,i));
        if(!frames.every(frame=>isSwordTrimPage(frame.key)))throw new Error('女剑士无损页和原图集混用。');
        if(!scene.anims.exists(name))scene.anims.create({key:name,frames,frameRate:sheet.fps,repeat:sheet.loop?-1:0});
        names.push(name);
      }
      // Pages are retained/evicted together and share the same logical clips.
      for(const texture of textures)registered.set(texture,names);
    }
  }
  for(const id of Object.keys(motions))if(id!=='mage')register('motion:'+id,[
    ['idle',0,4,5,true],['walk',4,8,14,true],['attack',12,13,22,false],['cast',25,13,22,false],['hurt',38,6,22,false],['down',44,5,18,false]
  ]);
}
