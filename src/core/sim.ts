import type { CardId, Stats } from '../data/cards';
import { Bodies, KINDS, makeBody, type Body } from './bodies';
import { gustOf, LIVES, newDuel, stepDuel, type Duel, type DuelEvent } from './duel';
import { gainCard, stats, type Progress } from './progress';
import { T, type Room, type RoomObject, type World } from './room';
import { HALF, STEP, TILE, TUNING } from './tuning';

export type Form = 'water' | 'ice' | 'steam';

export interface Input {
  x: number;
  jump: boolean;
  down: boolean;
  /** Set for a single step when the player asks for a form. */
  form?: Form;
}

export interface Player {
  x: number; y: number; vx: number; vy: number;
  form: Form; steamLeft: number;
  /** Seconds left of a jet, ram or hover; the pause after it; whether the next one is ready. */
  burst: number; rest: number; fresh: boolean;
  /** Card: survives one hit until the next well. */
  guard: boolean;
  /** Lever touched right now, so that one touch switches it once. */
  lever: number;
  /** Seconds until a lever can be used again. */
  leverRest: number;
  grounded: boolean; inPool: boolean; stomping: boolean; jumping: boolean;
  coyote: number; buffer: number; /** Steam needs contact with ground, a pool or heat before it can be used again. */
  steamReady: boolean;
  jumpHeld: boolean; downHeld: boolean; facing: number;
  /** Index of the body Nim holds on to, -1 = none, and how long down has been held since. */
  grip: number; gripped: number;
  /** Seconds of pushing against something that cannot move. */
  stuck: number;
  /** The last place in this room where Nim stood on firm ground, out of reach of everything. */
  safe?: { x: number; y: number };
}

export type SimEvent =
  | { type: 'form'; form: Form; forced: boolean }
  | { type: 'denied'; reason: 'zone' | 'space' | 'air' }
  | { type: 'jump' | 'land' | 'die' | 'well' | 'coin' | 'break' | 'stomp' | 'extinguish' | 'switch' | 'door' | 'splash' |
      'jet' | 'ram' | 'hover' | 'kick' | 'grab' | 'bump' | 'thud' | 'soak' | 'squeeze' | 'melt' | 'burn' | 'lever' | 'guard' | 'zap'; x: number; y: number; /** The switch or lever that was used. */ flag?: string }
  | { type: 'chest'; card?: CardId; coins?: number; slot?: boolean }
  | { type: 'ability'; ability: string }
  | { type: 'voice'; key: string }
  | { type: 'memory'; key: string }
  | { type: 'room'; from: string }
  | { type: 'riddle'; index: number }
  | { type: 'wrong' }
  | { type: 'chase' }
  | { type: 'stuck' }
  /** Something was switched on for good. */
  | { type: 'solved'; flag: string }
  /** Nim walked through an open door that stays open from now on. Nothing to see. */
  | { type: 'latched' }
  | { type: 'nimling'; x: number; y: number }
  | { type: 'opened'; id: number }
  | { type: 'duel'; what: DuelEvent }
  | { type: 'won' };

/** The ability on the button of each form. */
export const BURST = { water: 'jet', ice: 'ram', steam: 'hover' } as const;

const TOUCH = new Set(['fire', 'well', 'plate', 'wheel', 'lever', 'chest', 'ability', 'voice', 'orb', 'chase', 'memory', 'latch', 'nimling']);
interface Groups { of: Record<string, RoomObject[]>; touch: RoomObject[]; orbs: RoomObject[]; period: number }
const cache = new WeakMap<Room, Groups>();
function groupsOf(room: Room): Groups {
  let g = cache.get(room);
  if (!g) {
    const of: Groups['of'] = {};
    for (const o of room.objects) (of[o.type] ??= []).push(o);
    const orbs = [...(of.orb ?? [])].sort((a, b) => Number(a.props.index) - Number(b.props.index));
    const period = Math.max(0, ...[...(of.bolt ?? []), ...(of.drifter ?? [])].map((o) => Number(o.props.period)));
    cache.set(room, (g = { of, orbs, period, touch: room.objects.filter((o) => TOUCH.has(o.type)) }));
  }
  return g;
}
const NONE: RoomObject[] = [];
const TERMS = new Map<string, [name: string, on: boolean][]>();

const onPlate = (b: Body) => b.rest && b.kind !== 'lift' && b.kind !== 'sponge';

export interface Beam { x: number; y: number; dx: number; dy: number; length: number }

const approach = (v: number, to: number, d: number) => (v < to ? Math.min(to, v + d) : Math.max(to, v - d));

/**
 * The whole game logic, without any rendering. Deterministic: same inputs, same result.
 * The tests use this to prove that every room can be solved.
 */
export class Sim {
  room!: Room;
  player!: Player;
  /** Timed switches that are currently on: name -> seconds left. */
  timers: Record<string, number> = {};
  boss = { index: -1, cooldown: 0 };
  /** The fight at the end of the story, while it lasts. */
  duel?: Duel;
  events: SimEvent[] = [];
  bodies = new Bodies(this);
  /** Water height in px of every tide object of the room. */
  levels: number[] = [];
  beams: Beam[] = [];
  /** Seconds since Nim entered the room. Lightning and drifters follow it. */
  clock = 0;
  /** Maddler wants to say something, but waits until Nim stands or swims. */
  private waiting?: RoomObject;
  /** Height of the smoke that rises after Nim, once it has started. */
  chase?: number;
  private g!: Groups;
  /** Doors, and frozen lakes, which are doors with water behind them. */
  private doors: { obj: RoomObject; needs: string; tiles: number[] }[] = [];
  /** Tiles of closed doors. Replaced, never mutated. */
  private closed: ReadonlySet<number> = new Set();

  constructor(readonly world: World, public progress: Progress) {
    this.respawn();
  }

  // --- world state ---------------------------------------------------------

  /** Names with a colon ("sea:tide") belong to a whole chapter, all others to the current room. */
  key(suffix: string | number) { return typeof suffix === 'string' && suffix.includes(':') ? suffix : `${this.room.id}:${suffix}`; }
  isDone(suffix: string | number) { return this.progress.done.has(this.key(suffix)); }
  markDone(suffix: string | number) {
    this.progress.done = new Set(this.progress.done).add(this.key(suffix));
  }
  isOn(name: string) {
    if (this.isDone(name) || (this.timers[name] ?? 0) > 0) return true;
    if (name === 'calm') return !this.duel;
    if (name === 'chase') return this.chase !== undefined;
    return name.startsWith('ask') && this.boss.index === Number(name.slice(3));
  }
  /** Condition like "plate,!sea:tide": every name must be on, those with "!" off. */
  holds(terms: string) {
    let list = TERMS.get(terms);
    if (!list) TERMS.set(terms, (list = terms.split(',').map((n) => (n[0] === '!' ? [n.slice(1), false] : [n, true]))));
    return list.every(([n, on]) => this.isOn(n) === on);
  }
  active(o: RoomObject) { return o.props.when === undefined || this.holds(String(o.props.when)); }
  of(type: string) { return this.g.of[type] ?? NONE; }
  get period() { return this.g.period; }
  /** What Maddler wants to see in this room, in this order. */
  get riddles(): Form[] { return this.g.orbs.map((o) => o.props.form as Form); }

  private statsCache?: { equipped: unknown; bought: unknown; value: Stats };
  get stats(): Stats {
    const { equipped, bought } = this.progress, c = this.statsCache;
    if (c && c.equipped === equipped && c.bought === bought) return c.value;
    const value = stats(this.progress);
    this.statsCache = { equipped, bought, value };
    return value;
  }

  enter(room: Room) {
    this.room = room;
    if (!this.progress.seen.includes(room.id)) this.progress.seen = [...this.progress.seen, room.id];
    this.g = groupsOf(room);
    this.timers = {};
    this.clock = 0;
    this.chase = undefined;
    this.waiting = undefined;
    this.beams = [];
    this.boss = { index: -1, cooldown: 0 };
    this.duel = undefined;
    this.doors = [...this.of('door'), ...this.of('lake')].map((obj) => {
      const tiles: number[] = [];
      for (let y = obj.y; y < obj.y + obj.h; y += TILE)
        for (let x = obj.x; x < obj.x + obj.w; x += TILE)
          tiles.push(Math.floor(y / TILE) * room.cols + Math.floor(x / TILE));
      return { obj, tiles, needs: String(obj.props.needs ?? '') };
    });
    // Levers that lock a way behind Nim are off again when he comes in, or he could stand on the wrong side for good.
    const again = this.of('lever').filter((o) => o.props.again).map((o) => this.key(String(o.props.flag)));
    if (again.some((f) => this.progress.done.has(f))) this.progress.done = new Set([...this.progress.done].filter((f) => !again.includes(f)));
    this.closed = new Set();
    this.bodies.list = KINDS.flatMap((k) => this.of(k)).filter((o) => this.active(o)).map(makeBody);
    // Everything lies where Nim left it, and what lies on a plate has already been working.
    this.bodies.place(this.progress.things[room.id]);
    for (const o of this.of('plate')) {
      const time = o.props.hold ? TUNING.plateHold : Number(o.props.time ?? 0) * this.stats.clock;
      if (time > 0 && this.active(o) && this.bodies.hits(o, onPlate)) this.timers[o.name] = time;
    }
    this.updateDoors(true);
    this.levels = this.of('tide').map((o) => this.levelOf(o));
    this.bodies.settle();
  }

  /** Remembers where everything in this room lies. */
  keep() {
    if (!this.bodies.list.length) return;
    const { [this.room.id]: _, ...others } = this.progress.things, here = this.bodies.positions();
    this.progress.things = Object.keys(here).length ? { ...others, [this.room.id]: here } : others;
  }

  /** Back to the last well, and everything in this room back to its first place. */
  reset() {
    const { [this.room.id]: _, ...others } = this.progress.things;
    this.bodies.list = [];
    this.progress.things = others;
    if (this.progress.well) this.progress.checkpoint = this.progress.well;
    this.progress.well = undefined;
    this.die();
  }

  private levelOf(o: RoomObject) { return Number(this.holds(String(o.props.full)) ? o.props.high : o.props.low) * TILE; }

  respawn() {
    const { well } = this.progress;
    this.enter(this.world.get(this.progress.checkpoint.room));
    // Progress was saved behind a door that has shut since, perhaps because its crate lies elsewhere now: begin at the save point instead.
    if (well && this.shutIn(this.progress.checkpoint)) {
      this.progress.checkpoint = well;
      this.progress.well = undefined;
      this.enter(this.world.get(well.room));
    }
    const c = this.progress.checkpoint;
    this.player = {
      x: c.x, y: c.y, vx: 0, vy: 0, form: 'water', steamLeft: 0,
      burst: 0, rest: 0, fresh: true, guard: this.stats.guard > 0, lever: 0, leverRest: 0,
      grounded: true, inPool: false, stomping: false, jumping: false,
      coyote: 0, buffer: 0, steamReady: true, jumpHeld: true, downHeld: true, facing: 1, grip: -1, gripped: 0, stuck: 0,
    };
    this.bodies.yield();
  }

  /** Is there neither a save point nor a way out of the room on this side of the closed doors? */
  private shutIn(at: { x: number; y: number }) {
    const { cols, rows } = this.room, from = Math.floor(at.y / TILE) * cols + Math.floor(at.x / TILE), seen = new Set([from]);
    const wells = new Set(this.of('well').filter((o) => this.active(o)).map((o) => Math.floor((o.y + o.h - HALF) / TILE) * cols + Math.floor((o.x + o.w / 2) / TILE)));
    for (const i of seen) {
      const c = i % cols, r = Math.floor(i / cols);
      if (wells.has(i) || !c || !r || c === cols - 1 || r === rows - 1) return false;
      for (const j of [i - 1, i + 1, i - cols, i + cols]) if (this.room.tiles[j] !== T.solid && !this.closed.has(j)) seen.add(j);
    }
    return true;
  }

  private updateDoors(silent = false) {
    for (const d of this.doors) {
      const open = this.holds(d.needs);
      const wasClosed = this.closed.has(d.tiles[0]);
      if (open === !wasClosed && !silent) continue;
      // Never shuts on something. A lake that froze meanwhile sends a crate in it back to its first place instead (settle).
      if (!open && ((!silent && this.overlaps(d.obj)) || ((!silent || d.obj.type === 'door') && this.bodies.hits(d.obj)))) continue;
      const closed = new Set(this.closed);
      for (const t of d.tiles) open ? closed.delete(t) : closed.add(t);
      this.closed = closed;
      if (!silent && open) this.events.push({ type: 'opened', id: d.obj.id });
      if (!silent) this.events.push({ type: 'door', x: d.obj.x + d.obj.w / 2, y: d.obj.y + d.obj.h / 2 });
    }
  }

  isDoorClosed(o: RoomObject) {
    return this.closed.has(Math.floor(o.y / TILE) * this.room.cols + Math.floor(o.x / TILE));
  }

  isGateAt(tx: number, ty: number) { return this.closed.size > 0 && this.closed.has(ty * this.room.cols + tx); }

  tile(tx: number, ty: number): number {
    const r = this.room;
    if (tx < 0 || ty < 0 || tx >= r.cols || ty >= r.rows) return T.empty;
    return r.tiles[ty * r.cols + tx];
  }

  isBroken(tx: number, ty: number) { return this.isDone(`b${ty * this.room.cols + tx}`); }

  private solid(tx: number, ty: number): boolean {
    const t = this.tile(tx, ty);
    if (t === T.solid || (this.isGateAt(tx, ty) && tx >= 0 && tx < this.room.cols)) return true; // a door shuts whatever lies behind it, a grate too
    if (t === T.grate) return this.player.form === 'ice';
    if (t === T.vent) return this.player.form !== 'steam';
    return (t === T.brittle || t === T.cracked || t === T.rubble) && !this.isBroken(tx, ty);
  }

  private overlaps(o: { x: number; y: number; w: number; h: number }, inset = 0) {
    const p = this.player, r = HALF - inset;
    return p.x + r > o.x && p.x - r < o.x + o.w && p.y + r > o.y && p.y - r < o.y + o.h;
  }

  private inside(o: RoomObject) {
    const p = this.player;
    return p.x >= o.x && p.x < o.x + o.w && p.y >= o.y && p.y < o.y + o.h;
  }

  // --- water, wind and light --------------------------------------------------

  /** Is there water at this point? Fixed pools, tides and thawed lakes. */
  water(x: number, y: number) {
    if (this.tile(Math.floor(x / TILE), Math.floor(y / TILE)) === T.pool) return true;
    const tides = this.of('tide');
    for (let i = 0; i < tides.length; i++) {
      const o = tides[i];
      if (x >= o.x && x < o.x + o.w && y >= o.y + o.h - this.levels[i] && y < o.y + o.h) return true;
    }
    for (const o of this.of('lake')) if (x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h && !this.isDoorClosed(o)) return true;
    return false;
  }

  /** Height of the surface above a point in the water. */
  surface(x: number, y: number) {
    const tides = this.of('tide');
    for (let i = 0; i < tides.length; i++) {
      const o = tides[i], top = o.y + o.h - this.levels[i];
      if (x >= o.x && x < o.x + o.w && y >= top && y < o.y + o.h) return top;
    }
    for (const o of this.of('lake')) if (x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h) return o.y;
    const tx = Math.floor(x / TILE);
    let ty = Math.floor(y / TILE);
    while (this.tile(tx, ty - 1) === T.pool) ty--;
    return ty * TILE;
  }

  private push(type: string, x: number, y: number) {
    const sum = { x: 0, y: 0 };
    for (const o of this.of(type))
      if (x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h && this.active(o)) { sum.x += Number(o.props.x ?? 0); sum.y += Number(o.props.y ?? 0); }
    return sum;
  }
  wind(x: number, y: number) {
    const w = this.push('wind', x, y);
    if (this.duel) w.x += gustOf(this.duel);
    return w;
  }
  current(x: number, y: number) { return this.push('current', x, y); }

  private zoneAt(x: number, y: number) {
    return this.of('zone').find((o) => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h && this.active(o))?.props.kind as 'heat' | 'cold' | undefined;
  }
  private lit(x: number, y: number, r: number) {
    return this.beams.some((b) => {
      const along = (x - b.x) * b.dx + (y - b.y) * b.dy, off = Math.abs((x - b.x) * b.dy) + Math.abs((y - b.y) * b.dx);
      return along > -r && along < b.length + r && off < r;
    });
  }
  /** Melts ice: heat or light. */
  warm(x: number, y: number) { return this.zoneAt(x, y) === 'heat'; }

  /** Follows every ray of light through mirrors until something stops it. */
  private shine() {
    const suns = this.of('sun');
    if (!suns.length) return;
    this.beams = [];
    for (const sun of suns) {
      if (!this.active(sun)) continue;
      let x = sun.x + sun.w / 2, y = sun.y + sun.h / 2;
      let [dx, dy] = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] }[String(sun.props.dir)]!;
      let last: unknown;
      for (let n = 0; n < 16; n++) {
        // nearest wall
        let far = 0;
        const start = dx ? x : y, dir = dx || dy;
        for (let t = Math.floor((start + dir) / TILE); ; t += dir) {
          const tx = dx ? t : Math.floor(x / TILE), ty = dx ? Math.floor(y / TILE) : t;
          const v = tx < 0 || ty < 0 || tx >= this.room.cols || ty >= this.room.rows ? T.solid : this.tile(tx, ty);
          if (v === T.solid || v === T.veil || v === T.vent || ((v === T.brittle || v === T.cracked || v === T.rubble) && !this.isBroken(tx, ty)) || this.isGateAt(tx, ty)) {
            far = Math.abs((dir > 0 ? t * TILE : (t + 1) * TILE) - start);
            break;
          }
        }
        // nearest body or fixed mirror before it
        let hit: { turn?: string; x: number; y: number; body?: Body; ref: unknown } | undefined;
        const ahead = (cx: number, cy: number, half: number, ref: unknown) => {
          if (ref === last) return Infinity;
          const along = (cx - x) * dx + (cy - y) * dy, off = Math.abs((cx - x) * dy) + Math.abs((cy - y) * dx);
          return along > 0 && off < half ? along : Infinity;
        };
        for (const b of this.bodies.list) {
          if (b.kind !== 'lift' && b.kind !== 'sponge' && b.n > 0) continue;
          const mirror = b.kind === 'mirror', d = ahead(b.x, b.y, dx ? b.hh : b.hw, b) - (mirror ? 0 : dx ? b.hw : b.hh);
          if (d < far && d > -b.hw) { far = Math.max(0, d); hit = { x: b.x, y: b.y, body: b, ref: b, turn: mirror ? String(b.o.props.turn) : undefined }; }
        }
        for (const o of this.of('glass')) {
          const cx = o.x + o.w / 2, cy = o.y + o.h / 2, d = ahead(cx, cy, 16, o);
          if (d < far) {
            const flip = o.props.flip !== undefined && this.holds(String(o.props.flip));
            far = d;
            hit = { x: cx, y: cy, ref: o, turn: (o.props.turn === '/') !== flip ? '/' : '\\' };
          }
        }
        this.beams.push({ x, y, dx, dy, length: far });
        if (hit?.body?.kind === 'block') this.bodies.destroy(hit.body, 'melt');
        if (!hit?.turn) break;
        x += dx * far;
        y += dy * far;
        [dx, dy] = hit.turn === '/' ? [-dy, -dx] : [dy, dx];
        last = hit.ref;
      }
    }
    for (const o of this.of('lens'))
      if (this.lit(o.x + o.w / 2, o.y + o.h / 2, 13)) this.activate(o, !o.props.keep && !o.props.time);
  }

  /** Object the player can interact with right now (tablet or shop). */
  nearby(): RoomObject | undefined {
    return this.room.objects.find((o) => (o.type === 'tablet' || o.type === 'shop') && this.overlaps(o, -10));
  }

  // --- forms ---------------------------------------------------------------

  /** Heat and cold zones force a form, for free. */
  forcedForm(): Form | undefined {
    const kind = this.zoneAt(this.player.x, this.player.y);
    return kind && (kind === 'heat' ? 'steam' : 'ice');
  }

  private setForm(form: Form, forced: boolean) {
    const p = this.player;
    p.form = form;
    p.stomping = p.jumping = false;
    p.burst = 0;
    if (form === 'steam') {
      p.steamLeft = TUNING.steamTime * this.stats.steamTime;
      p.vy *= 0.3;
      p.grounded = p.steamReady = false;
      p.fresh = true;
    }
    this.events.push({ type: 'form', form, forced });
  }

  private requestForm(form: Form, forced: Form | undefined) {
    const p = this.player;
    if (form === p.form) return this.startBurst();
    if (this.tile(Math.floor(p.x / TILE), Math.floor(p.y / TILE)) === T.vent) return void this.events.push({ type: 'denied', reason: 'space' });
    if (forced || (form === 'ice' && this.lit(p.x, p.y, HALF))) return void this.events.push({ type: 'denied', reason: 'zone' });
    if (form === 'steam' && !p.steamReady) return void this.events.push({ type: 'denied', reason: 'air' });
    if (form === 'ice' && !this.fitsAsIce()) return void this.events.push({ type: 'denied', reason: 'space' });
    this.setForm(form, false);
  }

  private startBurst() {
    const p = this.player;
    if (!this.progress.abilities.includes(BURST[p.form])) return;
    if (p.form === 'steam' && p.burst > 0) return void (p.burst = 0); // a second press lets go early
    if (!p.fresh || p.rest > 0 || p.burst > 0 || p.stomping || (p.form === 'ice' && !p.grounded)) return;
    const c = p.form === 'water' ? TUNING.jet : TUNING.ram, s = this.stats;
    p.fresh = false;
    if (p.form === 'steam') p.burst = TUNING.hover.time * s.hover;
    else {
      p.burst = c.time * (p.form === 'water' ? s.jet : s.ram);
      p.rest = c.rest * s.rest + p.burst;
      p.vx = p.facing * c.speed;
      p.vy = 0;
    }
    this.events.push({ type: BURST[p.form], x: p.x, y: p.y });
  }

  private fitsAsIce() {
    const p = this.player;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
      if (this.tile(Math.floor((p.x + dx * (HALF - 0.5)) / TILE), Math.floor((p.y + dy * (HALF - 0.5)) / TILE)) === T.grate) return false;
    return true;
  }
  /** Pipes keep steam warm: it neither cools down nor turns back inside them. */
  private inVent() {
    const p = this.player;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
      if (this.tile(Math.floor((p.x + dx * (HALF - 0.5)) / TILE), Math.floor((p.y + dy * (HALF - 0.5)) / TILE)) === T.vent) return true;
    return false;
  }

  // --- being moved by bodies -------------------------------------------------

  /** Shifts Nim sideways, as far as the walls allow. */
  nudge(dx: number) {
    const p = this.player, dir = Math.sign(dx), tx = Math.floor((p.x + dx + dir * (HALF - 0.01)) / TILE);
    let x = p.x + dx;
    for (let ty = Math.floor((p.y - HALF + 0.01) / TILE); ty <= Math.floor((p.y + HALF - 0.01) / TILE); ty++)
      if (this.solid(tx, ty)) x = dir > 0 ? tx * TILE - HALF : (tx + 1) * TILE + HALF;
    if ((x - p.x) * dir > 0) p.x = x;
  }
  /** Lifts Nim by at most `d`. Returns how far it went. */
  liftUp(d: number) {
    const p = this.player, ty = Math.floor((p.y - HALF - d + 0.01) / TILE);
    let free = d;
    for (let tx = Math.floor((p.x - HALF + 0.01) / TILE); tx <= Math.floor((p.x + HALF - 0.01) / TILE); tx++)
      if (this.solid(tx, ty)) free = Math.min(free, p.y - HALF - (ty + 1) * TILE);
    for (const b of this.bodies.list)
      if (b.y < p.y && (b.kind === 'lift' || b.kind === 'sponge' || !b.n) && Math.abs(b.x - p.x) < b.hw + HALF - 0.05) free = Math.min(free, p.y - HALF - (b.y + b.hh));
    free = Math.max(0, free);
    p.y -= free;
    return free;
  }
  dropWith(d: number) {
    const p = this.player, ty = Math.floor((p.y + HALF + d - 0.01) / TILE);
    for (let tx = Math.floor((p.x - HALF + 0.01) / TILE); tx <= Math.floor((p.x + HALF - 0.01) / TILE); tx++) if (this.solid(tx, ty)) return;
    p.y += d;
  }

  // --- step ----------------------------------------------------------------

  step(input: Input) {
    const p = this.player;
    const forced = this.forcedForm();
    this.clock += STEP;
    if (p.form !== 'steam' && (p.grounded || p.inPool)) {
      p.steamReady = true;
      if (p.burst <= 0) p.fresh = true;
    }
    p.rest = Math.max(0, p.rest - STEP);
    this.updateTides();
    if (this.bodies.list.length) this.bodies.step();
    this.shine();
    const lit = this.beams.length > 0 && this.lit(p.x, p.y, HALF + 2);
    if (lit && p.form === 'ice') this.setForm('water', true);
    if (forced && forced !== p.form && (forced !== 'ice' || this.fitsAsIce())) this.setForm(forced, true);
    if (input.form) this.requestForm(input.form, forced);
    if (p.form === 'steam') {
      if (forced === 'steam' || lit) p.steamLeft = TUNING.steamTime * this.stats.steamTime;
      else if (p.burst <= 0 && !this.inVent() && (p.steamLeft -= STEP) <= 0) this.setForm('water', true);
    }

    this.applyForces(input);
    this.moveX();
    if (p.grip >= 0) this.bodies.drag();
    this.moveY();
    if (p.grounded && p.form !== 'steam' && !p.inPool && this.isSafe()) p.safe = { x: p.x, y: p.y };
    this.touchObjects();
    if (this.player !== p) return; // respawned

    for (const [name, left] of Object.entries(this.timers)) {
      if (left - STEP > 0) this.timers[name] = left - STEP;
      else delete this.timers[name];
    }
    if (this.bodies.list.length) for (const o of this.of('plate')) if (this.bodies.hits(o, onPlate)) this.activate(o);
    this.updateDoors();
    this.updateChase();
    this.updateBoss();
    this.updateDuel();
    if (this.player === p) this.leaveRoom();
  }

  private updateTides() {
    const tides = this.of('tide');
    for (let i = 0; i < tides.length; i++) {
      const to = this.levelOf(tides[i]);
      if (this.levels[i] === to) continue;
      const next = [...this.levels];
      next[i] = approach(next[i], to, TUNING.tide * STEP);
      this.levels = next;
    }
  }

  private applyForces(input: Input) {
    const p = this.player, s = this.stats, wind = this.wind(p.x, p.y);
    const jumpPressed = input.jump && !p.jumpHeld, downPressed = input.down && !p.downHeld;
    p.jumpHeld = input.jump;
    p.downHeld = input.down;
    p.buffer = jumpPressed ? TUNING.jumpBuffer : p.buffer - STEP;
    p.coyote = p.grounded ? TUNING.coyote : p.coyote - STEP;
    if (input.x && p.grip < 0) p.facing = Math.sign(input.x);
    if (!input.x) p.stuck = Math.min(p.stuck, 0);

    // Down beside a crate takes hold of it, down again or a jump lets go. In water, holding down longer dives.
    if (p.grip >= 0) {
      p.gripped = input.down && !input.x ? p.gripped + STEP : 0;
      if (downPressed || jumpPressed || (p.inPool && p.gripped > TUNING.pull.dive)) p.grip = -1;
    } else if (downPressed && this.bodies.list.length) {
      const b = this.bodies.graspable();
      if (b) {
        p.grip = this.bodies.list.indexOf(b);
        p.gripped = 0;
        this.events.push({ type: 'grab', x: (b.x + p.x) / 2, y: p.y });
      }
    }
    const held = this.bodies.list[p.grip];

    const wasInPool = p.inPool;
    p.inPool = this.water(p.x, p.y + HALF - 4);
    const flow = p.inPool ? this.current(p.x, p.y) : undefined;
    if (p.inPool) p.stomping = false; // water stops the slam
    if (p.inPool && !wasInPool && p.vy > 80) this.events.push({ type: 'splash', x: p.x, y: p.y });

    if (p.burst > 0) {
      p.burst -= STEP;
      p.vy = 0;
      if (p.form === 'steam') { p.vx = 0; return; }
      if (jumpPressed && p.form === 'ice') p.burst = 0; // jump off with the speed of the ram
      else return;
    }

    if (p.form === 'steam') {
      const c = TUNING.steam;
      p.vx = approach(p.vx, input.x * c.speed * s.steamSpeed + wind.x * c.wind, c.accel * STEP);
      p.vy = approach(p.vy, -c.rise + wind.y, 600 * STEP);
      return;
    }

    if (p.form === 'water') {
      const c = TUNING.water;
      p.vx = approach(p.vx, input.x * c.speed * (p.inPool ? s.swim : 1) + wind.x * c.wind + (flow?.x ?? 0), (p.grounded || flow ? c.accel : c.airAccel) * STEP);
    } else {
      const c = TUNING.ice;
      const target = input.x * c.speed * s.iceSpeed + wind.x * c.wind + (flow?.x ?? 0);
      // Faster than running, after a ram: keep the momentum instead of braking, also while the direction is held.
      const swept = input.x !== 0 && p.vx * input.x > Math.abs(target);
      const accel = (flow?.x ? 380 : !p.grounded ? (input.x && !swept ? c.airAccel : 0) : input.x && !swept ? c.accel : c.friction) * (swept ? 1 : s.grip);
      p.vx = approach(p.vx, target, accel * STEP);
    }

    if (held) {
      const most = held.kind === 'stone' ? TUNING.pull.stone : p.form === 'ice' ? TUNING.pull.ice : TUNING.pull.speed;
      p.vx = Math.max(-most, Math.min(most, p.vx));
    }

    const c = TUNING[p.form];
    const jumpSpeed = c.jump * Math.sqrt(p.form === 'water' ? s.waterJump : s.iceJump);
    const atSurface = p.inPool && !this.water(p.x, p.y - HALF - 4);

    // Beside something that floats Nim neither sinks nor drifts: he stays level with it, so that he can push it along.
    // Also while up is still held from swimming to it; only a fresh press jumps on top.
    const float = p.inPool && p.form === 'water' && (held || !input.down) && !p.jumping && p.buffer <= 0 ? held ?? this.bodies.afloat(p.x, p.y) : undefined;
    const buoy = float && (held || !input.jump || (float.x - p.x) * input.x > 0) ? float : undefined;
    if (buoy) p.vy = Math.max(-150, Math.min(150, (buoy.y + 4 - p.y) * 12));
    else if (p.inPool && p.form === 'water') p.vy = approach(p.vy, (input.jump ? -150 : input.down ? 170 : 35) * s.swim + flow!.y, 900 * STEP);
    else if (p.inPool) {
      const depth = Math.min(28, p.y + HALF - this.surface(p.x, p.y + HALF - 4));
      p.vy = (p.vy + c.gravity * (1 - depth / 14) * STEP) * 0.93;
    } else if (!p.stomping) {
      p.vy = Math.min(c.maxFall, p.vy + c.gravity * STEP);
      if (s.feather && p.form === 'water' && input.jump && p.vy > 110) p.vy = Math.max(110, p.vy - 2400 * STEP);
    }

    if (p.buffer > 0 && (p.coyote > 0 || atSurface) && !p.stomping) {
      p.vy = -jumpSpeed;
      p.buffer = p.coyote = 0;
      p.grounded = false;
      p.jumping = true;
      this.events.push({ type: 'jump', x: p.x, y: p.y + HALF });
    }
    if (p.jumping && !input.jump && p.vy < -180) p.vy = -180;
    if (p.vy >= 0) p.jumping = false;

    if (downPressed && p.form === 'ice' && !p.grounded && !p.inPool && !p.stomping && this.progress.abilities.includes('stomp')) {
      p.stomping = true;
      p.vx = 0;
      p.vy = TUNING.stompSpeed;
    }
  }

  private moveX() {
    const p = this.player;
    if (!p.vx) return;
    p.x += p.vx * STEP;
    const dir = Math.sign(p.vx);
    const tx = Math.floor((p.x + dir * (HALF - 0.01)) / TILE);
    const top = Math.floor((p.y - HALF + 0.01) / TILE), bottom = Math.floor((p.y + HALF - 0.01) / TILE);
    if (p.form === 'ice' && p.burst > 0)
      for (let ty = top; ty <= bottom; ty++)
        if (this.tile(tx, ty) === T.rubble && !this.isBroken(tx, ty)) this.crumble(tx, ty);
    for (let ty = top; ty <= bottom; ty++)
      if (this.solid(tx, ty)) {
        p.x = dir > 0 ? tx * TILE - HALF : (tx + 1) * TILE + HALF;
        p.vx = 0;
        if (p.form !== 'steam') p.burst = 0;
        break;
      }
    if (this.bodies.list.length) this.bodies.blockX(dir);
  }

  /** Breaks a loose wall and everything loose above and below it. */
  private crumble(tx: number, ty: number) {
    if (this.tile(tx, ty) !== T.rubble || this.isBroken(tx, ty)) return;
    this.markDone(`b${ty * this.room.cols + tx}`);
    this.events.push({ type: 'break', x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE });
    this.crumble(tx, ty - 1);
    this.crumble(tx, ty + 1);
  }

  private moveY() {
    const p = this.player, impact = p.vy, wasGrounded = p.grounded, before = p.y;
    p.grounded = false;
    p.y += p.vy * STEP;
    const dir = p.vy >= 0 ? 1 : -1;
    const ty = Math.floor((p.y + dir * (HALF - 0.01)) / TILE);
    const from = Math.floor((p.x - HALF + 0.01) / TILE), to = Math.floor((p.x + HALF - 0.01) / TILE);
    let hit = false, broke = false;
    for (let tx = from; tx <= to; tx++) {
      const t = this.tile(tx, ty);
      if (!this.solid(tx, ty)) {
        // clouds carry water that comes from above, everything else passes through
        if (t === T.cloud && p.form === 'water' && dir > 0 && before + HALF <= ty * TILE + 1) hit = true;
        continue;
      }
      const breaks = dir > 0 && p.form === 'ice' &&
        ((t === T.brittle && impact > TUNING.brittleImpact) || (t === T.cracked && p.stomping));
      if (breaks) {
        broke = true;
        this.markDone(`b${ty * this.room.cols + tx}`);
        this.events.push({ type: 'break', x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE });
      } else hit = true;
    }
    if (hit) p.y = dir > 0 ? ty * TILE - HALF : (ty + 1) * TILE + HALF;
    if (this.bodies.list.length && this.bodies.blockY(dir, before)) hit = true;
    if (!hit) {
      if (broke && !p.stomping) p.vy *= 0.5;
      return;
    }
    p.vy = 0;
    if (dir > 0) {
      p.grounded = p.form !== 'steam';
      if (p.stomping) this.events.push({ type: 'stomp', x: p.x, y: p.y + HALF });
      else if (!wasGrounded && impact > 160) this.events.push({ type: 'land', x: p.x, y: p.y + HALF });
      p.stomping = false;
    }
  }

  /** Something that hurts water and steam. The card "second skin" turns it into ice once. */
  private hurt(zap = false) {
    const p = this.player;
    if (zap) this.events.push({ type: 'zap', x: p.x, y: p.y });
    if (!p.guard || !this.fitsAsIce()) return this.die();
    p.guard = false;
    this.setForm('ice', true);
    this.events.push({ type: 'guard', x: p.x, y: p.y });
  }

  die(wrong = false) {
    const p = this.player, duel = this.duel;
    this.events.push({ type: 'die', x: p.x, y: p.y });
    const from = this.room.id, fight = this.boss.index;
    this.keep();
    this.respawn();
    // Maddler does not leave: the same question again, from the well in his room.
    if (this.room.id === from && fight >= 0 && fight < this.g.orbs.length) this.boss = { index: fight, cooldown: wrong ? 2.8 : 1 };
    if (this.room.id === from && duel) { this.progress.tries++; this.duel = this.challenge(duel.phase, 4); } // he waits, too: the same phase from its start
    if (this.room.id !== from) this.events.push({ type: 'room', from });
  }

  private touchObjects() {
    const p = this.player, at = { x: p.x, y: p.y };
    if (p.form === 'water') {
      const ty = Math.floor((p.y + HALF - 1) / TILE);
      for (const dx of [-6, 6])
        if (this.tile(Math.floor((p.x + dx) / TILE), ty) === T.thorn && p.y + HALF > ty * TILE + 14) { this.hurt(); break; }
      if (this.player !== p) return;
    }

    if (p.form !== 'ice') {
      for (const o of this.of('bolt')) if (this.active(o) && this.strikes(o) && this.overlaps(o, 5)) return this.hurt(true);
      for (const o of this.of('drifter')) {
        if (!this.active(o)) continue;
        const d = this.drift(o);
        if (Math.hypot(d.x - p.x, d.y - p.y) < 20) return this.hurt(true);
      }
    }
    if (this.chase !== undefined && p.y + HALF > this.chase) return this.die();

    const magnet = this.stats.magnet > 0 ? TUNING.magnetRadius : 0;
    for (const o of this.of('coin'))
      if (this.overlaps(o, -magnet) && !this.isDone(o.id)) {
        this.markDone(o.id);
        this.progress.coins += this.stats.luck > 0 && o.id % 4 === 0 ? 2 : 1;
        this.events.push({ type: 'coin', x: o.x + o.w / 2, y: o.y + o.h / 2 });
      }
    p.leverRest = Math.max(0, p.leverRest - STEP);
    if (this.waiting && (p.grounded || p.inPool)) {
      this.events.push({ type: 'voice', key: String(this.waiting.props.key) });
      this.waiting = undefined;
    }
    for (const o of this.g.touch) {
      if (!this.overlaps(o, o.type === 'fire' ? 4 : o.type === 'nimling' ? 12 : 0) || !this.active(o)) {
        if (o.type === 'lever' && p.lever === o.id && !p.leverRest && !this.overlaps(o, -TUNING.leverGap)) p.lever = 0;
        continue;
      }
      switch (o.type) {
        case 'fire':
          if (this.isDone(o.id)) break;
          if (p.form === 'steam') return this.die();
          if (p.form === 'ice') this.setForm('water', true);
          this.markDone(o.id);
          this.events.push({ type: 'extinguish', x: o.x + o.w / 2, y: o.y + o.h / 2 });
          break;
        case 'well': {
          if (this.duel) break;
          const c = this.progress.checkpoint, x = o.x + o.w / 2, y = o.y + o.h - HALF;
          if (c.room !== this.room.id || c.x !== x || c.y !== y)
            this.events.push({ type: 'well', x, y });
          p.guard = this.stats.guard > 0;
          this.progress.well = undefined;
          this.progress.checkpoint = { room: this.room.id, x, y };
          break;
        }
        case 'plate':
          if (p.form === 'ice' && p.grounded) this.activate(o);
          break;
        case 'lever':
          if (this.idle(o)) break;
          if (p.lever === o.id || (o.props.form !== undefined && o.props.form !== 'any' && o.props.form !== p.form)) break;
          p.lever = o.id;
          p.leverRest = TUNING.leverRest;
          this.toggle(String(o.props.flag));
          this.events.push({ type: 'lever', flag: String(o.props.flag), x: o.x + o.w / 2, y: o.y + o.h / 2 });
          break;
        case 'chase':
          if (this.chase !== undefined) break;
          this.chase = Number(o.props.from) * TILE;
          this.events.push({ type: 'chase' });
          break;
        case 'wheel':
          if (p.form === o.props.form || o.props.form === 'any') this.activate(o);
          break;
        case 'latch':
          this.latch(o);
          break;
        case 'nimling': // only when Nim is right beside it, so that he sees it first
          if (this.isDone(o.id)) break;
          this.markDone(o.id);
          this.events.push({ type: 'nimling', x: o.x + o.w / 2, y: o.y + o.h / 2 });
          break;
        case 'chest':
          if (this.isDone(o.id)) break;
          this.markDone(o.id);
          if (o.props.card) gainCard(this.progress, o.props.card as CardId);
          this.progress.coins += Number(o.props.coins ?? 0);
          if (o.props.slot) this.progress.slots++;
          this.events.push({ type: 'chest', slot: !!o.props.slot, card: o.props.card as CardId | undefined, coins: o.props.coins as number | undefined });
          break;
        case 'ability': {
          const ability = String(o.props.ability);
          if (this.progress.abilities.includes(ability)) break;
          this.progress.abilities = [...this.progress.abilities, ability];
          this.events.push({ type: 'ability', ability });
          break;
        }
        case 'voice':
          if (this.isDone(o.id)) break;
          this.markDone(o.id);
          this.waiting = o;
          break;
        case 'memory':
          if (this.isDone(String(o.props.flag))) break;
          this.markDone(String(o.props.flag));
          this.events.push({ type: 'memory', key: String(o.props.key) });
          break;
        case 'orb':
          if (Number(o.props.index) !== this.boss.index || this.boss.cooldown > 0) break;
          if (p.form !== o.props.form) {
            this.die(true);
            return void this.events.push({ type: 'wrong' });
          }
          this.boss = { index: this.boss.index + 1, cooldown: 1.2 };
          this.events.push({ type: 'switch', ...at });
          if (this.boss.index === this.g.orbs.length) {
            this.markDone('boss');
            this.events.push({ type: 'won' });
          }
          break;
      }
    }
  }

  /**
   * An unseen mark behind a door. Whoever comes through the open door leaves it open for good, together with all that held it open.
   * From behind a closed door nothing happens.
   */
  private latch(o: RoomObject) {
    const door = this.doors.find((d) => d.needs.split(',').includes(o.name));
    if (!door || this.closed.has(door.tiles[0])) return;
    const open = door.needs.split(',').filter((n) => n[0] !== '!' && !this.isDone(n) && this.of('latch').some((l) => l.name === n));
    if (!open.length) return;
    for (const n of open) this.markDone(n);
    this.checkIn();
    this.events.push({ type: 'latched' });
  }

  /** From now on Nim starts here. "Back to the well" still leads to the well. */
  private checkIn() {
    const p = this.progress, at = this.player.safe;
    if (at) { p.well ??= p.checkpoint; p.checkpoint = { room: this.room.id, ...at }; }
  }

  private activate(o: RoomObject, hold = !!o.props.hold) {
    const time = hold ? TUNING.plateHold : Number(o.props.time ?? 0);
    if (!this.isOn(o.name)) this.events.push({ type: 'switch', flag: o.name, x: o.x + o.w / 2, y: o.y + o.h / 2 });
    if (time > 0) this.timers[o.name] = time * (o.props.hold ? 1 : this.stats.clock);
    else if (!this.isDone(o.name)) {
      this.markDone(o.name);
      this.events.push({ type: 'solved', flag: o.name });
      this.checkIn();
    }
  }

  /** Switches something on or off for good, in this room or in a whole chapter. */
  toggle(flag: string) {
    const done = new Set(this.progress.done), k = this.key(flag);
    if (!done.delete(k)) done.add(k);
    this.progress.done = done;
  }

  /** A lever for something that Nim has not set free yet. It stays in the ground until then. */
  idle(o: RoomObject) {
    const flag = String(o.props.flag), uses = this.world.uses(flag, this.room);
    return uses.length > 0 && uses.every((u) => u.terms.some((t) => t !== flag && t.includes(':') && t[0] !== '!' && !this.progress.done.has(t)));
  }

  /** Does something lie on this plate? */
  weighted(o: RoomObject) { return this.bodies.hits(o, onPlate); }

  /** Firm rock below, nothing dangerous or moving nearby: a good place to begin again. */
  private isSafe() {
    const p = this.player, below = Math.floor((p.y + HALF + 2) / TILE);
    for (const dx of [-HALF, HALF]) {
      const tx = Math.floor((p.x + dx) / TILE);
      if (this.tile(tx, below) !== T.solid || this.isGateAt(tx, below) || this.tile(tx, below - 1) !== T.empty) return false;
    }
    if (this.chase !== undefined || this.duel || p.x < HALF || p.x > this.room.w - HALF) return false;
    for (const type of ['bolt', 'fire', 'zone', 'door', 'lake', 'wind']) for (const o of this.of(type)) if (this.overlaps(o, -20)) return false;
    for (const o of this.of('drifter')) {
      const dx = Number(o.props.dx ?? 0) * TILE, dy = Number(o.props.dy ?? 0) * TILE, x = o.x + o.w / 2, y = o.y + o.h / 2, r = 44;
      if (p.x > Math.min(x, x + dx) - r && p.x < Math.max(x, x + dx) + r && p.y > Math.min(y, y + dy) - r && p.y < Math.max(y, y + dy) + r) return false;
    }
    return true;
  }

  /** Lets a room go on without Nim, for a look at something that has changed. In his own room lightning and time stand still. */
  watch(own = false) {
    if (!own) this.clock += STEP;
    this.updateTides();
    if (this.bodies.list.length) this.bodies.step();
    this.shine();
    for (const o of this.of('plate')) if (o.props.hold && this.weighted(o)) this.timers[o.name] = TUNING.plateHold;
    this.updateDoors();
    this.events = [];
  }

  strikes(o: RoomObject) { return (this.clock + Number(o.props.offset ?? 0)) % Number(o.props.period) < Number(o.props.on ?? 0.6); }
  /** Where a drifter is now: it glides back and forth between its place and `dx`, `dy` tiles beside it. */
  drift(o: RoomObject) {
    const t = ((this.clock + Number(o.props.offset ?? 0)) / Number(o.props.period)) % 1, k = (1 - Math.cos(t * Math.PI * 2)) / 2;
    return { x: o.x + o.w / 2 + Number(o.props.dx ?? 0) * TILE * k, y: o.y + o.h / 2 + Number(o.props.dy ?? 0) * TILE * k };
  }

  private updateChase() {
    if (this.chase === undefined) return;
    const o = this.of('chase')[0], to = Number(o.props.to) * TILE;
    // It starts slowly and gets faster and faster towards the top.
    const from = Number(o.props.from) * TILE, k = (from - this.chase) / (from - to), speed = Number(o.props.speed);
    this.chase = Math.max(to, this.chase - (speed + (Number(o.props.faster ?? speed) - speed) * k * k) * STEP);
  }

  private challenge(phase: number, pause?: number) { return newDuel(phase, pause, this.progress.tries, LIVES + this.stats.heart); }

  private updateDuel() {
    const arena = this.of('duel')[0];
    if (!arena || this.isDone('question:end')) return;
    if (!this.duel) {
      if (!this.inside(arena)) return;
      this.duel = this.challenge(this.progress.phase);
      this.events.push({ type: 'duel', what: 'next' });
      const well = this.of('well')[0]!;
      this.progress.checkpoint = { room: this.room.id, x: well.x + well.w / 2, y: well.y + well.h - HALF };
      return;
    }
    this.duel = { ...this.duel };
    const duel = this.duel;
    const solid = (x: number, y: number) => this.tile(Math.floor(x / TILE), Math.floor(y / TILE)) === T.solid;
    for (const what of stepDuel(duel, this.player, { x: arena.x, y: arena.y, w: arena.w, h: arena.h, solid })) {
      this.events.push({ type: 'duel', what });
      if (what === 'phase') this.progress.phase = duel.phase;
      if (what === 'over') { this.markDone('question:end'); this.progress.phase = 0; this.duel = undefined; }
      if (what === 'lost') return this.die();
    }
  }

  private updateBoss() {
    if (this.boss.index < 0) {
      const arena = this.of('arena')[0];
      if (arena && !this.isDone('boss') && this.inside(arena)) {
        this.boss = { index: 0, cooldown: 0.6 };
        const well = this.of('well')[0];
        if (well) this.progress.checkpoint = { room: this.room.id, x: well.x + well.w / 2, y: well.y + well.h - HALF };
      }
    } else if (this.boss.cooldown > 0 && this.boss.index < this.g.orbs.length) {
      this.boss.cooldown -= STEP;
      if (this.boss.cooldown <= 0) this.events.push({ type: 'riddle', index: this.boss.index });
    }
  }

  private leaveRoom() {
    const p = this.player, r = this.room;
    if (p.x >= 0 && p.x < r.w && p.y >= 0 && p.y < r.h) return;
    const wx = r.wx + p.x, wy = r.wy + p.y, next = this.world.at(wx, wy);
    if (!next) return this.die();
    p.lever = 0;
    p.grip = -1;
    p.safe = undefined;
    this.keep();
    this.enter(next);
    p.x = wx - next.wx;
    p.y = wy - next.wy;
    this.bodies.yield();
    this.events.push({ type: 'room', from: r.id });
  }

  // --- snapshots (used by the solver in the tests) ---------------------------

  snapshot() {
    return {
      room: this.room, g: this.g, clock: this.clock, chase: this.chase, levels: this.levels, beams: this.beams,
      bodies: this.bodies.list.map((b) => ({ ...b })), player: { ...this.player }, timers: { ...this.timers }, boss: { ...this.boss }, duel: this.duel,
      closed: this.closed, doors: this.doors, progress: { ...this.progress },
    };
  }

  restore(s: ReturnType<Sim['snapshot']>) {
    this.room = s.room;
    this.g = s.g;
    this.clock = s.clock;
    this.chase = s.chase;
    this.levels = s.levels;
    this.beams = s.beams;
    this.bodies.list = s.bodies.map((b) => ({ ...b }));
    this.player = { ...s.player };
    this.timers = { ...s.timers };
    this.boss = { ...s.boss };
    this.duel = s.duel;
    this.closed = s.closed;
    this.doors = s.doors;
    this.progress = { ...s.progress };
    this.events = [];
  }
}
