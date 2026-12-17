import type {VisualSettings} from './types';

export type MixChannel = 'musicVolume'|'effectsVolume';

// Volumes are per-save. Older campaigns never wrote a mixer and keep their
// original balance; a real zero must survive both import and reload.
export function volumePercent(raw:unknown):number{
  return typeof raw==='number'&&Number.isFinite(raw)?Math.min(100,Math.max(0,Math.round(raw))):100;
}
export function levelOf(settings:VisualSettings,channel:MixChannel):number{
  const position=volumePercent(settings[channel])/100;
  return position*position;
}
