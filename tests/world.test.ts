import { describe, expect, it } from 'vitest';
import { T } from '../src/core/room';
import { TILE } from '../src/core/tuning';
import { loadWorld } from '../src/rooms';

describe('world', () => {
  it('has matching openings on both sides of every room border', () => {
    const w = loadWorld(), wrong: string[] = [];
    const open = (wx: number, wy: number) => {
      const r = w.at(wx, wy);
      if (!r) return false;
      const t = r.tiles[Math.floor((wy - r.wy) / TILE) * r.cols + Math.floor((wx - r.wx) / TILE)];
      return t !== T.solid;
    };
    const same = (what: string, inside: boolean, outside: boolean) => { if (inside !== outside) wrong.push(`${what} is ${inside ? 'open' : 'closed'} on one side only`); };
    for (const r of w.rooms.values()) {
      for (let y = 16; y < r.h; y += TILE) {
        same(`${r.id} right ${y >> 5}`, open(r.wx + r.w - 1, r.wy + y), open(r.wx + r.w + 1, r.wy + y));
        same(`${r.id} left ${y >> 5}`, open(r.wx + 1, r.wy + y), open(r.wx - 1, r.wy + y));
      }
      for (let x = 16; x < r.w; x += TILE) {
        same(`${r.id} top ${x >> 5}`, open(r.wx + x, r.wy + 1), open(r.wx + x, r.wy - 1));
        // Below the clouds there is nothing. Whoever falls returns to the well.
        if (w.at(r.wx + x, r.wy + r.h + 1)) same(`${r.id} bottom ${x >> 5}`, open(r.wx + x, r.wy + r.h - 1), open(r.wx + x, r.wy + r.h + 1));
      }
    }
    expect(wrong).toEqual([]);
  });
});
