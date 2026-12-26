import { expect, it } from 'vitest';
import { newProgress } from '../src/core/progress';
import { T } from '../src/core/room';
import { Sim } from '../src/core/sim';
import { HALF, TILE } from '../src/core/tuning';
import { loadWorld } from '../src/rooms';
import { bareWorld } from './helpers';
import { solve } from './solver';

/** Where Nim stands before he looks for the Nimling of a room, and what must have happened before. */
const FROM: Record<string, { at: [col: number, row: number]; abilities?: string[]; done?: string[] }> = {
  quelle: { at: [19, 14] }, schmiede: { at: [26, 14] }, kaelte: { at: [3, 14] }, markt: { at: [13, 14], abilities: ['stomp'], done: ['markt:b464', 'markt:b465', 'markt:b494', 'markt:b495'] },
  strand: { at: [27, 11] }, hafen: { at: [23, 23] }, wrack: { at: [34, 17] }, garten: { at: [15, 20] },
  moraene: { at: [31, 11] }, see: { at: [2, 15], done: ['glacier:d1', 'glacier:d2', 'glacier:d3'] }, rutsche: { at: [2, 15], abilities: ['jet', 'ram'] }, tiefeis: { at: [42, 10] },
  rohre: { at: [18, 14], abilities: ['jet', 'ram'] }, nest: { at: [40, 13] }, insel: { at: [12, 29], abilities: ['jet', 'ram', 'hover'] }, amboss: { at: [2, 20], abilities: ['jet', 'ram', 'hover'] },
  tiefgang: { at: [41, 14], abilities: ['jet', 'ram', 'hover'] }, kreuzweg: { at: [31, 25] }, esse: { at: [9, 26], abilities: ['jet', 'ram', 'hover'] }, firn: { at: [40, 13] },
};
const rooms = [...loadWorld().rooms.values()].filter((r) => r.objects.some((o) => o.type === 'nimling'));

it('twenty Nimlings hide, one in each of these rooms', () => expect(rooms.map((r) => r.id).sort()).toEqual(Object.keys(FROM).sort()));

it.each(rooms.map((r) => [r.id, r] as const))('%s: its Nimling can be found, and Nim gets out again', (id, room) => {
  const { at, abilities = [], done = [] } = FROM[id], progress = newProgress({ room: id, x: (at[0] + 0.5) * TILE, y: (at[1] + 1) * TILE - HALF });
  progress.abilities = ['stomp', ...abilities];
  progress.done = new Set(done);
  const s = new Sim(bareWorld(true), progress), o = room.objects.find((q) => q.type === 'nimling')!, near = (q: Sim) => Math.hypot(q.player.x - o.x - 16, q.player.y - o.y - 16) / TILE;
  const there = solve(s, (q) => q.isDone(o.id), { rooms: [id], seconds: 20, score: near });
  expect(there.solved).toBe(true);
  const hidden = (q: Sim) => q.tile(Math.floor(q.player.x / TILE), Math.floor(q.player.y / TILE)) === T.veil;
  if (hidden(s)) expect(solve(s, (q) => q.room.id === id && !hidden(q) && (q.player.grounded || q.player.inPool), { rooms: [id], seconds: 20 }).solved).toBe(true);
}, 50_000);
