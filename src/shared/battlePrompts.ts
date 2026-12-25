/** Live captions show one action, never a clipped fragment of a walkthrough.
 * The complete, authored cue remains available in the paused field manual. */
const actions:Readonly<Record<string,string>>={
 '双裂穿庭':'跳过地裂','回根断层':'再跳一次','震棺三拍':'跳过裂地','铁门合围':'出圈或招架',
 '追魂钟':'击碎亮灯','三拍丧钟':'击碎亮灯','架势反震':'出圈或跳起','内钟':'离开钟心',
 '外钟':'避开钟环','尾钟':'避开钟环','空拍':'等待尾钟','潮印':'离开浪区','回到青眼中心':'回到青眼',
 '金光可招架':'迎光招架','把影印引到无面脚下':'引印近身','重锤落地前削去两成架势':'击破架势',
 '重锤落地前削去一成架势':'击破架势','火线过脚时跳起':'跃过火线','移到侧线':'换线击钟',
 '先踩青烽':'踩亮青烽','冲到盾后':'盾后踩印','盾后无路':'侧面踩印','横穿赤栅':'穿栅踩印',
 '纵向换线':'换线夺旗','迎着射线':'迎光招架','离开脚下的圈':'出圈击扣','原地跳过地浪':'跳浪落印',
 '进入青印':'停在青印','横移骗出回刀':'骗刀折返','穿过交爪':'穿过交爪','入钟':'踏进钟心',
 '避开落锚':'避开落锚','横移避枪':'横移避枪','避开铁拳':'避开铁拳','离开墨印':'离开墨印',
 '躲开两扑':'躲开两扑','离开鸣带':'离开鸣带','侧身躲钩':'侧身躲钩','横移到两枪的缝里':'穿过枪隙',
 '先出锤坑':'离开锤坑','先躲竖笔':'躲开竖笔','内钟响':'离开钟心','双翼合围':'踩青旗破阵',
};
export function shortRitualCue(text:string,fallback='留意预兆'):string{
 const [lead='',reply='']=text.trim().split(/\s*·\s*/u);
 const opening=lead.split(/[，、。！]/u)[0];
 if((opening==='外钟'||opening==='尾钟')&&reply.startsWith('贴近'))return '贴近钟心';
 if(actions[opening])return actions[opening];
 for(const clause of [reply,opening]){
  const compact=clause.split(/[，、。！\s]/u)[0];
  if(compact&&Array.from(compact).length<=6)return compact;
 }
 return fallback;
}
type Cue={kind:'idle'|'transition'|'windup'|'danger'|'opening'|'approach'|'execute';text:string;parryHint?:string};
export function shortBossCallout(signal:Cue,actionName?:string):string{
 switch(signal.kind){
  case 'idle':return '';
  case 'transition':return '誓相更迭';
  case 'opening':return signal.text.startsWith('撞墙')?'撞墙可反击':'破绽反击';
  case 'approach':return '近身处决';
  case 'execute':return '立即处决';
  case 'danger':if(actionName&&signal.text.startsWith(actionName+' · 危招'))return '闪避危招';break;
  case 'windup':
   if(signal.parryHint)return actionName&&Array.from(actionName).length<=6?actionName:'可招架';
   if(actionName&&signal.text===actionName+' · 起势')return Array.from(actionName).length<=6?actionName:'蓄势待发';
   break;
 }
 return shortRitualCue(signal.text);
}
