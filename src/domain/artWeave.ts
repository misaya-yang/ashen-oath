import {lessonsFor} from '../data/learnable';
import {content} from '../data/content';
import {PROFESSIONS} from '../data/professions';
import type {ArtWeave,SkillDefinition} from '../shared/types';
import type {CampaignState} from './types';

import {WEAVE_LEVEL} from '../data/artWeaveRules';
export {BRIDGE_LEVEL,REVERSE_LEVEL,WEAVE_COOLDOWN,WEAVE_LEVEL,WEAVE_WINDOW,newWeaveMilestones,weaveMilestones} from '../data/artWeaveRules';

// A discipline owns its own pair, regardless of which base class/pay ledger it uses.
// Read against learned arts, never a hotbar or an authored default bar: rebinding keeps the pair,
// while resetting an old book cannot give a player an unknown move.
export function eligibleWeaveArts(st:CampaignState):readonly SkillDefinition[]{
  const job=st.profession,known=job?st.professionBooks?.[job]?.skills:st.books[st.classId].skills;
  const existing=job?PROFESSIONS[job].skills.filter(s=>!s.ultimate&&s.kind==='active'):
    Object.values(content.skills).filter(s=>s.classId===st.classId&&s.kind==='active'&&!s.ultimate&&st.books[st.classId].skills[s.id]>0);
  return [...existing,...lessonsFor(job??st.classId).filter(s=>known?.[s.id])];
}
const key=(st:CampaignState)=>'artWeave:'+(st.profession??st.classId);
function valid(st:CampaignState,weave:ArtWeave):boolean{
  if(!weave||st.level<WEAVE_LEVEL||weave.lead===weave.finish||!['breath','return'].includes(weave.style))return false;
  const arts=eligibleWeaveArts(st);
  return arts.some(s=>s.id===weave.lead)&&arts.some(s=>s.id===weave.finish);
}
export function readArtWeave(st:CampaignState):ArtWeave|undefined{
  const value=st.flags[key(st)];
  if(typeof value!=='string')return;
  const [lead,finish,style,...rest]=value.split('|');
  if(rest.length||(style!=='breath'&&style!=='return'))return;
  const weave={lead,finish,style} satisfies ArtWeave;
  return valid(st,weave)?weave:undefined;
}
export function setArtWeave(st:CampaignState,weave:ArtWeave|null):boolean{
  if(st.route!=='town'||st.level<WEAVE_LEVEL||weave!==null&&!valid(st,weave))return false;
  const k=key(st),saved=weave?[weave.lead,weave.finish,weave.style].join('|'):undefined;
  if(saved===st.flags[k])return false;
  if(saved===undefined)delete st.flags[k];else st.flags[k]=saved;
  return true;
}
