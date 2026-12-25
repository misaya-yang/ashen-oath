import {DELVE_MODIFIERS} from '../data/endgame';
export function modifierOdds(ids?:readonly string[]){
  let drop=0,gold=0;
  for(const mod of DELVE_MODIFIERS)if(ids?.includes(mod.id)){
    drop+=mod.dropBoostPct/100;
    gold+=mod.goldFlipPct/100;
  }
  return {drop,gold};
}
export type FlipRewardKind = 'runes' | 'materials' | 'vial' | 'gold-gear' | 'gold-cores';

export interface FlipCardDef {
  index: number;
  gold: boolean;
  kind: FlipRewardKind;
  label: string;
  amount: number;
  dust?: number;
}

export interface SecretOffer {
  id: string;
  label: string;
  detail: string;
  price: number;
  kind: 'item' | 'cores' | 'gear';
  itemId?: string;
  count?: number;
}

export const EXTRA_FLIP_COST = 180;

function seeded(key: string): () => number {
  let s = 2166136261;
  for (let i = 0; i < key.length; i++) s = Math.imul(s ^ key.charCodeAt(i), 16777619);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let m = Math.imul(s ^ (s >>> 15), s | 1);
    m ^= m + Math.imul(m ^ (m >>> 7), m | 61);
    return ((m ^ (m >>> 14)) >>> 0) / 4294967296;
  };
}

export function rollFlipCards(runId: string, grade: string, modCount: number | readonly string[] = 0): FlipCardDef[] {
  const rng = seeded(`flip:${runId}:cards`);
  const goldChance = Math.min(0.85, 0.28 + (grade === 'SSS' ? 0.18 : grade === 'SS' ? 0.09 : 0) + (typeof modCount==='number'?modCount*.12:modifierOdds(modCount).gold));
  const goldIndex = rng() < goldChance ? Math.floor(rng() * 4) : -1;
  const mult = grade === 'SSS' ? 1.45 : grade === 'SS' ? 1.25 : grade === 'S' ? 1.1 : 1;
  const cards: FlipCardDef[] = [];
  for (let i = 0; i < 4; i++) {
    const r = rng();
    if (i === goldIndex) {
      if (r < 0.72) {
        cards.push({index: i, gold: true, kind: 'gold-gear', label: '金卡 · 史诗/神话遗物', amount: 1});
      } else {
        cards.push({index: i, gold: true, kind: 'gold-cores', label: '金卡 · 余烬核心 ×2 + 350 烬魂', amount: 2});
      }
      continue;
    }
    if (r < 0.42) {
      const amt = Math.round((140 + rng() * 140) * mult);
      cards.push({index: i, gold: false, kind: 'runes', label: `${amt} 烬魂`, amount: amt});
    } else if (r < 0.78) {
      const iron = Math.max(3, Math.round((3 + rng() * 4) * mult));
      const dust = Math.max(1, Math.round((1 + rng() * 2) * mult));
      cards.push({index: i, gold: false, kind: 'materials', label: `炉铁 ×${iron} · 铭尘 ×${dust}`, amount: iron, dust});
    } else {
      cards.push({index: i, gold: false, kind: 'vial', label: '余火伤药 ×2', amount: 2});
    }
  }
  return cards;
}

export function hasSecretMerchant(runId: string, grade: string): boolean {
  const rng = seeded(`secret:${runId}:appear`);
  const chance = grade === 'SSS' ? 0.30 : grade === 'SS' ? 0.22 : 0.18;
  return rng() < chance;
}

export function secretMerchantOffers(runId: string): SecretOffer[] {
  const rng = seeded(`secret:${runId}:stock`);
  return [
    {id: 'vial', label: '特价余火伤药 ×2', detail: '恢复 45% 生命', price: 80, kind: 'item', itemId: 'ember_vial', count: 2},
    {id: 'cores', label: '余烬核心 ×2', detail: '高阶遗物强化核心', price: 360, kind: 'cores', count: 2},
    rng() < 0.55
      ? {id: 'epic', label: '加百列密匣 · 史诗+遗物', detail: '史诗保底 · 5% 升为神话', price: 520, kind: 'gear'}
      : {id: 'shard', label: '余铁碎片 ×1', detail: '署名装备锻造素材', price: 420, kind: 'item', itemId: 'forge_shard', count: 1},
  ];
}
