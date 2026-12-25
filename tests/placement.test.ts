import { expect, it } from 'vitest';
import { T, type Room, type RoomObject } from '../src/core/room';
import { TILE } from '../src/core/tuning';
import { loadWorld } from '../src/rooms';

/** How wide each object is drawn, in px. Can be wider than its hitbox. */
const DRAWN: Record<string, number> = { well: 46, tablet: 28, shop: 64, chest: 28, plate: 34, door: 32, start: 24 };
const tile = (r: Room, x: number, y: number) => r.tiles[Math.floor(y / TILE) * r.cols + Math.floor(x / TILE)];
const rooms = [...loadWorld().rooms.values()];

it.each(rooms.map((r) => [r.id, r] as const))('%s: objects stand properly and do not overlap', (_id, r) => {
  const problems: string[] = [];
  const name = (o: RoomObject) => `${o.type} at column ${Math.floor(o.x / TILE)}`;
  const placed = r.objects.filter((o) => o.type in DRAWN);
  const span = (o: RoomObject) => {
    const c = o.x + o.w / 2, w = Math.max(DRAWN[o.type], o.type === 'plate' ? o.w : 0) / 2;
    return [c - w, c + w];
  };
  for (const o of placed) {
    if (o.type === 'door' && o.w > o.h) continue; // a hatch
    const c = o.x + o.w / 2, bottom = o.y + o.h;
    if (![T.solid, T.cracked, T.brittle].some((t) => t === tile(r, c, bottom + 1))) problems.push(`${name(o)} floats`);
    if (o.type === 'door' && tile(r, c, o.y - 1) !== T.solid) problems.push(`${name(o)} has no frame above`);
    for (const b of placed) {
      if (b.id <= o.id || o.y >= b.y + b.h || b.y >= bottom) continue;
      const [a0, a1] = span(o), [b0, b1] = span(b);
      if (o.type === 'plate' && b.type === 'plate') continue; // may form a row
      if (a0 < b1 + 4 && b0 < a1 + 4) problems.push(`${name(o)} overlaps ${name(b)}`);
    }
  }
  expect(problems).toEqual([]);
});
