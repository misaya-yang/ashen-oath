// Transfer the small bar paintings in one lazy request while choosing a hero.
// The individual URLs remain available if this chunk isn't ready on entry.
export const icons=import.meta.glob<string>('/assets/muster/art-*.webp',{eager:true,query:'?inline',import:'default'});
