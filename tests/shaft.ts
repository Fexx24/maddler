import { newProgress } from '../src/core/progress';
import { Sim } from '../src/core/sim';
import { TILE } from '../src/core/tuning';
import { bareWorld } from './helpers';
/**
 * For tuning lightning in a shaft: node tools/play.mjs shaft room x,y targetRow on
 * Tries offsets for its bolts and prints those where rising never gets through, but standing still does, with time to react.
 */
export async function main([room, at, row, on, minX = '0']: string[]) {
  const [cx, cy] = at.split(',').map(Number), world = bareWorld(true);
  const bolts = world.get(room).objects.filter((o) => o.type === 'bolt' && o.w > 80 && o.x / TILE >= Number(minX));
  const period = Number(bolts[0].props.period), steps = Math.round(period * 60);
  for (const b of bolts) if (on) b.props.on = Number(on);
  const go = (t0: number, hold: number, release: number) => {
    const progress = newProgress({ room, x: (cx + 0.5) * TILE, y: (cy + 1) * TILE - 12 });
    progress.abilities = ['stomp', 'jet', 'ram', 'hover'];
    const s = new Sim(world, progress);
    s.clock = t0 / 60;
    for (let i = 0; i < 220; i++) {
      s.events = [];
      s.step({ x: 0, jump: false, down: false, form: i === 0 || i === hold || i === release ? 'steam' : undefined });
      if (s.events.some((e) => e.type === 'die')) return false;
      if (s.player.y < (Number(row) + 1) * TILE) return true;
      if (i > 2 && s.player.form === 'water') return false;
    }
    return false;
  };
  const grid = on ? [0, 1, 2, 3, 4, 5] : [0], out: string[] = [];
  for (const a of grid) for (const b of bolts.length > 2 ? grid : [0]) {
    if (on) [0, a, b].forEach((k, i) => { if (bolts[i]) bolts[i].props.offset = +(k * period / 6).toFixed(2); });
    let plain = 0, held = 0;
    for (let t = 0; t < steps; t += 9) {
      if (go(t, 999, 999)) { plain++; continue; }
      let run = 0, best = 0;
      for (let h = 6; h < 110; h += 8) { let any = false; for (let r = h + 12; r <= h + 72 && !any; r += 12) any = go(t, h, r) && go(t, h, r + 6); run = any ? run + 1 : 0; best = Math.max(best, run); }
      if (best >= 2) held++;
    }
    out.push(`${String(plain).padStart(3)} plain ${String(held).padStart(3)} held of ${Math.ceil(steps / 9)}: offsets ${bolts.map((o) => o.props.offset ?? 0)}`);
  }
  console.log(`${room} on ${on}\n${out.sort((a, b) => parseInt(a) - parseInt(b) || Number(/(\d+) held/.exec(b)![1]) - Number(/(\d+) held/.exec(a)![1])).slice(0, 5).join('\n')}`);
}
