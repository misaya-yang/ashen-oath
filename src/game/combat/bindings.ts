import {directionWindow,PROFESSION_RULES, type CommandDirection} from '../../data/professions';
import {auxiliaryControls,freeSlot,reserveStart,signatureSlot} from '../../data/auxiliaryArts';
import {dialogTabStops} from '../../shared/dialogFocus';
import { EMPTY_INPUT, type InputFrame, type CombatInputEdge, type PadInputLoss } from '../../shared/types';

export type UiCommand='interact'|'inventory'|'skills'|'map'|'pause'|'reset'|'quickItem'|'assist'|'page';
export const BINDINGS={
  left:['KeyA','PadLeft','TouchLeft'],right:['KeyD','PadRight','TouchRight'],up:['KeyW','PadUp','TouchUp'],down:['KeyS','PadDown','TouchDown'],
  light:['KeyJ','MouseLight','PadLight','TouchLight'],heavy:['MouseHeavy'],jump:['Space','PadJump','TouchJump'],
  dodge:['ShiftLeft','PadDodge','TouchDodge'],parry:['KeyK','PadParry','TouchParry'],heal:['KeyQ','PadHeal','TouchHeal'],
  slot0:['KeyU','PadSlot0','TouchSlot0'],slot1:['KeyI','PadSlot1','TouchSlot1'],slot2:['KeyO','PadSlot2','TouchSlot2'],
  slot3:['KeyP','PadSlot3','TouchSlot3'],slot4:['KeyG','PadSlot4','TouchSlot4'],
  slot5:['Digit1','PadSlot5','TouchSlot5'],slot6:['Digit2','PadSlot6','TouchSlot6'],slot7:['Digit3','PadSlot7','TouchSlot7'],
  slot8:['Digit4','PadSlot8','TouchSlot8'],slot9:['KeyY','PadSlot9','TouchSlot9'],
  interact:['KeyE','PadInteract','TouchInteract'],inventory:['KeyB'],skills:['KeyN'],map:['Tab','PadMap'],
  pause:['Escape','PadPause'],reset:['KeyT'],quickItem:['KeyR'],assist:['KeyH','PadL3'],page:['KeyV']
} as const;
export type Control=keyof typeof BINDINGS;
export const skillControls=['slot0','slot1','slot2','slot3','slot4',...auxiliaryControls,'slot9'] as const;
export const remappable=['left','right','up','down','light','jump','dodge','parry','heal',...skillControls,'interact','inventory','skills','reset','quickItem','assist','page'] as const;
export type KeyboardControl=typeof remappable[number];
const storageKey='ashen_oath_controls_v3';
const keyboardCode=(code:string)=>/^(Key[A-Z]|Digit[0-9]|ShiftLeft|ShiftRight|Space|Arrow(Up|Down|Left|Right)|Enter|Backspace)$/.test(code);
type BindingOverride=Partial<Record<KeyboardControl,string>>;
export const keyLabel=(code:string)=>code.startsWith('Key')?code.slice(3):code.startsWith('Digit')?code.slice(5):
  ({Space:'空格',ShiftLeft:'左 Shift',ShiftRight:'右 Shift',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→'} as Record<string,string>)[code]??code;
const isCommandDirection=(control:Control):control is CommandDirection=>
  control==='up'||control==='down'||control==='left'||control==='right';
const ui=new Set<Control>(['interact','inventory','skills','map','pause','reset','quickItem','assist','page']);
// These defaults move only when an existing player's explicit choice occupies
// them. Awakening is never silently relocated to Space.
const displaced:Partial<Record<KeyboardControl,readonly string[]>>={
 jump:['KeyK','KeyL'],dodge:['ShiftRight','KeyL'],parry:['KeyL','KeyF'],slot4:['KeyY','KeyH','KeyR'],
 slot8:['Digit4'],slot9:['KeyY'],
};
const alternateKeys=['Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0',
  ...[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(letter=>'Key'+letter)];
const priorControls=remappable.filter(c=>c!=='slot8'&&c!=='slot9');
const fallbackOrder=[...priorControls,'slot8','slot9'] as const;
const rightStickLatch=-1; // outside the standard gamepad's physical button indices

export class InputController {
  private readonly held=new Set<string>();
  private override:BindingOverride={};
  private keys:BindingOverride={};
  private readonly resolved:Partial<Record<Control,readonly string[]>>={};
  private pairedShift=false;
  private readonly directionPressed=new Map<string,number>();
  private directionTaps:Array<{direction:CommandDirection;at:number;code:string}>=[];
  private directionalCommands=true;
  private directionWindowMs:number=PROFESSION_RULES.commandWindowMs;
  setDirectionalCommands(enabled:boolean,windowMs?:number){
    const ms=directionWindow(windowMs);
    if(this.directionalCommands===enabled&&this.directionWindowMs===ms)return;
    this.directionalCommands=enabled;this.directionWindowMs=ms;
    // Never clear held keys or movement on a preference change. A half-entered
    // command cannot cross sessions/settings; preserve the ordinary light edge.
    this.directionPressed.clear();this.directionTaps=[];
    for(const edge of this.events)delete edge.manualDirections;
  }
  private readonly reverse=new Map<string,Control>();
  private horizontal:{code:string;at:number}|undefined;
  private keyboardRun:string|undefined;
  private padRunAt:number|undefined;
  private edges:InputFrame={...EMPTY_INPUT};
  private events:CombatInputEdge[]=[];
  private tapX=0;
  private tapY=0;
  private nonPadTapX=0;
  private nonPadTapY=0;
  private padButtons=new Map<number,string>();
  private padIdentity:{index:number;id:string;epoch:number}|null=null;
  private nextPadEpoch=0;
  private nextPadLight=0;
  private padLightId?:number;
  private padLost:PadInputLoss[]=[];
  private waitPadRelease=false;
  private padSwapPending=false;
  constructor(private target:Window,private onCommand?:(command:UiCommand)=>void,private onClear?:()=>void,_legacyStance?:()=>boolean){
    let saved:unknown={};
    try{saved=JSON.parse(this.target.localStorage?.getItem(storageKey)||'{}');}catch{}
    this.restoreKeyboard(saved);
    target.addEventListener('keydown',this.down);target.addEventListener('keyup',this.up);
    target.addEventListener('pointerdown',this.pointerDown);target.addEventListener('pointerup',this.pointerUp);
    target.addEventListener('pointermove',this.pointerMove);
    target.addEventListener('pointercancel',this.pointerUp);target.addEventListener('contextmenu',this.contextMenu);
    target.addEventListener('blur',this.clear);target.addEventListener('gamepaddisconnected',this.disconnected);
  }
  private down=(event:KeyboardEvent)=>{
    const node=event.target as HTMLElement|null;
    const control=this.reverse.get(event.code);
    if(!control){
      // Once Space is unbound, a focused live awakening button must not turn
      // it into a cast through the browser's default button activation.
      if(event.code==='Space'&&node?.closest?.('.hotbar'))event.preventDefault();
      return;
    }
    if(event.metaKey||event.altKey||event.ctrlKey)return;
    // Tab enters the map from play; after mounting, the map is a native
    // keyboard surface, not a full-screen hotkey that closes on the next Tab.
    if(this.target.document?.querySelector('.world-screen')){
      if(event.code==='Escape'&&!event.repeat&&!event.defaultPrevented)this.setKey(event.code,true);
      return;
    }
    const closeSetting=event.code==='Escape'&&node?.matches?.('input[type="checkbox"],input[type="range"]')&&node.closest?.('[role="dialog"]');
    if(!closeSetting&&(node?.isContentEditable||node?.matches?.('input,textarea,select')))return;
    if(event.code==='Tab'){
      const doc=this.target.document;
      const dialogs=doc?.querySelectorAll?.<HTMLElement>('[role="dialog"][aria-modal="true"]');
      const top=dialogs?.item(dialogs.length-1);
      if(top){
        // Some actions disable their own focused button. Chromium can reset
        // focus after the layout effect; Tab must never become the map hotkey
        // while this dialog still owns keyboard navigation.
        if(!event.defaultPrevented&&(!node||!top.contains(node)||node.matches?.(':disabled'))){
          event.preventDefault();
          const stops=dialogTabStops(top);
          (event.shiftKey?stops.at(-1)||top:stops[0]||top).focus({preventScroll:true});
        }
        return;
      }
      if(node?.closest?.('[role="dialog"]')||doc?.querySelector('.title-screen,.results-screen'))return;
    }
    // Space is Jump on the playfield, but is also the native keyboard
    // activation key for focused buttons in menus. Do not cancel that click.
    // Gameplay hotbar focus is deliberately outside these modal screens.
    if(event.code==='Space'&&node?.closest?.('button,[role="button"],summary')
      &&node.closest('[role="dialog"],.title-screen,.results-screen'))return;
    if(event.defaultPrevented)return;
    if(event.code==='Tab'||event.code==='Space'||event.code.startsWith('Arrow'))event.preventDefault();
    if(!event.repeat)this.setKey(event.code,true);
  };
  private up=(event:KeyboardEvent)=>{this.setKey(event.code,false);};
  private onCanvas(target:EventTarget|null){return (target as HTMLElement|null)?.tagName==='CANVAS';}
  private pointerDown=(e:PointerEvent)=>{
    if(e.pointerType!=='mouse'||!this.onCanvas(e.target)||e.button!==0&&e.button!==2)return;
    e.preventDefault();this.setKey(e.button===0?'MouseLight':'MouseHeavy',true);
  };
  private pointerMove=(e:PointerEvent)=>{
    if(e.pointerType!=='mouse')return;
    // During chords, Pointer Events report the intermediate button transitions
    // as pointermove. A movement notification by itself never starts an attack.
    this.reconcileMouseButtons(e);
    if(!this.onCanvas(e.target))return;
    if(e.button===0&&(e.buttons&1))this.setKey('MouseLight',true);
    if(e.button===2&&(e.buttons&2))this.setKey('MouseHeavy',true);
  };
  private reconcileMouseButtons(e:PointerEvent){
    if(!(e.buttons&1)){
      if(e.button===0)this.setKey('MouseLight',false);
      else this.cancelPointerKey('MouseLight');
    }
    if(!(e.buttons&2)){
      if(e.button===2)this.setKey('MouseHeavy',false);
      // Losing ownership outside the page (only observed later via buttons)
      // is not a confirmed release, so do not spend or fire a held attack.
      else this.cancelPointerKey('MouseHeavy');
    }
  }
  private pointerUp=(e:PointerEvent)=>{
    if(e.pointerType!=='mouse')return;
    if(e.type==='pointercancel'){
      this.cancelPointerKey('MouseLight');this.cancelPointerKey('MouseHeavy');return;
    }
    this.reconcileMouseButtons(e);
  };
  private contextMenu=(e:MouseEvent)=>{if(this.onCanvas(e.target))e.preventDefault();};
  private codes(c:Control):readonly string[]{
    return this.resolved[c]??BINDINGS[c];
  }
  private restoreKeyboard(saved:unknown){
    const raw=saved&&typeof saved==='object'&&!Array.isArray(saved)?saved as Record<string,unknown>:{};
    const locked:BindingOverride={},keys:BindingOverride={},used=new Set<string>();
    // A v3 save contains overrides only. Reserve all valid explicit choices
    // at once, including swaps and cycles; no action wins a key by load order.
    for(const c of remappable){
      const key=raw[c];
      if(typeof key!=='string'||!keyboardCode(key)||key==='Enter'||key==='Backspace'||used.has(key))continue;
      locked[c]=keys[c]=key;used.add(key);
    }
    // Retain every still-available default before allocating fallbacks: a
    // displaced key cannot steal a later action's normal keyboard binding.
    for(const c of priorControls){
      const key=BINDINGS[c][0];
      if(!keys[c]&&!used.has(key)){keys[c]=key;used.add(key);}
    }
    // Digit4 and KeyY used to cover displaced skills and awakenings. Resolve
    // those layouts before assigning the new slots, without rewriting saves.
    for(const c of fallbackOrder){
      if(keys[c])continue;
      const key=[...(displaced[c]??[]),...alternateKeys].find(k=>!used.has(k))!;
      keys[c]=key;used.add(key);
    }
    this.override=locked;this.keys=keys;
    this.pairedShift=keys.dodge==='ShiftLeft'&&!used.has('ShiftRight');
    this.rebind();
  }
  sharesDodgeShifts(){return this.pairedShift;}
  private rebind(){
    this.reverse.clear();
    // Build both lookups only at boot/remap. Sampling held keys every combat
    // frame must not allocate fresh binding-array copies for each action.
    for(const c of Object.keys(BINDINGS) as Control[]){
      const defaults=BINDINGS[c],primary=this.keys[c as KeyboardControl]??defaults[0];
      const codes=c==='dodge'&&this.pairedShift?[primary,'ShiftRight',...defaults.slice(1)]:
        primary===defaults[0]?defaults:[primary,...defaults.slice(1)];
      this.resolved[c]=codes;for(const code of codes)this.reverse.set(code,c);
    }
  }
  keyboardFor(c:KeyboardControl){return this.codes(c)[0];}
  setKeyboard(c:KeyboardControl,code:string,persist=true):boolean{
    if(!remappable.includes(c)||!keyboardCode(code)||/^(Enter|Backspace)$/.test(code))return false;
    const used=this.reverse.get(code);
    // Right Shift is a convenience alias, not an exclusive reservation. A
    // player may bind it separately without losing their left-side dodge.
    // A legacy H/R/4/Y binding takes priority over a newly added default.
    // Swap into the vacated key, but never silently move an explicit choice.
    const swap=(used==='assist'||used==='quickItem'||used==='slot8'||used==='slot9')&&used!==c&&!this.override[used]?used:undefined;
    if(used&&used!==c&&!swap&&!(code==='ShiftRight'&&this.pairedShift&&used==='dodge'))return false;
    if(persist)this.clear();
    const next={...this.override};
    if(swap)next[swap]=this.keyboardFor(c);
    // Keep explicitly chosen defaults, too. Otherwise a later migration
    // could silently change a player's deliberate choice.
    next[c]=code;this.restoreKeyboard(next);
    if(persist)try{this.target.localStorage?.setItem(storageKey,JSON.stringify(this.override));}catch{}
    return true;
  }
  resetKeyboard(){
    this.clear();this.restoreKeyboard({});
    try{this.target.localStorage?.removeItem(storageKey);}catch{}
  }
  trigger(control:Control){
    const code=this.codes(control).find(k=>k.startsWith('Touch'))??this.codes(control)[0];
    this.setKey(code,true);this.setKey(code,false);
  }
  private now(){return this.target.performance?.now()??performance.now();}
  private page=0;
  get skillPage(){return this.page;}
  selectPage(page:number){
    if(!Number.isInteger(page)||page<0||page>3||skillControls.slice(0,4).some(c=>this.active(c)))return false;
    this.page=page;return true;
  }
  // Record the logical slot at press time. A buffered skill cannot change
  // identity when the player turns the page during the preceding recovery.
  private logicalSlot(slot:number){
    if(slot===8)return signatureSlot;
    if(slot===9)return freeSlot;
    return this.page&&slot<4?reserveStart+(this.page-1)*4+slot:slot;
  }
  private active(c:Control){return this.codes(c).some(k=>this.held.has(k));}
  private remember(kind:CombatInputEdge['kind'],slot:number|null){
    if(kind==='light')this.edges.lightPressed=true;
    else if(kind==='heavy')this.edges.heavyPressed=true;
    else if(kind==='heavy-release')this.edges.heavyReleased=true;
    else if(kind==='skill')this.edges.skill=slot;
    else if(kind!=='heavy-cancel')this.edges[kind]=true;
  }
  private record(kind:CombatInputEdge['kind'],code:string,slot:number|null=null){
    const x=Number(this.active('right'))-Number(this.active('left'));
    const depth=Number(this.active('down'))-Number(this.active('up'));
    const y=kind==='light'||kind==='heavy'||kind==='skill'?0:depth;
    const padEpoch=code.startsWith('Pad')?this.padIdentity?.epoch:undefined;
    const padLightId=kind==='light'&&padEpoch!==undefined?(this.padLightId=++this.nextPadLight):undefined;
    let manualDirections:CommandDirection[]|undefined;
    if(kind==='light'&&this.directionTaps.length){
      const now=this.now();
      const taps=this.directionTaps.filter(tap=>now-tap.at<=this.directionWindowMs);
      const moving=this.active('up')||this.active('down')||this.active('left')||this.active('right');
      if(this.directionalCommands&&!moving&&taps.length>=2)manualDirections=taps.map(tap=>tap.direction);
      this.directionTaps=[];
    }
    this.remember(kind,slot);
    const running=kind==='light'&&x!==0?!!this.keyboardRun||this.padRunAt!==undefined&&this.now()-this.padRunAt>=300:undefined;
    if(this.events.length<64)this.events.push({kind,x,y,slot,...(kind==='skill'&&depth?{depth}:{}),...(padEpoch===undefined?{}:{padEpoch}),...(padLightId===undefined?{}:{padLightId}),
      ...(running===undefined?{}:{running}),...(manualDirections?{manualDirections}:{})});
  }
  setKey(code:string,pressed:boolean){
    const control=this.reverse.get(code);if(!control)return;
    if(!pressed){
      if(this.keyboardRun===code)this.keyboardRun=undefined;
      const downAt=this.directionPressed.get(code);
      this.directionPressed.delete(code);
      if(this.held.delete(code)){
        if(control==='light'&&!this.active('light')){this.edges.lightEnd??='release';this.padLightId=undefined;}
        if(control==='heavy'&&!this.active('heavy'))this.record('heavy-release',code);
        if(isCommandDirection(control)&&downAt!==undefined){
          const now=this.now();
          if(now-downAt<=PROFESSION_RULES.commandTapMs){
            this.directionTaps.push({direction:control,at:now,code});
            if(this.directionTaps.length>2)this.directionTaps.shift();
          }else this.directionTaps=[];
        }
      }
      return;
    }
    if(this.held.has(code))return;
    if((control==='left'||control==='right')&&keyboardCode(code)){
      const at=this.now();
      if(this.horizontal?.code===code&&at-this.horizontal.at<=250)this.keyboardRun=code;
      else if(this.keyboardRun&&this.keyboardRun!==code)this.keyboardRun=undefined;
      this.horizontal={code,at};
    }
    const wasActive=this.active(control),fromPad=code.startsWith('Pad');
    this.held.add(code);
    if(this.directionalCommands&&isCommandDirection(control)&&!wasActive){
      // Simultaneous directions describe a movement vector, not an ordered pair.
      const overlap=(['left','right','up','down'] as const).some(dir=>dir!==control&&this.active(dir));
      if(overlap){this.directionPressed.clear();this.directionTaps=[];}
      if(!overlap)this.directionPressed.set(code,this.now());
    }
    if(ui.has(control)){
      if(!wasActive){
        if(control==='interact')this.record('execute',code);
        this.onCommand?.(control as UiCommand);
      }
      return;
    }
    if(control==='left'||control==='right'){this.tapX=control==='right'?1:-1;if(!fromPad)this.nonPadTapX=this.tapX;}
    if(control==='up'||control==='down'){this.tapY=control==='down'?1:-1;if(!fromPad)this.nonPadTapY=this.tapY;}
    if(wasActive)return;
    if(control==='light'||control==='heavy'||control==='jump'||control==='dodge'||control==='parry'||control==='heal')this.record(control,code);
    else if(control.startsWith('slot'))this.record('skill',code,this.logicalSlot(Number(control.slice(4))));
  }
  cancelPointerKey(code:string){
    // An involuntary pointer terminal event is not a player release. An
    // independent keyboard/pad/finger holder still owns the aggregate Heavy.
    if(this.reverse.get(code)==='light'){
      if(this.held.delete(code)&&!this.active('light')){this.edges.lightEnd??='cancel';this.edges.lightCancelled=true;this.padLightId=undefined;}
      return;
    }
    if(code==='TouchHeavy'||code==='MouseHeavy'){
      if(this.held.delete(code)&&!this.active('heavy'))this.record('heavy-cancel',code);
    }else this.setKey(code,false);
  }
  private disconnected=(event:GamepadEvent)=>{
    const pad=event.gamepad,selected=this.padIdentity;
    // An explicit loss catches a fast reconnect of the very same model in the
    // same slot between two polls. Other devices do not own the selected pad.
    if(selected&&pad&&selected.index===pad.index&&selected.id===pad.id)this.retirePad();
  };
  private retirePad(){
    const old=this.padIdentity;if(!old)return;this.padIdentity=null;
    const heldHeavy=this.held.has('PadHeavy'),heldLight=this.held.has('PadLight');
    for(const code of this.held)if(code.startsWith('Pad'))this.held.delete(code);
    const continuedLight=this.active('light')?this.padLightId:undefined;
    this.padLightId=undefined;
    this.padLost.push({epoch:old.epoch,heavy:!heldHeavy?'none':this.active('heavy')?'continued':'lost',...(continuedLight===undefined?{}:{continuedLight})});
    for(const code of this.directionPressed.keys())if(code.startsWith('Pad'))this.directionPressed.delete(code);
    this.directionTaps=this.directionTaps.filter(tap=>!tap.code.startsWith('Pad'));
    this.padButtons.clear();this.padRunAt=undefined;this.waitPadRelease=this.padSwapPending=true;
    this.tapX=this.nonPadTapX;this.tapY=this.nonPadTapY;
    // Keep an observed release, never manufacture one by deleting ownership.
    // All other unsampled old-pad commands expire with the device.
    this.events=this.events.filter(e=>{
      if(e.padEpoch!==old.epoch||e.kind==='heavy-release')return true;
      if(continuedLight!==undefined&&e.padLightId===continuedLight){delete e.padEpoch;return true;}
      return false;
    });
    const cancelled=heldLight&&!this.active('light');
    const lightEnd=this.edges.lightEnd??(cancelled?'cancel':undefined);
    this.edges={...EMPTY_INPUT,...(lightEnd?{lightEnd}:{}),...(cancelled||this.edges.lightCancelled?{lightCancelled:true}:{})};
    for(const e of this.events)this.remember(e.kind,e.slot);
  }
  pollGamepad(){
    const api=this.target.navigator?.getGamepads;if(!api)return;
    let pad:Gamepad|undefined,first:Gamepad|undefined,firstIndex=-1;
    try{
      const devices=api.call(this.target.navigator);
      for(let i=0;i<devices.length;i++){
        const p=devices[i];if(!p?.connected||p.mapping!=='standard')continue;
        const index=Number.isInteger(p.index)?p.index:i;
        if(this.padIdentity?.index===index&&this.padIdentity.id===(p.id??'')){pad=p;break;}
        if(!first){first=p;firstIndex=index;}
      }
    }catch{return;}
    if(!pad){
      this.retirePad();
      if(!first){if(!this.padSwapPending)this.waitPadRelease=false;return;}
      pad=first;this.padIdentity={index:firstIndex,id:pad.id??'',epoch:++this.nextPadEpoch};
    }
    const pressed=(i:number)=>!!pad?.buttons[i]?.pressed;
    const x=pad.axes[0]||0,y=pad.axes[1]||0,rightY=pad.axes[3]||0;
    if(this.waitPadRelease){
      if(Math.abs(x)<.26&&Math.abs(y)<.26&&Math.abs(rightY)<=.35&&!pad.buttons.some(b=>b.pressed)){
        this.waitPadRelease=false;this.padSwapPending=false;
      }
      return;
    }
    if(Math.abs(x)>=.93)this.padRunAt??=this.now();else this.padRunAt=undefined;
    for(const [code,v] of [['PadLeft',x<-.26],['PadRight',x>.26],['PadUp',y<-.26],['PadDown',y>.26]] as const)this.setKey(code,v);
    const codes:Record<number,string>={0:'PadJump',1:'PadDodge',2:'PadLight',3:'PadSlot0',4:'PadParry',
      5:'PadSlot1',6:'PadSlot3',7:'PadSlot2',8:'PadMap',9:'PadPause',10:'PadSlot7',11:'PadSlot4',12:'PadInteract',13:'PadHeal',14:'PadSlot5',15:'PadSlot6'};
    for(const [key,code] of Object.entries(codes)){
      const i=Number(key),last=this.padButtons.get(i);
      if(pressed(i)&&!last){this.padButtons.set(i,code);this.setKey(code,true);if(this.waitPadRelease)return;}
      if(!pressed(i)&&last){this.padButtons.delete(i);this.setKey(last,false);}
    }
    // The standard pad's buttons are occupied. Latch the right stick just
    // like a button across doors, with a separate release threshold for drift.
    const previous=this.padButtons.get(rightStickLatch);
    if(previous&&(previous==='PadSlot8'?rightY>=-.35:rightY<=.35)){
      this.padButtons.delete(rightStickLatch);this.setKey(previous,false);
    }
    const raised=rightY<=-.8?'PadSlot8':rightY>=.8?'PadSlot9':undefined;
    if(raised&&!this.padButtons.has(rightStickLatch)){
      this.padButtons.set(rightStickLatch,raised);this.setKey(raised,true);
    }
  }
  sample():InputFrame {
    this.pollGamepad();
    const left=this.active('left'),right=this.active('right'),up=this.active('up'),down=this.active('down');
    // The tap latch preserves a quick release between samples, not a direction
    // when both sides are still held. Edge chords keep their own arrival order.
    const axis=(positive:boolean,negative:boolean,tap:number)=>positive||negative?Number(positive)-Number(negative):tap;
    let heldSlots=0;
    for(let i=0;i<skillControls.length;i++)if(this.active(skillControls[i]))heldSlots|=1<<this.logicalSlot(i);
    const frame={...this.edges,...(heldSlots?{heldSlots}:{}),...(this.active('dodge')?{dodgeHeld:true}:{}),...(this.events.length?{events:this.events}:{}),...(this.padLost.length?{padLost:this.padLost}:{}),x:axis(right,left,this.tapX),
      y:axis(down,up,this.tapY),running:!!this.keyboardRun||this.padRunAt!==undefined&&this.now()-this.padRunAt>=300,light:this.active('light'),heavy:this.active('heavy')};
    this.edges={...EMPTY_INPUT};this.events=[];this.padLost=[];this.tapX=this.tapY=this.nonPadTapX=this.nonPadTapY=0;return frame;
  }
  private resetInput(throughDoor:boolean){
    if(throughDoor){
      for(const code of this.held){
        const control=this.reverse.get(code);
        if(control!=='up'&&control!=='down'&&control!=='left'&&control!=='right')this.held.delete(code);
      }
      // Keep the pad button latches so a button held across the door cannot fire again.
    }else{
      this.held.clear();this.keyboardRun=undefined;this.padRunAt=undefined;
      this.padButtons.clear();this.waitPadRelease=true;
    }
    this.horizontal=undefined;this.padLightId=undefined;
    this.directionPressed.clear();this.directionTaps=[];
    this.edges={...EMPTY_INPUT};this.events=[];this.padLost=[];
    this.tapX=this.tapY=this.nonPadTapX=this.nonPadTapY=0;
    this.onClear?.();
  }
  clearRoomActions(){this.resetInput(true);}
  clear=()=>{this.resetInput(false);};
  dispose(){this.clear();this.target.removeEventListener('keydown',this.down);this.target.removeEventListener('keyup',this.up);this.target.removeEventListener('blur',this.clear);this.target.removeEventListener('gamepaddisconnected',this.disconnected);
    this.target.removeEventListener('pointerdown',this.pointerDown);this.target.removeEventListener('pointerup',this.pointerUp);
    this.target.removeEventListener('pointermove',this.pointerMove);this.target.removeEventListener('pointercancel',this.pointerUp);this.target.removeEventListener('contextmenu',this.contextMenu);}
}

/** Player-facing key, including the optional physical right-Shift alias. */
export function keyboardLabel(control:KeyboardControl,input?:Pick<InputController,'keyboardFor'|'sharesDodgeShifts'>|null){
  if(control==='dodge'&&(input?.sharesDodgeShifts()??true))return 'Shift';
  return keyLabel(input?.keyboardFor(control)??BINDINGS[control][0]);
}
