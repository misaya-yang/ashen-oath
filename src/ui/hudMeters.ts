/** Keep accessibility values and the drawn fraction on the same bounded scale.
 * Current values are integers for speech but damage retains sub-unit visual precision. */
export function meterReading(value:number,maximum:number){
 const max=Number.isFinite(maximum)&&maximum>0?maximum:0;
 const clamped=Number.isFinite(value)?Math.min(max,Math.max(0,value)):0;
 return {max,now:Math.min(max,Math.round(clamped)),fill:max>0?clamped/max:0};
}
