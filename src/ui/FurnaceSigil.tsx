import type {Crossing,CrossingSlug} from '../data/crossings';

const emblems:Record<CrossingSlug,string>={
 comb:'M12 2 21 7v10l-9 5-9-5V7zM12 7l4 2.5v5L12 17l-4-2.5v-5zM3 7l5 2.5M16 9.5 21 7M12 17v5',
 pendulum:'M3 12a9 9 0 1 1 18 0M3 12h3m12 0h3M12 3v3M7 7l8 9m1-7-4 3m3 4 4 1-1 4-4-1z',
 keel:'M3 14q9 4 18-1l-4 6H7zM12 16V2l7 8-7 2M9 5 4 11l5 1zM4 22q4-3 8-1t8 0',
 whiteout:'M4 20l3-11-3-1V3l5 3 3-4 3 4 5-3v5l-3 1 3 11-8 2zM7 9h10M10 21v-5q2-4 4 0v5',
 sluice:'M2 18h7V7l3-5 3 5v11h7M2 8l4 3v4m16-7-4 3v4M5 22l7-3 7 3M9 9h6',
 masque:'M4 4q8 5 16 0v9q-2 6-8 9-6-3-8-9zM7 10l3 2-3 1m10-3-3 2 3 1m-7 3q2 2 4 0M12 2v3',
};
export function FurnaceSigil({site}:{site:Crossing}){
 return <svg className="furnace-sigil" aria-hidden="true" viewBox="0 0 24 24">
  <path d={emblems[site.slug]}/>
 </svg>;
}
