export interface RoomPropDef {
  id: string;
  kind: 'crate' | 'urn';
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

export function roomBreakables(runId: string, roomKey: string, width: number, isChief: boolean): RoomPropDef[] {
  if (width < 900) return [];
  const count = isChief ? 2 : width >= 1500 ? 3 : 2;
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
    const kind = isChief ? 'crate' : (i + Math.floor(r * 10)) % 2 === 0 ? 'crate' : 'urn';
    const reward = isChief && i === 0 ? 'heal' : REWARDS[Math.floor(hash(`${runId}:${roomKey}:rw:${i}`) * REWARDS.length)];
    out.push({id: `prop:${roomKey}:${i}`, kind, x, y, reward});
  }
  return out;
}
