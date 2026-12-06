export const WAVE_REST_SECONDS=.72;
export const WAVE_ENTER_SECONDS=.42;

/** Presentation progress for an announced, not yet targetable reinforcement. */
export function arrivalProgress(nextIn:number):number{
 return Math.max(0,Math.min(1,1-nextIn/WAVE_REST_SECONDS));
}
