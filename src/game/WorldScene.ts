import Phaser from 'phaser';
import type { Box, Frame, Shot } from '../core/reveal';
import { T, type Room, type RoomObject, type World } from '../core/room';
import { Sim, type Form, type Input, type SimEvent } from '../core/sim';
import { HALF, STEP, TILE } from '../core/tuning';
import { breeze, driftFleck, growBlades, paintMistBank, paintTree, scatter, type Blade, type Fleck } from './nature';
import { SKINS, type Skin } from '../data/skins';
import { cutCurtains, PATCH, wholePatches, NIM, paintBlock, paintHills, paintMaddler, paintNim, paintPearl, paintPuff, paintSky, paintSmoke, paintTerrain, paintThing, RES, ridge, rng, themeOf, type Curtain, type Theme, paintShade, SHADE } from './paint';
import { drawNimling, countdown, drawChase, drawDuel, drawLift, drawLight, drawSponge, drawThing, drawWaters, FORM_COLOR, heart, lookOf, num, poolRuns, seen, THING_SCALE, type Layers, type Look, type Runs } from './things';

export const VIEW = { w: 960, h: 540 };
const GOLD = 0xe9c46a;

/** The drop is drawn in thin horizontal slices, so its tip can bend and trail behind. */
const SLICES = 64;

/**
 * Internal resolution as a multiple of 960x540. Starts with what the screen can show and steps down
 * when the device cannot keep up. The found level is remembered, so the next visit starts smoothly.
 */
const ZOOMS = [2, 1.5, 1.2, 1];
const ZOOM_KEY = 'maddler.zoom2';
export function savedZoom(): number {
  let kept = 0;
  try { kept = Number(localStorage.getItem(ZOOM_KEY)); } catch { /* storage blocked */ }
  if (ZOOMS.includes(kept)) return kept;
  const touch = matchMedia('(pointer: coarse)').matches;
  const width = Math.min(innerWidth - (touch ? 276 : 0), (innerHeight * 16) / 9) * Math.min(devicePixelRatio, touch ? 2 : 3);
  return ZOOMS.filter((z) => z * VIEW.w >= width * 0.95).pop() ?? 2;
}

const smooth = (k: number) => { const c = Phaser.Math.Clamp(k, 0, 1); return c * c * (3 - 2 * c); };

export interface Hooks {
  sim: Sim;
  input: () => Input;
  running: () => boolean;
  frame: () => void;
  event: (e: SimEvent) => void;
  /** Maddler has the stage and the game stands still. */
  scene: () => boolean;
  speaking: () => boolean;
  /** False once the player skips a look at something. */
  watching: () => boolean;
  /** How loud Maddler speaks right now, 0 to 1. */
  loudness: () => number;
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
  back!: Phaser.GameObjects.Graphics;
  front!: Phaser.GameObjects.Graphics;
  private hero!: Phaser.GameObjects.Graphics;
  private mist: Phaser.GameObjects.Image[] = [];
  private halo!: Phaser.GameObjects.Image;
  private sunk = false;
  private glows: Phaser.GameObjects.Image[] = [];
  /** How far the water has filled each save point, 0 to 1. */
  private flow = new Map<number, number>();
  private air!: Phaser.GameObjects.Graphics;
  private grass!: Phaser.GameObjects.Graphics;
  private flecks: Fleck[] = [];
  private blades: (Blade & { tint: number })[] = [];
  private trees: { img: Phaser.GameObjects.Image; x: number; y: number; depth: number; stiff: number }[] = [];
  private banks: { img: Phaser.GameObjects.Image; speed: number }[] = [];
  private smoke: { img: Phaser.GameObjects.Image; age: number; life: number; x: number; y: number; spin: number }[] = [];
  private burst!: Phaser.GameObjects.Particles.ParticleEmitter;
  /** Springs that give Nim weight: each has a value, a speed and overshoots before it settles. */
  private stretch = { v: 0, speed: 0 };
  private bend = { v: 0, speed: 0 };
  private roll = { v: 0, speed: 0 };
  private look = { x: 0, y: 0 };
  private slid = 0;
  private slices: Phaser.GameObjects.Image[] = [];
  private morph = 0;
  private maddler = 0;
  /** 0 = solid, 1 = rock is see-through because Maddler stands behind it. */
  private veil = 0;
  private rock: Phaser.GameObjects.Image[] = [];
  /** Patches of rock with a hidden chamber: whole while it is shut, so that nothing shows through when the rock gets thin. */
  private hiding: ((closed: boolean) => void)[] = [];
  private closed?: boolean;
  private curtains: (Curtain & { img: Phaser.GameObjects.Image; shut: number })[] = [];
  /** Darkens the land behind Maddler while he speaks. */
  private dusk!: Phaser.GameObjects.Rectangle;
  private aura!: Phaser.GameObjects.Image;
  /** Nim's way of the last second, for those who follow him. */
  private steps: { x: number; y: number }[] = [];
  private robe!: Phaser.GameObjects.Image;
  private ring!: Phaser.GameObjects.Graphics;
  private eyes!: Phaser.GameObjects.Graphics;
  private eyeGlow: Phaser.GameObjects.Image[] = [];
  /** Plates and doors, drawn over the rock so that snow and grass never cover them. */
  fixtures!: Phaser.GameObjects.Graphics;
  /** Light, lightning and everything else that shines. */
  shine!: Phaser.GameObjects.Graphics;
  glint!: Phaser.GameObjects.Graphics;
  /** Crates, stones, blocks and mirrors of the room, in the order of `sim.bodies.list`. */
  private things: { img?: Phaser.GameObjects.Image; seenX: number; seenY: number }[] = [];
  private pools: Runs = [];
  private fume: Phaser.GameObjects.Image[] = [];
  private body!: Phaser.GameObjects.Image;
  private mirror!: Phaser.GameObjects.Image;
  private painted = 0;
  private film?: { world: World; frames: Frame[]; flips: Map<string, boolean>; i: number; t: number; /** 0 = the camera is with Nim, 1 = at the picture `at`. */ k: number; at?: Frame; hooks: Hooks; ghost?: Sim; done: boolean; fading: boolean; say: (f?: Frame) => void; chime: (whole: boolean) => void; end: () => void };
  private held?: Map<string, boolean>;
  private shade?: Phaser.GameObjects.Image;
  private guides!: Phaser.GameObjects.Graphics;

  constructor() { super('world'); }

  init(hooks: Hooks) { this.hooks = hooks; }

  create() {
    this.picture('puff', paintPuff(64, false));
    this.picture('dot', paintPuff(24, true));
    this.picture('brittle', paintBlock(false));
    this.picture('cracked', paintBlock(true));

    this.picture('robe', paintMaddler());
    this.robe = this.add.image(0, 0, 'robe').setOrigin(0.5, 150 / 560).setDepth(4.5).setVisible(false);
    for (let i = 0; i < 3; i++) this.picture(`smoke${i}`, paintSmoke(i));
    for (let i = 0; i < 30; i++)
      this.smoke.push({ img: this.add.image(0, 0, `smoke${i % 3}`).setDepth(i % 4 ? 4.55 : 4.45), age: i / 30, life: 3.5 + (i % 5) * 0.7, x: Math.random() * 2 - 1, y: Math.random(), spin: Math.random() - 0.5 });
    this.dusk = this.add.rectangle(0, 0, 10, 10, 0).setOrigin(0).setDepth(4.3).setVisible(false);
    this.aura = this.add.image(0, 0, 'puff').setTint(0x8c9cff).setBlendMode('ADD').setDepth(4.35).setVisible(false);
    this.ring = this.add.graphics().setDepth(4.4);
    this.eyes = this.add.graphics().setDepth(4.7);
    for (let i = 0; i < 2; i++) this.eyeGlow.push(this.add.image(0, 0, 'puff').setTint(0xffb65c).setBlendMode('ADD').setDepth(4.6));
    this.fixtures = this.add.graphics().setDepth(7.5);
    this.shine = this.add.graphics().setDepth(8.6).setBlendMode('ADD');
    for (let i = 0; i < 12; i++) this.fume.push(this.add.image(0, 0, `smoke${i % 3}`).setDepth(12.5).setVisible(false));
    this.glint = this.add.graphics().setDepth(12.65);
    this.back = this.add.graphics().setDepth(5);
    this.halo = this.add.image(0, 0, 'puff').setDepth(9).setBlendMode('ADD');
    for (let i = 0; i < 6; i++) this.mist.push(this.add.image(0, 0, 'puff').setDepth(10).setVisible(false));
    this.mirror = this.add.image(0, 0, 'puff').setDepth(8).setOrigin(0.5, 0);
    this.body = this.add.image(0, 0, 'puff').setDepth(10.5);
    for (let i = 0; i < SLICES; i++) this.slices.push(this.add.image(0, 0, 'puff').setDepth(10.5).setOrigin(0.5, 0));
    this.hero = this.add.graphics().setDepth(11);
    this.front = this.add.graphics().setDepth(12);
    this.air = this.add.graphics().setDepth(13);
    this.grass = this.add.graphics().setDepth(6.5);
    this.guides = this.add.graphics().setDepth(13.2).setBlendMode('ADD');
    this.burst = this.add.particles(0, 0, 'dot', {
      lifespan: { min: 300, max: 700 }, speed: { min: 30, max: 170 }, gravityY: 260, scale: { start: 0.35, end: 0 }, emitting: false,
    }).setDepth(13);


    this.cameras.main.setZoom(savedZoom());
    this.showRoom();
  }

  /** Not `addCanvas`: that keeps a second full copy of every picture in memory and reads it back from the graphics card, which takes long. */
  private picture(key: string, c: HTMLCanvasElement) { return this.textures.addImage(key, c as unknown as HTMLImageElement); }

  /** The paintings of this room and of the one before, so that turning back and short looks elsewhere need no new ones. */
  private gallery = new Map<string, { sky: HTMLCanvasElement; hills: HTMLCanvasElement[]; rock: HTMLCanvasElement; whole: Map<string, HTMLCanvasElement>; curtains: Curtain[] }>();
  private paintings(room: Room) {
    let kept = this.gallery.get(room.id);
    if (!kept) { const rock = paintTerrain(room), whole = wholePatches(room, rock); kept = { sky: paintSky(room), hills: [0, 1, 2].map((d) => paintHills(room, d)), rock, whole, curtains: cutCurtains(room, rock) }; }
    this.gallery.delete(room.id); // to the end of the list
    this.gallery.set(room.id, kept);
    for (const id of this.gallery.keys()) if (this.gallery.size > 2) this.gallery.delete(id);
    return kept;
  }

  /** Paints the current room. Called on every room change. */
  showRoom() {
    this.unshade();
    this.trails = [];
    this.pulses = [];
    const sim = this.hooks.sim, room = sim.room, n = ++this.painted;
    this.theme = themeOf(room);
    const old = this.textures_;
    this.roomLayer.forEach((o) => o.destroy());
    this.textures_ = [];
    this.roomLayer = [];
    this.rock = [];
    this.hiding = [];
    this.closed = undefined;
    this.hills = [];
    this.glows = [];
    this.flow.clear();
    this.blocks.clear();
    const image = (name: string, c: HTMLCanvasElement, depth: number) => {
      const key = `${name}${n}`;
      this.picture(key, c);
      this.textures_.push(key);
      const img = this.add.image(0, 0, key).setOrigin(0).setDepth(depth);
      this.roomLayer.push(img);
      return img;
    };
    const art = this.paintings(room);
    image('sky', art.sky, 0).setPosition(-40, -40);
    for (let d = 0; d < 3; d++) {
      const top = ridge(room, d), hill = image(`hill${d}`, art.hills[d], 1 + d);
      let high = hill.height;
      for (let x = 0; x <= hill.width; x += 8) high = Math.min(high, top(x));
      hill.setCrop(0, high - 8, hill.width, hill.height - high + 8); // nothing but air above the ridge
      this.hills.push(hill);
    }
    const rand = rng(room.id + 'trees');
    this.trees = [];
    this.banks = [];
    const wooded = !['waves', 'clouds', 'pillars'].includes(this.theme.far ?? ''); // nothing grows on waves and clouds
    for (let d = 0; d < 3; d++) {
      const top = ridge(room, d);
      for (let v = 0; wooded && v < 3; v++) { const key = `tree${d}${v}_${n}`; this.picture(key, paintTree(this.theme, d, v)); this.textures_.push(key); }
      for (let i = 0; wooded && i < 9 + d * 4; i++) {
        const x = rand() * (room.w + 160), img = this.add.image(0, 0, `tree${d}${i % 3}_${n}`).setOrigin(0.5, 1).setDepth(1 + d - 0.05);
        img.setScale((0.45 + rand() * 0.5) * (0.7 + d * 0.25)).setFlipX(rand() < 0.5).setAlpha(0.55 + d * 0.15);
        this.trees.push({ img, x, y: top(x) + 8, depth: d, stiff: 0.6 + rand() * 0.8 });
        this.roomLayer.push(img);
      }
      for (let i = 0; i < 2; i++) {
        const img = image(`bank${d}${i}`, paintMistBank(this.theme, d * 2 + i), 1.4 + d);
        img.setPosition(rand() * room.w, room.h * (0.36 + d * 0.17) + rand() * 50).setScale(1.1 + rand() * 0.7, 0.8 + rand() * 0.5).setAlpha(0.75);
        this.banks.push({ img, speed: 9 + d * 8 + rand() * 6 });
      }
    }
    this.blades = growBlades(room, this.theme).map((b) => ({ ...b, tint: num(b.color) }));
    this.flecks = scatter(room, 44);
    this.found = undefined;
    this.addRock(room, n, art.rock, art.whole);
    this.curtains = art.curtains.map((c, i) => {
      const img = image(`curtain${i}_`, c.art, 12.6).setPosition(c.x, c.y).setScale(1 / RES);
      return { ...c, img, shut: 1 };
    });
    this.dusk.setPosition(-40, -40).setSize(room.w + 80, room.h + 80).setFillStyle(num(this.theme.ink));

    const kinds = new Set(sim.bodies.list.map(lookOf).filter((k) => k !== undefined));
    if (room.tiles.includes(T.rubble)) kinds.add('rubble' as never);
    for (const kind of kinds) { this.picture(`${kind}${n}`, paintThing(kind as 'crate', this.theme)); this.textures_.push(`${kind}${n}`); }
    this.things = sim.bodies.list.map((b) => {
      const look = lookOf(b);
      if (!look) return { seenX: b.x, seenY: b.y };
      const img = this.add.image(b.x, b.y, `${look}${n}`).setDepth(7.6);
      img.setScale(THING_SCALE(img.width));
      this.roomLayer.push(img);
      return { img, seenX: b.x, seenY: b.y };
    });
    this.pools = poolRuns(room);

    room.tiles.forEach((t, i) => {
      if (t !== T.brittle && t !== T.cracked && t !== T.rubble) return;
      const x = i % room.cols, y = Math.floor(i / room.cols);
      if (sim.isBroken(x, y)) return;
      const img = this.add.image((x + 0.5) * TILE, (y + 0.5) * TILE, t === T.brittle ? 'brittle' : t === T.cracked ? 'cracked' : `rubble${n}`).setDepth(7);
      img.setScale(t === T.rubble ? THING_SCALE(img.width) : 1 / RES);
      this.blocks.set(i, img);
      this.roomLayer.push(img);
    });
    this.dress();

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
      if (o.type === 'lift') light(o, num(this.theme.glow), 90, 0.18);
    }
    old.forEach((k) => this.textures.remove(k)); // only now, nothing uses them any more
    this.cameras.main.setBounds(0, 0, room.w, room.h);
    this.prev = { x: sim.player.x, y: sim.player.y };
    this.follow(sim.player.x, sim.player.y);
    this.cameras.main.fadeIn(260, 10, 18, 28);
  }

  /** The rock as patches of 5 x 4 tiles. Patches without rock are left out, which saves most of the screen. */
  private addRock(room: Room, n: number, painted: HTMLCanvasElement, whole: Map<string, HTMLCanvasElement>) {
    const key = `rock${n}`, W = PATCH.w, H = PATCH.h, S = TILE * RES;
    const tex = this.picture(key, painted)!;
    this.textures_.push(key);
    const used = (c: number, r: number) => {
      // one tile of margin, because edges, icicles and brush strokes reach beyond their tile
      for (let y = Math.max(0, r - 1); y < Math.min(room.rows, r + H + 1); y++)
        for (let x = Math.max(0, c - 1); x < Math.min(room.cols, c + W + 1); x++) {
          const t = room.tiles[y * room.cols + x];
          if (t === T.solid || t === T.grate || t === T.thorn || t === T.vent || t === T.cloud) return true;
        }
      return false;
    };
    for (let r = 0; r < room.rows; r += H)
      for (let c = 0; c < room.cols; c += W) {
        if (!used(c, r)) continue;
        const name = `${c},${r}`;
        tex.add(name, 0, c * S, r * S, Math.min(W, room.cols - c) * S, Math.min(H, room.rows - r) * S);
        const img = this.add.image(c * TILE, r * TILE, key, name).setOrigin(0).setScale(1 / RES).setDepth(6);
        const shut = whole.get(name);
        if (shut) {
          const uncut = `whole${n}_${name}`;
          this.picture(uncut, shut);
          this.textures_.push(uncut);
          this.hiding.push((closed) => (closed ? img.setTexture(uncut) : img.setTexture(key, name)));
        }
        this.rock.push(img);
        this.roomLayer.push(img);
      }
  }

  private follow(x: number, y: number) {
    this.cameras.main.centerOn(x, y);
    const { w, h } = this.hooks.sim.room;
    this.hills.forEach((img, d) => img.setPosition(-80 - ((x - w / 2) / w) * (24 + d * 40), -40 - ((y - h / 2) / h) * (8 + d * 12)));
  }

  private clock = performance.now();
  private zoom = savedZoom();
  private pace = { frames: 0, time: 0, before: 0, settled: false };

  /** Measures two seconds of play at a time and lowers the resolution if that makes the game smoother. */
  private watchPace(seconds: number) {
    const w = this.pace;
    if (w.settled || seconds > 0.2) return; // long gaps are pauses, not slowness
    w.frames++;
    w.time += seconds;
    if (w.time < 2) return;
    const fps = w.frames / w.time, level = ZOOMS.indexOf(this.zoom);
    w.frames = w.time = 0;
    if (w.before && fps < w.before * 1.08) {
      // No gain: the limit is elsewhere, for example a power-saving mode that caps at 30. Take the better picture.
      this.setZoom(ZOOMS[Math.max(0, level - 1)]);
      w.settled = true;
    } else if (fps < 50 && level < ZOOMS.length - 1) {
      w.before = fps;
      this.setZoom(ZOOMS[level + 1]);
    } else w.before = 0;
  }

  private setZoom(zoom: number) {
    this.zoom = zoom;
    this.scale.setGameSize(VIEW.w * zoom, VIEW.h * zoom);
    this.cameras.main.setSize(VIEW.w * zoom, VIEW.h * zoom).setZoom(zoom);
    try { localStorage.setItem(ZOOM_KEY, String(zoom)); } catch { /* storage blocked */ }
  }

  update() {
    // Own clock: Phaser smooths and caps its delta, which turns low frame rates into slow motion.
    const now = performance.now(), dt = Math.min((now - this.clock) / 1000, 0.25), before = this.clock, { sim } = this.hooks;
    this.clock = now;
    this.hooks.frame();
    if (this.film) this.playFilm(dt);
    if (this.hooks.running()) {
      this.watchPace((now - before) / 1000);
      this.acc += dt;
      while (this.acc >= STEP && this.hooks.running()) {
        this.acc -= STEP;
        this.prev = { x: sim.player.x, y: sim.player.y };
        sim.bodies.list.forEach((b, i) => { const s = this.things[i]; if (s) { s.seenX = b.x; s.seenY = b.y; } });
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

  // --- a short look at what has changed ----------------------------------------

  get showing() { return !!this.film; }

  /** The part of the room that is on screen right now. */
  get view() { const v = this.cameras.main.worldView; return { x: v.x, y: v.y, w: v.width || VIEW.w, h: v.height || VIEW.h }; }
  /** For changes that Nim sees himself: a light flies from the switch to them, and the game goes on. */
  mark(list: Shot[]) { for (const s of list) this.fly(s.from ?? this.hooks.sim.player, s, 0.3, () => this.point(s)); }

  /** Switches whose change is about to be shown. Until then their doors look as before. */
  hold(flips?: Map<string, boolean>) { this.held = flips; }

  /** One still picture after the other, the first with Nim if the change is near him. The game waits meanwhile. */
  show(world: World, frames: Frame[], flips: Map<string, boolean>, say: (f?: Frame) => void, chime: (whole: boolean) => void, end: () => void) {
    this.held = undefined;
    this.film = { world, frames, flips, i: 0, t: 0, k: 0, hooks: this.hooks, done: false, fading: false, say, chime, end };
  }

  private playFilm(dt: number) {
    const f = this.film!, s = f.frames[f.i], own = f.hooks.sim, start = f.t === 0;
    if (!s || !f.hooks.watching()) return this.cut();
    dt = Math.min(dt, 0.1);
    f.t += dt;
    const far = s.room !== own.room.id, last = f.i === f.frames.length - 1, end = s.slow ? (f.i ? 2.3 : 2.7) : f.i ? 1.7 : 2.1; // later pictures are understood faster
    if (far && f.ghost?.room.id !== s.room) {
      // The light leaves the switch in the direction of the other room, then the picture follows it there.
      const to = f.world.get(s.room), first = s.shots[0], lead = f.i ? 0 : 0.5, from = first.from ?? own.player;
      const a = Math.atan2(to.wy + first.y - own.room.wy - from.y, to.wx + first.x - own.room.wx - from.x), dir = { x: Math.cos(a), y: Math.sin(a) };
      if (start && lead) this.fly(from, { x: from.x + dir.x * 620, y: from.y + dir.y * 620 }, 0.8);
      if (f.t < lead) return;
      this.fade();
      if (f.t < lead + 0.24) return;
      f.ghost = new Sim(f.world, { ...own.progress, done: this.flipped(own.progress.done, false), checkpoint: { room: s.room, x: -4000, y: -4000 } });
      f.ghost.events = [];
      f.done = f.fading = false;
      this.enterFilm(f.ghost);
      this.open(s);
      s.shots.forEach((q, i) => this.fly({ x: q.x - dir.x * 460, y: q.y - dir.y * 460 }, q, 0.7, undefined, i * 0.08));
      f.t = 0.01;
    } else if (start) {
      this.open(s);
      s.shots.forEach((q, i) => this.fly(q.from ?? own.player, q, 0.72, undefined, i * 0.08));
    }
    f.k = far ? 1 : smooth(f.t / 0.6) * (last ? 1 - smooth((f.t - end + 0.5) / 0.5) : 1);
    this.shade?.setAlpha(far ? smooth(f.t / 0.35) : f.k);
    // Time goes on in the other room, and in this one as soon as Nim has seen the start of it.
    if (f.ghost || (f.done && s.slow)) for (let n = Math.max(1, Math.round(dt / STEP)); n > 0; n--) {
      const sim = f.ghost ?? own;
      sim.bodies.list.forEach((b, i) => { const q = this.things[i]; if (q) { q.seenX = b.x; q.seenY = b.y; } });
      sim.watch(!f.ghost);
      if (!f.ghost) this.prev = { x: own.player.x, y: own.player.y };
    }
    if (!f.done && f.t >= 0.74) {
      f.done = true;
      if (f.ghost) f.ghost.progress.done = this.flipped(f.ghost.progress.done, true);
      if (f.i === 0) f.chime(f.frames.some((q) => q.shots.some((o) => o.whole)));
      s.shots.forEach((q) => this.point(q));
    }
    if (far && last && f.t >= end - 0.22) this.fade();
    if (f.t < end) return;
    f.i++;
    f.t = 0;
    f.fading = false;
    f.say();
    if (last) this.cut();
  }
  private fade() { const f = this.film!; if (!f.fading) this.cameras.main.fadeOut(220, 10, 18, 28); f.fading = true; }
  /** All switches of this film as they were before (`now` = false) or as they are. */
  private flipped(done: ReadonlySet<string>, now: boolean) {
    const next = new Set(done);
    this.film!.flips.forEach((on, key) => { if (on === now) next.add(key); else next.delete(key); });
    return next;
  }
  /** Darkens everything but the places this picture is about, and Nim. */
  private open(s: Frame) {
    const f = this.film!, { room, player: p } = this.hooks.sim, windows = s.shots.map((q) => q.area);
    if (!f.ghost) windows.push({ x: p.x - 14, y: p.y - 16, w: 28, h: 30 });
    this.unshade();
    f.at = s;
    this.picture('shade', paintShade(room.w, room.h, windows));
    this.shade = this.add.image(0, 0, 'shade').setOrigin(0).setScale(SHADE).setDepth(12.7).setAlpha(0);
    f.say(s);
  }
  private unshade() {
    if (!this.shade) return;
    this.shade.destroy();
    this.shade = undefined;
    this.textures.remove('shade');
  }

  private enterFilm(sim: Sim) {
    this.hooks = { ...this.film!.hooks, sim };
    this.prev = { x: sim.player.x, y: sim.player.y };
    this.showRoom();
  }
  private leaveFilm() {
    const f = this.film!, p = f.hooks.sim.player;
    f.ghost = undefined;
    this.hooks = f.hooks;
    this.prev = { x: p.x, y: p.y };
    this.showRoom();
  }
  private cut() {
    const f = this.film!;
    if (f.ghost) this.leaveFilm();
    else this.cameras.main.resetFX();
    this.unshade();
    this.trails = [];
    f.say();
    this.film = undefined;
    this.cameras.main.setZoom(this.zoom);
    f.end();
  }

  /** Where the camera looks and how close it is. */
  private aim(x: number, y: number): [number, number] {
    const f = this.film, s = f?.at;
    if (!f || !s) {
      // In the last fight the whole arena matters: the picture stays in its middle and moves only so that Nim is never outside.
      const arena = this.hooks.sim.duel && this.hooks.sim.of('duel')[0], reach = VIEW.w / 2 - 40;
      return arena ? [Phaser.Math.Clamp(arena.x + arena.w / 2, x - reach, x + reach), y] : [x, y];
    }
    this.cameras.main.setZoom(this.zoom * (1 + (s.zoom - 1) * f.k));
    if (f.ghost) return [s.x, s.y];
    // From where the camera is held by the edges of the room, not from Nim himself: otherwise it would start with a pause.
    const { room } = this.hooks.sim, mid = (v: number, size: number, all: number) => Phaser.Math.Clamp(v, Math.min(size, all) / 2, Math.max(all - size / 2, all / 2));
    const to = [mid(s.x, VIEW.w / s.zoom, room.w), mid(s.y, VIEW.h / s.zoom, room.h)], from = [mid(x, VIEW.w, room.w), mid(y, VIEW.h, room.h)];
    return [from[0] + (to[0] - from[0]) * f.k, from[1] + (to[1] - from[1]) * f.k];
  }
  /** While the camera is on its way, everything still looks as it did before the switch. */
  private before(flag: string) {
    const f = this.film, { sim } = this.hooks, flips = f ? (!f.ghost && !f.done && f.i === 0 && f.frames[0].room === sim.room.id ? f.flips : undefined) : this.held, was = flips?.get(sim.key(flag));
    return was === undefined ? sim.isOn(flag) : !was;
  }

  // A light that leads from the switch to what it has changed.
  private trails: { from: { x: number; y: number }; to: { x: number; y: number }; t: number; time: number; then?: () => void }[] = [];
  private pulses: { area: Box; t: number }[] = [];
  private fly(from: { x: number; y: number }, to: { x: number; y: number }, time: number, then?: () => void, wait = 0) { this.trails.push({ from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y }, t: -wait, time, then }); }
  /** The change happens here: sparks, and a golden line that spreads around it. */
  private point(s: Shot) { this.spray(s.x, s.y, GOLD, 16); this.pulses.push({ area: s.area, t: 0 }); }
  private drawGuides(dt: number) {
    const g = this.guides;
    g.clear();
    this.trails = this.trails.filter((q) => {
      const was = q.t;
      q.t += dt;
      if (was < q.time && q.t >= q.time) q.then?.();
      const dx = q.to.x - q.from.x, dy = q.to.y - q.from.y, lift = Math.min(70, Math.hypot(dx, dy) * 0.2);
      for (let i = 0; i < 16; i++) {
        const k = q.t / q.time - i * 0.022;
        if (k < 0 || k > 1) continue;
        const e = smooth(k), a = (1 - i / 16) * Math.min(1, k * 8);
        g.fillStyle(i ? GOLD : 0xfff3cf, a * (i ? 0.5 : 1)).fillCircle(q.from.x + dx * e, q.from.y + dy * e - Math.sin(e * Math.PI) * lift, i ? 5.5 - i * 0.3 : 5);
      }
      return q.t < q.time * 1.4;
    });
    this.pulses = this.pulses.filter((q) => {
      q.t += dt / 1.1;
      for (const wait of [0, 0.22]) {
        const k = (q.t - wait) / 0.78, e = 5 + 20 * smooth(k);
        if (k > 0 && k < 1) g.lineStyle(3, GOLD, (1 - k) * 0.9).strokeRoundedRect(q.area.x - e, q.area.y - e, q.area.w + e * 2, q.area.h + e * 2, Math.min(e + 4, (q.area.w + e * 2) / 2, (q.area.h + e * 2) / 2));
      }
      return q.t < 1;
    });
  }

  private spray(x: number, y: number, color: number, count: number) {
    this.burst.setParticleTint(color);
    this.burst.emitParticleAt(x, y, count);
  }

  private effect(e: SimEvent) {
    const p = this.hooks.sim.player;
    switch (e.type) {
      case 'form': this.morph = 1; this.stretch.speed += 5; this.spray(p.x, p.y, FORM_COLOR[e.form], 14); break;
      case 'jump': this.stretch.speed += 6.5; if (p.form === 'water') this.spray(e.x, e.y, FORM_COLOR.water, 4); break;
      case 'land': this.stretch.speed -= 7.5; this.spray(e.x, e.y, FORM_COLOR[p.form], 5); break;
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
      case 'stomp': this.stretch.speed -= 11; this.spray(e.x, e.y, FORM_COLOR.ice, 18); this.cameras.main.shake(120, 0.004); break;
      case 'die': this.cameras.main.flash(260, 160, 60, 80); break;
      case 'won': this.cameras.main.flash(900, 255, 240, 210); break;
      case 'jet': this.stretch.speed -= 5; this.spray(e.x - p.facing * 10, e.y, FORM_COLOR.water, 16); break;
      case 'ram': this.spray(e.x - p.facing * 10, e.y + 8, FORM_COLOR.ice, 14); break;
      case 'hover': this.morph = 0.7; break;
      case 'grab': this.spray(e.x, e.y, FORM_COLOR[p.form], 5); break;
      case 'kick': this.spray(e.x - p.facing * 14, e.y + 6, 0xd9c8a8, 7); break;
      case 'thud': this.spray(e.x, e.y, 0xcfc4b2, 12); this.cameras.main.shake(110, 0.003); break;
      case 'soak': case 'squeeze': this.spray(e.x, e.y, FORM_COLOR.water, 22); break;
      case 'melt': this.spray(e.x, e.y, 0xd9f4ff, 24); break;
      case 'burn': this.spray(e.x, e.y, 0xff9a4c, 22); break;
      case 'lever': this.spray(e.x, e.y - 14, GOLD, 9); break;
      case 'guard': this.morph = 1; this.spray(e.x, e.y, FORM_COLOR.ice, 26); this.cameras.main.shake(120, 0.004); break;
      case 'zap': this.spray(e.x, e.y, 0xd9c4ff, 24); break;
      case 'duel': this.duelEffect(e.what); break;
      case 'chase': this.cameras.main.shake(900, 0.006); this.cameras.main.flash(500, 30, 20, 60); break;
    }
  }

  private duelEffect(what: string) {
    const { sim } = this.hooks, p = sim.player, arena = sim.of('duel')[0], at = heart(arena), cam = this.cameras.main;
    if (what === 'hurt') { cam.flash(180, 150, 40, 70); cam.shake(180, 0.006); this.spray(p.x, p.y, 0xff8f8f, 18); }
    if (what === 'douse' || what === 'catch') this.spray(p.x, p.y, 0xd8d4d0, 22);
    if (what === 'pop') this.spray(p.x, p.y, FORM_COLOR[p.form], 28);
    if (what === 'piece' || what === 'round') this.spray(p.x, p.y, 0x9ff0ea, what === 'round' ? 34 : 18);
    if (what === 'crash') cam.shake(70, 0.002);
    if (what === 'strike') { this.jolt = 1; this.spray(at.x, at.y, 0xffe2b0, 30); cam.shake(220, 0.005); }
    if (what === 'phase') cam.flash(500, 60, 40, 110);
    if (what === 'over') { cam.flash(1600, 255, 244, 220); this.spray(at.x, at.y, 0xffffff, 60); }
  }
  /** Maddler was hit: his smoke and eyes recoil for a moment. */
  private jolt = 0;

  // --- drawing -----------------------------------------------------------------

  private draw(mix: number, dt: number) {
    const { sim } = this.hooks, p = sim.player, t = this.time_;
    const x = this.prev.x + (p.x - this.prev.x) * mix, y = this.prev.y + (p.y - this.prev.y) * mix + (this.hooks.scene() && !p.grounded ? Math.sin(t * 2) * 2 : 0);
    this.drawVeil(dt);
    this.follow(...this.aim(x, y));
    this.drawNature(x, y, t, dt);
    this.moveNim(dt);
    this.morph = Math.max(0, this.morph - dt * 4);
    this.drawGuides(dt);

    this.back.clear();
    this.fixtures.clear();
    this.front.clear();
    this.shine.clear();
    this.glint.clear();
    this.drawMaddler(x, y, dt);
    const layers: Layers = this, cam = this.cameras.main.worldView, look: Look = { theme: this.theme, t, dt, view: { x: cam.x, y: cam.y, w: cam.width || VIEW.w, h: cam.height || VIEW.h }, hidden: this.curtains.length > 0 && !!this.closed, thin: this.veil > 0 };
    for (const o of sim.room.objects) if ((o.type !== 'well' || sim.active(o)) && !drawThing(sim, o, layers, look) && (o.type === 'door' || seen(look.view, o.x, o.y, o.w, o.h, 120))) this.drawObject(o, t, dt);
    this.drawBodies(mix, layers, look);
    drawWaters(sim, this.pools, layers, look);
    drawLight(sim, layers, look);
    drawDuel(sim, layers, look);
    this.drawChase(layers, look);
    this.drawHero(x, y, t);
    this.drawFollowers(x, y, t, dt);
    this.drawFound(x, y, t, dt);
    for (const l of this.glows) {
      const o = l.getData('id') as number, gone = sim.isDone(o) || (l.getData('ability') as boolean);
      l.setAlpha(gone ? 0 : (l.getData('a') as number) * (0.85 + Math.sin(t * 3 + o) * 0.12));
    }
  }

  /** Lets one look through the rock while Maddler speaks behind it. */
  private drawVeil(dt: number) {
    const want = this.hooks.scene() ? 1 : 0;
    this.veil = Math.abs(want - this.veil) < 0.01 ? want : this.veil + (want - this.veil) * Math.min(1, dt * 4);
    // Everything in front of him gets equally thin, and the land behind him sinks into the dark. So he stands out, but still between the two.
    const a = 1 - this.veil * 0.76;
    this.rock.forEach((q) => q.setAlpha(a));
    const p = this.hooks.sim.player;
    for (const c of this.curtains) {
      const over = (q: { x: number; y: number }, by: number) => q.x > c.x - by && q.x < c.x + c.w + by && q.y > c.y - by && q.y < c.y + c.h + by;
      const within = over(p, 6) || (!!this.found && over(this.found, 0)); // opens with the first step into it
      c.shut += ((within ? 0 : 1) - c.shut) * Math.min(1, dt * (within ? 16 : 7));
      if (!within && c.shut > 0.99) c.shut = 1;
      c.img.setAlpha(a * c.shut).setVisible(c.shut > 0.01 && c.shut < 1);
    }
    const closed = this.curtains.every((c) => c.shut === 1);
    if (closed !== this.closed) { this.closed = closed; this.hiding.forEach((show) => show(closed)); }
    this.blocks.forEach((q) => q.setAlpha(a));
    for (const g of [this.grass, this.fixtures, this.back, this.shine, this.front]) g.setAlpha(a);
    this.dusk.setAlpha(this.veil * 0.62).setVisible(this.veil > 0);
  }

  /** Nim as he should look: held in place while Maddler speaks, so he must not lean as if running. */
  private get posed() {
    const p = this.hooks.sim.player;
    return this.hooks.scene() || this.film ? { ...p, vx: 0, vy: 0 } : p;
  }

  /** Everything that lives without Nim: trees, mist, grass and whatever floats in the air. */
  private drawNature(nx: number, ny: number, t: number, dt: number) {
    const { room } = this.hooks.sim, calm = this.stillness, p = this.hooks.sim.player;
    for (const tree of this.trees) {
      const hill = this.hills[tree.depth], x = hill.x + tree.x;
      tree.img.setPosition(x, hill.y + tree.y).setRotation(((breeze(x, t) - 0.3) * 0.16 + Math.sin(t * 2.3 * tree.stiff + tree.x) * 0.014) * tree.stiff * calm);
    }
    for (const b of this.banks) {
      b.img.x += b.speed * (0.4 + breeze(b.img.x, t)) * dt * calm;
      if (b.img.x > room.w + 20) b.img.x = -b.img.displayWidth;
    }

    const g = this.grass, gusts = Array.from({ length: room.cols }, (_, i) => breeze(i * TILE, t));
    g.clear();
    const v = this.view;
    for (const b of this.blades) {
      if (b.x < v.x - 40 || b.x > v.x + v.w + 40 || b.y < v.y - 40 || b.y > v.y + v.h + 40) continue;
      const size = Math.abs(b.len), dx = b.x - nx, near = Math.abs(dx) < 24 && Math.abs(b.y - (ny + HALF)) < 14 ? 1 - Math.abs(dx) / 24 : 0;
      // spring towards the wind; Nim pushes blades aside and drags them along
      const want = b.lean + gusts[Math.max(0, Math.min(gusts.length - 1, b.x >> 5))] * size * 0.75 * calm + near * (Math.sign(dx) * 7 + p.vx * 0.045);
      b.speed += ((want - b.bend) * 120 - b.speed * 11) * Math.min(dt, 0.033);
      b.bend += b.speed * Math.min(dt, 0.033);
      const mx = b.x + b.bend * 0.3, my = b.y - b.len * 0.55, ex = b.x + b.bend, ey = b.y - b.len + Math.min(size * 0.5, Math.abs(b.bend) * 0.25) * Math.sign(b.len);
      g.lineStyle(b.width, b.tint, b.alpha).lineBetween(b.x, b.y, mx, my).lineStyle(b.width * 0.7, b.tint, b.alpha).lineBetween(mx, my, ex, ey);
    }

    const a = this.air, kind = this.theme.growth, glow = num(this.theme.glow);
    a.clear();
    for (const f of this.flecks) {
      driftFleck(f, room, this.theme, t, dt * calm);
      if (f.x < v.x - 20 || f.x > v.x + v.w + 20 || f.y < v.y - 20 || f.y > v.y + v.h + 20) continue;
      if (kind === 'moss') {
        const turn = t * 1.6 + f.phase, w = 3.4 * f.depth, c = Math.cos(turn) * w, s = Math.sin(turn * 0.7) * w * 0.6;
        a.fillStyle(f.phase < 3 ? glow : num(this.theme.edge), 0.6).fillTriangle(f.x - c, f.y - s, f.x + c, f.y + s, f.x - s, f.y + c * 0.5);
      } else if (kind === 'snow') a.fillStyle(0xffffff, 0.65 * f.depth).fillCircle(f.x, f.y, 1.7 * f.depth);
      else a.fillStyle(glow, (0.45 + Math.sin(t * 2.5 + f.phase) * 0.3) * f.depth).fillCircle(f.x, f.y, (kind === 'ember' ? 1.5 : 1.8) * f.depth);
    }
  }

  /** Less movement for people who asked their system for it. */
  private stillness = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.15 : 1;

  /** Crates, stones, blocks, mirrors, sponges and lifts. Positions are smoothed, so slow drifting never stutters. */
  private drawBodies(mix: number, layers: Layers, look: Look) {
    const { sim } = this.hooks;
    sim.bodies.list.forEach((b, i) => {
      const s = this.things[i];
      if (!s) return;
      if (b.kind === 'sponge') return drawSponge(b, layers, look);
      if (b.kind === 'lift') return drawLift(sim, b, layers, look);
      const img = s.img!, back = 1 - mix, gone = b.n > 0;
      const x = gone ? b.o.x + 16 : b.x - (Math.abs(b.x - s.seenX) < 14 ? (b.x - s.seenX) * back : 0), y = gone ? b.o.y + b.o.h - b.hh : b.y - (Math.abs(b.y - s.seenY) < 14 ? (b.y - s.seenY) * back : 0);
      const afloat = !gone && b.kind !== 'stone' && b.rest && sim.water(b.x, b.y + b.hh - 4);
      img.setPosition(x, y + (afloat ? Math.sin(look.t * 1.8 + i) * 0.8 : 0)).setRotation(afloat ? Math.sin(look.t * 1.3 + i * 2) * 0.035 : 0);
      img.setAlpha((gone ? 0.16 + Math.sin(look.t * 6) * 0.06 : b.kind === 'block' ? 0.94 : 1) * (1 - this.veil * 0.76)); // a pale outline shows where it returns
      if (sim.player.grip === i) this.drawGrip(b, x, y, layers, look);
    });
  }

  /** Two little arms of water or frost reach around what Nim holds. */
  private drawGrip(b: { hw: number; hh: number }, x: number, y: number, layers: Layers, look: Look) {
    const p = this.hooks.sim.player, side = Math.sign(x - p.x) || 1, edge = x - side * b.hw, g = layers.shine, color = FORM_COLOR[p.form];
    for (const k of [-1, 1]) {
      const ay = p.y + 2 + k * 4, by = y + k * (b.hh - 5) + Math.sin(look.t * 5 + k) * 1.2, tip = edge + side * 9;
      g.lineStyle(5, color, 0.35).lineBetween(p.x + side * 6, ay, edge, by).lineBetween(edge, by, tip, by);
      g.lineStyle(2.5, color, 0.95).lineBetween(p.x + side * 6, ay, edge, by).lineBetween(edge, by, tip, by);
      g.fillStyle(color, 0.95).fillCircle(tip, by, 3);
    }
  }

  private drawChase(layers: Layers, look: Look) {
    const { sim } = this.hooks, y = sim.chase, cam = this.cameras.main.worldView;
    this.fume.forEach((q, i) => {
      q.setVisible(y !== undefined);
      if (y === undefined) return;
      const s = (look.t * 0.35 + i / 12) % 1;
      q.setPosition(cam.x + ((i * 0.618) % 1) * cam.width + Math.sin(look.t + i) * 30, y + 26 - s * 70).setScale(1.5 + s).setAlpha(Math.sin(s * Math.PI) * 0.9).setRotation(i + look.t * 0.3);
    });
    if (y !== undefined) drawChase(y, sim, layers, look);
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
        // A broken piece of Maddler's ring in the ground. Where Nim touched one last, the water flows again.
        const last = sim.progress.well ?? sim.progress.checkpoint, flows = last.room === sim.room.id && Math.abs(last.x - cx) < 1;
        const cy = bottom - 20, R = 19, from = Math.PI * 0.72, span = Math.PI * 1.2, lit = this.flow.get(o.id) ?? (flows ? 1 : 0), k = lit + ((flows ? 1 : 0) - lit) * Math.min(1, dt * 3);
        this.flow.set(o.id, k);
        this.glows.find((l) => l.getData('id') === o.id)?.setData('a', 0.12 + 0.5 * k);
        const arc = (w: number, color: number, a: number, u: number, v: number, r = R) => g.lineStyle(w, color, a).beginPath().arc(cx, cy, r, from + span * u, from + span * v).strokePath();
        g.fillStyle(ink).fillEllipse(cx, bottom - 2, 44, 10).fillStyle(ink).fillTriangle(cx - 19, bottom - 1, cx - 13, bottom - 11, cx - 5, bottom - 1);
        arc(7, ink, 0.9, 0, 0.62); arc(7, ink, 0.9, 0.68, 1);
        arc(3.4, 0x8ea0c8, 0.85, 0, 0.62); arc(3.4, 0x8ea0c8, 0.85, 0.68, 1);
        arc(1, 0xe6ecff, 0.6, 0.04, 0.5, R + 1);
        if (k > 0.02) {
          arc(9, 0x63d6d2, 0.22 * k, 0, k); arc(3.6, 0x63d6d2, k, 0, k); arc(1.3, 0xe2fffb, 0.9 * k, 0, k);
          for (let i = 0; i < 3; i++) { // light runs along it, drops fall from its end
            const u = ((t * 0.32 + i / 3) % 1) * k, a = from + span * u;
            g.fillStyle(0xffffff, 0.85 * k * Math.sin(u * Math.PI)).fillCircle(cx + Math.cos(a) * R, cy + Math.sin(a) * R, 2.4);
          }
          const fall = (t * 0.9) % 1, end = from + span, ex = cx + Math.cos(end) * R, ey = cy + Math.sin(end) * R;
          g.fillStyle(0xbff5ef, k * (1 - fall)).fillCircle(ex, ey + fall * fall * (bottom - ey), 2);
          g.fillStyle(0x63d6d2, 0.5 * k).fillEllipse(cx + 4, bottom - 3, 26, 4);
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
        const on = sim.isOn(o.name), f = this.fixtures, w = o.w + 2;
        f.fillStyle(ink).fillRoundedRect(cx - w / 2, bottom - 4, w, 8, 2);
        f.fillStyle(on ? 0x9ff0ea : 0x7fa9c4).fillRoundedRect(cx - w / 2 + 3, bottom - (on ? 5 : 9), w - 6, on ? 4 : 7, 2);
        f.fillStyle(0xffffff, 0.8).fillRect(cx - w / 2 + 5, bottom - (on ? 5 : 9), w - 10, 1.5);
        return;
      }
      case 'wheel': {
        const on = sim.isOn(o.name), form = o.props.form as Form, spin = on ? t * 4 : t * 0.25;
        g.lineStyle(4, ink).strokeCircle(cx, cy, 13).lineStyle(3.5, FORM_COLOR[form] ?? GOLD, on ? 1 : 0.7);
        for (let i = 0; i < 6; i++) {
          const a = spin + (i / 6) * Math.PI * 2, b = a + 0.5;
          g.lineBetween(cx + Math.cos(a) * 3, cy + Math.sin(a) * 3, cx + Math.cos(b) * 15, cy + Math.sin(b) * 15);
        }
        g.fillStyle(on ? 0xffffff : ink).fillCircle(cx, cy, 4);
        countdown(this.front, sim, o, cx, cy, 21);
        return;
      }
      case 'door': this.drawDoor(o, dt); return;
      case 'ability':
        if (sim.progress.abilities.includes(String(o.props.ability))) return void this.glows.find((l) => l.getData('id') === o.id)?.setData('ability', true);
        this.crystal(g, cx, cy - 4 + Math.sin(t * 2) * 3, 12, t * 0.6, 0xe8f8ff, 1);
        return;
      case 'zone': {
        if (!sim.active(o)) return;
        const heat = o.props.kind === 'heat', f = this.front;
        for (let i = 0; i < 6; i++) f.fillStyle(heat ? 0xff7a3c : 0xbfe4ff, 0.018).fillRoundedRect(o.x + i * 4, o.y + i * 4, o.w - i * 8, o.h - i * 8, 4 + i * 3); // fades out at its edges
        for (let i = 0; i < o.w / 14; i++) {
          const k = (t * (heat ? 0.35 : 0.14) + i * 0.377) % 1, px = o.x + ((i * 53.7) % o.w), sway = Math.sin(t * 2 + i) * 5;
          f.fillStyle(heat ? 0xffb066 : 0xffffff, Math.sin(k * Math.PI) * 0.6)
            .fillCircle(Math.min(o.x + o.w - 2, Math.max(o.x + 2, px + sway)), heat ? bottom - k * o.h : o.y + k * o.h, heat ? 1.6 : 2.1);
        }
        return;
      }
      case 'wind': {
        if (!sim.active(o)) return;
        const wx = Number(o.props.x ?? 0), wy = Number(o.props.y ?? 0), f = this.front, long = Math.abs(wx) > Math.abs(wy), many = Math.min(26, Math.max(12, Math.round((o.w * o.h) / 9000)));
        for (let i = 0; i < many; i++) {
          const k = (t * 0.55 + i * 0.7549) % 1, cross = ((i * 0.5698) % 1) * (long ? o.h : o.w);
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
    const { sim } = this.hooks, g = this.fixtures, id = this.painted * 100 + o.id;
    const target = (this.film || this.held ? !String(o.props.needs).split(',').every((n) => (n[0] === '!' ? !this.before(n.slice(1)) : this.before(n))) : sim.isDoorClosed(o)) ? 0 : 1, was = this.doorOpen.get(id) ?? target;
    const k = Phaser.Math.Clamp(was + Math.sign(target - was) * dt * 5, 0, 1);
    this.doorOpen.set(id, k);
    const h = o.h * (1 - k * 0.92), wash = num(this.theme.wash), edge = num(this.theme.edge);
    // fills its whole column, exactly like its hitbox
    g.fillStyle(num(this.theme.ink)).fillRect(o.x, o.y - 2, o.w, h + 2);
    g.fillStyle(wash).fillRect(o.x + 3, o.y, o.w - 6, Math.max(0, h - 4));
    g.fillStyle(edge, 0.35).fillRect(o.x + 3, o.y, 2, Math.max(0, h - 4));
    g.lineStyle(1.5, num(this.theme.ink), 0.7);
    for (let y = o.y + 14; y < o.y + h - 6; y += 16) g.lineBetween(o.x + 3, y, o.x + o.w - 3, y);
    const needs = String(o.props.needs).split(',');
    if (k < 0.5) needs.forEach((n, i) => {
      const part = (i + 1) / (needs.length + 1), wide = o.w > o.h, cx = wide ? o.x + o.w * part : o.x + 16, cy = wide ? o.y + o.h / 2 : o.y + o.h * part;
      g.fillStyle((n[0] === '!' ? !this.before(n.slice(1)) : this.before(n)) ? 0x9ff0ea : 0x0a121c).fillCircle(cx, cy, 5).lineStyle(1.5, num(this.theme.glow), 0.8).strokeCircle(cx, cy, 5);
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

  /** Advances everything about Nim that moves by itself. Looks only, the hitbox never changes. */
  private moveNim(dt: number) {
    const p = this.posed, t = this.time_;
    const pull = (s: { v: number; speed: number }, to: number, stiff: number, damp: number) => {
      for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        s.speed += ((to - s.v) * stiff - s.speed * damp) * h;
        s.v += s.speed * h;
      }
    };
    pull(this.stretch, p.grounded || p.inPool ? 0 : Phaser.Math.Clamp(Math.abs(p.vy) / 1900, 0, 0.28), 260, 13);
    pull(this.bend, Phaser.Math.Clamp(-p.vx / 17, -11, 11) + (p.grounded ? Math.sin(t * 1.7) * 0.8 : 0), 150, 9);

    // ice: tumbles through the air and settles on one of its six sides
    const side = Math.PI / 3, air = p.form === 'ice' && !p.grounded && !p.inPool;
    if (p.form !== 'ice') this.roll = { v: 0, speed: 0 };
    else if (air && !this.hooks.running()) this.roll.speed = 0;
    else if (air) this.roll.v += (this.roll.speed = p.facing * 1.6 + p.vx / 45) * Math.min(dt, 0.1);
    else pull(this.roll, Math.round(this.roll.v / side) * side + p.vx / 1100, 190, 11);

    const ease = 1 - Math.exp(-dt * 11), idle = Math.abs(p.vx) < 12 && p.grounded;
    const glance = idle && t % 7 > 5.2 ? -1 : 1; // looks around when nothing happens
    this.look.x += (p.facing * glance * (2.4 + Math.min(1, Math.abs(p.vx) / 170) * 2) - this.look.x) * ease;
    this.look.y += (Phaser.Math.Clamp(p.vy / 130, -2.6, 2.8) - this.look.y) * ease;

    if (p.form !== 'ice' || !p.grounded || !this.hooks.running()) return;
    this.slid += Math.abs(p.vx) * dt;
    if (this.slid < 50) return;
    this.slid = 0;
    if (Math.abs(p.vx) > 70) this.spray(p.x - p.facing * 8, p.y + HALF - 2, FORM_COLOR.ice, 3); // shavings
  }

  /** Nim mirrors the colours of the room, so his look is painted anew for each one, and whenever he wears something else. */
  dress() {
    const n = ++this.coat, old = this.coats, worn = SKINS[this.hooks.sim.progress.skin];
    const skin = (name: string, c: HTMLCanvasElement) => { this.picture(`${name}_${n}`, c); this.coats.push(`${name}_${n}`); };
    this.coats = [];
    this.worn = worn;
    this.wears = this.hooks.sim.progress.skin;
    skin('water', paintNim('water', this.theme, worn));
    skin('ice', paintNim('ice', this.theme, worn));
    skin('pearl', paintPearl(this.theme, worn));
    this.mist.forEach((m) => m.setTexture(`pearl_${n}`));
    this.body.setTexture(`water_${n}`);
    this.mirror.setTexture(`water_${n}`);
    const cut = this.textures.get(`water_${n}`), full = cut.source[0].width;
    this.slices.forEach((img, i) => {
      cut.add(`s${i}`, 0, 0, (i * full) / SLICES, full, full / SLICES);
      img.setTexture(`water_${n}`, `s${i}`);
    });
    old.forEach((k) => this.textures.remove(k));
  }
  private coat = 0;
  private coats: string[] = [];
  private worn: Skin = SKINS.dew;
  wears = '';

  /** The card "Spürnase": a trail of golden dust towards the nearest coin or chest. */
  private drawScent(x: number, y: number, t: number) {
    const { sim } = this.hooks;
    if (!sim.stats.scent) return;
    let best = Infinity, tx = 0, ty = 0;
    for (const type of ['coin', 'chest']) for (const o of sim.of(type)) {
      const ox = o.x + o.w / 2, oy = o.y + o.h / 2, d = Math.hypot(ox - x, oy - y);
      if (d < best && !sim.isDone(o.id)) { best = d; tx = ox; ty = oy; }
    }
    if (best === Infinity || best < 50) return;
    const a = Math.atan2(ty - y, tx - x), far = Math.min(best - 20, 96);
    for (let i = 0; i < 7; i++) {
      const q = (t * 0.6 + i / 7) % 1, d = 22 + q * far, off = Math.sin(q * 9 + i * 2) * 5;
      this.hero.fillStyle(0xffe08a, Math.sin(q * Math.PI) * 0.85).fillCircle(x + Math.cos(a) * d - Math.sin(a) * off, y + Math.sin(a) * d + Math.cos(a) * off, 2.3 - q);
    }
  }

  private drawPowers(x: number, y: number, t: number) {
    const p = this.hooks.sim.player, g = this.hero;
    if (p.guard && p.form !== 'ice') g.lineStyle(1.6, 0xe6f7ff, 0.5 + Math.sin(t * 2.6) * 0.15).strokeCircle(x, y - 1, 20);
    if (p.burst <= 0) return;
    if (p.form === 'steam') { // the ring shrinks with the time that is left
      const left = Math.min(1, p.burst / (1.2 * this.hooks.sim.stats.hover));
      g.lineStyle(2.4, 0xffe3da, 0.9).beginPath().arc(x, y, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left).strokePath();
      return;
    }
    const s = Math.sign(p.vx) || p.facing, color = p.form === 'water' ? 0xbdf6ef : 0xffffff;
    for (let i = 0; i < 5; i++) g.lineStyle(3.2 - i * 0.4, color, 0.6 - i * 0.09).lineBetween(x - s * (8 + i * 4), y - 9 + i * 4.6, x - s * (30 + ((t * 300 + i * 17) % 26)), y - 9 + i * 4.6);
  }

  /** Water is painted over everything in it, only Nim stays in front, so that nobody loses sight of him below the surface. */
  private float(deep: boolean) {
    if (deep === this.sunk) return;
    this.sunk = deep;
    this.halo.setDepth(deep ? 12.1 : 9);
    for (const q of [this.body, ...this.slices]) q.setDepth(deep ? 12.2 : 10.5);
    this.hero.setDepth(deep ? 12.3 : 11);
  }

  /** A found Nimling looks up, leaps over Nim's head for joy and then becomes drops of light. */
  cheer(x: number, y: number) { this.found = { x, y, t: 0 }; }
  private found?: { x: number; y: number; t: number };
  private drawFound(x: number, y: number, t: number, dt: number) {
    const f = this.found, g = this.hero;
    if (!f) return;
    f.t += dt;
    const up = Math.min(1, Math.max(0, (f.t - 0.45) / 0.4)), k = up * up * (3 - 2 * up), away = Math.min(1, Math.max(0, (f.t - 1.7) / 0.2));
    const px = f.x + (x - f.x) * k, py = f.y + 6 + (y - 46 - f.y - 6) * k - Math.sin(up * Math.PI) * 16 - (up < 1 ? Math.abs(Math.sin(f.t * 14)) * 5 * (1 - up) : Math.sin(f.t * 6) * 2), size = (1.15 + k * 0.45) * (1 - away);
    g.fillStyle(0xbffff2, 0.1 * (1 - away)).fillCircle(px, py - 3, 20 + k * 8).fillCircle(px, py - 3, 13 + k * 5);
    for (let i = 0; i < 7; i++) { const a = t * 1.2 + (i / 7) * Math.PI * 2, r = 17 + k * 8; g.fillStyle(GOLD, 0.75 * k * (1 - away)).fillCircle(px + Math.cos(a) * r, py - 3 + Math.sin(a) * r, 1.5); }
    drawNimling(g, px, py, size, 1, t);
    if (away < 1) return;
    this.found = undefined;
    this.spray(px, py, 0xbffff2, 14);
    this.spray(px, py - 6, GOLD, 8);
  }

  /** Whoever has found all Nimlings is followed by a few of them. */
  private drawFollowers(x: number, y: number, t: number, dt: number) {
    if (!this.worn.followers) return;
    const last = this.steps[0];
    if (!last || Math.hypot(x - last.x, y - last.y) > 90) this.steps = Array.from({ length: 34 }, () => ({ x, y }));
    else if (Math.hypot(x - last.x, y - last.y) > 3) { this.steps.unshift({ x, y }); this.steps.length = 34; }
    for (let i = 0; i < this.worn.followers; i++) {
      const at = this.steps[Math.min(33, 5 + i * 5)], hop = Math.abs(Math.sin(t * 5 + i * 1.7)) * 3, { sim } = this.hooks;
      const row = Math.floor(at.y / TILE), free = (x: number, r = row) => { const c = Math.floor(x / TILE), v = sim.tile(c, r); return [T.empty, T.pool, T.veil, T.thorn].includes(v as never) && !sim.isGateAt(c, r); };
      // behind him, but not in a wall and, while he stands, not beyond an edge
      const gap = 20 + i * 12, good = (x: number) => free(x + 6) && free(x - 6) && !(sim.player.grounded && free(x, row + 1));
      const to = [-gap, gap, -gap / 2, gap / 2].map((d) => at.x + d * sim.player.facing).find(good) ?? at.x;
      const f = (this.mates[i] ??= { x: at.x, y: at.y }), k = Math.min(1, dt * 7);
      f.x += (to - f.x) * k;
      f.y += (at.y - f.y) * k;
      if (Math.hypot(f.x - x, f.y - y) > 300) Object.assign(f, at);
      drawNimling(this.hero, f.x, f.y + 6 - hop, 0.8 - i * 0.08, 1, t + i, FORM_COLOR[sim.player.form]);
    }
  }
  private mates: { x: number; y: number }[] = [];

  private drawHero(x: number, y: number, t: number) {
    const { sim } = this.hooks, p = this.posed, g = this.hero;
    g.clear();
    this.float(sim.water(p.x, p.y));
    const breath = p.grounded && Math.abs(p.vx) < 20 ? Math.sin(t * 2.4) * 0.035 : 0;
    const long = p.burst > 0 && p.form === 'water' ? -0.36 : Phaser.Math.Clamp(this.stretch.v + breath, -0.4, 0.45);
    const sy = 1 + long, sx = 1 / Math.sqrt(sy) - Math.min(0, long) * 0.25;
    const lean = Phaser.Math.Clamp(p.vx / 40, -5, 5), pop = 1 + this.morph * 0.25;
    this.halo.setPosition(x, y).setTint(FORM_COLOR[p.form]).setAlpha((this.sunk ? 0.75 : 0.32) + this.morph * 0.25).setScale(1.7 + this.morph);
    this.mist.forEach((m) => m.setVisible(p.form === 'steam'));
    const solid = p.form !== 'steam', n = `_${this.coat}`;
    this.body.setVisible(p.form === 'ice');
    this.slices.forEach((q) => q.setVisible(p.form === 'water'));
    let eyeY = y - 1, eye = this.worn.eyes ? num(this.worn.eyes) : 0x0e2430;
    // Highlights slide across the body as Nim moves through the room, like the reflection of a fixed light.
    const gx = -((x / sim.room.w) * 2 - 1) * 5 - lean * 0.5, gy = -((y / sim.room.h) * 2 - 1) * 2.5;

    if (p.form === 'water') {
      const foot = y + HALF, h = sy * pop, w = sx * pop, tall = NIM / SLICES;
      this.slices.forEach((q, k) => {
        const v = k * tall - NIM / 2, up = Phaser.Math.Clamp((13 - v) / 33, 0, 1); // 0 at the foot, 1 at the tip
        q.setPosition(x + this.bend.v * up * up, foot + (v - 13) * h).setScale((w * NIM) / q.width, ((tall + 0.35) * h) / q.height);
      });
      const mid = foot - 11 * h;
      eyeY = mid + 1;
      g.fillStyle(0xffffff, 0.95).fillEllipse(x + gx * 0.7 - 5, mid - 5.5 + gy, 6.5, 4.2);
      g.fillStyle(0xffffff, 0.75).fillCircle(x + gx * 0.7 - 8.6, mid - 0.5 + gy, 1.3);
    } else if (p.form === 'ice') {
      const tilt = p.stomping ? t * 16 : this.roll.v;
      this.body.setTexture(`ice${n}`).setScale(sx * pop * (NIM / this.body.width), sy * pop * (NIM / this.body.height)).setPosition(x, y - 2 + (1 - sy) * 13).setRotation(tilt);
      // a band of light that sweeps over the ice, faster while sliding
      const sweep = ((t * 0.35 + x / 260) % 1) * 2 - 0.5;
      if (sweep > 0 && sweep < 1) {
        const bx = x - 10 + sweep * 20, a = Math.sin(sweep * Math.PI) * 0.6, top = 12 - Math.abs(bx - x) * 0.55;
        g.fillStyle(0xffffff, a).fillPoints([[1, -top], [4, -top], [-1, top], [-4, top]].map(([dx, dy]) => new Phaser.Math.Vector2(bx + dx, y - 2 + dy)), true);
      }
      const s = 2.2 + Math.sin(t * 3) * 1.2, hx = x - 7 + gx * 0.4, hy = y - 11; // glint
      g.fillStyle(0xffffff, 0.95).fillTriangle(hx - s * 2, hy, hx + s * 2, hy, hx, hy - 1).fillTriangle(hx, hy - s * 2, hx, hy + s * 2, hx + 1, hy);
    } else {
      const left = sim.forcedForm() === 'steam' ? 1 : Phaser.Math.Clamp(p.steamLeft / 1.2, 0.25, 1);
      this.mist.forEach((m, i) => {
        const a = t * (1.4 + i * 0.13) + i * 1.05, d = i === 0 ? 0 : 9;
        const lag = (i / 5) * 0.13; // outer puffs trail behind like a tail
        m.setPosition(x + Math.cos(a) * d - p.vx * lag, y + Math.sin(a) * d * 0.75 - p.vy * lag + Math.sin(t * 3 + i) * 1.5)
          .setScale((i === 0 ? 0.42 : 0.25) * pop).setAlpha((i === 0 ? 0.95 : 0.7) * left);
      });
      g.fillStyle(0xffffff, 0.55 * left).fillEllipse(x - 5 + gx, y - 7 + gy, 8, 4);
      if (!this.worn.eyes) eye = this.worn === SKINS.dew ? 0x5a2c3a : num(this.worn.line);
    }
    // faint reflection on the ground
    this.mirror.setVisible(solid && p.grounded);
    if (solid) this.mirror.setTexture(`${p.form}${n}`).setFlipY(true).setPosition(x, y + HALF - 9).setAlpha(p.form === 'ice' ? 0.3 : 0.22)
      .setScale(sx * (NIM / this.mirror.width), sy * 0.6 * (NIM / this.mirror.height));

    const blink = t % 4.2 < 0.12 || this.stretch.v < -0.2 ? 0.8 : p.vy > 250 && !p.grounded ? 5.8 : 4.6; // squints on impact, wide-eyed while falling
    const ex = x + this.look.x + (p.form === 'water' ? this.bend.v * 0.12 : 0), ey = eyeY + this.look.y;
    g.fillStyle(eye).fillEllipse(ex - 3.8, ey, 3, blink).fillEllipse(ex + 3.8, ey, 3, blink);
    this.drawPowers(x, y, t);
    this.drawScent(x, y, t);
  }

  /** Maddler, visible while he speaks. The broken ring behind him is the circle of water he stopped. */
  private drawMaddler(px: number, py: number, dt: number) {
    const { sim } = this.hooks, bossFight = !!sim.duel || (sim.boss.index >= 0 && !sim.isDone('boss'));
    const want = bossFight ? 1 : this.hooks.speaking() ? 0.9 : 0;
    this.maddler += (want - this.maddler) * Math.min(1, dt * 2.5);
    const k = this.maddler, g = this.eyes, ring = this.ring, t = this.time_, on = k > 0.02;
    this.robe.setVisible(on);
    this.aura.setVisible(on && this.veil > 0);
    this.eyeGlow.forEach((e) => e.setVisible(on));
    this.smoke.forEach((s) => s.img.setVisible(on));
    g.clear();
    ring.clear();
    if (!on) return;
    const top = Phaser.Math.Clamp(py - VIEW.h / 2, 0, sim.room.h - VIEW.h), fight = sim.duel && heart(sim.of('duel')[0]);
    // While he speaks he may be in a room wider than the picture, so he appears where the camera looks.
    const cam = this.cameras.main.worldView, x = (fight?.x ?? cam.centerX) + Math.sin(t * 0.5) * 22, y = (fight?.y ?? top + 185) + Math.sin(t * 0.8) * 7;
    this.robe.setPosition(x, y).setAlpha(k * 0.92).setScale(0.82 + Math.sin(t * 1.1) * 0.012, 0.82 + Math.sin(t * 0.9) * 0.015);
    this.aura.setPosition(x, y - 6).setAlpha(this.veil * (0.4 + Math.sin(t * 1.4) * 0.04)).setScale(7.5, 6.6); // a cold light behind him draws his outline
    // smoke boils out of the column, rises, spreads and is torn away by the breeze
    for (const s of this.smoke) {
      s.age += dt / s.life;
      if (s.age >= 1) { s.age %= 1; s.x = Math.random() * 2 - 1; s.y = Math.random(); s.spin = Math.random() - 0.5; }
      const q = s.age, start = s.y * 250 - 60, w = 46 + Math.max(0, start) * 0.42;
      s.img.setPosition(x + s.x * w * (1 + q * 0.35) + q * q * breeze(x, t) * 75 + Math.sin(t + s.spin * 9) * 6, y + start - q * 95)
        .setScale(0.65 + q * 1.15 + s.y * 0.35).setRotation(s.spin * (2 + q * 2.4)).setAlpha(Math.sin(q * Math.PI) * 0.75 * k);
    }

    // the ring tries to turn, catches, and slips back
    const strain = t * 0.5 + Math.sin(t * 0.5 * Math.PI) * 0.22, R = 128, cy = y - 8;
    for (const [w, a] of [[15, 0.07], [8, 0.14], [3, 0.75]]) {
      ring.lineStyle(w, 0xb9c6ff, a * k);
      for (let i = 0; i < 3; i++) {
        const from = strain + (i / 3) * Math.PI * 2 + 0.2;
        ring.beginPath().arc(x, cy, R, from, from + (Math.PI * 2) / 3 - 0.4).strokePath();
      }
    }
    (['water', 'ice', 'steam'] as Form[]).forEach((f, i) => {
      const a = strain + (i / 3) * Math.PI * 2, ox = x + Math.cos(a) * R, oy = cy + Math.sin(a) * R;
      ring.fillStyle(FORM_COLOR[f], 0.2 * k).fillCircle(ox, oy, 15).fillStyle(FORM_COLOR[f], k).fillCircle(ox, oy, 7.5).fillStyle(0xffffff, 0.85 * k).fillCircle(ox - 2.4, oy - 2.6, 2);
    });

    this.jolt = Math.max(0, this.jolt - dt * 1.4);
    // the louder he speaks, the wider and brighter his eyes
    const loud = this.hooks.loudness(), a = Math.atan2(py - y, px - x), blink = this.jolt > 0.35 ? 0.12 : t % 5.3 < 0.16 ? 0.08 : 1 + loud * 0.55;
    [-1, 1].forEach((s, i) => {
      const ex = x + s * 20 + Math.cos(a) * 3, ey = y - 2 + Math.sin(a) * 2.5;
      this.eyeGlow[i].setPosition(ex, ey).setAlpha(Math.min(1, k * (0.55 + loud * 0.45 + Math.sin(t * 7 + i) * 0.06) * blink)).setScale(1.05 + loud * 0.5);
      // narrow, slanted, glowing from within: no pupils, only a hotter core
      const eye = (len: number, high: number) => [[-1, 0.15], [-0.3, -0.75], [0.4, -0.95], [1, -0.55], [0.5, 0.5], [-0.3, 0.75]]
        .map(([u, v]) => new Phaser.Math.Vector2(ex + s * u * len, ey - u * 3.6 + v * high * blink));
      g.fillStyle(0xffb454, k).fillPoints(eye(14, 5.5), true).fillStyle(0xfff3cf, k).fillPoints(eye(9.5, 3), true);
    });
  }
}
