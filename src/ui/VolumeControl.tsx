import {useEffect,useRef,useState,type CSSProperties} from 'react';
import type {Campaign} from '../domain/Campaign';
import {volumePercent,type MixChannel} from '../shared/audioMix';

export function VolumeControl({campaign,channel,label}:{campaign:Campaign;channel:MixChannel;label:string}){
 const slider=useRef<HTMLInputElement>(null);
 const saved=volumePercent(campaign.state.settings[channel]);
 const [value,setValue]=useState(saved);
 useEffect(()=>setValue(saved),[saved]);
 useEffect(()=>{
  const input=slider.current;
  if(!input)return;
  function commit(){
   if(!input)return;
   const volume=volumePercent(input.valueAsNumber);
   if(volume!==volumePercent(campaign.state.settings[channel]))campaign.setSettings({[channel]:volume});
  }
  // A range emits input on every pixel, but native change only on release.
  // This avoids serializing an entire campaign on every pointer movement.
  input.addEventListener('change',commit);
  return ()=>input.removeEventListener('change',commit);
 },[campaign,channel]);
 return <label className="mix-control" style={{'--volume':value+'%'} as CSSProperties}>
  <span>{label}</span>
  <input type="range" min="0" max="100" step="1" value={value} ref={slider} aria-label={label}
   data-mix={channel} aria-valuetext={value+'%'} onChange={e=>setValue(e.currentTarget.valueAsNumber)}/>
  <output aria-hidden="true">{value}%</output>
 </label>;
}
