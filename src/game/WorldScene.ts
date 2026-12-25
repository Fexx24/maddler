import Phaser from 'phaser';
import { T, type RoomObject } from '../core/room';
import type { Form, Input, Sim, SimEvent } from '../core/sim';
import { HALF, STEP, TILE } from '../core/tuning';
import { paintBlock, paintHills, paintMaddler, paintPaper, paintPuff, paintSky, paintTerrain, RES, themeOf, type Theme } from './paint';

export const VIEW = { w: 960, h: 540 };
const FORM_COLOR: Record<Form, number> = { water: 0x4fc4bf, ice: 0xcfe9f6, steam: 0xf2b5a7 };
const GOLD = 0xe9c46a;
const num = (hex: string) => parseInt(hex.slice(1), 16);

export interface Hooks {
  sim: Sim;
  input: () => Input;
  running: () => boolean;
  frame: () => void;
  event: (e: SimEvent) => void;
  speaking: () => boolean;
}

/** Draws whatever the Sim says. Contains no game rules. */
export class WorldScene extends Phaser.Scene {
  private hooks!: Hooks;
  private acc = 0;
  private time_ = 0;
  private prev = { x: 0, y: 0 };
  private roomLayer: Phaser.GameObjects.GameObject[] = [];
  private hills: Phaser.GameObjects.Image[] = [];
  private blocks = new Map<number, Phaser.GameObjects.Image>();
  private textures_: string[] = [];
  private theme!: Theme;
  private back!: Phaser.GameObjects.Graphics;
  private front!: Phaser.GameObjects.Graphics;
  private hero!: Phaser.GameObjects.Graphics;
  private mist: Phaser.GameObjects.Image[] = [];
  private halo!: Phaser.GameObjects.Image;
  private glows: Phaser.GameObjects.Image[] = [];
  private motes!: Phaser.GameObjects.Particles.ParticleEmitter;
  private burst!: Phaser.GameObjects.Particles.ParticleEmitter;
  private squash = 0;
  private morph = 0;
  private maddler = 0;
  private robe!: Phaser.GameObjects.Image;
  private painted = 0;

  constructor() { super('world'); }

  init(hooks: Hooks) { this.hooks = hooks; }

  create() {
    this.textures.addCanvas('puff', paintPuff(64, false));
    this.textures.addCanvas('dot', paintPuff(24, true));
    this.textures.addCanvas('brittle', paintBlock(false));
    this.textures.addCanvas('cracked', paintBlock(true));
    this.textures.addCanvas('paper', paintPaper(VIEW.w, VIEW.h));

    this.textures.addCanvas('robe', paintMaddler());
    this.robe = this.add.image(0, 0, 'robe').setOrigin(0.5, 0).setDepth(4.5).setVisible(false);
    this.back = this.add.graphics().setDepth(5);
    this.halo = this.add.image(0, 0, 'puff').setDepth(9).setBlendMode('ADD');
    for (let i = 0; i < 6; i++) this.mist.push(this.add.image(0, 0, 'puff').setDepth(10).setVisible(false));
    this.hero = this.add.graphics().setDepth(11);
    this.front = this.add.graphics().setDepth(12);
    this.motes = this.add.particles(0, 0, 'dot', {
      lifespan: 7000, speedX: { min: -8, max: 8 }, speedY: { min: -12, max: 6 }, scale: { min: 0.05, max: 0.15 },
      alpha: { onUpdate: (_p: unknown, _k: string, t: number) => Math.sin(t * Math.PI) * 0.5 }, emitting: false,
    }).setDepth(13);
    this.burst = this.add.particles(0, 0, 'dot', {
      lifespan: { min: 300, max: 700 }, speed: { min: 30, max: 170 }, gravityY: 260, scale: { start: 0.35, end: 0 }, emitting: false,
    }).setDepth(13);
    this.add.image((VIEW.w * RES) / 2, (VIEW.h * RES) / 2, 'paper').setDepth(20).setScrollFactor(0);

    this.cameras.main.setZoom(RES);
    this.showRoom();
  }

  /** Paints the current room. Called on every room change. */
  showRoom() {
    const sim = this.hooks.sim, room = sim.room, n = ++this.painted;
    this.theme = themeOf(room);
    const old = this.textures_;
    this.roomLayer.forEach((o) => o.destroy());
    old.forEach((k) => this.textures.remove(k));
    this.textures_ = [];
    this.roomLayer = [];
    this.hills = [];
    this.glows = [];
    this.blocks.clear();
    const image = (name: string, c: HTMLCanvasElement, depth: number) => {
      const key = `${name}${n}`;
      this.textures.addCanvas(key, c);
      this.textures_.push(key);
      const img = this.add.image(0, 0, key).setOrigin(0).setDepth(depth);
      this.roomLayer.push(img);
      return img;
    };
    image('sky', paintSky(room), 0).setPosition(-40, -40);
    for (let d = 0; d < 3; d++) this.hills.push(image(`hill${d}`, paintHills(room, d), 1 + d));
    image('rock', paintTerrain(room), 6).setScale(1 / RES);

    room.tiles.forEach((t, i) => {
      if (t !== T.brittle && t !== T.cracked) return;
      const x = i % room.cols, y = Math.floor(i / room.cols);
      if (sim.isBroken(x, y)) return;
      const img = this.add.image((x + 0.5) * TILE, (y + 0.5) * TILE, t === T.brittle ? 'brittle' : 'cracked').setScale(1 / RES).setDepth(7);
      this.blocks.set(i, img);
      this.roomLayer.push(img);
    });
    const light = (o: RoomObject, color: number, size: number, a: number) => {
      const img = this.add.image(o.x + o.w / 2, o.y + o.h / 2, 'puff').setTint(color).setAlpha(a).setBlendMode('ADD').setDepth(4).setScale(size / 64);
      img.setData('id', o.id).setData('a', a);
      this.glows.push(img);
      this.roomLayer.push(img);
    };
    for (const o of room.objects) {
      if (o.type === 'well') light(o, 0x6fe0dc, 190, 0.6);
      if (o.type === 'fire') light(o, 0xff8a3c, 220, 0.7);
      if (o.type === 'tablet') light(o, num(this.theme.glow), 120, 0.35);
      if (o.type === 'shop') light(o, 0xffc070, 230, 0.55);
      if (o.type === 'ability') light(o, 0xffffff, 200, 0.7);
    }
    this.motes.killAll();
    this.motes.setParticleTint(num(this.theme.glow));
    this.cameras.main.setBounds(0, 0, room.w, room.h);
    this.prev = { x: sim.player.x, y: sim.player.y };
    this.follow(sim.player.x, sim.player.y);
    this.cameras.main.fadeIn(260, 10, 18, 28);
  }

  private follow(x: number, y: number) {
    this.cameras.main.centerOn(x, y);
    const { w, h } = this.hooks.sim.room;
    this.hills.forEach((img, d) => img.setPosition(-80 - ((x - w / 2) / w) * (24 + d * 40), -40 - ((y - h / 2) / h) * (8 + d * 12)));
  }

  update(_t: number, delta: number) {
    const { sim } = this.hooks, dt = Math.min(delta / 1000, 0.1);
    this.hooks.frame();
    if (this.hooks.running()) {
      this.acc += dt;
      while (this.acc >= STEP && this.hooks.running()) {
        this.acc -= STEP;
        this.prev = { x: sim.player.x, y: sim.player.y };
        sim.step(this.hooks.input());
        const events = sim.events;
        sim.events = [];
        // Paint a new room first, so effects of the same step land in it.
        if (events.some((e) => e.type === 'room')) this.showRoom();
        else if (events.some((e) => e.type === 'die')) this.prev = { x: sim.player.x, y: sim.player.y };
        for (const e of events) { this.effect(e); this.hooks.event(e); }
      }
    } else this.acc = 0;
    this.time_ += dt;
    this.draw(Math.min(1, this.acc / STEP), dt);
  }

  private spray(x: number, y: number, color: number, count: number) {
    this.burst.setParticleTint(color);
    this.burst.emitParticleAt(x, y, count);
  }

  private effect(e: SimEvent) {
    const p = this.hooks.sim.player;
    switch (e.type) {
      case 'form': this.morph = 1; this.spray(p.x, p.y, FORM_COLOR[e.form], 14); break;
      case 'jump': this.squash = 0.3; if (p.form === 'water') this.spray(e.x, e.y, FORM_COLOR.water, 4); break;
      case 'land': this.squash = -0.3; this.spray(e.x, e.y, FORM_COLOR[p.form], 5); break;
      case 'splash': this.spray(e.x, e.y, FORM_COLOR.water, 12); break;
      case 'coin': this.spray(e.x, e.y, GOLD, 8); break;
      case 'well': this.spray(e.x, e.y, 0x9ff0ea, 18); break;
      case 'switch': this.spray(e.x, e.y, 0xffffff, 16); break;
      case 'extinguish': this.spray(e.x, e.y, 0xd8d4d0, 26); this.cameras.main.shake(90, 0.002); break;
      case 'break': {
        const { cols } = this.hooks.sim.room, i = Math.floor(e.y / TILE) * cols + Math.floor(e.x / TILE);
        this.blocks.get(i)?.destroy();
        this.blocks.delete(i);
        this.spray(e.x, e.y, 0xb9a994, 22);
        this.cameras.main.shake(160, 0.005);
        break;
      }
      case 'stomp': this.squash = -0.45; this.spray(e.x, e.y, FORM_COLOR.ice, 18); this.cameras.main.shake(120, 0.004); break;
      case 'die': this.cameras.main.flash(260, 160, 60, 80); break;
      case 'won': this.cameras.main.flash(900, 255, 240, 210); break;
    }
  }

  // --- drawing -----------------------------------------------------------------

  private draw(mix: number, dt: number) {
    const { sim } = this.hooks, p = sim.player, t = this.time_;
    const x = this.prev.x + (p.x - this.prev.x) * mix, y = this.prev.y + (p.y - this.prev.y) * mix;
    this.follow(x, y);
    if (Math.random() < dt * 9) this.motes.emitParticleAt(Math.random() * sim.room.w, Math.random() * sim.room.h, 1);
    this.squash *= Math.exp(-dt * 9);
    this.morph = Math.max(0, this.morph - dt * 4);

    this.back.clear();
    this.front.clear();
    this.drawMaddler(x, y, dt);
    for (const o of sim.room.objects) this.drawObject(o, t, dt);
    this.drawPool(t);
    this.drawHero(x, y, t);
    for (const l of this.glows) {
      const o = l.getData('id') as number, gone = sim.isDone(o) || (l.getData('ability') as boolean);
      l.setAlpha(gone ? 0 : (l.getData('a') as number) * (0.85 + Math.sin(t * 3 + o) * 0.12));
    }
  }

  private drawPool(t: number) {
    const { room } = this.hooks.sim, g = this.front;
    room.tiles.forEach((tile, i) => {
      if (tile !== T.pool) return;
      const x = (i % room.cols) * TILE, y = Math.floor(i / room.cols) * TILE, surface = room.tiles[i - room.cols] !== T.pool;
      g.fillStyle(0x2f8fa3, 0.5);
      if (!surface) return void g.fillRect(x, y, TILE, TILE);
      const wave = (px: number) => y + 3 + Math.sin(px / 17 + t * 2) * 1.8;
      const pts = [0, 8, 16, 24, 32].map((d) => new Phaser.Math.Vector2(x + d, wave(x + d)));
      g.fillPoints([...pts, new Phaser.Math.Vector2(x + TILE, y + TILE), new Phaser.Math.Vector2(x, y + TILE)], true);
      g.lineStyle(2, 0xbdf0ea, 0.8).strokePoints(pts);
    });
  }

  private drawObject(o: RoomObject, t: number, dt: number) {
    const { sim } = this.hooks, g = this.back, cx = o.x + o.w / 2, cy = o.y + o.h / 2, bottom = o.y + o.h;
    const ink = num(this.theme.ink), glow = num(this.theme.glow);
    switch (o.type) {
      case 'coin': {
        if (sim.isDone(o.id)) return;
        const bob = Math.sin(t * 2.4 + o.x) * 2, w = 6 * Math.abs(Math.cos(t * 1.8 + o.x / 40)) + 1.5;
        g.fillStyle(0xb98a35).fillEllipse(cx + 1, cy + bob + 1, w * 2, 14).fillStyle(GOLD).fillEllipse(cx, cy + bob, w * 2, 13);
        return;
      }
      case 'well': {
        const active = sim.progress.checkpoint.room === sim.room.id;
        g.fillStyle(ink).fillEllipse(cx, bottom - 3, 46, 13);
        g.fillStyle(0x63d6d2, 0.95).fillEllipse(cx, bottom - 6, 34, 8);
        for (let i = 0; i < 5; i++) {
          const k = (t * 0.45 + i / 5) % 1;
          g.fillStyle(0xbff5ef, (active ? 0.8 : 0.35) * (1 - k)).fillCircle(cx + Math.sin(i * 2.4 + t) * 10, bottom - 8 - k * 40, 2.4 * (1 - k) + 0.6);
        }
        return;
      }
      case 'fire':
        if (sim.isDone(o.id)) return;
        for (let i = 0; i < 9; i++) {
          const k = (t * (0.8 + (i % 3) * 0.2) + i / 9) % 1, r = (1 - k) * 11 + 1;
          g.fillStyle([0xd8432b, 0xf08a3c, 0xffd47a][i % 3], 0.75 * (1 - k * 0.7)).fillCircle(cx + Math.sin(i * 1.9 + t * 4) * 7 * (1 - k * 0.5), bottom - 6 - k * (o.h - 8), r);
        }
        return;
      case 'chest': {
        const open = sim.isDone(o.id);
        g.fillStyle(0x4a2f2a).fillRoundedRect(cx - 14, bottom - 17, 28, 17, 2).fillStyle(0x8b5a3c).fillRoundedRect(cx - 12, bottom - 15, 24, 13, 2);
        g.fillStyle(0x6b4230).fillRoundedRect(cx - 14, bottom - (open ? 31 : 23), 28, 9, { tl: 6, tr: 6, bl: 1, br: 1 });
        if (!open) g.fillStyle(GOLD).fillCircle(cx, bottom - 13, 3.2);
        return;
      }
      case 'tablet':
        g.fillStyle(ink).fillRoundedRect(cx - 14, bottom - 40, 28, 41, { tl: 12, tr: 12, bl: 2, br: 2 });
        g.fillStyle(num(this.theme.wash)).fillRoundedRect(cx - 11, bottom - 37, 22, 38, { tl: 10, tr: 10, bl: 1, br: 1 });
        g.lineStyle(1.8, glow, 0.6 + Math.sin(t * 2) * 0.2);
        for (let i = 0; i < 4; i++) g.lineBetween(cx - 6, bottom - 28 + i * 6, cx + (i % 2 ? 3 : 6), bottom - 28 + i * 6);
        return;
      case 'shop': {
        const b = Math.sin(t * 1.6) * 1.5;
        g.fillStyle(0x3b2a3f).fillTriangle(cx - 21, bottom, cx + 21, bottom, cx, bottom - 58 + b);
        g.fillStyle(0x6d4a63).fillTriangle(cx - 12, bottom, cx + 15, bottom, cx + 1, bottom - 52 + b);
        g.fillStyle(0x140d18).fillEllipse(cx, bottom - 36 + b, 17, 15);
        g.fillStyle(0xffd68a).fillCircle(cx - 3.5, bottom - 36 + b, 1.9).fillCircle(cx + 3.5, bottom - 36 + b, 1.9);
        g.lineStyle(2, 0x3b2a3f).lineBetween(cx + 13, bottom - 24, cx + 26, bottom - 30);
        g.fillStyle(0xffc070).fillCircle(cx + 26, bottom - 24 + b, 4.5);
        return;
      }
      case 'plate': {
        const on = sim.isOn(o.name);
        g.fillStyle(ink).fillRect(cx - 17, bottom - 3, 34, 4).fillStyle(on ? 0x9ff0ea : FORM_COLOR.ice).fillRoundedRect(cx - 14, bottom - (on ? 4 : 8), 28, on ? 4 : 6, 2);
        return;
      }
      case 'wheel': {
        const on = sim.isOn(o.name), form = o.props.form as Form, spin = on ? t * 4 : t * 0.25;
        g.lineStyle(4, ink).strokeCircle(cx, cy, 13).lineStyle(3.5, FORM_COLOR[form], on ? 1 : 0.7);
        for (let i = 0; i < 6; i++) {
          const a = spin + (i / 6) * Math.PI * 2, b = a + 0.5;
          g.lineBetween(cx + Math.cos(a) * 3, cy + Math.sin(a) * 3, cx + Math.cos(b) * 15, cy + Math.sin(b) * 15);
        }
        g.fillStyle(on ? 0xffffff : ink).fillCircle(cx, cy, 4);
        return;
      }
      case 'door': this.drawDoor(o, dt); return;
      case 'ability':
        if (sim.progress.abilities.includes(String(o.props.ability))) return void this.glows.find((l) => l.getData('id') === o.id)?.setData('ability', true);
        this.crystal(g, cx, cy - 4 + Math.sin(t * 2) * 3, 12, t * 0.6, 0xe8f8ff, 1);
        return;
      case 'zone': {
        const heat = o.props.kind === 'heat', f = this.front;
        f.fillStyle(heat ? 0xff7a3c : 0xbfe4ff, 0.1).fillRect(o.x, o.y, o.w, o.h);
        for (let i = 0; i < o.w / 14; i++) {
          const k = (t * (heat ? 0.35 : 0.14) + i * 0.377) % 1, px = o.x + ((i * 53.7) % o.w), sway = Math.sin(t * 2 + i) * 5;
          f.fillStyle(heat ? 0xffb066 : 0xffffff, Math.sin(k * Math.PI) * 0.6)
            .fillCircle(Math.min(o.x + o.w - 2, Math.max(o.x + 2, px + sway)), heat ? bottom - k * o.h : o.y + k * o.h, heat ? 1.6 : 2.1);
        }
        return;
      }
      case 'wind': {
        const wx = Number(o.props.x ?? 0), wy = Number(o.props.y ?? 0), f = this.front, long = Math.abs(wx) > Math.abs(wy);
        for (let i = 0; i < 12; i++) {
          const k = (t * 0.55 + i * 0.618) % 1, cross = ((i * 0.381) % 1) * (long ? o.h : o.w);
          f.lineStyle(1.6, 0xffffff, Math.sin(k * Math.PI) * 0.4);
          if (long) { const px = wx < 0 ? o.x + o.w * (1 - k) : o.x + o.w * k; f.lineBetween(px, o.y + cross, px + 30, o.y + cross); }
          else { const py = wy < 0 ? o.y + o.h * (1 - k) : o.y + o.h * k; f.lineBetween(o.x + cross, py, o.x + cross, py + 30); }
        }
        return;
      }
      case 'orb': {
        if (Number(o.props.index) !== sim.boss.index || sim.boss.cooldown > 0) return;
        for (const [r, a] of [[30, 0.12], [21, 0.22], [14, 0.95]]) g.fillStyle(0xfff0c8, a).fillCircle(cx, cy, r + Math.sin(t * 3) * 1.5);
        g.fillStyle(0x2a1a34).fillEllipse(cx, cy, 6, 15);
        return;
      }
    }
  }

  private doorOpen = new Map<number, number>();
  private drawDoor(o: RoomObject, dt: number) {
    const { sim } = this.hooks, g = this.back, id = this.painted * 100 + o.id;
    const target = sim.isDoorClosed(o) ? 0 : 1, was = this.doorOpen.get(id) ?? target;
    const k = Phaser.Math.Clamp(was + Math.sign(target - was) * dt * 5, 0, 1);
    this.doorOpen.set(id, k);
    const h = o.h * (1 - k * 0.92);
    g.fillStyle(num(this.theme.ink)).fillRect(o.x + 6, o.y, 20, h);
    g.fillStyle(num(this.theme.wash)).fillRect(o.x + 9, o.y, 14, Math.max(0, h - 3));
    const needs = String(o.props.needs).split(',');
    if (k < 0.5) needs.forEach((n, i) => {
      const cy = o.y + (o.h * (i + 1)) / (needs.length + 1);
      g.fillStyle(sim.isOn(n) ? 0x9ff0ea : 0x0a121c).fillCircle(o.x + 16, cy, 5).lineStyle(1.5, num(this.theme.glow), 0.8).strokeCircle(o.x + 16, cy, 5);
    });
  }

  private crystal(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, angle: number, color: number, a: number) {
    const pts = [0, 1, 2, 3, 4, 5].map((i) => {
      const b = angle + (i / 6) * Math.PI * 2 + Math.PI / 6;
      return new Phaser.Math.Vector2(x + Math.cos(b) * r, y + Math.sin(b) * r);
    });
    g.fillStyle(color, a).fillPoints(pts, true);
    g.fillStyle(0xffffff, 0.55 * a).fillTriangle(pts[3].x, pts[3].y, pts[4].x, pts[4].y, x, y);
    g.fillStyle(0x5f9cc4, 0.35 * a).fillTriangle(pts[0].x, pts[0].y, pts[1].x, pts[1].y, x, y);
    g.lineStyle(1.4, 0xffffff, 0.9 * a).strokePoints(pts, true);
  }

  private drawHero(x: number, y: number, t: number) {
    const { sim } = this.hooks, p = sim.player, g = this.hero;
    g.clear();
    const speed = Phaser.Math.Clamp(p.vy / 900, -0.3, 0.3);
    const sx = 1 - this.squash - Math.abs(speed) * 0.5, sy = 1 + this.squash + Math.abs(speed) * 0.5;
    const lean = Phaser.Math.Clamp(p.vx / 40, -5, 5), pop = 1 + this.morph * 0.25;
    this.halo.setPosition(x, y).setTint(FORM_COLOR[p.form]).setAlpha(0.32 + this.morph * 0.4).setScale(1.7 + this.morph);
    this.mist.forEach((m) => m.setVisible(p.form === 'steam'));
    let eyeY = y - 1, eye = 0x0e2430;

    if (p.form === 'water') {
      const w = 13.5 * sx * pop, h = 13 * sy * pop, base = y + HALF, wob = p.grounded ? Math.sin(t * 5) * 0.8 : 0;
      const pts: Phaser.Math.Vector2[] = [];
      for (let i = 0; i <= 28; i++) {
        const a = (i / 28) * Math.PI * 2 - Math.PI / 2, up = Math.max(0, -Math.sin(a));
        const tip = up ** 6 * 7; // pointed top of the drop, trailing behind the movement
        pts.push(new Phaser.Math.Vector2(x + Math.cos(a) * w * (1 - up ** 3 * 0.45) - lean * up * up, base - h + Math.sin(a) * (h + wob) - tip));
      }
      g.fillStyle(0x1f7f8c).fillPoints(pts, true);
      g.fillStyle(0x4fc4bf).fillPoints(pts.map((v) => new Phaser.Math.Vector2(x + (v.x - x) * 0.86 - 0.6, base - h + (v.y - base + h) * 0.86 - 0.8)), true);
      g.fillStyle(0xd9fff8, 0.85).fillEllipse(x - 5, base - h * 1.35, 5, 6.5);
      eyeY = base - h * 0.95;
    } else if (p.form === 'ice') {
      this.crystal(g, x, y - 1, 14.5 * pop, p.stomping ? t * 14 : p.vx / 900, 0xb5dcf0, 0.96);
    } else {
      const left = sim.forcedForm() === 'steam' ? 1 : Phaser.Math.Clamp(p.steamLeft / 1.2, 0.25, 1);
      this.mist.forEach((m, i) => {
        const a = t * (1.4 + i * 0.13) + i * 1.05, r = i === 0 ? 0 : 9;
        m.setPosition(x + Math.cos(a) * r - lean * 0.6 * (i / 5), y + Math.sin(a) * r * 0.75).setScale((i === 0 ? 0.62 : 0.4) * pop)
          .setTint(i % 2 ? 0xffe9e0 : 0xf6c6ba).setAlpha(0.8 * left);
      });
      eye = 0x5a2c3a;
    }

    const look = p.facing * 2.6, blink = t % 4.2 < 0.12 ? 0.6 : 4.6;
    g.fillStyle(eye).fillEllipse(x + look - 3.8, eyeY, 3, blink).fillEllipse(x + look + 3.8, eyeY, 3, blink);

    // energy: sparks that orbit the body
    for (let i = 0; i < sim.maxEnergy; i++) {
      const a = t * 0.9 + (i / sim.maxEnergy) * Math.PI * 2, ex = x + Math.cos(a) * 25, ey = y - 2 + Math.sin(a) * 21;
      if (i < p.energy) g.fillStyle(0x2a2410, 0.5).fillCircle(ex, ey, 3.9).fillStyle(0xffe6a0).fillCircle(ex, ey, 2.9);
      else g.lineStyle(1.2, 0xffffff, 0.4).strokeCircle(ex, ey, 2.4);
    }
  }

  /** Maddler: a robe of ink and mist, a crown of ice, two eyes that follow you. Visible while he speaks. */
  private drawMaddler(px: number, py: number, dt: number) {
    const { sim } = this.hooks, bossFight = sim.boss.index >= 0 && !sim.isDone('boss');
    const want = bossFight ? 1 : this.hooks.speaking() ? 0.85 : 0;
    this.maddler += (want - this.maddler) * Math.min(1, dt * 2.5);
    const k = this.maddler, g = this.back, t = this.time_;
    this.robe.setVisible(k > 0.02);
    if (k < 0.02) return;
    const x = sim.room.w / 2 + Math.sin(t * 0.5) * 24, y = 165 + Math.sin(t * 0.8) * 8;
    this.robe.setPosition(x, y - 72).setAlpha(k).setScale(1 + Math.sin(t * 1.1) * 0.012, 1 + Math.sin(t * 0.9) * 0.018);
    for (let i = -3; i <= 3; i++) {
      const bx = x + i * 17, foot = y - 46 + i * i * 3.6, h = [92, 52, 70, 38][Math.abs(i)] + Math.sin(t * 1.4 + i) * 3, tip = bx + i * 9;
      g.fillStyle(0x8fbfe0, k * 0.8).fillTriangle(bx - 8, foot, bx + 8, foot, tip, foot - h);
      g.fillStyle(0xeaf7ff, k * 0.85).fillTriangle(bx - 8, foot, bx - 1, foot, tip, foot - h);
    }
    const a = Math.atan2(py - y, px - x), open = t % 5.3 < 0.16 ? 0.1 : 1;
    for (const s of [-1, 1]) {
      // slanted almond eyes: the outer corner sits higher than the inner one
      const at = (u: number, v: number) => new Phaser.Math.Vector2(x + s * (12 + u * 36), y - 6 - u * 13 + v * open);
      const pts = [at(0, 4), at(0.3, -3), at(0.65, -5), at(1, -3), at(0.75, 6), at(0.4, 8)];
      g.fillStyle(0xffd98a, k).fillPoints(pts, true);
      if (open === 1) g.fillStyle(0x140a18, k).fillEllipse(x + s * 31 + Math.cos(a) * 6, y - 11 + Math.sin(a) * 2.5, 4.5, 12);
    }
  }
}
