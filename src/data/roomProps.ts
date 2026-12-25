import { TACTICAL_PROP_META, type TacticalPropKind } from './v7ArenaMechanics';

export type RoomPropKind = 'crate' | 'urn' | TacticalPropKind;

export interface RoomPropDef {
  id: string;
  kind: RoomPropKind;
  tactical?: TacticalPropKind;
  hitsToBreak?: number;
  x: number;
  y: number;
  reward: 'heal' | 'energy' | 'haste';
}

function hash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

const REWARDS: readonly RoomPropDef['reward'][] = ['heal', 'energy', 'haste'];

const REGION_TACTICAL_PROPS: Record<string, readonly TacticalPropKind[]> = {
  ashwood: ['cask', 'barricade', 'cask'],
  sanctuary: ['cask', 'barricade', 'bell_post'],
  bellcrypt: ['bell_post', 'barricade', 'cask'],
  greyharbor: ['bell_post', 'barricade', 'cask'],
  drowned: ['frost_pillar', 'barricade', 'bell_post'],
  moonquay: ['frost_pillar', 'barricade', 'bell_post'],
  frostpeak: ['frost_pillar', 'barricade', 'frost_pillar'],
  frostwatch: ['frost_pillar', 'barricade', 'frost_pillar'],
  sunforge: ['cask', 'barricade', 'bell_post'],
  throne: ['bell_post', 'barricade', 'cask'],
};
const DEFAULT_TACTICAL_PROPS: readonly TacticalPropKind[] = ['cask', 'frost_pillar', 'bell_post', 'barricade'];

export function roomBreakables(
  runId: string,
  roomKey: string,
  width: number,
  isChief: boolean,
  region?: string,
): RoomPropDef[] {
  if (width < 900) return [];
  const count = isChief ? 2 : width >= 1500 ? 3 : 2;
  const tacticalPool = region !== undefined ? (REGION_TACTICAL_PROPS[region] ?? DEFAULT_TACTICAL_PROPS) : undefined;
  const out: RoomPropDef[] = [];
  for (let i = 0; i < count; i++) {
    const r = hash(`${runId}:${roomKey}:prop:${i}`);
    const r2 = hash(`${runId}:${roomKey}:y:${i}`);
    const span = width - 460;
    const baseX = isChief
      ? (i === 0 ? 190 + r * 70 : width - 190 - r * 70)
      : 280 + ((i + 0.5) / count) * span + (r - 0.5) * 90;
    const x = Math.round(Math.max(isChief ? 160 : 250, Math.min(width - (isChief ? 160 : 240), baseX)));
    const y = Math.round(i % 2 === 0 ? 356 + r2 * 20 : 522 + r2 * 20);
    const reward = isChief && i === 0 ? 'heal' : REWARDS[Math.floor(hash(`${runId}:${roomKey}:rw:${i}`) * REWARDS.length)];
    if (tacticalPool) {
      const pickIdx = (i + Math.floor(r * tacticalPool.length)) % tacticalPool.length;
      const tactical = tacticalPool[pickIdx];
      out.push({
        id: `prop:${roomKey}:${i}`,
        kind: tactical,
        tactical,
        hitsToBreak: TACTICAL_PROP_META[tactical].hitsToBreak,
        x,
        y,
        reward,
      });
    } else {
      const kind = isChief ? 'crate' : (i + Math.floor(r * 10)) % 2 === 0 ? 'crate' : 'urn';
      out.push({ id: `prop:${roomKey}:${i}`, kind, x, y, reward });
    }
  }
  return out;
}

export function tacticalRoomBreakables(
  runId: string,
  roomKey: string,
  width: number,
  isChief: boolean,
  region = 'vault',
): RoomPropDef[] {
  return roomBreakables(runId, roomKey, width, isChief, region);
}
