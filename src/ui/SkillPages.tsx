import {useState,type ReactNode} from 'react';
import {schools} from '../data/lessons';
import type {PathId} from '../data/advancedArts';
import type {PlayerLoadout,SkillDefinition} from '../shared/types';
import {pageNames} from '../domain/skillPages';
import {runtime} from '../game/Runtime';
import {keyboardLabel,skillControls} from '../game/combat/bindings';

export function SchoolPicker({path,branch,choose}:{path:PathId;branch:string;choose:(value:string)=>void}){
 return <div role="group" className="lesson-schools" aria-label="小招流派">
  {schools[path].map(s=><button key={s.name} type="button" data-school={s.name} aria-pressed={branch===s.name}
    onClick={()=>choose(s.name)}>{s.name}</button>)}
 </div>;
}

export function reserveLabel(loadout:PlayerLoadout,id:string){
 const i=loadout.reserveSkills?.indexOf(id)??-1;
 return i<0?'':pageNames[1+Math.floor(i/4)]+'·'+keyboardLabel(skillControls[i%4],runtime.input);
}

export function SkillPages({book,skill,children}:{book:PlayerLoadout;skill:SkillDefinition;children:ReactNode}){
 const slots=book.reserveSkills,at=slots?.indexOf(skill.id)??-1;
 const [page,select]=useState(at<0?0:1+Math.floor(at/4));
 if(skill.ultimate)return <>{children}</>;
 const c=runtime.campaign!,fixed=book.profession&&book.equipped.includes(skill.id);
 const bind=(key:string|null,index:number)=>{
   if(c.bindExtraSkill(key,index)){
     runtime.toast(key?skill.name+' · 已装入第'+pageNames[page]+'页':'已卸下 '+skill.name);
     runtime.publish();
   }
 };
 return <div className="skill-pages">
   <div className="skill-pages-nav" role="group" aria-label="装配招式页">
     {pageNames.map((name,n)=><button type="button" key={name} data-equip-page={n}
       onClick={()=>select(n)} aria-pressed={n===page}>{name}</button>)}
     <span>{keyboardLabel('page',runtime.input)} 换页</span>
   </div>
   {page===0?children:<div className="discipline-slots">
     <span>{fixed?'主栏须满，选已有招式互换':'选择槽位装入 · 再点已装招式卸下'}</span>
     {skillControls.slice(0,4).map((key,i)=>{
       const index=(page-1)*4+i,id=slots?.[index],same=id===skill.id;
       return <button type="button" key={key} disabled={!!fixed&&!id} data-extra-slot={index} aria-pressed={same}
         onClick={()=>bind(same?null:skill.id,index)}>
         <kbd>{keyboardLabel(key,runtime.input)}</kbd>
         {book.skillDefinitions.find(a=>a.id===id)?.name??'空槽'}
       </button>;
     })}
   </div>}
 </div>;
}
