import {useState} from 'react';
import {remappable,keyboardLabel,type KeyboardControl} from '../game/combat/bindings';
import {runtime} from '../game/Runtime';

const labels:Record<KeyboardControl,string>={
 left:'左移',right:'右移',up:'向上',down:'向下',light:'普攻 / 蓄力',jump:'跳跃',dodge:'闪避',
 parry:'防御',heal:'喝药',slot0:'技能 1',slot1:'技能 2',slot2:'技能 3',slot3:'技能 4',slot4:'觉醒',
 slot5:'副栏 1',slot6:'副栏 2',slot7:'副栏 3',slot8:'副栏 4',slot9:'自由槽',
 interact:'交互',inventory:'行囊',skills:'技能传承',reset:'演武场复位',quickItem:'快捷药水',assist:'传火援护',page:'切换招式页',
};

export function KeyboardSettings(){
 const [selection,select]=useState<KeyboardControl|null>(null),[notice,setNotice]=useState('');
 const controller=runtime.input;
 if(!controller)return null;
 return <details className="keyboard-settings"><summary>键盘改键</summary>
  <p className="muted">{keyboardLabel('dodge',controller)} 闪避 · {keyboardLabel('jump',controller)} 跳跃 · {keyboardLabel('parry',controller)} 防御 · {keyboardLabel('slot4',controller)} 觉醒。点击动作即可换键。手柄右摇杆上推释放副栏 4，下推释放自由槽。</p>
  <div className="menu-grid">
  {remappable.map(c=><button key={c} type="button" onClick={()=>{select(c);setNotice('');}}
   onBlur={()=>{if(selection===c)select(null);}}
   onKeyDown={e=>{
    if(selection!==c||e.code==='Tab')return;
    e.preventDefault();e.stopPropagation();
    if(e.code==='Escape'){select(null);return;}
    const previous=remappable.find(k=>k!==c&&controller.keyboardFor(k)===e.code);
    if(controller.setKeyboard(c,e.code)){
     const other=previous?'　'+labels[previous]+' '+keyboardLabel(previous,controller):'';
     setNotice(labels[c]+' '+keyboardLabel(c,controller)+other);select(null);
    }
    else setNotice('这个键已占用或保留，请换一个。');
   }}>{labels[c]} <kbd>{selection===c?'按一个键':keyboardLabel(c,controller)}</kbd></button>)}
  </div>
  <button type="button" onClick={()=>{controller.resetKeyboard();select(null);setNotice('已恢复默认键位');}}>恢复默认键位</button>
  <p className="muted" aria-live="polite">{notice}</p>
 </details>;
}
