import {warmOpeningPacks} from './sheetPacks';

if(!(navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData)warmOpeningPacks();
