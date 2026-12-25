import { Sim, type Form, type Input } from '../src/core/sim';

/** Player state is bucketed coarsely, so the search stays small but may miss pixel-perfect tricks. */
const keyOf = (s: Sim, coarse = false) => {
  const cell = coarse ? 12 : 8, vx = coarse ? 120 : 80, vy = coarse ? 200 : 140;
  const p = s.player;
  let timers = '';
  for (const k in s.timers) timers += k + Math.round(s.timers[k] * 3);
  return `${s.room.id}|${Math.floor(p.x / cell)}|${Math.floor(p.y / cell)}|${Math.round(p.vx / vx)}|${Math.round(p.vy / vy)}|${p.form}|${p.energy}|` +
    `${p.form === 'steam' ? Math.round(p.steamLeft * 2) : ''}|${p.jumpHeld ? 1 : 0}${p.steamReady ? 1 : 0}|${p.stomping ? 1 : 0}|${timers}|${s.progress.done.size}|${s.progress.abilities.length}|${s.boss.index}${s.boss.cooldown > 0 ? 'c' : ''}`;
};

const ACTIONS: Input[] = [];
for (const x of [1, -1, 0]) for (const jump of [false, true]) ACTIONS.push({ x, jump, down: false });
ACTIONS.push({ x: 0, jump: false, down: true });
for (const form of ['water', 'ice', 'steam'] as Form[]) for (const x of [0, 1, -1]) ACTIONS.push({ x, jump: false, down: false, form });

export interface Solution { solved: boolean; exhausted: boolean; states: number; path: Input[] }
export const HOLD = 8;

/**
 * Exhaustive search over real inputs that expands rarely visited places first.
 * `goal` runs after every step; deaths and leaving `rooms` are dead ends.
 */
export function solve(sim: Sim, goal: (s: Sim) => boolean, opts: { rooms?: string[]; forms?: Form[]; seconds?: number; coarse?: boolean } = {}): Solution {
  const actions = ACTIONS.filter((a) => !a.form || !opts.forms || opts.forms.includes(a.form));
  const nodes = [{ snap: sim.snapshot(), parent: -1, action: -1 }];
  const seen = new Set([keyOf(sim, opts.coarse)]);
  const visits = new Map<string, number>();
  const queues: number[][] = [[0]]; // by how often the node's surroundings were visited before
  const next = () => queues.find((q) => q?.length)?.shift();
  const deadline = performance.now() + (opts.seconds ?? 25) * 1000;
  let exhausted = true;
  let count = 0;
  for (let i = next(); i !== undefined; i = next()) {
    if (count++ % 256 === 0 && performance.now() > deadline) { exhausted = false; break; }
    const { snap } = nodes[i];
    for (let a = 0; a < actions.length; a++) {
      const act = actions[a];
      if (act.form === snap.player.form) continue;
      sim.restore(snap);
      let dead = false, won = false;
      for (let f = 0; f < HOLD && !dead && !won; f++) {
        sim.step(f === 0 ? act : { ...act, form: undefined });
        dead = sim.events.some((e) => e.type === 'die' || (e.type === 'denied' && f === 0));
        won = !dead && goal(sim);
      }
      if (won) {
        const path = [act];
        for (let n = i; nodes[n].parent >= 0; n = nodes[n].parent) path.unshift(actions[nodes[n].action]);
        return { solved: true, exhausted: false, states: nodes.length, path };
      }
      if (dead || (opts.rooms && !opts.rooms.includes(sim.room.id))) continue;
      const k = keyOf(sim, opts.coarse);
      if (seen.has(k)) continue;
      seen.add(k);
      const p = sim.player;
      const area = `${sim.room.id}|${p.x >> 4}|${p.y >> 4}|${p.form}|${p.energy}|${sim.progress.done.size}|${Object.keys(sim.timers)}|${sim.boss.index}`;
      const rank = Math.min(visits.get(area) ?? 0, 40);
      visits.set(area, rank + 1);
      (queues[rank] ??= []).push(nodes.length);
      nodes.push({ snap: sim.snapshot(), parent: i, action: a });
    }
    (nodes[i] as { snap: unknown }).snap = undefined;
  }
  return { solved: false, exhausted, states: nodes.length, path: [] };
}
