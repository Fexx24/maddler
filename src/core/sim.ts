import type { CardId, Stats } from '../data/cards';
import { gainCard, maxSparks, stats, type Progress } from './progress';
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
  form: Form; energy: number; steamLeft: number;
  grounded: boolean; inPool: boolean; stomping: boolean; jumping: boolean;
  coyote: number; buffer: number; /** Steam needs contact with ground, a pool or heat before it can be used again. */
  steamReady: boolean;
  jumpHeld: boolean; downHeld: boolean; facing: number;
}

export type SimEvent =
  | { type: 'form'; form: Form; forced: boolean }
  | { type: 'denied'; reason: 'energy' | 'zone' | 'space' | 'air' }
  | { type: 'jump' | 'land' | 'die' | 'well' | 'coin' | 'break' | 'stomp' | 'extinguish' | 'switch' | 'door' | 'splash'; x: number; y: number }
  | { type: 'chest'; card?: CardId; coins?: number; spark?: boolean }
  | { type: 'ability'; ability: string }
  | { type: 'voice'; key: string }
  | { type: 'room'; from: string }
  | { type: 'riddle'; index: number }
  | { type: 'wrong' }
  | { type: 'won' };

/** The form that answers each of Maddler's riddles. Texts are in data/text.ts. */
export const RIDDLES: Form[] = ['water', 'ice', 'steam', 'ice'];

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
  events: SimEvent[] = [];
  private doors: { obj: RoomObject; needs: string[]; tiles: number[] }[] = [];
  /** Tiles of closed doors. Replaced, never mutated. */
  private closed: ReadonlySet<number> = new Set();

  constructor(readonly world: World, public progress: Progress) {
    this.respawn();
  }

  // --- world state ---------------------------------------------------------

  key(suffix: string | number) { return `${this.room.id}:${suffix}`; }
  isDone(suffix: string | number) { return this.progress.done.has(this.key(suffix)); }
  markDone(suffix: string | number) {
    this.progress.done = new Set(this.progress.done).add(this.key(suffix));
  }
  isOn(name: string) { return this.isDone(name) || (this.timers[name] ?? 0) > 0; }
  get maxEnergy() { return maxSparks(this.progress); }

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
    this.timers = {};
    this.boss = { index: -1, cooldown: 0 };
    this.doors = room.objects.filter((o) => o.type === 'door').map((obj) => {
      const tiles: number[] = [];
      for (let y = obj.y; y < obj.y + obj.h; y += TILE)
        for (let x = obj.x; x < obj.x + obj.w; x += TILE)
          tiles.push(Math.floor(y / TILE) * room.cols + Math.floor(x / TILE));
      return { obj, tiles, needs: String(obj.props.needs ?? '').split(',') };
    });
    this.closed = new Set();
    this.updateDoors(true);
  }

  respawn() {
    const c = this.progress.checkpoint;
    this.enter(this.world.get(c.room));
    this.player = {
      x: c.x, y: c.y, vx: 0, vy: 0, form: 'water', energy: this.maxEnergy, steamLeft: 0,
      grounded: true, inPool: false, stomping: false, jumping: false,
      coyote: 0, buffer: 0, steamReady: true, jumpHeld: true, downHeld: true, facing: 1,
    };
  }

  private updateDoors(silent = false) {
    for (const d of this.doors) {
      const open = d.needs.every((n) => this.isOn(n));
      const wasClosed = this.closed.has(d.tiles[0]);
      if (open === !wasClosed && !silent) continue;
      if (!open && !silent && this.overlaps(d.obj)) continue;
      const closed = new Set(this.closed);
      for (const t of d.tiles) open ? closed.delete(t) : closed.add(t);
      this.closed = closed;
      if (!silent) this.events.push({ type: 'door', x: d.obj.x + d.obj.w / 2, y: d.obj.y + d.obj.h / 2 });
    }
  }

  isDoorClosed(o: RoomObject) {
    return this.closed.has(Math.floor(o.y / TILE) * this.room.cols + Math.floor(o.x / TILE));
  }

  tile(tx: number, ty: number): number {
    const r = this.room;
    if (tx < 0 || ty < 0 || tx >= r.cols || ty >= r.rows) return T.empty;
    return r.tiles[ty * r.cols + tx];
  }

  isBroken(tx: number, ty: number) { return this.isDone(`b${ty * this.room.cols + tx}`); }

  private solid(tx: number, ty: number): boolean {
    const t = this.tile(tx, ty);
    if (t === T.solid) return true;
    if (t === T.grate) return this.player.form === 'ice';
    if (t === T.brittle || t === T.cracked) return !this.isBroken(tx, ty);
    return this.closed.size > 0 && tx >= 0 && tx < this.room.cols && this.closed.has(ty * this.room.cols + tx);
  }

  private overlaps(o: { x: number; y: number; w: number; h: number }, inset = 0) {
    const p = this.player, r = HALF - inset;
    return p.x + r > o.x && p.x - r < o.x + o.w && p.y + r > o.y && p.y - r < o.y + o.h;
  }

  private inside(o: RoomObject) {
    const p = this.player;
    return p.x >= o.x && p.x < o.x + o.w && p.y >= o.y && p.y < o.y + o.h;
  }

  /** Object the player can interact with right now (tablet or shop). */
  nearby(): RoomObject | undefined {
    return this.room.objects.find((o) => (o.type === 'tablet' || o.type === 'shop') && this.overlaps(o, -10));
  }

  // --- forms ---------------------------------------------------------------

  /** Heat and cold zones force a form, for free. */
  forcedForm(): Form | undefined {
    for (const o of this.room.objects)
      if (o.type === 'zone' && this.inside(o)) return o.props.kind === 'heat' ? 'steam' : 'ice';
    return undefined;
  }

  private setForm(form: Form, forced: boolean) {
    const p = this.player;
    p.form = form;
    p.stomping = p.jumping = false;
    if (form === 'steam') {
      p.steamLeft = TUNING.steamTime * this.stats.steamTime;
      p.vy *= 0.3;
      p.grounded = p.steamReady = false;
    }
    this.events.push({ type: 'form', form, forced });
  }

  private requestForm(form: Form, forced: Form | undefined) {
    const p = this.player;
    if (form === p.form) return;
    if (forced) return void this.events.push({ type: 'denied', reason: 'zone' });
    if (form === 'steam' && !p.steamReady) return void this.events.push({ type: 'denied', reason: 'air' });
    if (p.energy < 1) return void this.events.push({ type: 'denied', reason: 'energy' });
    if (form === 'ice' && !this.fitsAsIce()) return void this.events.push({ type: 'denied', reason: 'space' });
    p.energy--;
    this.setForm(form, false);
  }

  private fitsAsIce() {
    const p = this.player;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
      if (this.tile(Math.floor((p.x + dx * (HALF - 0.5)) / TILE), Math.floor((p.y + dy * (HALF - 0.5)) / TILE)) === T.grate) return false;
    return true;
  }

  // --- step ----------------------------------------------------------------

  step(input: Input) {
    const p = this.player;
    const forced = this.forcedForm();
    if (p.form !== 'steam' && (p.grounded || p.inPool)) p.steamReady = true;
    if (forced && forced !== p.form && (forced !== 'ice' || this.fitsAsIce())) this.setForm(forced, true);
    if (input.form) this.requestForm(input.form, forced);
    if (p.form === 'steam') {
      if (forced === 'steam') p.steamLeft = TUNING.steamTime * this.stats.steamTime;
      else if ((p.steamLeft -= STEP) <= 0) this.setForm('water', true);
    }

    this.applyForces(input);
    this.moveX();
    this.moveY();
    this.touchObjects();
    if (this.player !== p) return; // respawned

    for (const [name, left] of Object.entries(this.timers)) {
      if (left - STEP > 0) this.timers[name] = left - STEP;
      else delete this.timers[name];
    }
    this.updateDoors();
    this.updateBoss();
    if (this.player === p) this.leaveRoom();
  }

  private wind() {
    let x = 0, y = 0;
    for (const o of this.room.objects)
      if (o.type === 'wind' && this.inside(o)) { x += Number(o.props.x ?? 0); y += Number(o.props.y ?? 0); }
    return { x, y };
  }

  private applyForces(input: Input) {
    const p = this.player, s = this.stats, wind = this.wind();
    const jumpPressed = input.jump && !p.jumpHeld, downPressed = input.down && !p.downHeld;
    p.jumpHeld = input.jump;
    p.downHeld = input.down;
    p.buffer = jumpPressed ? TUNING.jumpBuffer : p.buffer - STEP;
    p.coyote = p.grounded ? TUNING.coyote : p.coyote - STEP;
    if (input.x) p.facing = Math.sign(input.x);

    const wasInPool = p.inPool;
    p.inPool = this.tile(Math.floor(p.x / TILE), Math.floor((p.y + HALF - 4) / TILE)) === T.pool;
    if (p.inPool && !wasInPool && p.vy > 80) this.events.push({ type: 'splash', x: p.x, y: p.y });

    if (p.form === 'steam') {
      const c = TUNING.steam;
      p.vx = approach(p.vx, input.x * c.speed + wind.x * c.wind, c.accel * STEP);
      p.vy = approach(p.vy, -c.rise + wind.y, 600 * STEP);
      return;
    }

    if (p.form === 'water') {
      const c = TUNING.water;
      p.vx = approach(p.vx, input.x * c.speed + wind.x * c.wind, (p.grounded ? c.accel : c.airAccel) * STEP);
    } else {
      const c = TUNING.ice;
      const target = input.x * c.speed * s.iceSpeed + wind.x * c.wind;
      const accel = !p.grounded ? (input.x ? c.airAccel : 0) : input.x ? c.accel : c.friction;
      p.vx = approach(p.vx, target, accel * STEP);
    }

    const c = TUNING[p.form];
    const jumpSpeed = p.form === 'water' ? c.jump * Math.sqrt(s.waterJump) : c.jump;
    const atSurface = p.inPool && this.tile(Math.floor(p.x / TILE), Math.floor((p.y - HALF - 4) / TILE)) !== T.pool;

    if (p.inPool && p.form === 'water') p.vy = approach(p.vy, input.jump ? -150 : input.down ? 170 : 35, 900 * STEP);
    else if (p.inPool) {
      let ty = Math.floor((p.y + HALF - 4) / TILE);
      while (this.tile(Math.floor(p.x / TILE), ty - 1) === T.pool) ty--;
      const depth = Math.min(28, p.y + HALF - ty * TILE);
      p.vy = (p.vy + c.gravity * (1 - depth / 14) * STEP) * 0.93;
    } else if (!p.stomping) p.vy = Math.min(c.maxFall, p.vy + c.gravity * STEP);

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
    for (let ty = top; ty <= bottom; ty++)
      if (this.solid(tx, ty)) {
        p.x = dir > 0 ? tx * TILE - HALF : (tx + 1) * TILE + HALF;
        p.vx = 0;
        return;
      }
  }

  private moveY() {
    const p = this.player, impact = p.vy, wasGrounded = p.grounded;
    p.grounded = false;
    p.y += p.vy * STEP;
    const dir = p.vy >= 0 ? 1 : -1;
    const ty = Math.floor((p.y + dir * (HALF - 0.01)) / TILE);
    const from = Math.floor((p.x - HALF + 0.01) / TILE), to = Math.floor((p.x + HALF - 0.01) / TILE);
    let hit = false, broke = false;
    for (let tx = from; tx <= to; tx++) {
      if (!this.solid(tx, ty)) continue;
      const t = this.tile(tx, ty);
      const breaks = dir > 0 && p.form === 'ice' &&
        ((t === T.brittle && impact > TUNING.brittleImpact) || (t === T.cracked && p.stomping));
      if (breaks) {
        broke = true;
        this.markDone(`b${ty * this.room.cols + tx}`);
        this.events.push({ type: 'break', x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE });
      } else hit = true;
    }
    if (!hit) {
      if (broke && !p.stomping) p.vy *= 0.5;
      return;
    }
    p.y = dir > 0 ? ty * TILE - HALF : (ty + 1) * TILE + HALF;
    p.vy = 0;
    if (dir > 0) {
      p.grounded = p.form !== 'steam';
      if (p.stomping) this.events.push({ type: 'stomp', x: p.x, y: p.y + HALF });
      else if (!wasGrounded && impact > 160) this.events.push({ type: 'land', x: p.x, y: p.y + HALF });
      p.stomping = false;
    }
  }

  die(wrong = false) {
    const p = this.player;
    this.events.push({ type: 'die', x: p.x, y: p.y });
    const from = this.room.id, fight = this.boss.index;
    this.respawn();
    // Maddler does not leave: the same question again, from the well in his room.
    if (this.room.id === from && fight >= 0 && fight < RIDDLES.length) this.boss = { index: fight, cooldown: wrong ? 2.8 : 1 };
    if (this.room.id !== from) this.events.push({ type: 'room', from });
  }

  private touchObjects() {
    const p = this.player, at = { x: p.x, y: p.y };
    if (p.form === 'water') {
      const ty = Math.floor((p.y + HALF - 1) / TILE);
      for (const dx of [-6, 6])
        if (this.tile(Math.floor((p.x + dx) / TILE), ty) === T.thorn && p.y + HALF > ty * TILE + 14) return this.die();
    }

    const magnet = this.stats.magnet > 0 ? TUNING.magnetRadius : 0;
    for (const o of this.room.objects) {
      if (o.type === 'coin') {
        if (this.overlaps(o, -magnet) && !this.isDone(o.id)) {
          this.markDone(o.id);
          this.progress.coins++;
          this.events.push({ type: 'coin', x: o.x + o.w / 2, y: o.y + o.h / 2 });
        }
        continue;
      }
      if (!this.overlaps(o, o.type === 'fire' ? 4 : 0)) continue;
      switch (o.type) {
        case 'fire':
          if (this.isDone(o.id)) break;
          if (p.form === 'steam') return this.die();
          if (p.form === 'ice') this.setForm('water', true);
          this.markDone(o.id);
          this.events.push({ type: 'extinguish', x: o.x + o.w / 2, y: o.y + o.h / 2 });
          break;
        case 'well': {
          const c = this.progress.checkpoint, x = o.x + o.w / 2, y = o.y + o.h - HALF;
          if (p.energy < this.maxEnergy || c.room !== this.room.id || c.x !== x || c.y !== y)
            this.events.push({ type: 'well', x, y });
          p.energy = this.maxEnergy;
          this.progress.checkpoint = { room: this.room.id, x, y };
          break;
        }
        case 'plate':
          if (p.form === 'ice' && p.grounded) this.activate(o);
          break;
        case 'wheel':
          if (p.form === o.props.form || o.props.form === 'any') this.activate(o);
          break;
        case 'chest':
          if (this.isDone(o.id)) break;
          this.markDone(o.id);
          if (o.props.card) gainCard(this.progress, o.props.card as CardId);
          this.progress.coins += Number(o.props.coins ?? 0);
          if (o.props.spark) {
            this.progress.sparks++;
            p.energy = this.maxEnergy;
          }
          this.events.push({ type: 'chest', spark: !!o.props.spark, card: o.props.card as CardId | undefined, coins: o.props.coins as number | undefined });
          break;
        case 'ability': {
          const ability = String(o.props.ability);
          if (this.progress.abilities.includes(ability)) break;
          this.progress.abilities = [...this.progress.abilities, ability];
          p.energy = this.maxEnergy;
          this.events.push({ type: 'ability', ability });
          break;
        }
        case 'voice':
          if (this.isDone(o.id)) break;
          this.markDone(o.id);
          this.events.push({ type: 'voice', key: String(o.props.key) });
          break;
        case 'orb':
          if (Number(o.props.index) !== this.boss.index || this.boss.cooldown > 0) break;
          if (p.form !== RIDDLES[this.boss.index]) {
            this.die(true);
            return void this.events.push({ type: 'wrong' });
          }
          p.energy = this.maxEnergy;
          this.boss = { index: this.boss.index + 1, cooldown: 1.2 };
          this.events.push({ type: 'switch', ...at });
          if (this.boss.index === RIDDLES.length) {
            this.markDone('boss');
            this.events.push({ type: 'won' });
          }
          break;
      }
    }
  }

  private activate(o: RoomObject) {
    const time = Number(o.props.time ?? 0);
    if (!this.isOn(o.name)) this.events.push({ type: 'switch', x: o.x + o.w / 2, y: o.y + o.h / 2 });
    if (time > 0) this.timers[o.name] = time;
    else if (!this.isDone(o.name)) this.markDone(o.name);
  }

  private updateBoss() {
    if (this.boss.index < 0) {
      const arena = this.room.objects.find((o) => o.type === 'arena');
      if (arena && !this.isDone('boss') && this.inside(arena)) {
        this.boss = { index: 0, cooldown: 0.6 };
        const well = this.room.objects.find((o) => o.type === 'well');
        if (well) this.progress.checkpoint = { room: this.room.id, x: well.x + well.w / 2, y: well.y + well.h - HALF };
      }
    } else if (this.boss.cooldown > 0 && this.boss.index < RIDDLES.length) {
      this.boss.cooldown -= STEP;
      if (this.boss.cooldown <= 0) this.events.push({ type: 'riddle', index: this.boss.index });
    }
  }

  private leaveRoom() {
    const p = this.player, r = this.room;
    if (p.x >= 0 && p.x < r.w && p.y >= 0 && p.y < r.h) return;
    const wx = r.wx + p.x, wy = r.wy + p.y, next = this.world.at(wx, wy);
    if (!next) return this.die();
    this.enter(next);
    p.x = wx - next.wx;
    p.y = wy - next.wy;
    this.events.push({ type: 'room', from: r.id });
  }

  // --- snapshots (used by the solver in the tests) ---------------------------

  snapshot() {
    return {
      room: this.room, player: { ...this.player }, timers: { ...this.timers }, boss: { ...this.boss },
      closed: this.closed, doors: this.doors, progress: { ...this.progress },
    };
  }

  restore(s: ReturnType<Sim['snapshot']>) {
    this.room = s.room;
    this.player = { ...s.player };
    this.timers = { ...s.timers };
    this.boss = { ...s.boss };
    this.closed = s.closed;
    this.doors = s.doors;
    this.progress = { ...s.progress };
    this.events = [];
  }
}
