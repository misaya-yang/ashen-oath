import {expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {SAVE_KEY} from '../../src/save/storage';
import {Backdrop} from '../../src/game/animation/Backdrop';
import {VAULT_ROOM} from '../../src/game/animation/vaultArt';
import {FIELD_GRADE,paintFieldAtmosphere,paintActorContact,projectActorShade,shadowPlane} from '../../src/game/animation/stageGrade';

vi.mock('phaser',()=>({default:{Textures:{FilterMode:{LINEAR:1}}}}));
type Sample=[n:number,css:string];
function painter(){
 const ramps:{kind:'linear'|'radial',points:Sample[]}[]=[];const draws:unknown[][]=[];
 const ramp=(kind:'linear'|'radial')=>{const points:Sample[]=[];ramps.push({kind,points});return {addColorStop:(n:number,css:string)=>points.push([n,css])};};
 return {
  ramps,draws,
  ctx:{createLinearGradient:()=>ramp('linear'),createRadialGradient:()=>ramp('radial'),
    save(){},restore(){},translate(){},scale(){},fillRect(){},drawImage(...args:unknown[]){draws.push(args);},
    fillStyle:undefined,imageSmoothingEnabled:false,imageSmoothingQuality:'low',globalCompositeOperation:'source-over'} as unknown as CanvasRenderingContext2D
 };
}
function stage(){
 const textures=new Map<string,{width:number,height:number}>();
 const texts:Record<string,{width:number,height:number}>={'vault:nave':{width:1900,height:512},'vault:paving':{width:2048,height:512},'bg:survey-rootcourt':{width:1672,height:941},'bg:title':{width:1280,height:720}};
 for(const [id,size] of Object.entries(texts))textures.set(id,size);
 const uploaded:string[]=[],stamps:ReturnType<typeof painter>[]=[],removed:string[]=[];
 const texture=(key:string)=>({key,getSourceImage:()=>textures.get(key)!,source:[],setFilter(){}});
 class Obj{
  name='';depth=0;width:number;height:number;displayWidth:number;displayHeight:number;scrollFactorX=1;scrollFactorY=1;
  alpha=1;visible=true;disposed=false;tilePositionX=0;tileScaleX=1;tileScaleY=1;texture;
  constructor(public x:number,public y:number,key:string,w?:number,h?:number){const s=textures.get(key);this.width=this.displayWidth=w??s?.width??48;this.height=this.displayHeight=h??s?.height??48;this.texture=texture(key);}
  setPosition(x:number,y:number){this.x=x;this.y=y;return this;}setX(x:number){this.x=x;return this;}setY(y:number){this.y=y;return this;}
  setDepth(d:number){this.depth=d;return this;}setName(n:string){this.name=n;return this;}setDisplaySize(w:number,h:number){this.displayWidth=w;this.displayHeight=h;return this;}
  setScale(s:number){this.displayWidth=this.width*s;this.displayHeight=this.height*s;return this;}setOrigin(){return this;}setTint(){return this;}
  setScrollFactor(x:number,y=x){this.scrollFactorX=x;this.scrollFactorY=y;return this;}setAlpha(a:number){this.alpha=a;return this;}
  setTexture(key:string){this.texture=texture(key);return this;}setTileScale(x:number,y=x){this.tileScaleX=x;this.tileScaleY=y;return this;}
  setVisible(v:boolean){this.visible=v;return this;}destroy(){this.disposed=true;}
 }
 const nodes:Obj[]=[];const add=(obj:Obj)=>(nodes.push(obj),obj);
 const scene={sys:{settings:{key:'Dungeon'}},registry:{set(){}},add:{
   image:(x:number,y:number,key:string)=>add(new Obj(x,y,key)),
   tileSprite:(x:number,y:number,w:number,h:number,key:string)=>add(new Obj(x,y,key,w,h))
  },textures:{exists:(key:string)=>textures.has(key),get:texture,remove(key:string){removed.push(key);textures.delete(key);},
    createCanvas(key:string,w:number,h:number){textures.set(key,{width:w,height:h});const stamp=painter();stamps.push(stamp);return {getContext:()=>stamp.ctx,refresh:()=>uploaded.push(key)};}
  }};
 return {scene,nodes,textures,stamps,uploaded,removed,asPhaser:scene as unknown as Phaser.Scene};
}

it('same off / on switch affects only painted rooms, does not move authored landmarks, and preserves projection phase while scrolling',()=>{
 const env=stage(),scene=env.asPhaser;
 const vault=new Backdrop(scene,'ashwood',1680,undefined,VAULT_ROOM);
 const floor=env.nodes.find(n=>n.texture.key==='vault:paving');expect(floor).toBeDefined();
 const geometry=env.nodes.filter(v=>v.name.startsWith('vault:scenery:')).map(v=>[v.name,v.x,v.y,v.depth,v.displayHeight]);
 vault.setFieldSoftening(false);expect(env.uploaded).toHaveLength(0);
 vault.sync(187.5,2,-1,8);const phase=floor!.tilePositionX/2048,oldY=floor!.y;
 vault.setFieldSoftening(true);vault.sync(187.5,2,-1,8);
 const quiet=floor!.texture.getSourceImage();expect(quiet).toEqual({width:1024,height:256});
 expect(floor!.tilePositionX/quiet.width).toBe(phase);expect(floor!.tileScaleX*quiet.width).toBe(2048);
 expect(floor!.y).toBe(oldY);expect(env.nodes.filter(v=>v.name.startsWith('vault:scenery:')).map(v=>[v.name,v.x,v.y,v.depth,v.displayHeight])).toEqual(geometry);
 const veil=env.nodes.find(n=>n.name==='field:atmosphere')!;expect(veil.depth).toBeLessThan(shadowPlane);
 const allocations=env.uploaded.length;for(let i=0;i<40;i++){vault.setFieldSoftening(!!(i%2));vault.sync(i*3);}
 expect(env.uploaded.length).toBe(allocations);vault.setFieldSoftening(false);vault.sync(187.5,2,-1,8);
 expect(veil.visible).toBe(false);expect(floor!.texture.key).toBe('vault:paving');expect(floor!.tileScaleX).toBe(1);expect(floor!.tilePositionX/2048).toBe(phase);
 vault.destroy();expect(env.removed.sort()).toEqual([...env.uploaded].sort());expect(env.textures.has('vault:paving')).toBe(true);
});
it('single-piece boss/survey art is never stretched or blurred above the rear walk lane',()=>{
 const env=stage(),world=new Backdrop(env.asPhaser,'ashwood',1680,undefined,'d_rootcourt_survey_2');
 const surface=env.nodes[0],before=[surface.x,surface.y,surface.displayWidth,surface.displayHeight,surface.texture.key];
 world.setFieldSoftening(true);const band=env.nodes.find(n=>n.name==='field:quiet-paving')!;
 expect(band.y).toBeCloseTo(350,0);expect(band.displayWidth).toBe(surface.displayWidth);expect(band.displayHeight+band.y).toBeCloseTo(720,5);
 expect([surface.x,surface.y,surface.displayWidth,surface.displayHeight,surface.texture.key]).toEqual(before);
 const draw=env.stamps.flatMap(s=>s.draws)[0];expect(draw[2] as number).toBeGreaterThan(400);expect(draw[3]).toBe(1672);
 world.setFieldSoftening(false);expect(band.visible).toBe(false);world.destroy();expect(surface.disposed).toBe(true);
});
it('field atmosphere preserves shadow detail and holds authored bright paint within the specified peak range',()=>{
 const {ctx,ramps}=painter();paintFieldAtmosphere(ctx);
 const [at,css]=ramps[0].points.find(([y])=>y>(170-FIELD_GRADE.top)/(FIELD_GRADE.bottom-FIELD_GRADE.top))!;
 expect(at).toBeGreaterThan(0);
 const [r,g,b,a]=css.match(/[\d.]+/g)!.map(Number),y=.2126*r+.7152*g+.0722*b;
 for(const source of [80,100,120,160,200,230,255]){
  const finished=source*(1-a)+y*a,percent=1-finished/source;
  expect(percent).toBeGreaterThan(.15);expect(percent).toBeLessThan(.20);
 }
 expect(6*(1-a)+y*a).toBeGreaterThan(6);
 const contact=painter();paintActorContact(contact.ctx);expect(contact.ramps.map(r=>r.kind)).toEqual(['radial','radial']);
 expect(contact.ramps.every(r=>r.points.at(-1)?.[1].endsWith(',0)'))).toBe(true);
 expect(shadowPlane).toBeLessThan(747); // never draw a shadow over the first enemy target etching
});
it('the player can restore native artwork and keep that choice with their existing v2 hero',()=>{
 const mem=new Map<string,string>(),storage={getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>{mem.set(k,v);}};
 const c=Campaign.create('swordsman','standard',storage);
 expect(c.state.settings.softenBattlefield).not.toBe(false);
 c.setSettings({softenBattlefield:false});
 const recovered=Campaign.load(storage)!;expect(recovered.state.classId).toBe('swordsman');expect(recovered.state.settings.softenBattlefield).toBe(false);
 recovered.setSettings({softenBattlefield:true});expect(Campaign.load(storage)?.state.settings.softenBattlefield).toBe(true);
 const old=JSON.parse(mem.get(SAVE_KEY)!);delete old.settings.softenBattlefield;mem.set(SAVE_KEY,JSON.stringify(old));
 expect(Campaign.load(storage)?.state.settings.softenBattlefield).not.toBe(false);
});

it('walking, bosses, jump apex and returning to ground retain an honest stable landing anchor',()=>{
 const draw={x:0,y:0,w:0,h:0,a:0,setPosition(x:number,y:number){this.x=x;this.y=y;return this;},
  setScale(x:number,y:number){this.w=x;this.h=y;return this;},setAlpha(a:number){this.a=a;}};
 const actor={boss:false,elite:false,dead:false};
 const at=(z:number)=>{projectActorShade(draw,actor,172,421,z,1);return {x:draw.x,y:draw.y,w:draw.w,h:draw.h,a:draw.a};};
 const base=at(0),up=at(190);
 expect([up.x,up.y]).toEqual([base.x,base.y]);expect([base.x,base.y]).toEqual([172,424]);
 expect(up.w).toBeLessThan(base.w);expect(up.h).toBeLessThan(base.h);expect(up.a).toBeLessThan(base.a);
 expect(at(0)).toEqual(base);
 actor.elite=true;const elite=at(0);actor.boss=true;const boss=at(0);
 expect(boss.w).toBeGreaterThan(elite.w);expect(elite.w).toBeGreaterThan(base.w);
 expect(at(900).a).toBeGreaterThan(0);actor.dead=true;expect(at(0).a).toBeLessThan(base.a);
 projectActorShade(draw,actor,197,455,140,0);expect([draw.x,draw.y,draw.a]).toEqual([197,458,0]);
});
