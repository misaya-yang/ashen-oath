import type {MissionStatus} from './types';

export type LampStop='keeper'|'gate';
export const IVRA_ART='assets/world/ivra-lamplighter.webp';
interface Waybill {line:string;destination:LampStop;label:string;directions:string}
/** A trip can be reported, but never accepted or cashed in at the guide. */
export function waybill(status:MissionStatus,defeated:boolean,home:boolean,greyHarborStarted:boolean):Waybill{
 if(defeated){
  if(status==='ready')return {line:home?'你走后，我没敢熄灯。现在窗里有人朝我眨眼了。谢谢你把小禾带回家。':'瞧，灯芯不发抖了。你让赫尔松了手。来，进屋暖暖手再把信物交给璃灯。',
   destination:'keeper',label:'照路去交根誓印',directions:'根誓印要亲手交给璃灯。跟灯走到她身边，再与她交谈。'};
  if(status==='complete'&&!greyHarborStarted)return {line:'赫尔的树根松了，昨夜那艘小船总算挪了个身。去灰港时，替我听听码头的铃。',
   destination:'keeper',label:'照路去问灰港的船',directions:'璃灯能替你安排灰港的行程。'};
  if(status==='complete')return {line:'我听过许多双靴子经过，只有你的脚步声，我在添灯油的时候也认得。今晚还出门吗？',
   destination:'gate',label:'照路去林路驿门',directions:'沿路签走到驿门，可以看看已经开放的各地。'};
 }
 if(status==='active')return {line:'林路上有两种脚步。柴刀拖着地，猎犬却没声。别一直后退，让它从你身边扑过去。',
  destination:'gate',label:'照路去林路驿门',directions:'到驿门查看「缠根庭院」。炭窑处分岔：上路找赫尔，下路是系过白布的树洞。'};
 return {line:'先别急着跑。来，把靴扣系好。你要进林子？我叫伊芙拉，夜里替过路的人看灯。',
  destination:'keeper',label:'照路去见璃灯',directions:'先去找窗灯下的璃灯。她知道谁还没回来。'};
}
