import type {PageBook} from './skillPages';
import type { ClassId, Difficulty, CombatCheckpoint, VisualSettings } from '../shared/types';
import type {DelveRecords,DelveRun} from '../data/delves';
import type {ProfessionId} from '../data/professions';
import type { GearState } from './gear';
import type {VaultClearRecords} from './vaultClearRecords';

export type MissionStatus = 'locked' | 'available' | 'active' | 'ready' | 'complete';
export type CampaignRoute = 'town' | 'dungeon' | 'results';
export type ResultReason = 'victory' | 'death' | 'retreat';
export type ForgeKind = 'weapon' | 'armor' | 'flask';
export type RootImprintId = 'pursuit' | 'counter';
export interface RootImprintOption {
  readonly id: RootImprintId;
  readonly name: string;
  readonly description: string;
  readonly passive: 'rootImprintPursuit' | 'rootImprintCounter';
}
export interface SkillBook {
  points: number;
  skills: Record<string, number>;
  equipped: Array<string | null>;
  weapon: string;
  builds: Array<Array<string | null> | null>;
}
export interface Earnings { xp: number; runes: number; sp: number; drops: Record<string, number> }
export interface Expedition {
  delve?:DelveRun;
  returnHuntEdition?:1;
  surveyEdition?:1;
  chapterOneWaves?:true;
  chapterWaves?:true;
  id: string;
  dungeon: string;
  room: string;
  origin: string;
  difficulty: Difficulty;
  entryLevel: number;
  path: string[];
  visited: string[];
  slain: Record<string, string[]>;
  roomEnemies: Record<string, CombatCheckpoint['enemies']>;
  events: Record<string, boolean>;
  escortX: number | null;
  checkpoint: CombatCheckpoint | null;
  earned: Earnings;
  maxCombo: number;
  peakStyle?: number;
  damageTaken: number;
  seconds: number;
}
export interface RunResult extends Earnings {
  delve?:DelveRun;
  delveScore?:number;
  runId: string;
  dungeon: string;
  town: string;
  reason: ResultReason;
  grade: string;
  secretMerchant?: boolean;
  first: boolean;
  bonusXP: number;
  bonusRunes: number;
  entryLevel: number;
  level: number;
  visited: number;
  totalRooms: number;
  maxCombo: number;
  peakStyle?: number;
  damageTaken: number;
  seconds: number;
  mission: string;
}
export interface ProfessionBookState {
  skills: Record<string, number>;
  builds?: Array<string[] | null>;
}
export interface BountyProgress {
  date: string;
  kills: Record<string, number>;
  claimed: string[];
}
export interface CampaignState {
  /** Ordinary Vault clears only; a daily or six-boss success cannot turn the guard roster. */
  vaultPatrolClears?: number;
  huntBest?:number;
  huntSeals?:number;
  delveRecords?:DelveRecords;
  vaultClearRecords?:VaultClearRecords;
  huntRecords?:Record<number,VaultClearRecords>;
  profession?:ProfessionId;
  skillPages?:Partial<Record<ClassId|ProfessionId,PageBook>>;
  /** Skill IDs for 1 / 2 / 3 / Y in that order. The fixed fourth art is separate. */
  numberPins?:Partial<Record<ClassId|ProfessionId,Array<string|null>>>;
  professionBars?:Partial<Record<ProfessionId,string[]>>;
  professionBooks?:Partial<Record<string,ProfessionBookState>>;
  paragonLevel?:number;
  paragonXp?:number;
  skillRunes?:Partial<Record<string,string[]>>;
  customAux?:Partial<Record<string,string[]>>;
  assistJob?:ProfessionId|ClassId;
  codex?:string[];
  codexShards?:number;
  affinity?:Record<string,number>;
  bounties?:BountyProgress;
  mealBuff?:string|null;
  titles?:string[];
  equippedTitle?:string|null;
  endlessMilestones?:number[];
  quickItem?:string;
  delveModifiers?:string[];
  version: 2;
  revision: number;
  classId: ClassId;
  difficulty: Difficulty;
  level: number;
  xp: number;
  runes: number;
  maxFlasks: number;
  forge: Record<ForgeKind, number>;
  books: Record<ClassId, SkillBook>;
  inventory: Record<string, number>;
  equipment: {armor: string; charm: string | null};
  gear?: GearState;
  town: string;
  townPosition: {x: number; y: number};
  route: CampaignRoute;
  run: Expedition | null;
  result: RunResult | null;
  runCounter: number;
  quests: Record<string, MissionStatus>;
  trackedQuest: string | null;
  clears: Record<string, number>;
  defeated: string[];
  visitedTowns: string[];
  flags: Record<string, boolean | string>;
  claims: Record<string, boolean>;
  ending: string | null;
  tutorial: string[];
  lore: string[];
  deaths: number;
  kills: number;
  playtime: number;
  settings: VisualSettings;
}
