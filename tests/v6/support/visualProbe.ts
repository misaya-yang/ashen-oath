import type Phaser from 'phaser';
/** Canvas command sink. All animation, actor transform, FX, collisions and time still come
 * from production. Counts one named actor, not additional outline/afterimage sprites. */
export function makeActorProbe(){
 const nodes:ReturnType<typeof state>[]=[];
 function state(x=0,y=0,key='',frame:string|number=0,graphics=false){
  return {x,y,depth:0,name:'',visible:true,active:true,dead:false,scaleX:1,scaleY:1,rotation:0,
   originX:.5,originY:.5,flipX:false,flip:false,alpha:1,text:'',texture:{key},frame:{name:String(frame),sourceIndex:0},
   commands:graphics?[] as [string,...unknown[]][]:undefined,commandBuffer:graphics?[] as number[]:undefined};
 }
 const node=(x=0,y=0,key='',frame:string|number=0,brush=false)=>{
  const data=state(x,y,key,frame,brush);nodes.push(data);
  const proxy=new Proxy(data,{get(r,k){
   if(k in r)return Reflect.get(r,k);
   if(k==='width'||k==='height'||k==='style')return undefined;
   return (...a:unknown[])=>{
    switch(k){
     case 'clear':if(r.commands)r.commands.length=0;if(r.commandBuffer)r.commandBuffer.length=0;break;
     case 'setName':r.name=String(a[0]);break;case 'setDepth':r.depth=Number(a[0]);break;
     case 'setTexture':r.texture.key=String(a[0]);r.frame.name=String(a[1]??0);break;
     case 'setFrame':r.frame.name=String(a[0]);break;
     case 'setScale':r.scaleX=Number(a[0]);r.scaleY=Number(a[1]??a[0]);break;
     case 'setRotation':r.rotation=Number(a[0]);break;
     case 'setPosition':r.x=Number(a[0]);r.y=Number(a[1]);break;
     case 'setOrigin':r.originX=Number(a[0]);r.originY=Number(a[1]??a[0]);break;
     case 'setText':r.text=String(a[0]);break;
     case 'setAlpha':r.alpha=Number(a[0]);break;
     case 'setVisible':r.visible=!!a[0];break;case 'setActive':r.active=!!a[0];break;
     case 'setFlipX':r.flip=r.flipX=!!a[0];break;
     case 'destroy':r.dead=true;r.visible=false;break;
     default:r.commands?.push([String(k),...a]);r.commandBuffer?.push(1);
    }return proxy;
   };
  }});
  return proxy;
 };
 const scene={add:{graphics:()=>node(0,0,'',0,true),text:()=>node(),image:node,sprite:node,rectangle:()=>node(),ellipse:()=>node(),particles:()=>node()},
  textures:{exists:()=>false},registry:new Map([['ash:inCombat',true]]),game:{renderer:null},
  sys:{settings:{key:'Dungeon'},updateList:{remove(){}},game:{renderer:{type:1}}},
  cameras:{main:{worldView:{left:0,right:1280,top:0,bottom:720},zoom:1}}} as unknown as Phaser.Scene;
 const actors=()=>nodes.filter(n=>n.name==='actor:player'&&!n.dead);
 return {scene,nodes,count:()=>actors().length,get s(){const a=actors()[0];if(!a)throw Error('ActorView did not create a player body');return a;}};
}
