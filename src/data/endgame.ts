import type {CampaignState} from '../domain/types';

export interface DelveModifier {
  id: string;
  name: string;
  summary: string;
  hpMult: number;
  dmgMult: number;
  speedMult: number;
  takenMult: number;
  dropBoostPct: number;
  goldFlipPct: number;
}

export const DELVE_MODIFIERS: readonly DelveModifier[] = [
  {id: 'iron_husk', name: '铁棺印', summary: '敌人生命 +35%；史诗/神话掉率 +35%，金卡 +12%。', hpMult: 1.35, dmgMult: 1, speedMult: 1, takenMult: 1, dropBoostPct: 35, goldFlipPct: 12},
  {id: 'blood_edge', name: '血锋印', summary: '敌人伤害 +30%；史诗/神话掉率 +35%，金卡 +12%。', hpMult: 1, dmgMult: 1.30, speedMult: 1, takenMult: 1, dropBoostPct: 35, goldFlipPct: 12},
  {id: 'haste_oath', name: '疾誓印', summary: '敌人移速 +18%；史诗/神话掉率 +35%，金卡 +12%。', hpMult: 1, dmgMult: 1, speedMult: 1.18, takenMult: 1, dropBoostPct: 35, goldFlipPct: 12},
  {id: 'frail_vessel', name: '裂器血契', summary: '自身承伤 +25%；史诗/神话掉率 +45%，金卡 +15%。', hpMult: 1, dmgMult: 1, speedMult: 1, takenMult: 1.25, dropBoostPct: 45, goldFlipPct: 15},
];

export const ENDLESS_MILESTONES: readonly {wave: number; runes: number; cores: number; dust: number; guaranteedEpic?: boolean; label: string}[] = [
  {wave: 5, runes: 500, cores: 1, dust: 4, label: '第 5 波：余烬核心 ×1 · 铭尘 ×4 · 500 烬魂'},
  {wave: 10, runes: 900, cores: 2, dust: 8, guaranteedEpic: true, label: '第 10 波：史诗+遗物 · 核心 ×2 · 900 烬魂'},
  {wave: 15, runes: 1400, cores: 3, dust: 12, guaranteedEpic: true, label: '第 15 波：史诗+遗物 · 核心 ×3 · 1400 烬魂'},
  {wave: 20, runes: 2000, cores: 4, dust: 16, guaranteedEpic: true, label: '第 20 波：史诗+遗物 · 核心 ×4 · 2000 烬魂'},
  {wave: 30, runes: 3500, cores: 6, dust: 24, guaranteedEpic: true, label: '第 30 波：史诗+遗物 · 核心 ×6 · 3500 烬魂'},
];

export interface TitleDef {
  id: string;
  name: string;
  condition: string;
  atkPct?: number;
  hpPct?: number;
  critPct?: number;
  cdrPct?: number;
  check: (st: CampaignState) => boolean;
}

export const ACHIEVEMENT_TITLES: readonly TitleDef[] = [
  {id: 'first_spark', name: '灯火初燃', condition: '击败首领赫尔', atkPct: 0.03, check: st => st.defeated.includes('rootwarden')},
  {id: 'seven_lamps', name: '七窗守望', condition: '救回小禾点亮第七窗灯', hpPct: 0.05, check: st => st.flags.seventhLampHome === true},
  {id: 'ring_breaker', name: '破环执剑', condition: '击败全部 6 位执誓者', atkPct: 0.05, critPct: 0.03, check: st => st.defeated.length >= 6},
  {id: 'endless_walker', name: '无尽行者', condition: '无尽地窟抵达第 10 波', cdrPct: 0.04, hpPct: 0.04, check: st => (st.delveRecords?.endlessBest ?? 0) >= 10},
  {id: 'mythic_smith', name: '神话匠师', condition: '拥有任意 +7 以上遗物', atkPct: 0.04, check: st => !!st.gear?.items.some(i => i.level >= 7)},
  {id: 'hundred_slayer', name: '百战余烬', condition: '累计击败 100 名敌人', critPct: 0.03, check: st => st.kills >= 100},
];

export const V7_HONOR_TITLES: readonly TitleDef[] = [
  {id: 'ashen_sovereign', name: '无冠余烬', condition: '通关 16+ 烬度余烬誓约或击败未冠真形·埃瑟', check: st => (st.vowBestHeat ?? 0) >= 16 || st.trueAetherCleared === true},
];

export const BOSS_RUSH_ORDER = ['rootwarden', 'bellsaint', 'tidalwidow', 'frostking', 'sunbeast', 'ringless'] as const;

const ALL_TITLES: readonly TitleDef[] = [...ACHIEVEMENT_TITLES, ...V7_HONOR_TITLES];
export const findTitle = (id?: string | null) => (id ? ALL_TITLES.find(t => t.id === id) : undefined);
export const unlockedTitlesFor = (st: CampaignState) => ALL_TITLES.filter(t => t.check(st));
