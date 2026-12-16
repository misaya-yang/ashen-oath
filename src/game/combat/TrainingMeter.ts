import type {CombatEvent} from '../../shared/types';

export interface TrainingSlice {
  moveId: string;
  name: string;
  damage: number;
  hits: number;
  share: number;
}

export interface TrainingReport {
  duration: number;
  elapsed: number;
  running: boolean;
  finished: boolean;
  totalDamage: number;
  dps: number;
  hits: number;
  crits: number;
  counters: number;
  maxCombo: number;
  breakdown: TrainingSlice[];
}

/** 20-second DPS dummy tracker for the training arena. Starts on first hit. */
export class TrainingMeter {
  duration = 20;
  elapsed = 0;
  running = false;
  finished = false;
  totalDamage = 0;
  hits = 0;
  crits = 0;
  counters = 0;
  maxCombo = 0;
  private byMove = new Map<string, {name: string; damage: number; hits: number}>();

  reset(duration = this.duration): void {
    this.duration = duration;
    this.elapsed = 0;
    this.running = false;
    this.finished = false;
    this.totalDamage = 0;
    this.hits = 0;
    this.crits = 0;
    this.counters = 0;
    this.maxCombo = 0;
    this.byMove.clear();
  }

  record(events: readonly CombatEvent[], dt: number, combo: number, nameOf: (moveId: string) => string): void {
    if (this.finished) return;
    for (const e of events) {
      if (e.type !== 'hit' || e.actorId !== 'player' || !(e.amount && e.amount > 0)) continue;
      if (!this.running) this.running = true;
      const dmg = Math.round(e.amount);
      this.totalDamage += dmg;
      this.hits++;
      if (e.data?.crit === true) this.crits++;
      if (e.data?.counterHit === true) this.counters++;
      const id = e.moveId || 'light';
      const prev = this.byMove.get(id);
      if (prev) { prev.damage += dmg; prev.hits++; }
      else this.byMove.set(id, {name: nameOf(id), damage: dmg, hits: 1});
    }
    if (!this.running) return;
    this.maxCombo = Math.max(this.maxCombo, combo);
    this.elapsed += dt;
    if (this.elapsed >= this.duration) {
      this.elapsed = this.duration;
      this.running = false;
      this.finished = true;
    }
  }

  snapshot(): TrainingReport {
    const span = Math.max(0.1, this.elapsed);
    const breakdown = [...this.byMove.entries()]
      .map(([moveId, row]) => ({
        moveId,
        name: row.name,
        damage: row.damage,
        hits: row.hits,
        share: this.totalDamage > 0 ? (row.damage / this.totalDamage) * 100 : 0,
      }))
      .sort((a, b) => b.damage - a.damage)
      .slice(0, 8);
    return {
      duration: this.duration,
      elapsed: this.elapsed,
      running: this.running,
      finished: this.finished,
      totalDamage: this.totalDamage,
      dps: Math.round(this.totalDamage / span),
      hits: this.hits,
      crits: this.crits,
      counters: this.counters,
      maxCombo: this.maxCombo,
      breakdown,
    };
  }
}
