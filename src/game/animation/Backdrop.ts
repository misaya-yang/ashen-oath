import Phaser from 'phaser';
import {apronPieces,cityDeck,livingScenery,paintFootShade,paintLivingPatch,paintStageLight,stageFamily} from './stageDepth';
import type {RoomDefinition} from '../../data/content';
import {roomPaintings} from './roomPaintings';
import {frontierScene,paintFrontier,paintMote} from './frontierScenery';
import {VAULT_NAVE,VAULT_ROOM} from './vaultArt';
import {FIELD_GRADE,paintFieldAtmosphere,paintLowBand} from './stageGrade';

export const backgrounds: Record<string,string> = Object.fromEntries(
  ['sanctuary','ashwood','bellcrypt','drowned','frostpeak','sunforge','throne'].map(id=>[id,`assets/bg-${id}-hd.webp`])
);
for(const id of ['greyharbor','moonquay','frostwatch'])backgrounds[id]=`assets/world/town-${id}-stage.webp`;
export const floorRegions=['sanctuary','ashwood','bellcrypt','drowned','frostpeak','sunforge','throne'];
const props:Record<string,string[]>={sanctuary:['column','grave'],ashwood:['root','fence'],bellcrypt:['column','grave'],drowned:['waterside','column'],frostpeak:['grave','fence'],sunforge:['root','column'],throne:['column','grave']};

type RootStage='path'|'kiln';
// The original scenery's road edge is painted in front of the rear walk
// lane in this one room. Move backplane and its kiln to the same rear verge.
const kilnBackplaneOffset=64;
const kilnFloorFeatherTop=244;
const cloisterRearFloorTop=288,cloisterRearFloorHeight=162;

type Ctx=CanvasRenderingContext2D;
const rootStage=(sceneId?:string):RootStage|undefined=>sceneId==='d_rootcourt_path'?'path':sceneId==='d_rootcourt_kiln'?'kiln':undefined;
const works={
  path:{key:'prop:charcoal-camp',fallback:'prop:banner',x:651,y:387,w:228,footInset:7,tint:0xddd2d3},
  kiln:{key:'prop:charcoal-kiln',fallback:'prop:column',x:896,y:407,w:332,footInset:21,tint:0xdacbd0},
} as const;

function contact(c:Ctx){
  c.save();c.translate(64,16);c.scale(64,16);const feather=c.createRadialGradient(0,0,0,0,0,1);
  feather.addColorStop(0,'rgba(6,5,10,.88)');feather.addColorStop(.52,'rgba(10,8,14,.58)');feather.addColorStop(.82,'rgba(14,11,18,.22)');feather.addColorStop(1,'rgba(18,14,20,0)');
  c.fillStyle=feather;c.fillRect(-1,-1,2,2);c.restore();
}
/** A single feathered mid-value strip counterweights the very busy painted roots and paving.
 * It sits below ALL actors and warning VFX; none of their pixels are post-processed. */
function atmosphere(c:Ctx,stage:RootStage){
  const rgb=stage==='kiln'?'107,110,119':'110,103,112';
  const band=c.createLinearGradient(0,0,0,360);
  const stops:[number,string][]=[
    [0,`rgba(${rgb},0)`],[.22,`rgba(${rgb},0)`],[.38,`rgba(${rgb},.13)`],[.54,`rgba(${rgb},.36)`],
    [.7,`rgba(${rgb},.39)`],[.84,`rgba(${rgb},.20)`],[1,`rgba(${rgb},0)`]
  ];
  for(const [at,color] of stops)band.addColorStop(at,color);
  c.fillStyle=band;c.fillRect(0,0,4,360);
}

export class Backdrop{
  private sky:Phaser.GameObjects.Image;
  private items:Phaser.GameObjects.GameObject[]=[];
  private floor:Phaser.GameObjects.TileSprite | undefined;
  private artOffset=0;
  private farTravel?:number;
  private skyBaseY=0;
  private footInk?:string;
  private breathing?:{image:Phaser.GameObjects.Image;p:typeof livingScenery[string];sourceW:number;sourceH:number;last:number};
  private floorBaseY=318;
  private floorRepeat=1;
  private sourceFloor?:string;
  private quietFloor?:string;
  private gradePlate?:Phaser.GameObjects.Image;
  private floorBands:Phaser.GameObjects.Image[]=[];
  private paintedFloors:Phaser.GameObjects.Image[]=[];
  private softened?:boolean;
  private gradeBaked=false;
  private plates:string[]=[];
  private drift?:{motes:Phaser.GameObjects.Image[];rise:number;wind:number;phase:number};
  private combatVeil?:Phaser.GameObjects.Image|Phaser.GameObjects.Rectangle;
  constructor(private readonly scene:Phaser.Scene,regionId:string,private readonly width:number,townId?:string,roomSceneId?:string,panorama?:RoomDefinition['panorama']){
    const key=townId&&backgrounds[townId]?townId:backgrounds[regionId]?regionId:'sanctuary';
    const title=scene.sys.settings.key==='Title',city=['greyharbor','moonquay','frostwatch'].includes(key);
    // Paint is room-local; the previous Vault marker must never leak through this early return.
    scene.registry.set('ash:paintedRoom',roomSceneId??'');
    scene.registry.set('ash:biomeRegion',roomSceneId===VAULT_ROOM?'vault':key);
    const painting=roomSceneId&&!title&&!city?roomPaintings[roomSceneId]:undefined;
    if(painting&&painting.region===key&&scene.textures?.exists?.(painting.texture)){
      // The painted back wall and floor share one projection. Anchor it to world
      // coordinates so the floor does not slip under feet as the camera tracks.
      // Nothing coded into the art indicates a safe or dangerous spot: boss beats move.
      this.sky=scene.add.image(0,0,painting.texture).setName(painting.name)
        .setOrigin(0).setDisplaySize(Math.max(width,1280),720).setDepth(-1000);
      this.items.push(this.sky);this.paintedFloors.push(this.sky);
      if(painting.foreground)this.foreground(key,roomSceneId!);
      return;
    }
    const vaultFarKey=panorama?'vault:'+panorama:VAULT_NAVE;
    if(roomSceneId===VAULT_ROOM&&(scene.textures.exists(vaultFarKey)||scene.textures.exists(VAULT_NAVE))){
      // A full-width texture used to cross 562 px while the camera travelled
      // just 294 px. Keep the distant layer slower than the .59 arch layer.
      this.farTravel=.34;
      const far=scene.textures.exists(vaultFarKey)?vaultFarKey:VAULT_NAVE;
      this.sky=scene.add.image(0,0,far).setName('vault:far-nave')
        .setOrigin(0).setDisplaySize(1890,436).setScrollFactor(0).setDepth(-1000);
      this.skyBaseY=-22;
      this.artOffset=(this.sky.displayWidth-1280-48-(width-1280)*this.farTravel)/2;
      if(panorama)this.sky.setTint(0xb8b7bd);
      this.floorBaseY=306;
      this.floor=scene.add.tileSprite(-24,this.floorBaseY,1328,446,'vault:paving')
        .setOrigin(0).setDepth(-740).setScrollFactor(0);
      this.items.push(this.sky,this.floor);
      const strata=[
        {key:'arch',first:400,y:407,height:370,travel:.59,depth:-763,tint:0x8499a1},
        {key:'reliquary',first:740,y:402,height:141,travel:.78,depth:-727,tint:0xa8aab0},
        {key:'gargoyle',first:39,y:408,height:408,travel:.93,depth:-716,tint:0xa9acb6},
        {key:'pier',first:1177,y:415,height:432,travel:1,depth:-714,tint:0x89939f},
      ];
      for(const {key,first,y,height,travel,depth,tint} of strata){
        if(panorama&&(key==='reliquary'||key==='arch'))continue;
        for(let x=first;x<width+205;x+=1180){
          const prop=scene.add.image(x,y,'vault:'+key).setName('vault:scenery:'+key)
            .setOrigin(.5,1).setScrollFactor(travel,1).setDepth(depth).setTint(tint);
          prop.setScale(height/prop.height);
          this.items.push(prop);
        }
      }
      return;
    }
    const place=title||city?undefined:frontierScene(roomSceneId);
    const bgTexKey=title?'bg:title':place?.sky??'bg:'+key;
    const bgTex=scene.textures?.get?.(bgTexKey);
    if(bgTex?.source?.[0])bgTex.setFilter?.(Phaser.Textures.FilterMode.LINEAR);
    this.sky=scene.add.image(0,0,bgTexKey).setName('stage:far-paint').setOrigin(0).setScrollFactor(0).setDepth(-1000);
    if(title){this.sky.setDisplaySize(1280,720);this.items.push(this.sky);return;}
    if(place?.horizon){
      // Stretch only the painted apron below the far verge. It follows
      // the world exactly. The skyline travels at half the camera speed.
      const src=bgTex.getSourceImage() as HTMLImageElement;
      const apron=width+48,top=307,cut=place.horizon;
      this.farTravel=.5;
      this.skyBaseY=-28;
      this.sky.setDisplaySize(1328+(width-1280)*this.farTravel,(top+28)*src.height/cut)
        .setPosition(-24,this.skyBaseY);
      const deck=this.plate('apron:'+roomSceneId,apron,468,c=>{
        c.drawImage(src,0,cut,src.width,src.height-cut,0,0,apron,468);
        c.globalCompositeOperation='destination-in';
        const feather=c.createLinearGradient(0,0,0,58);
        feather.addColorStop(0,'transparent');feather.addColorStop(1,'black');
        c.fillStyle=feather;c.fillRect(0,0,apron,468);
        c.globalCompositeOperation='source-over';
      },'frontier:');
      if(deck){
        const ground=scene.add.image(-24,top,deck).setOrigin(0).setDepth(-700);
        this.items.push(ground);this.paintedFloors.push(ground);
      }
      this.items.push(this.sky);
      this.addDrift(place);
      return;
    }
    if(place?.staging||place?.sky.startsWith('vault:')||place?.sky.startsWith('bg:survey-')){
      const wide=place.sky.startsWith('vault:');
      this.skyBaseY=wide?-24:place.staging?-25:-64;
      this.sky.setDisplaySize(wide?1940:1570,wide?444:place.staging?862:884);
      this.farTravel=Math.min(.31,(this.sky.displayWidth-1328)/Math.max(width-1280,1));
      this.artOffset=(this.sky.displayWidth-1328-this.farTravel*(width-1280))/2;
      this.sky.setPosition(-24-this.artOffset,this.skyBaseY);
    }
    else if(city){this.skyBaseY=-12;this.sky.setDisplaySize(1474,744).setX(-24).setY(this.skyBaseY);}
    else{this.skyBaseY=-218;this.sky.setDisplaySize(1482,768).setX(-24).setY(this.skyBaseY);}
    this.items.push(this.sky);
    if(bgTexKey==='bg:'+key)this.addLivingDetail(key,bgTex);
    if(city){
      const src=bgTex?.getSourceImage();
      if(src&&(src instanceof HTMLImageElement||src instanceof HTMLCanvasElement)){
        const height=370,deck=this.plate('deck:'+key,src.width,height,c=>cityDeck(c,src,src.width,src.height,height),'stage-depth:');
        if(deck){
          const ground=scene.add.image(0,this.skyBaseY+744-height,deck).setName('stage:city-pavement').setOrigin(0).setDisplaySize(width,height).setDepth(-711);
          this.items.push(ground);this.paintedFloors.push(ground);
        }
      }
      this.foreground(key,townId??key);return;
    }
    const biome=floorRegions.includes(key)?key:'sanctuary', stage=biome==='ashwood'?rootStage(roomSceneId):undefined;
    // Reposition the feather of the existing paving as well; a literal cliff
    // painted in the source foreground must not look like a blocked route.
    const floorY=stage==='kiln'?kilnFloorFeatherTop:318;
    this.floorBaseY=floorY;
    const floorTex=scene.textures?.get?.('floor:'+biome);
    if(floorTex?.source?.[0])floorTex.setFilter?.(Phaser.Textures.FilterMode.LINEAR);
    this.floor=scene.add.tileSprite(-24,floorY,1328,(stage==='kiln'?720-floorY:450)+32,'floor:'+biome).setOrigin(0).setDepth(-700).setScrollFactor(0);
    this.items.push(this.floor);
    this.foreground(biome,roomSceneId??townId??biome);
    if(place){
      const travel=place.id==='eclipse'?this.farTravel!:place.interior?.84:.69;
      const span=Math.round(1280+Math.max(0,width-1280)*travel);
      const sources=['floor:'+biome,...place.props].map(key=>{
        const source=scene.textures.exists(key)?scene.textures.get(key).getSourceImage():undefined;
        return source instanceof HTMLImageElement||source instanceof HTMLCanvasElement?source:undefined;
      });
      const texture=this.plate('middle:'+roomSceneId,span,478,c=>paintFrontier(c,span,place,...sources),'frontier:');
      if(texture)this.items.push(scene.add.image(0,0,texture).setName('frontier:'+place.id)
        .setOrigin(0).setDepth(-699).setScrollFactor(travel,place.id==='eclipse'?.45:1));
      this.addDrift(place);
      return;
    }
    if(biome==='bellcrypt'&&width===1280&&roomSceneId==='d_belltower_script'&&this.addCloisterRearPaving())return;
    if(stage){
      if(stage==='kiln'){this.artOffset=90;this.skyBaseY=-218-kilnBackplaneOffset;this.sky.setX(-this.artOffset).setY(this.skyBaseY).setTint(0xd7dce1);this.floor.setTint(0xe3e6ea);}
      const work=works[stage],painted=scene.textures.exists(work.key);
      const vergeY=work.y-(stage==='kiln'?kilnBackplaneOffset:0);
      // The source cutouts have different transparent foot margins. Seat each opaque
      // silhouette where the original roadway actually meets the painted verge.
      const foot=this.plate('contact',128,32,contact);
      if(foot)this.items.push(scene.add.image(work.x,vergeY-work.footInset-1,foot)
        .setDisplaySize(work.w*.88,14).setScrollFactor(.72,1).setDepth(-699));
      const landmark=scene.add.image(work.x,vergeY,painted?work.key:work.fallback)
        .setName('rootcourt:landmark:'+stage).setOrigin(.5,1).setScrollFactor(.72,1).setDepth(-698);
      const size=painted?work.w:(stage==='path'?41:100);
      landmark.setScale(size/landmark.width).setTint(work.tint).setAlpha(.97);this.items.push(landmark);
      // One 4-pixel-wide ramp per room, below characters/telegraphs, also softens the landmark feet.
      const veil=this.plate('air:'+stage,4,360,c=>atmosphere(c,stage));
      if(veil)this.items.push(scene.add.image(0,0,veil).setName('rootcourt:air').setOrigin(0).setDisplaySize(1280,720).setScrollFactor(0).setDepth(-695));
      return;
    }
    // Set distant props onto the back edge of the paving. The contact
    // texture is painted once and shared by every prop in this backdrop.
    const footing=this.plate('verge',128,32,contact,'backdrop:');
    for(let index=0;index<=Math.ceil(width/390);index++){
      const hash=Math.sin((index+13)*17.3)*13.7;
      const px=index*385+65+55*Math.cos(hash),py=384+5*Math.sin(hash),height=62+19*Math.cos(hash*.48);
      if(footing)this.items.push(scene.add.image(px,py-2,footing).setDisplaySize(height*.94,11)
        .setDepth(-731).setScrollFactor(.50,1));
      // Ignore loose chips and root tendrils beneath the solid base.
      const propId=props[biome][index%2];
      const base=propId==='column'?.86:propId==='root'?.81:.97;
      const prop=scene.add.image(px,py,'prop:'+propId).setOrigin(.5,base).setDepth(-730).setScrollFactor(.50,1).setAlpha(.80);
      if(prop.height>0)prop.setScale(height/prop.height);
      prop.setFlipX?.(index%2===1);this.items.push(prop);
    }
  }
  private addDrift(place:NonNullable<ReturnType<typeof frontierScene>>){
    const scene=this.scene;
    const light=this.plate('mote',24,24,paintMote,'frontier:');
    if(light){
      const {rise,wind,seed,color}=place;
      const tint=parseInt(color.slice(1),16);
      const motes=Array.from({length:20},(_,i)=>{
        const size=5+i%7;
        return scene.add.image(0,0,light).setScrollFactor(0).setTint(tint)
          .setDepth(-697).setDisplaySize(size,size+Math.max(0,Math.abs(rise)-28)*.31);
      });
      this.items.push(...motes);
      this.drift={motes,rise,wind,phase:seed%139};
    }
  }
  private addLivingDetail(region:string,texture:Phaser.Textures.Texture){
    const p=livingScenery[region];if(!p||!texture?.source?.[0]?.image)return;
    const source=texture.getSourceImage();
    if(!(source instanceof HTMLImageElement||source instanceof HTMLCanvasElement)||source.width<768||source.height<512)return;
    const sx=source.width/768,sy=source.height/512;
    const patch=sx===1&&sy===1?p:{...p,x:Math.round(p.x*sx),y:Math.round(p.y*sy),w:Math.round(p.w*sx),h:Math.round(p.h*sy)};
    if(patch.x+patch.w>source.width||patch.y+patch.h>source.height)return;
    const key=this.plate('breath:'+region,patch.w*4,patch.h*Math.ceil(patch.frames/4),c=>paintLivingPatch(c,source,patch),'stage-depth:');if(!key)return;
    const tex=this.scene.textures.get(key);
    for(let i=0;i<patch.frames;i++)if(!tex.has('phase'+i))tex.add('phase'+i,0,(i%4)*patch.w,Math.floor(i/4)*patch.h,patch.w,patch.h);
    const image=this.scene.add.image(0,0,key,'phase0').setOrigin(0).setScrollFactor(0).setDepth(-999).setName('stage:living-'+patch.kind);
    image.setScale(this.sky.displayWidth/source.width,this.sky.displayHeight/source.height);
    this.breathing={image,p:patch,sourceW:source.width,sourceH:source.height,last:0};this.items.push(image);
  }
  private foreground(region:string,name:string){
    const manager=this.scene.textures,probe=manager.get?.('prop:root');
    // Some texture packs may not contain decor; keep the loaded playfield intact.
    if(!probe?.source?.[0]?.image||!manager.createCanvas)return;
    const family=stageFamily(region);let seed=7;for(let i=0;i<name.length;i++)seed=(Math.imul(seed,31)+name.charCodeAt(i))>>>0;
    const baked='stage:light:'+name;
    const plane=manager.exists(baked)?baked:this.plate('light:'+name,840,212,c=>paintStageLight(c,family,seed),'stage-depth:');
    if(plane)this.items.push(this.scene.add.image(0,348,plane).setName('stage:receiving-light').setOrigin(0).setDisplaySize(this.width,343).setDepth(-690));
    this.footInk=this.plate('foot',120,36,paintFootShade,'stage-depth:');
    for(const piece of apronPieces(family,this.width)){
      const key='prop:'+piece.prop;if(!manager.exists(key))continue;
      const fringe=this.scene.add.image(piece.x,piece.y,key).setName('stage:near-'+piece.prop).setOrigin(.5,1)
        .setDepth(-687).setScrollFactor(piece.travel,1).setTint(piece.tint).setFlipX(!!piece.flip);
      fringe.setScale(piece.width/fringe.width);this.items.push(fringe);
      if(this.footInk)this.items.push(this.scene.add.image(piece.x,piece.y-5,this.footInk).setOrigin(88/120,12/36).setDisplaySize(piece.width*1.35,48)
        .setScrollFactor(piece.travel,1).setDepth(-689).setAlpha(.95));
    }
  }
  /** The desk, standing characters and fixtures receive the same local light as the hero.
   * The anchor sits on the actual floor; the interactive ring/outline stays independent. */
  groundResident(x:number,y:number,w:number){
    if(!this.footInk)return;
    const width=Math.max(72,Math.min(129,w*.97));
    this.items.push(this.scene.add.image(x,y+1,this.footInk).setName('stage:resident-footing').setOrigin(88/120,12/36)
      .setDisplaySize(width,Math.max(24,width*.27)).setAlpha(.78).setDepth(984));
  }
  private addCloisterRearPaving():boolean{
    // The painted graveyard and generic columns imply a wall inside the
    // walkable rear lane. Carry the same far stone through that narrow strip,
    // leaving the skyline, real ground bounds and near paving in place.
    const source=this.scene.textures.get('floor:bellcrypt').getSourceImage();
    if(!(source instanceof HTMLImageElement||source instanceof HTMLCanvasElement)||source.height<357)return false;
    const w=1280,h=cloisterRearFloorHeight;
    const key=this.plate('rear-paving',w,h,c=>{
      c.drawImage(source,0,92,source.width,265,0,0,w,h);
      const stone=c.getImageData(0,0,w,h);
      for(let i=3;i<stone.data.length;i+=4)stone.data[i]=255;
      c.putImageData(stone,0,0);
      // Retain the blue-grey ambient air of the rear scene instead of laying
      // warm neutral stone under the orange attack marks. Fade it near the deck.
      const air=c.createLinearGradient(0,0,0,h);
      air.addColorStop(0,'rgba(43,65,104,.54)');air.addColorStop(.65,'rgba(43,65,104,.54)');
      air.addColorStop(.86,'rgba(53,70,95,.39)');air.addColorStop(1,'rgba(69,77,91,.16)');
      c.fillStyle=air;c.fillRect(0,0,w,h);
      const feather=c.createLinearGradient(0,0,0,h);
      for(const [y,a] of [[0,0],[.09,.07],[.20,.67],[.26,1],[.78,1],[.90,.68],[1,0]])feather.addColorStop(y,`rgba(0,0,0,${a})`);
      c.globalCompositeOperation='destination-in';c.fillStyle=feather;c.fillRect(0,0,w,h);
      c.globalCompositeOperation='source-over';
    },'cloister-plate:');
    if(!key)return false;
    const ground=this.scene.add.image(0,cloisterRearFloorTop,key)
      .setName('bell-cloister:rear-paving').setOrigin(0).setDepth(-699).setScrollFactor(0);
    this.items.push(ground);this.paintedFloors.push(ground);
    return true;
  }
  private static readonly sharedPlateLru=new WeakMap<Phaser.Textures.TextureManager,string[]>();
  private plate(name:string,w:number,h:number,paint:(c:Ctx)=>void,namespace='rootcourt-plate:'):string|undefined{
    const key=namespace+name,manager=this.scene.textures;
    if(!manager)return;
    const persistent=name==='foot'||name==='verge'||name==='contact'||name.startsWith('breath:')||name.startsWith('light:');
    if(manager.exists?.(key))return key;
    if(typeof manager.createCanvas!=='function')return;
    const skin=manager.createCanvas(key,w,h);if(!skin)return;
    paint(skin.getContext());skin.refresh();
    if(persistent&&name.startsWith('light:')){
      let lru=Backdrop.sharedPlateLru.get(manager);
      if(!lru){lru=[];Backdrop.sharedPlateLru.set(manager,lru);}
      lru.push(key);
      while(lru.length>6){const old=lru.shift()!;if(old!==key&&manager.exists(old))manager.remove(old);}
    }else if(!persistent){
      this.plates.push(key);
    }
    return key;
  }
  /** The two receivers are behind actors, danger marks and interactive objects.
   * All baking is lazy, once per room, and switching the option back restores the
   * original paint/texture phase. No extra full-size framebuffer or hot-loop readback. */
  setFieldSoftening(on:boolean){
    if(this.softened===on||this.scene.sys.settings.key==='Title')return;
    this.softened=on;
    if(on&&!this.gradeBaked){
      this.gradeBaked=true;
      const {top,bottom}=FIELD_GRADE;
      const veil=this.plate('air',4,bottom-top,paintFieldAtmosphere,'field-grade:');
      if(veil){
        this.gradePlate=this.scene.add.image(-48,top,veil).setName('field:atmosphere').setOrigin(0)
          .setDisplaySize(this.width+96,bottom-top).setDepth(-684);
        this.items.push(this.gradePlate);
      }
      if(this.floor){
        this.floor.setName('field:paving');
        const src=this.floor.texture.getSourceImage() as HTMLImageElement|HTMLCanvasElement;
        this.sourceFloor=this.floor.texture.key;
        if(src?.width>=4&&src.height>=4){
          const w=Math.max(1,Math.round(src.width/2)),h=Math.max(1,Math.round(src.height/2));
          this.quietFloor=this.plate('paving:'+this.sourceFloor,w,h,c=>{
            c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(src,0,0,w,h);
          },'field-grade:');
        }
      }
      for(const base of this.paintedFloors){
        const src=base.texture.getSourceImage() as HTMLImageElement|HTMLCanvasElement;
        if(!src?.width||!src.height)continue;
        // Authored single-painting rooms have the floor on the same picture as
        // the skyline. Smooth only its walkable band. Don't move the perspective.
        const topY=Math.max(base.y,350),cut=Math.max(0,Math.round((topY-base.y)*src.height/base.displayHeight));
        if(cut>=src.height)continue;
        const y=base.y+cut*base.displayHeight/src.height,span=base.y+base.displayHeight-y;
        const w=Math.max(8,Math.ceil(src.width/3)),h=Math.max(4,Math.ceil((src.height-cut)/3));
        const tex=this.plate('walk:'+base.texture.key,w,h,c=>paintLowBand(c,src,src.width,src.height,cut,w,h,Math.min(h*.5,h*55/span)),'field-grade:');
        if(!tex)continue;
        const patch=this.scene.add.image(base.x,y,tex).setOrigin(0).setDisplaySize(base.displayWidth,span)
          .setScrollFactor(base.scrollFactorX,base.scrollFactorY).setDepth(base.depth+.04).setAlpha(.70).setName('field:quiet-paving');
        this.items.push(patch);this.floorBands.push(patch);
      }
    }
    this.gradePlate?.setVisible(on);
    this.floorBands.forEach(b=>b.setVisible(on));
    if(this.quietFloor&&this.sourceFloor&&this.floor){
      const tex=on?this.quietFloor:this.sourceFloor;
      const original=this.scene.textures.get(this.sourceFloor).getSourceImage();
      const using=this.scene.textures.get(tex).getSourceImage();
      this.floorRepeat=using.width/original.width;
      this.floor.setTexture(tex).setTileScale(1/this.floorRepeat,original.height/using.height);
    }
  }
  setCombat(fighting:boolean,dt:number,intro=false){
    if(!fighting&&!intro&&!this.combatVeil)return;
    const veil=this.combatVeil??(this.combatVeil=typeof this.scene.add?.image==='function'&&this.scene.textures?.exists?.('__WHITE')
      ?this.scene.add.image(-50,-50,'__WHITE').setDisplaySize(1380,820).setTint(0x14151a).setOrigin(0).setScrollFactor(0).setDepth(-685).setAlpha(0).setName('bg:combat-veil')
      :this.scene.add.rectangle(0,0,1380,820,0x14151a).setOrigin(0).setPosition(-50,-50).setScrollFactor(0).setDepth(-685).setAlpha(0).setName('bg:combat-veil'));
    const goal=intro?.65:fighting?.22:0,alpha=intro?goal:veil.alpha+(goal-veil.alpha)*(1-Math.exp(-Math.max(0,dt)*11));
    const next=Math.abs(alpha-goal)<.003?goal:alpha;
    veil.setAlpha(next);
    const show=next>0.003;
    if(veil.visible!==show)veil.setVisible(show);
  }
  sync(cameraX:number,offsetX=0,offsetY=0,cameraY=0):void{
    if(this.sky.scrollFactorX===1)return; // Attached to world coordinates, not the screen.
    if(this.drift){
      const {motes,rise,wind,phase}=this.drift;
      const t=this.scene.time.now*.001+phase;
      for(let i=0;i<motes.length;i++){
        const age=t*(.6+.12*(i%6));
        const x=281*i+wind*age+Math.sin(age*.8+i)*13-cameraX*.55;
        const y=97*i+rise*age;
        const p=y/366-Math.floor(y/366);
        motes[i].setPosition(x-Math.floor(x/1328)*1328-24,366*p-cameraY*.55)
          .setAlpha(Math.sin(p*Math.PI)*(.57+.3*Math.sin(age*2+i)));
      }
    }
    const overscan=24;
    const parallaxSpan=Math.max(0,this.sky.displayWidth-1280-overscan*2-this.artOffset);
    // At close framing even a 1280-wide room scrolls. Dividing by (roomWidth-1280)
    // here would jump an entire panorama in a single step as the lens crossed centre.
    const rate=this.farTravel??Math.min(.43,parallaxSpan/Math.max(410,this.width-1280));
    const shift=Math.max(-overscan,Math.min(parallaxSpan+overscan,rate*cameraX));
    this.sky.x=-overscan-this.artOffset-shift-offsetX*.45;
    this.sky.y=this.skyBaseY-(cameraY+offsetY)*.45;
    const b=this.breathing;
    if(b){
      const {image,p}=b,scaleX=this.sky.displayWidth/b.sourceW,scaleY=this.sky.displayHeight/b.sourceH;
      image.setPosition(this.sky.x+p.x*scaleX,this.sky.y+p.y*scaleY);
      if(image.tintTopLeft!==this.sky.tintTopLeft)image.setTint(this.sky.tintTopLeft);
      const phase=Math.floor(this.scene.time.now/p.period*p.frames)%p.frames;
      if(phase!==b.last){image.setFrame('phase'+phase);b.last=phase;}
    }
    if(this.floor){
      // Lock ground paving 1:1 to world camera scroll + hit-kick so feet never moonwalk or desync during shakes.
      this.floor.tilePositionX=(cameraX+offsetX)*this.floorRepeat;
      this.floor.y=this.floorBaseY-(cameraY+offsetY);
    }
  }
  destroy():void{
    for(const item of this.items)item.destroy();this.items=[];
    for(const key of this.plates)if(this.scene.textures?.exists(key))this.scene.textures.remove(key);this.plates=[];
  }
}
