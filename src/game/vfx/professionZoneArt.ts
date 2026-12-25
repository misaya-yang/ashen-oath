import type {ProfessionZonePaint} from '../../shared/types';

interface ZoneArt {
  width:number;
  height:number;
  anchor:number;
  opacity:number;
}
export const professionZoneArt:Record<ProfessionZonePaint,ZoneArt>={
  'paladin-banner':{width:85,height:161,anchor:.5,opacity:1},
  'priest-banner':{width:125,height:166,anchor:.21,opacity:1},
  'assassin-echo':{width:129,height:143,anchor:.54,opacity:.79},
  'guardian-shell':{width:160,height:115,anchor:.5,opacity:.80},
};
