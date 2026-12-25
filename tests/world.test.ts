import { describe, expect, it } from 'vitest';
import { T } from '../src/core/room';
import { TILE } from '../src/core/tuning';
import { loadWorld } from '../src/rooms';

describe('world', () => {
  it('has matching openings on both sides of every room border', () => {
    const w = loadWorld();
    const open = (wx: number, wy: number) => {
      const r = w.at(wx, wy);
      if (!r) return false;
      const t = r.tiles[Math.floor((wy - r.wy) / TILE) * r.cols + Math.floor((wx - r.wx) / TILE)];
      return t !== T.solid;
    };
    for (const r of w.rooms.values()) {
      for (let y = 16; y < r.h; y += TILE) {
        expect(open(r.wx + r.w - 1, r.wy + y), `${r.id} right ${y >> 5}`).toBe(open(r.wx + r.w + 1, r.wy + y));
        expect(open(r.wx + 1, r.wy + y), `${r.id} left ${y >> 5}`).toBe(open(r.wx - 1, r.wy + y));
      }
      for (let x = 16; x < r.w; x += TILE) {
        expect(open(r.wx + x, r.wy + 1), `${r.id} top ${x >> 5}`).toBe(open(r.wx + x, r.wy - 1));
        expect(open(r.wx + x, r.wy + r.h - 1), `${r.id} bottom ${x >> 5}`).toBe(open(r.wx + x, r.wy + r.h + 1));
      }
    }
  });
});
