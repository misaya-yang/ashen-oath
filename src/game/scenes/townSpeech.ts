import type Phaser from 'phaser';
import {sanctuaryAside} from '../../data/townLife';
import {CORE_NPC_BONDS, pickDualTownBanter, pickTelemetryReaction, type DualBanterTurn} from '../../data/v7LivingWorld';
import {districtDesk} from '../../data/districtDesks';
import {CORE_TOWN_NPC_IDS, bondVisit, type CoreTownNpcId} from '../../data/v7NarrativeCore';
import {activeV7NpcBlessing} from '../../domain/letters';
import {residentCall} from '../../domain/residentVoice';
import type {Campaign} from '../../domain/Campaign';
import type {CampaignState} from '../../domain/types';
import {riverAsides} from './riverMemory';

export type NpcMoodBadgeKind = 'reaction' | 'bond' | 'blessing' | null;

type Speaker = {interaction: {id: string}; label: {x: number; y: number; width?:number; height?:number}; line?: string;
  questBadge?: {visible:boolean}; moodBadge?: {visible:boolean}};

/**
 * Computes the overhead mood badge kind for a town NPC:
 * - `'reaction'`: unseen Hades-style telemetry reaction waiting
 * - `'blessing'`: Lv5 / stage-4 core NPC ready to equip as single-slot carrier (when not already carried)
 * - `'bond'`: core NPC has an active bond arc in progress (stage 1..3)
 */
export function npcMoodBadgeKind(state: CampaignState, npcId: string): NpcMoodBadgeKind {
  if (pickTelemetryReaction(state, npcId)) return 'reaction';
  if (!districtDesk(state.town, npcId) && (CORE_TOWN_NPC_IDS as readonly string[]).includes(npcId)) {
    const coreId = npcId as CoreTownNpcId;
    if (state.town === 'sanctuary' && bondVisit(state, coreId)) return 'bond';
    const bond = state.npcBonds?.[coreId];
    if (bond && bond.stage >= 4 && activeV7NpcBlessing(state) !== coreId) {
      return 'blessing';
    }
    if (bond && bond.stage >= 1 && bond.stage < 4 && CORE_NPC_BONDS[coreId]) {
      return 'bond';
    }
  }
  return null;
}

/**
 * Draws a compact, shape+color coded overhead mood badge above an NPC nameplate
 * so colorblind players can distinguish telemetry reaction vs bond vs blessing readiness.
 */
export function drawNpcMoodBadge(
  scene: Phaser.Scene,
  x: number,
  y: number,
  kind: Exclude<NpcMoodBadgeKind, null>,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setPosition(Math.round(x), Math.round(y)).setDepth(2050).setName('npc-mood:' + kind);
  if (kind === 'reaction') {
    // Amber diamond for unseen post-run / telemetry reaction
    g.fillStyle(0x161214, 0.85)
      .beginPath()
      .moveTo(0, -9)
      .lineTo(8, 0)
      .lineTo(0, 9)
      .lineTo(-8, 0)
      .closePath()
      .fillPath();
    g.fillStyle(0xf6c46a, 1)
      .beginPath()
      .moveTo(0, -6.5)
      .lineTo(5.5, 0)
      .lineTo(0, 6.5)
      .lineTo(-5.5, 0)
      .closePath()
      .fillPath();
    g.fillStyle(0xfff6dc, 1).fillCircle(0, 0, 1.8);
  } else if (kind === 'blessing') {
    // Warm gold crest / 4-point star for Lv5 single-slot blessing ready
    g.fillStyle(0x1a1510, 0.85).fillCircle(0, 0, 8.5);
    g.fillStyle(0xffe09a, 1)
      .beginPath()
      .moveTo(0, -7)
      .lineTo(2.2, -2.2)
      .lineTo(7, 0)
      .lineTo(2.2, 2.2)
      .lineTo(0, 7)
      .lineTo(-2.2, 2.2)
      .lineTo(-7, 0)
      .lineTo(-2.2, -2.2)
      .closePath()
      .fillPath();
  } else {
    // Jade-gold ring dot for active bond arc step
    g.fillStyle(0x101c1c, 0.85).fillCircle(0, 0, 7.5);
    g.lineStyle(2, 0x7be0c3, 1).strokeCircle(0, 0, 5.2);
    g.fillStyle(0xd8fff2, 1).fillCircle(0, 0, 2);
  }
  return g;
}

/** One voice on approach, not a wall of text on a loop. A changed commission
 * can still get a reply while the player remains at the same window. When the
 * player idles away from every NPC, nearby residents speak or trade 2-turn banter. */
export class TownSpeech {
  constructor(private vault = false) {}

  private speaker?: Speaker;
  private revision = -1;
  private since = 0;
  private idleSince = 0;
  private lastAmbient = -9;
  private ambientIndex = 0;
  private banterIndex = 0;
  private ambientMode = false;
  private line?: string;
  private plate?: Phaser.GameObjects.Container;
  private halfWidth = 80;
  private banterQueue: DualBanterTurn[] = [];
  private nextTurnAt = 0;
  private heardRiver = new Set<string>();
  private checkedAside = false;
  private riverPlate = false;

  private riverLine(state:CampaignState,pool:readonly Speaker[]){
    if(this.vault)return;
    for(const aside of riverAsides(state)){
      if(this.heardRiver.has(aside.key))continue;
      const speaker=pool.find(s=>s.interaction.id===aside.id&&!s.line&&!s.questBadge?.visible&&!s.moodBadge?.visible);
      if(!speaker)continue;
      this.heardRiver.add(aside.key);
      return {speaker,line:aside.line};
    }
  }

  /** Queue an explicit 2-character (or multi-turn) alternating ambient banter sequence. */
  setDualBanter(turns: readonly DualBanterTurn[] | null) {
    this.banterQueue = turns ? [...turns] : [];
    this.nextTurnAt = 0;
  }

  private startBanterTurn(scene: Phaser.Scene, now: number, candidates: readonly Speaker[]): boolean {
    while (this.banterQueue.length > 0) {
      const turn = this.banterQueue.shift()!;
      const target = candidates.find(s => s.interaction.id === turn.speakerId);
      if (target && turn.text) {
        this.clear();
        this.speaker = target;
        this.ambientMode = true;
        this.line = turn.text;
        this.since = now;
        this.lastAmbient = now;
        this.plate = this.draw(scene, turn.text);
        return true;
      }
    }
    return false;
  }

  update(scene: Phaser.Scene, c: Campaign, next: Speaker | undefined, now: number, candidates?: readonly Speaker[]) {
    if (next) {
      this.idleSince = now;
      this.banterQueue = [];
      if (next !== this.speaker || this.ambientMode) {
        this.clear();
        this.speaker = next;
        this.ambientMode = false;
        this.revision = -1;
        this.line = undefined;
        this.since = now;
        this.checkedAside=false;
      }
    } else if (!this.ambientMode) {
      if (this.speaker) {
        this.clear();
        this.speaker = undefined;
        this.line = undefined;
        this.revision = -1;
      }
      if (candidates?.length && this.banterQueue.length > 0 && now >= this.nextTurnAt) {
        if (this.startBanterTurn(scene, now, candidates)) {
          // Started queued banter turn
        }
      } else if (candidates?.length && now - this.idleSince >= 6.5 && now - this.lastAmbient >= 7.8) {
        const cam = scene.cameras?.main;
        const left = cam ? cam.worldView.x : 0;
        const right = cam ? cam.worldView.x + (cam.worldView.width || 1280) : 1280;
        const visible = candidates.filter(s => s.label.x > left + 70 && s.label.x < right - 70);
        const pool = visible.length ? visible : candidates;
        // One voice at a time. Player-directed speech or a queued exchange
        // always gets the floor first; later idle turns keep the usual pairs.
        const aside=this.ambientIndex%3===0?this.riverLine(c.state,visible):undefined;

        // Alternate between 2-character dual town banter and single-speaker ambient lines
        let startedDual = false;
        if (!aside && !this.vault && this.ambientIndex % 2 === 0) {
          const dual = pickDualTownBanter(c.state.town, c.state, this.banterIndex++);
          if (dual) {
            const hasFirst = candidates.some(s => s.interaction.id === dual.turns[0].speakerId);
            const hasSecond = candidates.some(s => s.interaction.id === dual.turns[1].speakerId);
            if (hasFirst && hasSecond) {
              this.banterQueue = [...dual.turns];
              startedDual = this.startBanterTurn(scene, now, candidates);
            }
          }
        }
        this.ambientIndex++;

        if (!startedDual) {
          const pick = aside?.speaker ?? pool[(this.ambientIndex - 1) % pool.length];
          const line =
            aside?.line ??
            pick.line ??
            (!this.vault ? sanctuaryAside(c.state, pick.interaction.id) : undefined) ??
            residentCall(c, pick.interaction.id, this.vault);
          this.lastAmbient = now;
          if (line) {
            this.speaker = pick;
            this.ambientMode = true;
            this.line = line;
            this.since = now;
            this.plate = this.draw(scene, line,!!aside);
          }
        }
      }
    }

    if (!this.speaker) return;
    if (!this.ambientMode) {
      if (now - this.since < 0.15) return;
      if (this.revision !== c.state.revision) {
        this.revision = c.state.revision;
        const line = this.speaker.line ?? residentCall(c, this.speaker.interaction.id, this.vault);
        if (line !== this.line) {
          this.clear();
          this.line = line;
          this.since = now - 0.15;
          if (line) this.plate = this.draw(scene, line);
        }
      }
      // Town returns often place the player within speaking range. Give
      // that resident the full approach line plus a pause before an aside.
      if(!this.plate&&!this.checkedAside&&now-this.since>=4.6){
        const reply=this.riverLine(c.state,[this.speaker]);
        this.checkedAside=true;
        if(reply){
          this.plate=this.draw(scene,reply.line,true);
          this.since=now-.15;
          this.lastAmbient=now;
        }
      }
    }
    if (!this.plate) return;
    const life = this.ambientMode ? 3.1 : 3.5;
    const t = Math.max(0, now - this.since - (this.ambientMode ? 0 : 0.15));
    if (t > life) {
      this.clear();
      if (this.ambientMode) {
        this.speaker = undefined;
        this.ambientMode = false;
        this.line = undefined;
        if (this.banterQueue.length > 0) {
          this.nextTurnAt = now + 0.35;
        }
      }
      return;
    }
    const reveal = Math.min(1, t / 0.14);
    const maxAlpha = this.ambientMode ? 0.86 : 1;
    let px = this.speaker.label.x;
    const cam = scene.cameras?.main;
    if (cam) {
      const left = cam.worldView.x;
      const vw = cam.worldView.width || cam.width / (cam.zoom || 1);
      px = Math.max(left + this.halfWidth + 14, Math.min(left + vw - this.halfWidth - 14, px));
    }
    let py = this.speaker.label.y - 30 + 3 * (1 - reveal);
    // Ivra stands on the near side of the square. Her ordinary baseline
    // crosses Xiaohe's name and the keeper's commission marker behind her.
    if(this.riverPlate&&candidates){
      for(const other of candidates){
        if(other===this.speaker||Math.abs(other.label.x-px)>this.halfWidth+(other.label.width??70)/2)continue;
        const top=other.label.y-(other.questBadge?.visible?39:other.moodBadge?.visible?28:9);
        if(py>=top&&py-34<=other.label.y+(other.label.height??18)+3)py=top;
      }
    }
    this.plate
      .setAlpha(Math.min(reveal, (life - t) / 0.25) * maxAlpha)
      .setPosition(Math.round(px), Math.round(py));
  }

  private draw(scene: Phaser.Scene, line: string,river=false) {
    this.riverPlate=river;
    const text = scene.add
      .text(0, 0, line, {
        fontFamily: '"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif',
        fontSize: '14px',
        color: '#fff0ce',
      })
      .setResolution(2)
      .setOrigin(0.5)
      .setY(-17);
    const half = Math.ceil(text.width / 2) + 15;
    this.halfWidth = half;
    const ink = scene.add.graphics();
    ink.fillStyle(0x080b12, 0.45).fillRoundedRect(-half - 1, -32, half * 2 + 2, 34, 6);
    ink.fillStyle(0x151b26, 0.96).fillRoundedRect(-half, -32, half * 2, 30, 5);
    ink.lineStyle(1, 0xd5af71, 0.85).strokeRoundedRect(-half, -32, half * 2, 30, 5);
    ink.fillStyle(0xe1bb77).fillTriangle(-5, -2, 5, -2, 0, 3);
    ink.fillStyle(0x151b26).fillTriangle(-5, -3, 5, -3, 0, 1);
    ink.fillStyle(0xf0cf8b, 0.85).fillCircle(-half + 8, -17, 1.5).fillCircle(half - 8, -17, 1.5);
    return scene.add.container(0, 0, [ink, text]).setName('resident:voice').setDepth(2300);
  }

  clear() {
    this.plate?.destroy();
    this.plate = undefined;
  }
}
