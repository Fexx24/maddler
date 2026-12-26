import type { Room, RoomObject, World } from './room';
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
}
interface Box { x: number; y: number; w: number; h: number }

/**
 * Does Nim see this change anyway? Then the camera stays with him.
 * On a phone the picture is small and thumbs and hints lie at its edges, so what happens there does not count as seen.
 */
export function inView(s: Shot, room: string, view: Box, phone: boolean) {
  if (s.room !== room) return false;
  const mx = phone ? 64 : 16, my = phone ? 56 : 16, a = s.area;
  const w = Math.min(a.x + a.w, view.x + view.w - mx) - Math.max(a.x, view.x + mx), h = Math.min(a.y + a.h, view.y + view.h - my) - Math.max(a.y, view.y + my);
  return w >= Math.min(a.w, 96) && h >= Math.min(a.h, 48);
}

/** The part of an object that changes: of a tide the band between low and high water. */
function areaOf(o: RoomObject): Box {
  if (o.type !== 'tide') return { x: o.x, y: o.y, w: o.w, h: o.h };
  const low = Number(o.props.low) * TILE, high = Number(o.props.high) * TILE;
  return { x: o.x, y: o.y + o.h - Math.max(low, high), w: o.w, h: Math.abs(high - low) };
}

/** What matters most is shown first. */
const ORDER = ['door', 'lake', 'lift', 'lever', 'tide', 'sun', 'glass', 'zone', 'current', 'wind'];
const MOST = 4, MOST_HERE = 2;

/** What the camera shows of an object once `flag` is on. */
function focus(o: RoomObject, flag: string, terms: string[]) {
  const x = o.x + o.w / 2, y = o.y + o.h / 2;
  if (o.type === 'lake') return { x: o.x + (o.w * (terms.indexOf(flag) + 1)) / (terms.length + 1), y: o.y + 30 }; // its light
  if (o.type === 'tide') return { x, y: Math.min(y, o.y + o.h - ((Number(o.props.low) + Number(o.props.high)) / 2) * TILE) };
  return { x, y };
}

/**
 * Everything that depends on a switch, first in the room of the switch, then elsewhere, one place for each kind of thing.
 * Water that still waits for a lever stands for that lever, which has just come up.
 */
export function shots(world: World, sim: Sim, flag: string, lasting: boolean): Shot[] {
  const list: Shot[] = [], gates = new Set<string>(), key = sim.key(flag), on = sim.isOn(flag);
  const uses = world.uses(flag, sim.room).map((u) => ({ ...u, here: u.room === sim.room ? 0 : 1, at: ORDER.indexOf(u.o.type) }));
  uses.sort((a, b) => a.here - b.here || a.at - b.at);
  const seen = new Set<string>();
  for (const { room, o, terms, here } of uses) {
    const missing = terms.filter((t) => t !== flag && t !== `!${flag}` && !lit(sim, room, t));
    let kind = o.type, to: { x: number; y: number } = focus(o, flag, terms), area = areaOf(o);
    if (o.type === 'tide' && missing.length) {
      const lever = room.objects.find((q) => q.type === 'lever' && missing.includes(String(q.props.flag)));
      if (!lever) continue;
      kind = 'lever';
      to = { x: lever.x + lever.w / 2, y: lever.y + lever.h / 2 };
      area = areaOf(lever);
    }
    // Both sides of one and the same door need only one look.
    // A hatch and the wind behind it are one place, too.
    const gate = !flag.includes(':') ? '' : o.type === 'door' ? terms.join() : o.type === 'wind' ? `${room.id}|${terms}` : '';
    if (seen.has(room.id + kind) || (gate && gates.has(gate)) || list.length >= (here ? MOST : MOST_HERE)) continue;
    seen.add(room.id + kind);
    if (gate) gates.add(gate).add(`${room.id}|${terms}`);
    list.push({ room: room.id, ...to, area, key, on, whole: lasting && (kind === 'lever' || !missing.length), slow: ['lift', 'tide', 'wind', 'zone', 'current', 'glass'].includes(kind) });
  }
  return list;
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
