import { ANSWERS, attackOf, firesOf, floodOf, questionOf, signsOf, spotAt } from '../src/core/duel';
import type { Form, Sim } from '../src/core/sim';
import { TILE } from '../src/core/tuning';

/**
 * Goals as short text, for trying out rooms and for the recorded routes:
 * ">room" reach it, "+name" switch or flag is on, "-name" is off, "@x,y" stand or float near that cell, "^x,y" just pass it, "=x,y" pass it exactly,
 * "K0@x,y" body 0 lies there, "a:jet" ability, "Fs" Nim is steam, "D1.3" phase 1, attack 3 of the fight is won without a hit.
 * "&" joins goals that have to hold at the same time.
 * "/wi" at the end: only these forms may be chosen (water, ice, steam); "/" alone means no change at all.
 */
export interface Goal { text: string; forms?: Form[]; done: (s: Sim) => boolean; score?: (s: Sim) => number; dead?: (s: Sim) => boolean }

const near = (x: number, y: number, c: string, by = 0.9) => { const [a, b] = c.split(',').map(Number); return Math.abs(x / TILE - a - 0.5) < by && Math.abs(y / TILE - b - 0.5) < by; };

export function parseGoal(text: string): Goal {
  if (text.includes('&')) { // all of them at the same time; the first one leads the search
    const [all, only] = text.split('/'), parts = all.split('&').map((g) => parseGoal(only === undefined ? g : `${g}/${only}`));
    return { ...parts[0], text, done: (s) => parts.every((g) => g.done(s)) };
  }
  const [g, only] = text.split('/'), rest = g.slice(1), body = /^K(\d+)@([\d.,-]+)~?$/.exec(g);
  const forms = only === undefined ? undefined : (['water', 'ice', 'steam'] as Form[]).filter((f) => only.includes(f[0]));
  const goal = (done: Goal['done'], more: Partial<Goal> = {}): Goal => ({ text, forms, done, ...more });
  const at = (c: string) => c.split(',').map((v) => (Number(v) + 0.5) * TILE);
  if (body) {
    const [x, y] = at(body[2]), n = Number(body[1]);
    return goal((s) => { const b = s.bodies.list[n]; return !!b && near(b.x, b.y, body[2], 0.5) && ((b.rest && (b.kind !== 'block' || !b.vx)) || g.endsWith('~')); }, {
      score: (s) => { const b = s.bodies.list[n]; return b ? (Math.abs(b.x - x) * 6 + Math.abs(b.y - y) * 4 + Math.hypot(s.player.x - b.x, s.player.y - b.y)) / TILE : 0; },
    });
  }
  switch (g[0]) {
    case '>': return goal((s) => s.room.id === rest, {
      score: (s) => {
        const to = s.world.get(rest), x = s.room.wx + s.player.x, y = s.room.wy + s.player.y;
        return Math.hypot(Math.max(to.wx - x, 0, x - to.wx - to.w), Math.max(to.wy - y, 0, y - to.wy - to.h)) / TILE;
      },
    });
    case '+': return goal((s) => s.isOn(rest));
    case '-': return goal((s) => !s.isOn(rest));
    case 'F': return goal((s) => s.player.form[0] === rest);
    case 'a': return goal((s) => s.progress.abilities.includes(g.slice(2)));
    case 'D': {
      const [phase, step] = rest.split('.').map(Number);
      return goal((s) => s.isDone('question:end') || (!!s.duel && s.duel.lives === s.duel.full && (s.duel.phase > phase || (s.duel.phase === phase && s.duel.step > step))), {
        dead: (s) => !!s.duel && s.duel.lives < s.duel.full, score: (s) => fightScore(s),
      });
    }
    default: {
      const [x, y] = at(rest);
      return goal((s) => near(s.player.x, s.player.y, rest) && (g[0] === '^' || (g[0] === '=' && near(s.player.x, s.player.y, rest, 0.35)) || (g[0] === '@' && (s.player.grounded || s.player.inPool))), { score: (s) => Math.hypot(s.player.x - x, s.player.y - y) / TILE });
    }
  }
}

/** Towards the end of the attack: the right sign, the next fire, the next ghost, high ground. Stays below 400, the solver does not look further. */
function fightScore(s: Sim) {
  const d = s.duel, p = s.player;
  if (!d) return 0;
  const a = attackOf(d), arena = s.of('duel')[0], far = (o: { x: number; y: number }) => Math.hypot(o.x - p.x, o.y - p.y) / 32;
  const nearest = (list: { x: number; y: number }[]) => (list.length ? list.length * 30 + Math.min(...list.map(far)) : 0);
  const wait = Math.max(0, 14 - d.t) * 2;
  if (a.kind === 'ask') return wait + nearest(signsOf(d, arena).filter((q) => q.form === ANSWERS[questionOf(d)]));
  if (a.kind === 'answer') return wait + (a.rounds - d.round) * 90 + nearest(signsOf(d, arena));
  if (a.kind === 'heat') return wait + nearest(firesOf(d).map((i) => spotAt(arena, i)));
  if (a.kind === 'hunt') return wait + (a.waves.length - d.round) * 90 + d.ghosts.length * 30 + (d.ghosts.length ? Math.min(...d.ghosts.map((h) => far(h) + (h.form === p.form ? 0 : 6))) : 0);
  if (a.kind === 'flood') return wait * 6 + (floodOf(d) >= 0 ? p.y / 16 : 0);
  return wait * 6 + Math.abs(p.x - arena.x - arena.w / 2) / 64;
}
