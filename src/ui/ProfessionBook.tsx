import type {ProfessionId} from '../data/professions';
import {Skills} from './Skills';

/** Kept for independent clients of the old five-profession entry; the panel and controls are shared. */
export function ProfessionBook({id}:{id:ProfessionId}){return <Skills key={id}/>;}
