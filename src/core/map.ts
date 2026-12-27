import type { Chapter } from '../data/chapters';
import type { Progress } from './progress';
import { T, type Room, type World } from './room';
import { TILE } from './tuning';

/** Rock as far as the map is concerned. Hidden chambers are not given away. */
const CLOSED: number[] = [T.solid, T.veil], BREAKS: number[] = [T.brittle, T.cracked, T.rubble];
export const isRock = (r: Room, col: number, row: number) => col < 0 || row < 0 || col >= r.cols || row >= r.rows || CLOSED.includes(r.tiles[row * r.cols + col]);

/** Stones that still shut a way here. Once Nim has broken them the way is open, on the map too. */
export const hasStones = (r: Room, i: number, done: ReadonlySet<string>) => BREAKS.includes(r.tiles[i]) && !done.has(`${r.id}:b${i}`);

/** A way out of a room Nim knows into one he has not been to. In px of the world. */
export interface Way { x: number; y: number; dir: 'left' | 'right' | 'up' | 'down' }

/** What the map shows of a chapter: rooms Nim has been to, and where they lead on. */
export function chart(world: World, c: Chapter, { seen, done }: Pick<Progress, 'seen' | 'done'>) {
  const shut = (r: Room, col: number, row: number) => isRock(r, col, row) || hasStones(r, row * r.cols + col, done);
  const all = c.rooms.map((id) => world.get(id)), rooms = all.filter((r) => seen.includes(r.id)), ways: Way[] = [];
  for (const r of rooms) {
    const side = (dir: Way['dir'], n: number, cell: (i: number) => [col: number, row: number], out: [number, number]) => {
      let from = -1;
      for (let i = 0; i <= n; i++) {
        const [col, row] = cell(i), x = r.wx + (col + 0.5) * TILE, y = r.wy + (row + 0.5) * TILE;
        const next = i < n && !shut(r, col, row) ? all.find((o) => x + out[0] >= o.wx && x + out[0] < o.wx + o.w && y + out[1] >= o.wy && y + out[1] < o.wy + o.h) : undefined;
        const open = !!next && !rooms.includes(next) && !shut(next, Math.floor((x + out[0] - next.wx) / TILE), Math.floor((y + out[1] - next.wy) / TILE));
        if (open && from < 0) from = i;
        if (open || from < 0) continue;
        const [c0, r0] = cell(from), [c1, r1] = cell(i - 1);
        ways.push({ dir, x: r.wx + ((c0 + c1 + 1) / 2) * TILE + out[0] / 2, y: r.wy + ((r0 + r1 + 1) / 2) * TILE + out[1] / 2 });
        from = -1;
      }
    };
    side('left', r.rows, (i) => [0, i], [-TILE, 0]);
    side('right', r.rows, (i) => [r.cols - 1, i], [TILE, 0]);
    side('up', r.cols, (i) => [i, 0], [0, -TILE]);
    side('down', r.cols, (i) => [i, r.rows - 1], [0, TILE]);
  }
  const x = Math.min(...rooms.map((r) => r.wx)), y = Math.min(...rooms.map((r) => r.wy));
  return { rooms, ways, x, y, w: Math.max(...rooms.map((r) => r.wx + r.w)) - x, h: Math.max(...rooms.map((r) => r.wy + r.h)) - y };
}
