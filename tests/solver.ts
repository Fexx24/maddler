import { BURST, type Sim, type Form, type Input } from '../src/core/sim';
import { STEP } from '../src/core/tuning';

const ids = new WeakMap<object, string>();
/** Sets of finished things are replaced, never changed, so each one needs to be written out only once. */
const doneId = (done: ReadonlySet<string>) => {
  let id = ids.get(done);
  if (id === undefined) ids.set(done, (id = [...done].filter((k) => !k.startsWith('quiet')).sort().join()));
  return id;
};

const thingsId = (t: object) => { let id = ids.get(t); if (id === undefined) ids.set(t, (id = JSON.stringify(t))); return id; };

/** Player state is bucketed coarsely, so the search stays small but may miss pixel-perfect tricks. */
export const keyOf = (s: Sim, coarse = false) => {
  const cell = coarse ? 12 : 8, vx = coarse ? 120 : 80, vy = coarse ? 200 : 140;
  const p = s.player;
  let more = '';
  for (const k in s.timers) more += k + Math.round(s.timers[k] * 3);
  for (const b of s.bodies.list) more += `,${Math.round(b.x / cell)}/${Math.round(b.y / cell)}/${Math.round(b.vx / 90)}/${Math.ceil(b.n * 3)}${b.goal ?? ''}`;
  for (const l of s.levels) more += `~${Math.round(l / 12)}`;
  if (s.period) more += `t${Math.floor((s.clock % s.period) / (STEP * HOLD * 2))}`;
  if (s.chase !== undefined) more += `c${s.chase >> 4}`;
  return `${s.room.id}|${Math.floor(p.x / cell)}|${Math.floor(p.y / cell)}|${Math.round(p.vx / vx)}|${Math.round(p.vy / vy)}|${p.form}|` +
    `${p.form === 'steam' ? Math.round(p.steamLeft * 2) : ''}|${p.jumpHeld ? 1 : 0}${p.steamReady ? 1 : 0}${p.fresh ? 1 : 0}${p.guard ? 1 : 0}${p.grip < 0 ? '' : `g${p.grip}`}|${p.stomping ? 1 : 0}${p.burst > 0 ? Math.ceil(p.burst * 4) : p.rest > 0 ? 'r' : ''}|` +
    `${more}|${doneId(s.progress.done)}|${thingsId(s.progress.things)}|${s.progress.abilities.length}|${s.boss.index}${s.boss.cooldown > 0 ? 'c' : ''}` +
    (s.duel ? `|${s.duel.phase}${s.duel.step}${s.duel.lives}${s.duel.out}${s.duel.round}${s.duel.shown}${s.duel.ghosts.map((h) => `g${h.form[0]}${h.x >> 5},${h.y >> 5}`)}${s.duel.embers.map((h) => `e${h.to}`)}${s.duel.icicles.map((h) => `i${h.x >> 4},${h.y >> 5}`)}${Math.floor(s.duel.t / (STEP * HOLD * 2))}${s.duel.shades.map((h) => `/${h.x >> 5},${h.y >> 5}`)}` : '');
};

export const ACTIONS: Input[] = [];
for (const x of [1, -1, 0]) for (const jump of [false, true]) ACTIONS.push({ x, jump, down: false });
ACTIONS.push({ x: 0, jump: false, down: true });
for (const form of ['water', 'ice', 'steam'] as Form[]) for (const x of [0, 1, -1]) ACTIONS.push({ x, jump: false, down: false, form });
for (const x of [1, -1]) ACTIONS.push({ x, jump: false, down: true });

export interface Solution { solved: boolean; exhausted: boolean; states: number; path: Input[] }
export const HOLD = 8;

export const encode = (path: Input[]) => path.map((a) => ACTIONS.indexOf(a).toString(36)).join('');
export const decode = (text: string) => [...text].map((c) => ACTIONS[parseInt(c, 36)]);

/** Plays recorded inputs until the goal is reached. False if they do not lead there or Nim is lost on the way. */
export function replay(sim: Sim, path: Input[], goal: (s: Sim) => boolean, each?: () => void): boolean {
  for (const a of path)
    for (let f = 0; f < HOLD; f++) {
      sim.events = [];
      sim.step(f ? { ...a, form: undefined } : a);
      each?.();
      if (sim.events.some((e) => e.type === 'die')) return false;
      if (goal(sim)) return true;
    }
  return goal(sim);
}

/**
 * Exhaustive search over real inputs that expands rarely visited places first.
 * With `score` it prefers states with a low score, which is much faster when something has to be pushed far.
 * With `diving` a death counts as reaching the goal.
 * `goal` runs after every step; deaths and leaving `rooms` are dead ends.
 */
export function solve(sim: Sim, goal: (s: Sim) => boolean, opts: { rooms?: string[]; forms?: Form[]; seconds?: number; coarse?: boolean; score?: (s: Sim) => number; dead?: (s: Sim) => boolean; diving?: boolean; grab?: boolean } = {}): Solution {
  const actions = ACTIONS.map((a, i) => ({ a, i })).filter(({ a }) => !a.form || !opts.forms || opts.forms.includes(a.form));
  const nodes = [{ snap: sim.snapshot(), parent: -1, action: -1 }];
  const seen = new Set([keyOf(sim, opts.coarse)]);
  const visits = new Map<string, number>();
  const queues: { list: number[]; at: number }[] = [{ list: [0], at: 0 }]; // by how often the node's surroundings were visited before
  const next = () => { const q = queues.find((k) => k && k.at < k.list.length); return q && q.list[q.at++]; };
  const deadline = performance.now() + (opts.seconds ?? 25) * 1000;
  let exhausted = true;
  let count = 0;
  for (let i = next(); i !== undefined; i = next()) {
    if (count++ % 256 === 0 && performance.now() > deadline) { exhausted = false; break; }
    const { snap } = nodes[i], me = snap.player;
    const burst = me.fresh && me.rest <= 0 && snap.progress.abilities.includes(BURST[me.form]);
    const wet = me.inPool && me.form === 'water';
    for (const { a: act, i: index } of actions) {
      if (act.form === me.form && !burst) continue;
      if (act.down && act.x && !wet) continue;
      sim.restore(snap);
      if (act.down && !wet && !opts.grab && sim.bodies.graspable()) continue; // pulling only makes things easier and the search much larger
      let dead = false, won = false;
      for (let f = 0; f < HOLD && !dead && !won; f++) {
        sim.step(f === 0 ? act : { ...act, form: undefined });
        dead = sim.events.some((e) => e.type === 'die' || (e.type === 'denied' && f === 0)) || !!opts.dead?.(sim);
        if (opts.diving && sim.events.some((e) => e.type === 'die')) return { solved: true, exhausted: false, states: nodes.length, path: [] };
        won = !dead && goal(sim);
      }
      if (won) {
        const path = [act];
        for (let n = i; nodes[n].parent >= 0; n = nodes[n].parent) path.unshift(ACTIONS[nodes[n].action]);
        return { solved: true, exhausted: false, states: nodes.length, path };
      }
      if (dead || (opts.rooms && !opts.rooms.includes(sim.room.id))) continue;
      const k = keyOf(sim, opts.coarse);
      if (seen.has(k)) continue;
      seen.add(k);
      const p = sim.player;
      let things = '';
      for (const b of sim.bodies.list) things += `,${b.x >> 5}/${b.y >> 5}`;
      const area = `${sim.room.id}|${p.x >> 4}|${p.y >> 4}|${p.form}|${things}|${doneId(sim.progress.done)}|${Object.keys(sim.timers)}|${sim.boss.index}`;
      const rank = Math.min(visits.get(area) ?? 0, 40);
      visits.set(area, rank + 1);
      const at = rank + (opts.score ? Math.min(400, Math.round(opts.score(sim))) : 0);
      (queues[at] ??= { list: [], at: 0 }).list.push(nodes.length);
      nodes.push({ snap: sim.snapshot(), parent: i, action: index });
    }
    (nodes[i] as { snap: unknown }).snap = undefined;
  }
  return { solved: false, exhausted, states: nodes.length, path: [] };
}
