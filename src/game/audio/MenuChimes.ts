import {levelOf,volumePercent} from '../../shared/audioMix';
import type {VisualSettings} from '../../shared/types';

export type RewardChime='reward'|'reward-gold'|'enhance-ok'|'enhance-fail';
type Chime='confirm'|'back'|'choice'|'music'|'effects'|RewardChime;
const phrases:Record<Chime,readonly number[]>={
 confirm:[293.66,440,587.33],back:[440,293.66],choice:[587.33,880],
 music:[220,329.63,440],effects:[659.25,987.77],
 reward:[392,523.25], 'reward-gold':[523.25,659.25,783.99,1046.5],
 'enhance-ok':[523.25,659.25,783.99,1046.5,1318.5],
 'enhance-fail':[220,207.65,174.61],
};

// Pausing silences the playfield; menu sounds use the existing Phaser output
// independently, so a player can still audition the mix without resuming.
export function installMenuChimes(describe:()=>{ctx?:AudioContext;out?:AudioNode;settings?:VisualSettings}){
 let last=-Infinity;
 const playing=new Set<OscillatorNode>();
 function sound(kind:Chime,preview?:number){
  const {ctx,out,settings}=describe();
  if(!ctx||ctx.state!=='running'||document.hidden||settings?.muted)return;
  const level=preview===undefined?(settings?levelOf(settings,'effectsVolume'):1):Math.pow(preview/100,2);
  if(!level)return;
  const now=ctx.currentTime;
  if(now-last<(preview===undefined?.055:.115))return;
  last=now;
  const reward=kind==='reward'||kind==='reward-gold'||kind==='enhance-ok';
  const soft=kind==='music'||kind==='back'||kind==='confirm'||kind==='reward'||kind==='enhance-fail';
  phrases[kind].forEach((frequency,index)=>{
   const start=now+index*(reward?.058:soft?.056:.018),end=start+(reward?.29:soft?.26:.095);
   const osc=ctx.createOscillator(),gain=ctx.createGain();
   osc.type=soft?'sine':'triangle';
   osc.frequency.setValueAtTime(frequency*1.01,start);
   osc.frequency.exponentialRampToValueAtTime(frequency,start+.035);
   gain.gain.setValueAtTime(0,start);
   gain.gain.linearRampToValueAtTime((reward?.048:soft?.039:.029)*level/(1+index*.5),start+.006);
   gain.gain.exponentialRampToValueAtTime(.00001,end);
   osc.connect(gain);gain.connect(out??ctx.destination);
   playing.add(osc);
   osc.onended=()=>{playing.delete(osc);osc.disconnect();gain.disconnect();};
   osc.start(start);osc.stop(end+.005);
  });
 }
 function click(event:MouseEvent){
  const target=event.target;
  if(!(target instanceof Element))return;
  const button=target.closest('button');
  if(!button||button.disabled||!button.closest('.title-screen,.pause-content,.vault-draft,.touch-draft,.world-screen,.results-screen'))return;
  // The result of a flip determines its sound; it is not a generic UI click.
  if(button.closest('.flip-rewards'))return;
  // Do not sound a cue before a returning player chooses a profile:
  // story and vault can have independent mute preferences.
  if(button.closest('.title-screen[data-returning]'))return;
  sound(button.matches('.text-button')?'back':button.matches('.primary')?'confirm':'choice');
 }
 function change(event:Event){
  const input=event.target;
  if(!(input instanceof HTMLInputElement)||!input.closest('.pause-content'))return;
  if(input.dataset.mix)sound(input.dataset.mix==='musicVolume'?'music':'effects',volumePercent(input.valueAsNumber));
  else if(input.type==='checkbox')sound('choice');
 }
 document.addEventListener('click',click,true);
 document.addEventListener('change',change);
 return {reward:(kind:RewardChime)=>sound(kind),dispose(finishPlaying=false){
  document.removeEventListener('click',click,true);
  document.removeEventListener('change',change);
  if(!finishPlaying)for(const osc of playing)osc.stop();
  playing.clear();
 }};
}
