import type {CampaignState} from '../domain/types';
import type {NightHunt} from '../data/nightHunts';
import {content} from '../data/content';
import {townResidentName} from '../data/districtDesks';
import {legionPosts,lordPainting,nightReport} from '../data/nightLegends';
import {runtime} from '../game/Runtime';

export function NightMemorial({state}:{state:CampaignState}){
 if(runtime.isVaultSession)return null;
 return <>{legionPosts.map(posts=>{
  const lord=posts[7];
  if(lord.town!==state.town||!state.clears[lord.id])return null;
  const {story}=nightReport(lord.army,state);
  const remnant=posts.find(site=>!state.clears[site.id]&&runtime.campaign?.canEnter(site.id));
  const target=remnant??lord;
  return <details key={lord.id} className="night-memorial" data-night-relic={lord.army}>
   <summary tabIndex={0}>{story.relic} · {story.title}</summary>
   <div><img src={lordPainting(lord.army)} alt={lord.captain}/>
    <p>{story.final}<br/>{townResidentName(state.town,story.host)}　“{story.home}”</p>
   </div>
   <button type="button" onClick={()=>runtime.openMap(target.id)}>
    {remnant?'追查余部':'再访旧地'} · {target.name} →
   </button>
  </details>;
 })}</>;
}

export function NightReceipt({site,state,first}:{site:NightHunt;state:CampaignState;first:boolean}){
 const {story,clue,seats,returned}=nightReport(site.army,state),lord=site.rank===7;
 const message=lord?first?story.final:story.home:returned?'余部又少了一支。'+story.call:clue;
 return <div className="night-receipt" data-night-receipt={site.id}>
  <img src={lordPainting(site.army)} alt=""/>
  <div><strong>已破 {site.captain}　·　{seats} / 8{first?'　猎印 +'+(lord?3:1):''}</strong>
   <p>{message}</p>
   {lord&&<small>{content.towns[site.town].name} · 公会板挂上了{story.relic}</small>}
  </div>
 </div>;
}
