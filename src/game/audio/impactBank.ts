// The asynchronous production chunk holds the original compressed clips.
// No sample bytes compete with the initial game scripts.
const clips=import.meta.glob<string>('/assets/audio/sfx/*.ogg',{eager:true,import:'default',query:'?inline'});
export const sampleUrl=(name:string)=>clips['/assets/audio/sfx/'+name];
