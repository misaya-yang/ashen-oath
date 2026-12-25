// Historical tapes contain V2 *physical labels*. Decode the original intention
// and drive the current public input layer: no simulation writes or custom bindings.
// Where the original fifth/sixth slot is used, the test must pin that learned art
// through the live build/number controls before using the corresponding actual key.
import {RecordedInput as InputController} from './replayClock';
const code:Record<string,string>={KeyQ:'KeyU',KeyE:'KeyI',KeyR:'KeyO',KeyF:'KeyP',KeyI:'MouseHeavy',KeyK:'ShiftLeft',KeyL:'KeyK',KeyH:'KeyQ',KeyC:'Digit1',KeyV:'Digit2'};
export class VisualReplayInput extends InputController{
 override setKey(key:string,down:boolean){super.setKey(code[key]??key,down);}
}
