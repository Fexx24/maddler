import type { Room, RoomObject, World } from './room';
import type { Sim } from './sim';
import { TILE } from './tuning';

/** A place worth a short look, because something there has just changed for good. */
export interface Shot {
  room: string;
  /** Where to look. */
  x: number; y: number;
  /** The switch behind it, as it is saved: "room:name" or "chapter:name". */
  key: string;
  /** The door or lake it belongs to, if any. */
  door?: number;
}

const wants = (terms: unknown, flag: string) => typeof terms === 'string' && terms.split(',').includes(flag);

/** What the camera shows of an object once `flag` is on. */
function focus(o: RoomObject, flag: string) {
  const x = o.x + o.w / 2, y = o.y + o.h / 2;
  if (o.type === 'lake') { // the light that has just come on in it
    const all = String(o.props.needs).split(',');
    return { x: o.x + (o.w * (all.indexOf(flag) + 1)) / (all.length + 1), y: o.y + 30 };
  }
  if (o.type === 'tide') return { x, y: Math.min(y, o.y + o.h - ((Number(o.props.low) + Number(o.props.high)) / 2) * TILE) };
  return { x, y };
}

/** Lower is better. Undefined: nothing one could see. */
const rank = (o: RoomObject, flag: string) =>
  (o.type === 'door' || o.type === 'lake') && wants(o.props.needs, flag) ? 0 : o.type === 'lift' && wants(o.props.needs, flag) ? 0.5 : o.type === 'tide' && wants(o.props.full, flag) ? 1 : o.type === 'sun' && wants(o.props.when, flag) ? 2 : o.type === 'wind' && wants(o.props.when, flag) ? 3 : undefined;

const best = (room: Room, flag: string, nearby = false) =>
  room.objects.map((o) => ({ o, at: rank(o, flag) })).filter((q) => q.at !== undefined && (!nearby || q.at! < 1)).sort((a, b) => a.at! - b.at!)[0];

/** First the door or lift in the same room, then the most important change somewhere else. */
export function revealed(world: World, sim: Sim, flag: string): Shot[] {
  const here = best(sim.room, flag, true), key = sim.key(flag), shots: Shot[] = [];
  const shot = (room: Room, o: RoomObject): Shot => ({ room: room.id, ...focus(o, flag), key, door: o.type === 'door' || o.type === 'lake' ? o.id : undefined });
  if (here) shots.push(shot(sim.room, here.o));
  if (!flag.includes(':')) return shots;
  const others = [...world.rooms.values()].filter((r) => r !== sim.room).map((room) => ({ room, found: best(room, flag) })).filter((q) => q.found);
  others.sort((a, b) => a.found!.at! - b.found!.at!);
  // Both sides of one and the same door need only one look.
  const first = others.find((q) => !here || q.found!.at !== 0 || q.found!.o.props.needs !== here.o.props.needs);
  if (first) shots.push(shot(first.room, first.found!.o));
  return shots;
}

/** A door that opened because something was put on its plate. Doors that only open for a moment do not count. */
export function propped(sim: Sim, id: number): Shot | undefined {
  const o = sim.room.objects.find((q) => q.id === id);
  if (!o || typeof o.props.needs !== 'string') return undefined;
  const plate = sim.of('plate').find((p) => p.props.hold && wants(o.props.needs, p.name) && sim.weighted(p));
  return plate && { room: sim.room.id, x: o.x + o.w / 2, y: o.y + o.h / 2, key: sim.key(plate.name), door: o.id };
}
