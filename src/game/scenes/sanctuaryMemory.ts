import type Phaser from 'phaser';
import type {CampaignState} from '../../domain/types';
import type {TownDefinition} from '../../data/content';
import {sanctuaryWeather} from '../../data/townLife';
import {townMemoryFlags} from '../../data/v7LivingWorld';
import {riverMemory} from './riverMemory';
import {riverKeepsakes} from './riverKeepsakes';

/** Mark the inhabitants' actual work across all 4 towns (`TownMemory`).
 * None of this is interactive or touches the save.
 * Re-read only on a real campaign revision; walking does not rebuild scenery. */
export class SanctuaryMemory {
  private revision = -1;
  private key = '';
  private art: Phaser.GameObjects.GameObject[] = [];
  private riverSheet?:string;

  constructor(private scene: Phaser.Scene, private town: TownDefinition) {}

  sync(s: CampaignState) {
    if (this.revision === s.revision) return;
    this.revision = s.revision;
    const m = sanctuaryWeather(s);
    const flags = townMemoryFlags(this.town.id, s);
    const river = riverMemory(s,flags.townId);
    const fx = s.settings.effects !== false;
    const key = [
      flags.townId,
      flags.oathStance,
      m.forge,
      +m.banner,
      +m.axles,
      +flags.lampLit,
      +flags.smithAxles,
      +flags.bellPosted,
      +flags.whiteClothStair,
      +flags.saltBurned,
      +flags.ferryHome,
      +flags.southBanner,
      +flags.openGate,
      river?.key,
      +fx,
    ].join('/');
    if (key === this.key) return;
    this.key = key;
    this.clean();

    if(river){
      const work=riverKeepsakes(this.scene,this.town,river,fx);
      if(work){
        this.art.push(work.image);
        this.riverSheet=work.key;
      }
    }

    const a = this.scene.add;
    const addGlow = (x: number, y: number, w: number, h: number, tint: number, alpha: number, depth: number, name: string) => {
      if (!fx || !this.scene.textures.exists('vfx:soft-dot')) return;
      this.art.push(
        a.image(x, y, 'vfx:soft-dot')
          .setDisplaySize(w, h)
          .setDepth(depth)
          .setAlpha(alpha)
          .setTint(tint)
          .setBlendMode('ADD')
          .setName(name),
      );
    };

    if (flags.townId === 'sanctuary') {
      if (flags.oathStance !== 'unsettled') {
        const mercy = flags.oathStance === 'mercy';
        this.art.push(
          a.rectangle(-240, -180, 1840, 1160, mercy ? 0xf39b60 : 0x639dbd, mercy ? 0.078 : 0.088)
            .setOrigin(0)
            .setDepth(-681)
            .setScrollFactor(0)
            .setName('town-memory:' + flags.oathStance),
        );
      }
      if (m.banner) {
        // A weathered scaffold, ropes and the red back panel pointing toward home.
        const x = this.town.board.x + 101;
        const y = this.town.board.y - 7;
        const g = a.graphics().setPosition(x, y).setDepth(1306).setName('town-memory:return-banner');
        g.fillStyle(0x211c24, 0.5).fillEllipse(-3, 2, 41, 8).lineStyle(6, 0x39261e, 1).lineBetween(0, 0, 0, -143);
        g.lineStyle(1.5, 0xd9b985, 0.96).lineBetween(-2, -140, -2, 0);
        g.lineStyle(2.5, 0x73503e, 1).lineBetween(-3, -130, -76, -113).lineBetween(-73, -113, -73, -104);
        g.fillStyle(0x752d36, 1)
          .beginPath()
          .moveTo(-4, -128)
          .lineTo(-72, -112)
          .lineTo(-66, -85)
          .lineTo(-54, -93)
          .lineTo(-53, -88)
          .lineTo(-29, -103)
          .lineTo(-4, -102)
          .closePath()
          .fillPath();
        g.lineStyle(2, 0xca7061, 1).lineBetween(-6, -125, -68, -110).lineBetween(-6, -121, -67, -107);
        g.lineStyle(1.5, 0xf0c798, 0.9)
          .lineBetween(-21, -113, -51, -105)
          .lineBetween(-51, -105, -42, -112)
          .lineBetween(-51, -105, -40, -104);
        this.art.push(g);
      }
      if (m.axles || flags.smithAxles) {
        // Thumb-polished brass pins on an old timber gate; every pin meets a real hinge.
        const x = this.town.gateSpot.x - 60;
        const y = this.town.gateSpot.y - 8;
        const g = a.graphics().setPosition(x, y).setDepth(1288).setName('town-memory:hinges');
        g.fillStyle(0x1a1413, 0.3).fillEllipse(-5, 0, 80, 12);
        for (let side = -1; side <= 1; side += 2) {
          g.fillStyle(0x46332c, 1).fillRoundedRect(side < 0 ? -39 : 1, -86, 37, 85, 3).lineStyle(1, 0x826552, 1);
          for (let n = 0; n < 4; n++) g.lineBetween(side * (5 + n * 9), -81, side * (4 + n * 9), -3);
          for (const yy of [-66, -24]) {
            g.fillStyle(0x514b3d).fillRoundedRect(side < 0 ? -41 : 4, yy - 3, 37, 7, 2);
            g.fillStyle(0xceaa68).fillRoundedRect(side < 0 ? -39 : 33, yy - 6, 6, 13, 2).fillCircle(side * 13, yy, 1.8);
            g.lineStyle(1, 0xf2d18d, 1).lineBetween(side * 35, yy - 4, side * 35, yy + 3);
          }
        }
        this.art.push(g);
      }
      if (flags.smithAxles && this.town.peoplePositions.smith) {
        // Row of freshly forged brass door axles resting beside Thorne's anvil.
        const sx = this.town.peoplePositions.smith.x - 56;
        const sy = this.town.peoplePositions.smith.y - 4;
        const rack = a.graphics().setPosition(sx, sy).setDepth(1318).setName('town-memory:smith-axles');
        rack.fillStyle(0x1b1514, 0.4).fillEllipse(0, 2, 50, 9);
        rack.fillStyle(0x4a352c, 1).fillRoundedRect(-22, -26, 44, 24, 3);
        for (let i = 0; i < 4; i++) {
          const ax = -15 + i * 10;
          rack.fillStyle(0xd9b061, 1).fillRoundedRect(ax, -32, 5, 28, 2);
          rack.fillStyle(0xffe19c, 0.9).fillRect(ax + 1, -30, 1.5, 22);
        }
        this.art.push(rack);
      }
      if (m.forge && this.town.peoplePositions.smith) {
        const x = this.town.peoplePositions.smith.x + 64;
        const y = this.town.peoplePositions.smith.y - 7;
        const g = a.graphics().setPosition(x, y).setDepth(1320).setName('town-memory:forge');
        g.fillStyle(0x261d20, 0.94).fillRoundedRect(-27, -16, 54, 15, 4).lineStyle(3, 0x7d6b62, 1).lineBetween(-26, -18, 26, -18);
        for (let i = 0; i < (m.forge === 1 ? 7 : 13); i++) {
          const xx = -20 + ((i * 29) % 42);
          const h = ((i * 13) % 17) + 7 * m.forge;
          g.fillStyle(i % 3 === 0 ? 0xffcd74 : i % 3 === 1 ? 0xe57842 : 0x9e4934, 0.95)
            .fillTriangle(xx - 3, -18, xx + 3, -17, xx - 2 + (i % 3) * 2, -18 - h);
        }
        g.fillStyle(0xe5a663).fillEllipse(0, -18, 39, 4);
        this.art.push(g);
        addGlow(x, y - 35, 66 + m.forge * 24, 65 + m.forge * 31, 0xff9952, 0.2 + 0.095 * m.forge, 1319, 'town-memory:forge-light');
      }
      if (flags.lampLit && this.town.peoplePositions.keeper) {
        const kx = this.town.peoplePositions.keeper.x + 168;
        const ky = this.town.peoplePositions.keeper.y - 114;
        addGlow(kx, ky, 96, 62, 0xffcf77, 0.22, 1079, 'town-memory:lamp-lit');
      }
      return;
    }

    if (flags.townId === 'greyharbor') {
      if (flags.bellPosted) {
        // Posted 29-name witness roll & vigil lanterns beside the harbor board.
        const bx = this.town.board.x + 92;
        const by = this.town.board.y - 6;
        const g = a.graphics().setPosition(bx, by).setDepth(1306).setName('town-memory:greyharbor-bell-board');
        g.fillStyle(0x161c24, 0.45).fillEllipse(0, 2, 58, 10);
        g.fillStyle(0x3a2d28, 1).fillRoundedRect(-26, -74, 52, 72, 3);
        g.fillStyle(0xe9dec8, 0.95).fillRoundedRect(-20, -68, 40, 52, 2);
        g.lineStyle(1.4, 0x5c473b, 0.85);
        for (let r = 0; r < 6; r++) {
          g.lineBetween(-15, -60 + r * 7.5, 14, -60 + r * 7.5);
        }
        g.fillStyle(0xffc966, 1).fillCircle(-24, -76, 4).fillCircle(24, -76, 4);
        this.art.push(g);
        addGlow(bx, by - 76, 86, 46, 0xffbe5c, 0.24, 1305, 'town-memory:greyharbor-bell-glow');
      }
      if (flags.whiteClothStair) {
        // Xiaohe's knotted white-cloth guiding ribbon tied to a harbor bollard near the gate.
        const gx = this.town.gateSpot.x - 74;
        const gy = this.town.gateSpot.y - 4;
        const g = a.graphics().setPosition(gx, gy).setDepth(1292).setName('town-memory:greyharbor-white-cloth');
        g.fillStyle(0x14181f, 0.4).fillEllipse(0, 2, 28, 7);
        g.fillStyle(0x494442, 1).fillRoundedRect(-7, -48, 14, 48, 3);
        g.fillStyle(0xf1eee6, 0.96)
          .beginPath()
          .moveTo(4, -36)
          .lineTo(36, -28)
          .lineTo(29, -15)
          .lineTo(4, -22)
          .closePath()
          .fillPath();
        g.lineStyle(1.5, 0xc9d7e3, 0.9).lineBetween(4, -32, 31, -24);
        this.art.push(g);
      }
      return;
    }

    if (flags.townId === 'moonquay') {
      if (flags.saltBurned) {
        // Clear mirror-tide shimmer across Moonquay's shallow water edge.
        this.art.push(
          a.rectangle(-240, -180, 1840, 1160, 0x7bc9e8, 0.065)
            .setOrigin(0)
            .setDepth(-681)
            .setScrollFactor(0)
            .setName('town-memory:moonquay-salt-mirror'),
        );
      }
      if (flags.ferryHome) {
        // Moored lantern-ferry bow and warm reflection near the quay gate.
        const fxPos = this.town.gateSpot.x - 92;
        const fyPos = this.town.gateSpot.y - 2;
        const g = a.graphics().setPosition(fxPos, fyPos).setDepth(1292).setName('town-memory:moonquay-ferry');
        g.fillStyle(0x121924, 0.45).fillEllipse(0, 4, 88, 12);
        g.fillStyle(0x3a3235, 1)
          .beginPath()
          .moveTo(-40, -8)
          .lineTo(38, -8)
          .lineTo(28, 4)
          .lineTo(-30, 4)
          .closePath()
          .fillPath();
        g.lineStyle(2.5, 0x6b5648, 1).lineBetween(24, -8, 24, -56).lineBetween(24, -54, 38, -48);
        g.fillStyle(0xffd27a, 0.98).fillRoundedRect(34, -46, 8, 12, 3);
        this.art.push(g);
        addGlow(fxPos + 38, fyPos - 40, 62, 62, 0xffcc70, 0.28, 1291, 'town-memory:moonquay-ferry-glow');
      }
      return;
    }

    if (flags.townId === 'frostwatch') {
      if (flags.southBanner) {
        // Return-order red banner unfurling southward beside Frostwatch's board.
        const bx = this.town.board.x + 96;
        const by = this.town.board.y - 6;
        const g = a.graphics().setPosition(bx, by).setDepth(1306).setName('town-memory:frostwatch-south-banner');
        g.fillStyle(0x151c26, 0.45).fillEllipse(0, 2, 38, 8);
        g.lineStyle(5, 0x45352d, 1).lineBetween(0, 0, 0, -128);
        g.fillStyle(0x8a2f39, 0.98)
          .beginPath()
          .moveTo(2, -122)
          .lineTo(64, -108)
          .lineTo(54, -84)
          .lineTo(2, -94)
          .closePath()
          .fillPath();
        g.lineStyle(1.6, 0xf2cfa0, 0.92).lineBetween(12, -106, 46, -98);
        this.art.push(g);
      }
      if (flags.openGate) {
        // Newly forged brass hinges holding the mountain gate ajar.
        const gx = this.town.gateSpot.x - 62;
        const gy = this.town.gateSpot.y - 6;
        const g = a.graphics().setPosition(gx, gy).setDepth(1290).setName('town-memory:frostwatch-open-gate');
        g.fillStyle(0x171b22, 0.35).fillEllipse(0, 2, 74, 11);
        g.fillStyle(0x473832, 1).fillRoundedRect(-36, -80, 26, 78, 3).fillRoundedRect(12, -80, 26, 78, 3);
        for (const yy of [-62, -22]) {
          g.fillStyle(0xd9b164, 1).fillRoundedRect(-14, yy - 4, 8, 10, 2).fillRoundedRect(8, yy - 4, 8, 10, 2);
        }
        this.art.push(g);
        addGlow(gx, gy - 40, 56, 82, 0xffd280, 0.16, 1289, 'town-memory:frostwatch-gate-glow');
      }
    }
  }

  private clean() {
    for (const obj of this.art) obj.destroy();
    this.art = [];
    if(this.riverSheet&&this.scene.textures.exists(this.riverSheet))this.scene.textures.remove(this.riverSheet);
    this.riverSheet=undefined;
  }

  destroy() {
    this.clean();
  }
}

export {SanctuaryMemory as TownMemory};
