import type Phaser from 'phaser';
import {company} from '../../data/company';
import type {PathId} from '../../data/advancedArts';
import {BOSS_BANTER} from '../../data/bossBanter';
import {bossPhaseCue} from '../../data/bossPhaseCues';
import {legends} from '../../data/nightLegends';
import type {ActorViewState,CombatEvent} from '../../shared/types';
import type {RoomObject} from '../../data/content';
import {actorGeometry} from '../animation/ActorView';
import {body} from '../combat/collision';
import {FIELD_WORD_SECONDS,FieldCaption,wordAlpha} from '../vfx/FieldCaption';
const point=(x:number,y:number,height:number)=>({head:{x,y:y-height},foot:{x,y}});
export function opener(id:string,cut:boolean){
 if(!bossPhaseCue(id))return;
 const army=/^frontier_night([0-5])7$/.exec(id);
 if(army){const voice=legends[Number(army[1])];return cut?voice.disarmed:voice.unbroken;}
 return BOSS_BANTER[id]?.intro;
}
export function allyWord(e:CombatEvent){
 if(e.type!=='zone'||e.phase!=='burst'||e.kind!==e.moveId||!e.moveId?.startsWith('assist-'))return;
 const id=e.moveId.slice(7);
 if(!Object.hasOwn(company,id))return;
 return company[id as PathId].voice;
}
type Beat={line:string;x:number;y:number;since:number;kind:'ally'|'clue'};
export class FieldWords{
 private greeted=new Set<string>();private seen=new Set<string>();private intro?:{uid:string;line:string;since:number};
 private outside?:Beat;
 private boss:FieldCaption;private speaker:FieldCaption;
 constructor(private scene:Phaser.Scene,private fresh:boolean,private cut:boolean){
  this.boss=new FieldCaption(scene,'story:boss-intro');this.speaker=new FieldCaption(scene,'story:field-speaker','#dff5eb');
 }
 hear(events:readonly CombatEvent[],time:number){for(const e of events){
  const line=allyWord(e);if(line&&typeof e.x==='number'&&typeof e.y==='number')this.outside={line,x:e.x,y:e.y,since:time,kind:'ally'};
 }}
 landmark(prop:RoomObject|undefined,line:string|undefined,p:ActorViewState,read:boolean,time:number){
  if(!prop||!line||read||this.seen.has(prop.id)||Math.abs(p.x-prop.x)>108||Math.abs(p.y-prop.y)>76)return;
  // If an ally is already talking the stone can wait; the journal is independent.
  if(this.outside&&time-this.outside.since<FIELD_WORD_SECONDS)return;
  this.seen.add(prop.id);this.outside={line,x:prop.x,y:prop.y,since:time,kind:'clue'};
 }
 paint(enemies:readonly ActorViewState[],time:number,phasePlate?:Phaser.GameObjects.Text){
  const v=this.scene.cameras.main.worldView,h=actorGeometry(this.scene,'player'),hero=h?.head?{head:h.head,foot:{x:h.footX,y:h.footY}}:undefined;
  if(this.fresh&&!this.intro)for(const b of enemies){
   if(!b.boss||b.dead||b.phase!==1||b.x<v.left+25||b.x>v.right-25||this.greeted.has(b.uid))continue;
   const line=opener(b.definitionId,this.cut);if(!line)continue;
   this.greeted.add(b.uid);this.intro={uid:b.uid,line,since:time};break;
  }
  const t=this.intro,foe=t&&enemies.find(x=>x.uid===t.uid);
  if(t&&foe&&!foe.dead&&foe.phase===1&&time-t.since<FIELD_WORD_SECONDS){
   const g=actorGeometry(this.scene,foe.uid),f=point(foe.x,foe.y-foe.z,body(foe).height);
   if(g?.head){f.head=g.head;f.foot={x:g.footX,y:g.footY};}
   this.boss.paint(t.line,f,hero,wordAlpha(time-t.since));
  }else{this.boss.hide();this.intro=undefined;}
  const n=this.outside;
  if(n&&time-n.since<FIELD_WORD_SECONDS)this.speaker.paint(n.line,point(n.x,n.y,n.kind==='ally'?122:67),hero,wordAlpha(time-n.since),phasePlate??this.boss.painted);
  else{this.speaker.hide();this.outside=undefined;}
 }
 destroy(){this.boss.destroy();this.speaker.destroy();}
}
