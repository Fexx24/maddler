import { newProgress } from '../src/core/progress';
import { Sim, type Form } from '../src/core/sim';
import { TILE } from '../src/core/tuning';
import { bareWorld } from './helpers';
import { parseGoal } from './goals';
import { replay, solve } from './solver';

/**
 * For designing rooms: node tools/play.mjs try room x,y [settings] goal goal ...
 * Goals: see goals.ts. Also "?" to print bodies and light, "_60:1" to wait a second while holding right.
 * Settings: e=3 done=a,b abil=jet,ram forms=water,ice t=20 only (stop at the first goal that fails) card=spring without=crate
 */
export async function main(args: string[]) {
  const [room, at, ...rest] = args, [cx, cy] = at.split(',').map(Number);
  const set = Object.fromEntries(rest.filter((a) => a.includes('=')).map((a) => a.split('=')));
  const progress = newProgress({ room, x: (cx + 0.5) * TILE, y: (cy + 1) * TILE - 12 });
  progress.done = new Set((set.done ?? '').split(',').filter(Boolean));
  progress.abilities = ['stomp', ...(set.abil ?? '').split(',').filter(Boolean)];
  if (set.card) { progress.cards = set.card.split(','); progress.equipped = progress.cards; }
  const sim = new Sim(bareWorld(!!set.nowell, set.without?.split(',')), progress);
  if (set.e) sim.player.energy = Number(set.e);
  for (const whole of rest.filter((a) => !a.includes('='))) {
    const g = whole.split('/')[0];
    if (g === '?') {
      const c = (v: number) => (v / TILE).toFixed(1);
      console.log(`  nim ${sim.player.form} ${c(sim.player.x)},${c(sim.player.y)}`, sim.bodies.list.length ? 'bodies' : '', sim.bodies.list.map((b, i) => `K${i} ${b.kind} ${c(b.x)},${c(b.y)}${b.n ? ` n${b.n.toFixed(1)}` : ''}`).join('  '), '| beams', sim.beams.map((b) => `${c(b.x)},${c(b.y)} ${b.dx},${b.dy} ${c(b.length)}`).join('  '));
      continue;
    }
    if (g[0] === '_') { const [n, x = 0] = g.slice(1).split(':').map(Number); for (let i = 0; i < n; i++) sim.step({ x, jump: false, down: false }); continue; }
    const { done: goal, forms, score, dead } = parseGoal(whole);
    const from = sim.snapshot(), t0 = performance.now();
    const r = solve(sim, goal, { rooms: set.rooms ? set.rooms.split(',') : [sim.room.id], forms: forms ?? (set.forms?.split(',') as Form[]), coarse: !!set.coarse, score, dead, seconds: Number(set.t ?? 14) });
    sim.restore(from);
    let line = '', n = 0;
    if (r.solved) replay(sim, r.path, goal, () => {
      const p = sim.player;
      if (set.fine && n > r.path.length * 8 - Number(set.fine)) line += ` [${p.form[0]} x${p.x.toFixed(0)} y${p.y.toFixed(0)} v${p.vx.toFixed(0)},${p.vy.toFixed(0)}${p.grounded ? 'g' : ''}${p.inPool ? 'p' : ''}]`;
      if (n++ % 20 === 0) line += ` ${{ water: '', ice: 'e', steam: 'd' }[p.form]}${Math.floor(p.x / TILE)},${Math.floor(p.y / TILE)}`;
    });
    console.log(`${g}: ${r.solved ? `SOLVED ${((r.path.length * 8) / 60).toFixed(1)}s, forms ${r.path.map((p) => p.form?.[0]).filter(Boolean).join('') || '-'}, left ${sim.player.energy}` : r.exhausted ? 'IMPOSSIBLE' : 'gave up'} (${r.states} states, ${((performance.now() - t0) / 1000).toFixed(1)}s)`);
    if (r.solved && !set.quiet) console.log('  ' + line);
    if (!r.solved) break;
  }
}
