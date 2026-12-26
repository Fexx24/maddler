import type { RoomObject } from './room';
import { T } from './room';
import type { Sim } from './sim';
import { HALF, STEP, TILE, TUNING } from './tuning';

/**
 * Things in a room that move and that Nim can stand on.
 * crate: wood, is pushed, floats, burns. stone: only a ram moves it, sinks. block: ice, glides until something stops it, melts.
 * mirror: a crate that turns light. sponge: grows when wet, shrinks under ice. lift: moves between two places.
 */
export type Kind = 'crate' | 'stone' | 'block' | 'mirror' | 'sponge' | 'lift';
export const KINDS: Kind[] = ['crate', 'stone', 'block', 'mirror', 'sponge', 'lift'];

export interface Body {
  o: RoomObject; kind: Kind;
  /** Centre and half size. */
  x: number; y: number; hw: number; hh: number;
  vx: number; vy: number;
  /** Stands on something or floats. */
  rest: boolean;
  /** Speed at which Nim pushed it in the last step. It keeps it when it goes over an edge. */
  pushed: number;
  /** lift: 0..1 along its way. sponge: 1 = wet. Others: seconds until a destroyed one returns, 0 = present. */
  n: number;
}

/** Half size of everything that can be pushed. Blocks and stones are a full tile high, so they can fill pits. */
export const SMALL = 14, TALL = 16;

export function makeBody(o: RoomObject): Body {
  const kind = o.type as Kind, fixed = kind === 'sponge' || kind === 'lift';
  const hw = fixed ? o.w / 2 : SMALL, hh = fixed ? o.h / 2 : kind === 'block' || kind === 'stone' ? TALL : SMALL;
  const b: Body = { o, kind, x: o.x + o.w / 2, y: o.y + o.h - hh, hw, hh, vx: 0, vy: 0, rest: true, pushed: 0, n: 0 };
  if (kind === 'sponge' && o.props.wet) { b.n = 1; setHeight(b, spongeHeight(b)); }
  return b;
}

const spongeHeight = (b: Body) => (b.n ? Number(b.o.props.tall ?? 3) : 1) * TILE;
const setHeight = (b: Body, h: number) => { const bottom = b.o.y + b.o.h; b.hh = h / 2; b.y = bottom - b.hh; };

export const present = (b: Body) => b.kind === 'sponge' || b.kind === 'lift' || b.n === 0;
const movable = (b: Body) => b.kind !== 'sponge' && b.kind !== 'lift';
/** Do two boxes share columns / rows? */
const cols = (a: { x: number }, aw: number, b: { x: number }, bw: number) => Math.abs(a.x - b.x) < aw + bw - 0.05;
const rows = (a: { y: number }, ah: number, b: { y: number }, bh: number) => Math.abs(a.y - b.y) < ah + bh - 1;

export class Bodies {
  list: Body[] = [];
  constructor(private sim: Sim) {}

  private solid(b: Body, tx: number, ty: number) {
    if (tx < 0 || tx >= this.sim.room.cols) return true; // nothing leaves its room
    const t = this.sim.tile(tx, ty);
    if (t === T.solid || t === T.grate || t === T.vent) return true;
    if (t === T.brittle || t === T.cracked || t === T.rubble) return !this.sim.isBroken(tx, ty);
    return !!b && this.sim.isGateAt(tx, ty);
  }

  // --- moving ----------------------------------------------------------------

  /** Moves a body sideways as far as possible and takes along what stands on it. Returns the distance. */
  shiftX(b: Body, dx: number): number {
    if (!dx) return 0;
    const dir = Math.sign(dx), p = this.sim.player;
    let x = b.x + dx;
    const tx = Math.floor((x + dir * (b.hw - 0.01)) / TILE);
    if (b.kind !== 'lift')
      for (let ty = Math.floor((b.y - b.hh + 0.01) / TILE); ty <= Math.floor((b.y + b.hh - 0.01) / TILE); ty++)
        if (this.solid(b, tx, ty)) { x = dir > 0 ? tx * TILE - b.hw : (tx + 1) * TILE + b.hw; break; }
    for (const c of this.list) {
      if (c === b || !present(c) || (c.x - b.x) * dir <= 0 || !rows(b, b.hh, c, c.hh)) continue;
      const limit = c.x - dir * (c.hw + b.hw);
      if ((x - limit) * dir <= 0) continue;
      if (b.kind === 'lift' && movable(c)) this.shiftX(c, x - limit);
      x = c.x - dir * (c.hw + b.hw);
    }
    if ((p.x - b.x) * dir > 0 && rows(b, b.hh, p, HALF)) {
      const limit = p.x - dir * (HALF + b.hw);
      if ((x - limit) * dir > 0) {
        if (b.kind === 'lift') this.sim.nudge(x - limit);
        x = p.x - dir * (HALF + b.hw);
      }
    }
    const moved = x - b.x;
    if (moved * dir <= 0) return 0;
    const riders = this.ridersOf(b), nim = this.carries(b);
    b.x = x;
    for (const r of riders) this.shiftX(r, moved);
    if (nim) this.sim.nudge(moved);
    return moved;
  }

  private ridersOf(b: Body) {
    return this.list.filter((c) => c !== b && movable(c) && present(c) && Math.abs(c.y + c.hh - (b.y - b.hh)) < 2 && cols(b, b.hw, c, c.hw));
  }
  private carries(b: Body) {
    const p = this.sim.player;
    return p.grounded && Math.abs(p.y + HALF - (b.y - b.hh)) < 2 && cols(b, b.hw, p, HALF);
  }

  /** Moves the top edge of a body up by at most `d` and lifts everything above it. Returns the distance. */
  private raise(b: Body, d: number, grow = false): number {
    const top = b.y - b.hh;
    let free = d;
    const ty = Math.floor((top - d + 0.01) / TILE);
    if (b.kind !== 'lift')
      for (let tx = Math.floor((b.x - b.hw + 0.01) / TILE); tx <= Math.floor((b.x + b.hw - 0.01) / TILE); tx++)
        if (this.solid(b, tx, ty)) free = Math.min(free, top - (ty + 1) * TILE);
    if (free <= 0) return 0;
    for (const c of this.list) {
      if (c === b || !present(c) || !cols(b, b.hw, c, c.hw) || c.y >= b.y) continue;
      const gap = top - (c.y + c.hh);
      if (gap >= free) continue;
      free = Math.max(0, movable(c) ? gap + this.raise(c, free - gap) : gap);
    }
    const p = this.sim.player;
    if (cols(b, b.hw, p, HALF) && p.y < b.y) {
      const gap = top - (p.y + HALF);
      if (gap < free) free = Math.max(0, gap + this.sim.liftUp(free - gap));
    }
    if (grow) setHeight(b, b.hh * 2 + free);
    else b.y -= free;
    return free;
  }

  /** Moves a body down by at most `d`. Whoever stands on it comes along. */
  private lower(b: Body, d: number): number {
    const bottom = b.y + b.hh, p = this.sim.player;
    let free = d;
    if (b.kind !== 'lift') {
      const ty = Math.floor((bottom + d - 0.01) / TILE);
      for (let tx = Math.floor((b.x - b.hw + 0.01) / TILE); tx <= Math.floor((b.x + b.hw - 0.01) / TILE); tx++) {
        const cloud = this.sim.tile(tx, ty) === T.cloud && (b.kind === 'crate' || b.kind === 'mirror') && bottom <= ty * TILE + 0.5;
        if (cloud || this.solid(b, tx, ty)) free = Math.min(free, ty * TILE - bottom);
      }
    }
    for (const c of this.list)
      if (c !== b && present(c) && c.y > b.y && cols(b, b.hw, c, c.hw)) free = Math.min(free, c.y - c.hh - bottom);
    if (p.y > b.y && cols(b, b.hw, p, HALF)) free = Math.min(free, p.y - HALF - bottom);
    free = Math.max(0, free);
    const nim = this.carries(b);
    b.y += free;
    if (nim) this.sim.dropWith(free);
    return free;
  }

  // --- every step ------------------------------------------------------------

  step() {
    for (const b of this.list) {
      if (b.kind === 'lift') this.stepLift(b);
      else if (b.kind === 'sponge') this.stepSponge(b);
      else if (b.n > 0) this.stepGone(b);
      else this.stepLoose(b);
    }
  }

  private stepLift(b: Body) {
    const { dx = 0, dy = 0, speed = 60, needs = '' } = b.o.props, X = Number(dx) * TILE, Y = Number(dy) * TILE;
    const to = this.sim.holds(String(needs)) ? 1 : 0;
    if (b.n === to) return;
    const length = Math.abs(X) + Math.abs(Y), k = Math.min(Math.abs(to - b.n), (Number(speed) * STEP) / length) * Math.sign(to - b.n);
    const mx = X * k, my = Y * k;
    const moved = mx ? this.shiftX(b, mx) / mx : (my < 0 ? this.raise(b, -my) : this.lower(b, my)) / Math.abs(my);
    b.n = Math.abs(to - (b.n + k * moved)) < 1e-6 ? to : b.n + k * moved;
    b.vx = mx ? (mx * moved) / STEP : 0;
    b.vy = mx ? 0 : (my * moved) / STEP;
  }

  private stepSponge(b: Body) {
    const p = this.sim.player;
    if (b.n && p.form === 'ice' && this.carries(b)) { b.n = 0; this.sim.events.push({ type: 'squeeze', x: b.x, y: b.y }); }
    else if (!b.n && this.sim.water(b.x, b.y - b.hh - 2)) this.soak(b);
    const want = spongeHeight(b), have = b.hh * 2, d = TUNING.sponge * STEP;
    if (have < want) this.raise(b, Math.min(d, want - have), true);
    else if (have > want) {
      const nim = this.carries(b), riders = this.ridersOf(b), by = Math.min(d, have - want);
      setHeight(b, have - by);
      for (const r of riders) this.lower(r, by);
      if (nim) this.sim.dropWith(by);
    }
  }

  soak(b: Body) {
    if (b.n) return;
    b.n = 1;
    this.sim.events.push({ type: 'soak', x: b.x, y: b.y });
  }

  private stepGone(b: Body) {
    b.n = Math.max(0, b.n - STEP);
    if (b.n > 0) return;
    const fresh = makeBody(b.o), p = this.sim.player;
    const blocked = (cols(fresh, SMALL, p, HALF) && rows(fresh, fresh.hh, p, HALF)) ||
      this.list.some((c) => c !== b && present(c) && cols(fresh, SMALL, c, c.hw) && rows(fresh, fresh.hh, c, c.hh)) ||
      (b.kind === 'block' && this.sim.warm(fresh.x, fresh.y));
    if (blocked) b.n = STEP * 2;
    else Object.assign(b, fresh);
  }

  destroy(b: Body, how: 'melt' | 'burn') {
    if (b.n) return;
    this.sim.events.push({ type: how, x: b.x, y: b.y });
    b.n = TUNING.meltTime;
  }

  private stepLoose(b: Body) {
    const s = this.sim, wet = s.water(b.x, b.y + b.hh - 4), c = TUNING.push, light = b.kind === 'crate' || b.kind === 'mirror';
    if (b.kind === 'block' && s.warm(b.x, b.y)) return this.destroy(b, 'melt');

    const wind = light ? s.wind(b.x, b.y) : undefined, flow = wet ? s.current(b.x, b.y) : undefined;
    if (wet && flow) {
      const to = b.kind === 'stone' ? 0 : flow.x;
      b.vx = approach(b.vx, to, 380 * STEP);
    } else if (b.kind === 'block') { if (!b.vx || Math.abs(b.vx) < 40) b.vx = 0; }
    else if (wind && Math.abs(wind.x) >= 150) b.vx = approach(b.vx, wind.x * 0.5, 600 * STEP);
    else b.vx = approach(b.vx, 0, (b.rest ? c.friction : 60) * STEP);

    if (wet && b.kind !== 'stone') {
      const depth = Math.min(28, b.y + b.hh - s.surface(b.x, b.y + b.hh - 4));
      b.vy = (b.vy + 1100 * (1 - depth / 10) * STEP) * 0.9 + (flow?.y ?? 0) * STEP;
    } else if (wind && wind.y < 0) b.vy = approach(b.vy, wind.y + 110, 700 * STEP);
    else b.vy = Math.min(wet ? 130 : 640, b.vy + 1100 * STEP);

    if (b.vx && b.rest && !wet && !light) this.dropIn(b);
    if (b.vx) {
      const want = b.vx * STEP;
      if (Math.abs(this.shiftX(b, want)) < Math.abs(want) - 0.01) {
        if (Math.abs(b.vx) > 120) s.events.push({ type: 'bump', x: b.x + Math.sign(b.vx) * b.hw, y: b.y });
        b.vx = 0;
      }
    }
    const want = b.vy * STEP;
    const got = want < 0 ? this.raise(b, -want) : this.lower(b, want);
    const stopped = got < Math.abs(want) - 0.001;
    if (stopped) {
      if (b.vy > 220) s.events.push({ type: 'thud', x: b.x, y: b.y + b.hh });
      b.vy = 0;
    }
    const held = b.rest;
    b.rest = (stopped && want >= 0) || wet;
    if (held && !b.rest && b.pushed) b.vx = b.pushed;
    b.pushed = 0;
    if (b.y > s.room.h + 40) this.destroy(b, 'melt'); // fell out of the world: comes back
  }

  /** Stones and blocks never race across a pit that is exactly as wide as they are. */
  private dropIn(b: Body) {
    const c = Math.floor((b.x + b.vx * STEP) / TILE), middle = (c + 0.5) * TILE, row = Math.floor((b.y + b.hh + 1) / TILE);
    if ((b.x - middle) * (b.x + b.vx * STEP - middle) > 0 || this.solid(b, c, row) || !this.solid(b, c - 1, row) || !this.solid(b, c + 1, row)) return;
    if (this.list.some((o) => o !== b && present(o) && o.y > b.y && Math.abs(o.x - middle) < b.hw + o.hw && o.y - o.hh < b.y + b.hh + 4)) return;
    b.x = middle;
    b.vx = 0;
  }

  // --- Nim against bodies ----------------------------------------------------

  /** After Nim moved sideways into something: push it or stop. */
  blockX(dir: number) {
    const s = this.sim, p = s.player;
    for (const b of this.list) {
      if (!present(b) || (b.x - p.x) * dir <= 0 || !rows(b, b.hh, p, HALF) || !cols(b, b.hw, p, HALF)) continue;
      const deep = p.x * dir + HALF - (b.x * dir - b.hw), c = TUNING.push, fast = p.burst > 0;
      if (b.kind === 'sponge') { if (fast && p.form === 'water') this.soak(b); }
      else if (b.kind === 'lift') { /* never pushed */ }
      else if (fast && p.form !== 'steam' && (b.kind !== 'stone' || p.form === 'ice')) {
        b.vx = dir * (p.form === 'ice' ? c.kickRam : c.kickJet) * (b.kind === 'stone' ? 0.8 : 1);
        if (b.kind === 'block') b.vx = dir * TUNING.slide * 1.3;
        s.events.push({ type: 'kick', x: b.x, y: b.y });
        p.burst = 0;
      } else if (b.kind === 'block') {
        if (p.form !== 'steam' && p.grounded && !b.vx && b.rest && this.freeBeside(b, dir)) { b.vx = dir * TUNING.slide; s.events.push({ type: 'kick', x: b.x, y: b.y }); }
      } else if (b.kind !== 'stone' && p.form !== 'steam' && (p.grounded || p.inPool) && b.rest) {
        const got = this.shiftX(b, dir * Math.min(deep, c[p.form] * STEP));
        p.x = b.x - dir * (b.hw + HALF);
        p.vx = b.pushed = got / STEP;
        continue;
      }
      p.x = b.x - dir * (b.hw + HALF);
      p.vx = 0;
    }
  }

  private freeBeside(b: Body, dir: number) {
    const x = b.x;
    const moved = this.shiftX(b, dir);
    b.x = x;
    return Math.abs(moved) > 0.5;
  }

  /** What floats right beside this point, close enough to be pushed. */
  afloat(x: number, y: number) {
    return this.list.find((b) => present(b) && movable(b) && b.kind !== 'stone' && Math.abs(b.x - x) < b.hw + HALF + 10 && Math.abs(b.x - x) > b.hw + HALF - 2 &&
      Math.abs(b.y - y) < b.hh + HALF && this.sim.water(b.x, b.y + b.hh - 4));
  }

  /** Nim's feet or head against a body. Returns the body he landed on. */
  blockY(dir: number, before: number): Body | undefined {
    const p = this.sim.player;
    let on: Body | undefined;
    for (const b of this.list) {
      if (!present(b) || !cols(b, b.hw, p, HALF)) continue;
      const top = b.y - b.hh, bottom = b.y + b.hh;
      if (dir > 0 && before + HALF <= top + 4 && p.y + HALF > top) { p.y = top - HALF; on = b; }
      else if (dir < 0 && before - HALF >= bottom - 4 && p.y - HALF < bottom) { p.y = bottom + HALF; p.vy = 0; }
    }
    return on;
  }

  hits(o: { x: number; y: number; w: number; h: number }, only?: (b: Body) => boolean) {
    return this.list.some((b) => present(b) && (!only || only(b)) && b.x + b.hw > o.x && b.x - b.hw < o.x + o.w && b.y + b.hh > o.y && b.y - b.hh < o.y + o.h);
  }
  at(x: number, y: number) { return this.list.find((b) => present(b) && Math.abs(b.x - x) < b.hw && Math.abs(b.y - y) < b.hh); }
}

const approach = (v: number, to: number, d: number) => (v < to ? Math.min(to, v + d) : Math.max(to, v - d));
