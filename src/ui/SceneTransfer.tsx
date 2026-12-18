import {createPortal} from 'react-dom';
import {useEffect,useRef} from 'react';
import type {SceneTransfer as Transfer} from '../game/Runtime';

function OathSeal(){
 return <svg aria-hidden="true" viewBox="0 0 52 60" fill="none" stroke="currentColor">
  <path d="M20 10a19 19 0 1 0 12 0M19 15a14 14 0 1 0 14 0" strokeWidth="1.4"/>
  <path fill="currentColor" stroke="none" d="M26 0l3 15-3 23-3-23zm0 57-2-10 2-6 2 6zM5 27l13-2 8-4 8 4 13 2-15 1-6 6-6-6Z"/>
  <path d="M3 18l3 3-2-6M49 18l-3 3 2-6M8 43l5-2-1 5m32-3-5-2 1 5"/>
 </svg>;
}

function advice(scene:string){
 switch(scene){
  case 'Dungeon':return '招式亮起「二段」时，再按一次即可追击。';
  case 'Training':return '打开传承，换上想试的招式。';
  case 'Town':return '在演武场试招，不会消耗旅途中的补给。';
  default:return '替无名者，留一盏灯。';
 }
}

export function SceneTransfer({transfer,bootProgress,message}:{transfer?:Transfer;bootProgress:number;message:string|null}){
 const dialog=useRef<HTMLDivElement>(null),dismiss=useRef<HTMLButtonElement>(null);
 const error=transfer?transfer.error:message;
 const modal=!!transfer||!!error;
 const progress=transfer?.progress??Math.round(bootProgress*100);
 const region=transfer?.region??(transfer?.scene==='Town'?'归城':transfer?'烬誓 · 无王之环':'无王之环');
 useEffect(()=>{if(modal)dialog.current?.focus({preventScroll:true});},[modal,error,transfer?.scene]);
 return createPortal(<div className={'passage'+(transfer?'':' loading-screen')} ref={dialog}
  tabIndex={-1} data-scene-transfer={transfer?'':undefined}
  role={transfer?'dialog':error?'alert':undefined} aria-modal={transfer?true:undefined} aria-labelledby="transfer-title"
  onKeyDown={event=>{
   if(modal&&event.key==='Tab'){event.preventDefault();dismiss.current?.focus({preventScroll:true});}
  }}>
   <div className="passage-embers" aria-hidden="true">{Array.from({length:9},(_,i)=><i key={i}/>)}</div>
   <div className="passage-brand"><OathSeal/>{transfer?'烬誓':'巡烬者'}</div>
   {modal&&<button className="passage-exit" ref={dismiss} type="button" onClick={()=>window.location.reload()}>
    <svg aria-hidden="true" width="24" height="16" viewBox="0 0 24 16" fill="none" stroke="currentColor"><path d="M9 2 2 8l7 6M2 8h21"/></svg>
    {transfer?'返回标题':'重新读取'}
   </button>}
   <div className="passage-copy">
    <div className="passage-region">{region}{transfer?.room&&<span>{transfer.room}</span>}</div>
    <h2 id="transfer-title" role={error?undefined:'status'} className={transfer&&(error||transfer.label.length>7)?'long':''}>
     {error?(transfer?'未能抵达'+transfer.label:'余火暂未点燃'):transfer?<><span className="passage-prefix">正在进入</span>{transfer.label}</>:'烬誓'}
    </h2>
    {error&&<p role={transfer?'alert':undefined}>{error}</p>}
   </div>
   <div className="passage-foot">
    {!error&&<div className={'passage-line'+(!transfer&&!progress?' pending':'')} role="progressbar"
     aria-label={transfer?'场景加载资源':'点燃余火'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress||undefined}>
      <i style={{width:progress+'%'}}/>
    </div>}
    <p>{error?'':transfer?advice(transfer.scene):'点燃余火'}</p>
    {!error&&<b aria-hidden="true">{transfer||progress?<>{progress}<small>%</small></>:null}</b>}
   </div>
 </div>,document.body);
}
