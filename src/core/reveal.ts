import { T, type Room, type RoomObject, type World } from './room';
import type { Sim } from './sim';
import { TILE } from './tuning';

/** A place worth a short look, because something there has just changed. */
export interface Shot {
  room: string;
  /** Where to look. */
  x: number; y: number;
  /** The switch behind it, as it is saved: "room:name" or "chapter:name". */
  key: string;
  /** Whether that switch is on now. */
  on: boolean;
  /** Solved for good, and nothing is missing at this place any more. */
  whole: boolean;
  /** Something that needs a moment until one sees it: rising water, a lift, wind. */
  slow: boolean;
  /** Where the change can be seen, in the px of its room. */
  area: Box;
  /** The object it is about, unique in the whole world. */
  id: string;
  /** The switch itself, if it is in the room where Nim is. */
  from?: { x: number; y: number };
  /** What the caption says about it. */
  says: Says;
  /** Doors with several conditions: how many are met. */
  count?: [met: number, all: number];
}
export type Says = 'open' | 'shut' | 'part' | 'thaw' | 'thawed' | 'lift' | 'lever' | 'rise' | 'sink' | 'light' | 'dark' | 'mirror' | 'heat' | 'cool' | 'cold' | 'mild' | 'flow' | 'still' | 'wind' | 'calm';
export interface Box { x: number; y: number; w: number; h: number }

/** What happens this near to Nim (px) is never worth a move of the camera, not even at the edge of the picture. */
const BESIDE = 5 * TILE;

/**
 * Does Nim see this change anyway? Then the camera stays with him. A good part of it in the picture is enough.
 * On a phone the picture is small, so its outermost edge does not count as seen.
 */
export function inView(s: Shot, room: string, view: Box, phone: boolean, nim?: { x: number; y: number }) {
  if (s.room !== room) return false;
  const m = phone ? 16 : 4, a = s.area;
  if (nim && Math.hypot(Math.max(a.x - nim.x, 0, nim.x - a.x - a.w), Math.max(a.y - nim.y, 0, nim.y - a.y - a.h)) < BESIDE) return true;
  const w = Math.min(a.x + a.w, view.x + view.w - m) - Math.max(a.x, view.x + m), h = Math.min(a.y + a.h, view.y + view.h - m) - Math.max(a.y, view.y + m);
  return w >= Math.min(a.w * 0.6, 48) && h >= Math.min(a.h * 0.6, 32);
}

/** The part of an object that changes: of a tide the band between low and high water, of a lift its way, of the sun its first ray. */
function areaOf(o: RoomObject, room: Room): Box {
  const { x, y, w, h } = o;
  if (o.type === 'tide') {
    const low = Number(o.props.low) * TILE, high = Number(o.props.high) * TILE;
    return { x, y: y + h - Math.max(low, high), w, h: Math.abs(high - low) };
  }
  if (o.type === 'lift') return union({ x, y, w, h }, { x: x + Number(o.props.dx ?? 0) * TILE, y: y + Number(o.props.dy ?? 0) * TILE, w, h });
  if (o.type === 'sun') {
    const [dx, dy] = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] }[String(o.props.dir)] ?? [0, 0];
    let n = 0, c = Math.floor(x / TILE), r = Math.floor(y / TILE);
    while (n < 7 && (dx || dy)) { c += dx; r += dy; if (c < 0 || r < 0 || c >= room.cols || r >= room.rows || room.tiles[r * room.cols + c] === T.solid) break; n++; }
    return union({ x, y, w, h }, { x: x + dx * n * TILE, y: y + dy * n * TILE, w, h });
  }
  return { x, y, w, h };
}
function union(a: Box, b: Box): Box {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}

/** What has become of an object whose conditions are all met now (`active`), or not. */
function saying(o: RoomObject, active: boolean, met: boolean): Says {
  switch (o.type) {
    case 'door': return active ? 'open' : met ? 'part' : 'shut';
    case 'lake': return active ? 'thawed' : 'thaw';
    case 'lift': return 'lift';
    case 'tide': return active === Number(o.props.high) > Number(o.props.low) ? 'rise' : 'sink';
    case 'sun': return active ? 'light' : 'dark';
    case 'glass': return 'mirror';
    case 'zone': return o.props.kind === 'heat' ? (active ? 'heat' : 'cool') : active ? 'cold' : 'mild';
    case 'current': return active ? 'flow' : 'still';
    default: return active ? 'wind' : 'calm';
  }
}

/** What matters most is shown first. */
const ORDER = ['door', 'lake', 'lift', 'lever', 'tide', 'sun', 'glass', 'zone', 'current', 'wind'];
/** Places in one room, and other rooms. More would only confuse. */
const MOST = 3, MOST_ROOMS = 4;

/** What the camera shows of an object once `flag` is on. */
function focus(o: RoomObject, flag: string, terms: string[]) {
  const x = o.x + o.w / 2, y = o.y + o.h / 2;
  if (o.type === 'lake') return { x: o.x + (o.w * (terms.indexOf(flag) + 1)) / (terms.length + 1), y: o.y + 30 }; // its light
  if (o.type === 'tide') return { x, y: Math.min(y, o.y + o.h - ((Number(o.props.low) + Number(o.props.high)) / 2) * TILE) };
  return { x, y };
}

/**
 * Everything that depends on a switch, first in the room of the switch, then elsewhere.
 * Water that still waits for a lever stands for that lever, which has just come up.
 */
export function shots(world: World, sim: Sim, flag: string, lasting: boolean): Shot[] {
  const list: Shot[] = [], gates = new Set<string>(), key = sim.key(flag), on = sim.isOn(flag);
  const uses = world.uses(flag, sim.room).map((u) => {
    const missing = u.terms.filter((t) => t !== flag && t !== `!${flag}` && !lit(sim, u.room, t)), met = u.terms.includes(flag) === on;
    return { ...u, missing, met, active: met && !missing.length, here: u.room === sim.room ? 0 : 1, at: ORDER.indexOf(u.o.type) };
  });
  // What has really changed comes before what still waits for something else.
  uses.sort((a, b) => a.here - b.here || Number(b.active) - Number(a.active) || a.at - b.at);
  const p = sim.player, away = (o: RoomObject) => Math.hypot(o.x + o.w / 2 - p.x, o.y + o.h / 2 - p.y);
  const causes = sim.room.objects.filter((o) => ['wheel', 'plate', 'lens', 'lever'].includes(o.type) && String(o.props.flag ?? o.name) === flag);
  const cause = causes.length ? causes.reduce((a, b) => (away(b) < away(a) ? b : a)) : undefined;
  const from = cause && { x: cause.x + cause.w / 2, y: cause.y + cause.h / 2 };
  const seen = new Set<string>();
  for (const { room, o, terms, missing, met, active } of uses) {
    let kind = o.type, to: { x: number; y: number } = focus(o, flag, terms), area = areaOf(o, room), says = saying(o, active, met), id = `${room.id}:${o.id}`;
    if (o.type === 'tide' && missing.length) {
      const lever = room.objects.find((q) => q.type === 'lever' && missing.includes(String(q.props.flag)));
      if (!lever) continue;
      kind = says = 'lever';
      to = { x: lever.x + lever.w / 2, y: lever.y + lever.h / 2 };
      area = areaOf(lever, room);
      id = `${room.id}:${lever.id}`;
    }
    // Both sides of one and the same door need only one look.
    // A hatch and the wind behind it are one place, too.
    const gate = !flag.includes(':') ? '' : o.type === 'door' ? terms.join() : o.type === 'wind' ? `${room.id}|${terms}` : '';
    if (seen.has(id) || (gate && gates.has(gate)) || list.filter((q) => q.room === room.id).length >= MOST) continue;
    if (!list.some((q) => q.room === room.id) && new Set(list.map((q) => q.room)).size >= MOST_ROOMS + 1) continue;
    seen.add(id);
    if (gate) gates.add(gate).add(`${room.id}|${terms}`);
    const count: Shot['count'] = (o.type === 'door' || o.type === 'lake') && terms.length > 1 ? [terms.length - missing.length - (met ? 0 : 1), terms.length] : undefined;
    list.push({ room: room.id, ...to, area, key, on, id, from, says, count, whole: lasting && (kind === 'lever' || !missing.length), slow: ['lift', 'tide', 'wind', 'zone', 'current', 'glass'].includes(kind) });
  }
  return list;
}

/** One still picture: a room, and everything in it that is worth a look. The camera never wanders between places in one room. */
export interface Frame { room: string; shots: Shot[]; x: number; y: number; /** 1 = as in play, less = further away. */ zoom: number; slow: boolean }

const FURTHEST = 0.62, CLOSEST = 1.15, WITH_NIM = 0.8;

/**
 * Puts the places into pictures, one for each room. What lies too far apart for one picture is left out, the most important place stays.
 * In Nim's own room he is in the picture as well if he is near enough, so that cause and effect can be seen together.
 */
export function frames(world: World, list: Shot[], view: { w: number; h: number }, margin: number, nim: { room: string; x: number; y: number }): Frame[] {
  const out: Frame[] = [];
  for (const id of new Set(list.map((s) => s.room))) {
    const room = world.get(id), least = Math.max(FURTHEST, view.w / room.w, view.h / room.h);
    const fit = (b: Box) => Math.min(view.w / (b.w + margin * 2), view.h / (b.h + margin * 2));
    // Very large things, like a wind through the whole room: the part around their middle is enough.
    const most = { w: view.w / least - margin * 2, h: view.h / least - margin * 2 };
    const part = (s: Shot): Box => {
      const w = Math.min(s.area.w, most.w), h = Math.min(s.area.h, most.h), c = (v: number, from: number, len: number, size: number) => Math.min(from + len - size, Math.max(from, v - size / 2));
      const at = id === nim.room ? nim : s;
      return { x: c(at.x, s.area.x, s.area.w, w), y: c(at.y, s.area.y, s.area.h, h), w, h };
    };
    const [first, ...rest] = list.filter((s) => s.room === id), shown = [first];
    let box = part(first);
    for (const s of rest) {
      const all = union(box, part(s));
      if (fit(all) < least - 1e-9) continue;
      box = all;
      shown.push(s);
    }
    if (id === nim.room) { const all = union(box, { x: nim.x - 16, y: nim.y - 16, w: 32, h: 32 }); if (fit(all) >= Math.max(least, WITH_NIM)) box = all; }
    out.push({ room: id, shots: shown, x: box.x + box.w / 2, y: box.y + box.h / 2, zoom: Math.min(Math.max(CLOSEST, least), Math.max(least, fit(box))), slow: shown.some((s) => s.slow) });
  }
  return out.sort((a, b) => Number(b.room === nim.room) - Number(a.room === nim.room));
}

/** At most two short things are said about a picture. That a wind has turned is one of them, not two. */
export function captions(f: Frame): { says: Says; count?: [number, number] }[] {
  const has = (k: Says) => f.shots.some((s) => s.says === k), out: { says: Says; count?: [number, number] }[] = [];
  for (const { says, count } of f.shots) if (!out.some((q) => q.says === says) && !(says === 'calm' && has('wind')) && !(says === 'still' && has('flow'))) out.push({ says, count: says === 'part' || says === 'thaw' ? count : undefined });
  return out.slice(0, 2);
}

/** Is this condition met in that room? Only what is saved counts elsewhere. */
function lit(sim: Sim, room: Room, term: string) {
  const name = term.replace('!', ''), on = room === sim.room ? sim.isOn(name) : sim.progress.done.has(name.includes(':') ? name : `${room.id}:${name}`);
  return on !== (term[0] === '!');
}

/** The plate under something heavy that has just opened this door. Doors that only open for a moment do not count. */
export function propped(sim: Sim, id: number): string | undefined {
  const o = sim.room.objects.find((q) => q.id === id), needs = String(o?.props.needs ?? '').split(',');
  return sim.of('plate').find((p) => p.props.hold && needs.includes(p.name) && sim.weighted(p))?.name;
}
