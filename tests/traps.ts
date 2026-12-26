import { readFileSync } from 'node:fs';
import { deserialize, newProgress, serialize } from '../src/core/progress';
import { BURST, Sim } from '../src/core/sim';
import { HALF, TILE } from '../src/core/tuning';
import { parseGoal } from './goals';
import { T } from '../src/core/room';
import { bareWorld } from './helpers';
import { begin, recorded } from './route';
import { ACTIONS, decode, HOLD, keyOf, replay, solve } from './solver';

/**
 * Looks for places where Nim gets stuck in the middle of a real game: node tools/play.mjs traps <chapter> [part] [parts] [seconds per state]
 * It stops at every goal of the recorded way through the chapter, tries everything in that room from there (also the
 * wrong levers and badly placed crates), and asks of each state found: is there still a way to a save point or out of the room?
 * Then it asks the same of every place where Nim would wake up, after a mistake and after "back to the save point".
 */
type Snap = ReturnType<Sim['snapshot']>;
const RING = '>frost >nebel >markt >schmiede >kaelte a:stomp >schmiede >markt >tiefe +water +ice +steam >tor +boss'.split(' ');

function* stops(id: string): Generator<[string, Sim]> {
  if (id !== 'ring') {
    const sim = begin(id);
    yield ['start', sim];
    for (const [goal, path] of recorded(id)) { replay(sim, decode(path), parseGoal(goal).done); yield [goal, sim]; }
    return;
  }
  const world = bareWorld(), s = world.get('quelle').objects.find((o) => o.type === 'start')!, sim = new Sim(world, newProgress({ room: 'quelle', x: s.x + 16, y: s.y + 20 }));
  yield ['start', sim];
  for (const text of RING) {
    const from = sim.snapshot(), goal = parseGoal(text), r = solve(sim, goal.done, { rooms: [sim.room.id], seconds: 25 });
    sim.restore(from);
    if (!r.solved || !replay(sim, r.path, goal.done)) { console.log(`ring: no way to ${text}`); return; }
    yield [text, sim];
  }
}

/** Nim stands at a save point. The event only comes when it is a new one, so this looks at the place itself. */
const atWell = (s: Sim) => s.of('well').some((o) => s.player.x + HALF > o.x && s.player.x - HALF < o.x + o.w && s.player.y + HALF > o.y && s.player.y - HALF < o.y + o.h);
/** Steps to the nearest way out, around rock and closed doors. This only leads the search. */
const maps = new Map<string, Float64Array>();
const away = (s: Sim) => distance(s, true), leave = (s: Sim) => distance(s, false);
/** Every way out of a room for itself: the nearest one may be a shaft that only leads in. */
const exits = (s: Sim) => { const r = s.room, at = (c: number, q: number) => r.tiles[q * r.cols + c] !== T.solid; return [
  Array.from({ length: r.rows }, (_, q) => at(0, q)).some(Boolean) && ((c: number) => c === 0), Array.from({ length: r.rows }, (_, q) => at(r.cols - 1, q)).some(Boolean) && ((c: number) => c === r.cols - 1),
  Array.from({ length: r.cols }, (_, c) => at(c, 0)).some(Boolean) && ((_: number, q: number) => q === 0), Array.from({ length: r.cols }, (_, c) => at(c, r.rows - 1)).some(Boolean) && ((_: number, q: number) => q === r.rows - 1),
].filter((f) => !!f) as ((c: number, q: number) => boolean)[]; };
function distance(s: Sim, wells: boolean, only?: (c: number, r: number) => boolean) {
  const room = s.room, shut = s.of('door').filter((o) => s.isDoorClosed(o)).map((o) => o.id).join(), name = `${room.id}${shut}${wells}${only ?? ''}`;
  let map = maps.get(name);
  if (!map) {
    map = new Float64Array(room.cols * room.rows).fill(400);
    const list: number[] = [], free = (i: number) => room.tiles[i] !== T.solid && !s.isGateAt(i % room.cols, Math.floor(i / room.cols));
    if (wells) for (const o of s.of('well')) list.push(Math.floor((o.y + o.h - 12) / TILE) * room.cols + Math.floor((o.x + o.w / 2) / TILE));
    for (let i = 0; i < map.length; i++) { const c = i % room.cols, r = Math.floor(i / room.cols); if (free(i) && (!only || only(c, r)) && (!c || !r || c === room.cols - 1 || r === room.rows - 1)) list.push(i); }
    list.forEach((i) => (map![i] = 0));
    for (let n = 0; n < list.length; n++) {
      const i = list[n], c = i % room.cols;
      for (const j of [c ? i - 1 : -1, c < room.cols - 1 ? i + 1 : -1, i - room.cols, i + room.cols])
        if (j >= 0 && j < map.length && free(j) && map[j] > map[i] + 1) { map[j] = map[i] + 1; list.push(j); }
    }
    maps.set(name, map);
  }
  return map[Math.floor(s.player.y / TILE) * room.cols + Math.floor(s.player.x / TILE)] ?? 0;
}
const describe = (s: Sim) => `${s.room.id} ${s.player.form} ${(s.player.x / TILE - 0.5).toFixed(1)},${(s.player.y / TILE - 0.5).toFixed(1)} bodies ${s.bodies.list.map((b) => `${(b.x / TILE - 0.5).toFixed(1)}/${(b.y / TILE - 0.5).toFixed(1)}`).join(' ')} on ${[...s.progress.done].filter((k) => k.startsWith(s.room.id) || k.includes(':')).filter((k) => !/:(b?\d+|seen\d+)~?$|~$/.test(k)).map((k) => k.replace(`${s.room.id}:`, '')).slice(-9).join(' ')}`;
const saved = (s: Sim) => `${s.progress.checkpoint.room}${Math.round(s.progress.checkpoint.x)},${Math.round(s.progress.checkpoint.y)}`;

/** A state as one line of text, to look at it more closely later: node tools/play.mjs traps again <file> [seconds] [part] [parts] */
const pack = (s: Sim) => { const q = s.snapshot(); return JSON.stringify({ progress: JSON.parse(serialize(s.progress)), player: q.player, timers: q.timers, levels: q.levels, clock: q.clock, room: q.room.id, bodies: q.bodies.map(({ o, ...b }) => ({ ...b, id: o.id })) }); };
export function unpack(text: string) {
  const q = JSON.parse(text), progress = deserialize(JSON.stringify(q.progress))!, world = bareWorld();
  const sim = new Sim(world, progress);
  sim.enter(world.get(q.room));
  const now = sim.snapshot();
  sim.restore({ ...now, player: q.player, timers: q.timers, levels: q.levels, clock: q.clock, bodies: now.bodies.map((b) => ({ ...b, ...q.bodies.find((c: { id: number }) => c.id === b.o.id) })) });
  return sim;
}
function again(file: string, seconds: number, part: number, parts: number) {
  const lines = readFileSync(file, 'utf8').split('\n'), seen = new Set<string>();
  lines.forEach((l, i) => {
    if (!l.startsWith('  = ') || seen.has(l)) return;
    seen.add(l);
    if (seen.size % parts !== part) return;
    const sim = unpack(l.slice(4)), from = sim.room.id, start = sim.snapshot(), wake = lines[i - 1].startsWith('WAKES'), at = saved(sim);
    let answer = '';
    const ways = wake ? exits(sim).map((e) => (q: Sim) => distance(q, false, e)) : [away, away];
    for (const grab of [false, true]) for (const score of ways) {
      if (answer === 'ok') break;
      sim.restore(start); sim.events = [];
      const r = solve(sim, (s) => s.room.id !== from || (wake ? saved(s) !== at : atWell(s)), { rooms: [from], seconds, diving: !wake, grab, coarse: true, score });
      answer = r.solved ? 'ok' : r.exhausted ? 'IMPOSSIBLE' : 'time';
    }
    console.log(`${answer}  ${lines[i - 1].slice(0, 260)}`);
  });
}

/** Everything within reach. `out`: Nim touched a save point, left the room or was hurt. */
function explore(sim: Sim, seconds: number) {
  const room = sim.room, nodes: { snap?: Snap; to: number[]; out: boolean; open: boolean }[] = [{ snap: sim.snapshot(), to: [], out: false, open: true }];
  const ids = new Map([[keyOf(sim, true), 0]]), visits = new Map<string, number>(), queues: { list: number[]; at: number }[] = [{ list: [0], at: 0 }];
  const wakes = new Map<string, Snap>(), end = performance.now() + seconds * 1000;
  for (let n = 0; ; n++) {
    const q = queues.find((k) => k && k.at < k.list.length);
    if (!q || (n % 64 === 0 && performance.now() > end)) break;
    const i = q.list[q.at++], node = nodes[i], snap = node.snap!, me = snap.player;
    node.open = false;
    const burst = me.fresh && me.rest <= 0 && snap.progress.abilities.includes(BURST[me.form]), wet = me.inPool && me.form === 'water';
    for (const act of ACTIONS) {
      if ((act.form === me.form && !burst) || (act.down && act.x && !wet)) continue;
      sim.restore(snap);
      if (act.down && !wet && sim.bodies.graspable()) continue;
      let out = false;
      for (let f = 0; f < HOLD && !out; f++) {
        sim.events = [];
        const before = saved(sim);
        sim.step(f ? { ...act, form: undefined } : act);
        if (sim.events.some((e) => e.type === 'die' || e.type === 'room') || sim.room !== room || atWell(sim)) out = true;
        else if (saved(sim) !== before) wakes.set(`${saved(sim)}|${[...sim.progress.done].length}`, sim.snapshot());
      }
      sim.events = [];
      if (out) { node.out = true; continue; }
      const k = keyOf(sim, true);
      let to = ids.get(k);
      if (to === undefined) {
        ids.set(k, (to = nodes.length));
        const p = sim.player, area = `${p.x >> 5}|${p.y >> 5}|${p.form}|${sim.bodies.list.map((b) => `${b.x >> 5}/${b.y >> 5}`)}|${sim.progress.done.size}|${Object.keys(sim.timers)}`, rank = Math.min(visits.get(area) ?? 0, 60);
        visits.set(area, rank + 1);
        (queues[rank] ??= { list: [], at: 0 }).list.push(to);
        nodes.push({ snap: sim.snapshot(), to: [], out: false, open: true });
      }
      node.to.push(to);
    }
  }
  // backwards from every way out; what was not looked at any more counts as unknown
  const spread = (seed: (n: (typeof nodes)[number]) => boolean) => {
    const from: number[][] = nodes.map(() => []), good = new Uint8Array(nodes.length), todo: number[] = [];
    nodes.forEach((n, i) => { n.to.forEach((t) => from[t].push(i)); if (seed(n)) { good[i] = 1; todo.push(i); } });
    while (todo.length) for (const j of from[todo.pop()!]) if (!good[j]) { good[j] = 1; todo.push(j); }
    return good;
  };
  return { nodes, good: spread((n) => n.out), wakes, exhausted: !nodes.some((n) => n.open) };
}

export async function main([id, part = '0', parts = '1', seconds = '1.5', only = '', depth = '0', seed = '1']: string[]) {
  let r0 = Number(seed) * 48271;
  const rand = () => (r0 = (r0 * 16807) % 2147483647) / 2147483647;
  if (id === 'again') return again(part, Number(parts), Number(seconds) || 0, Number(only) || 1);
  const seen = new Set<string>(), said = new Set<string>();
  let n = 0, states = 0, asked = 0, found = 0;
  const say = (what: string, s: Sim, at: string) => { const line = `${what} [${at}] ${describe(s)}`; if (!said.has(line)) { said.add(line); found++; console.log(line); console.log(`  = ${pack(s)}`); } };
  const w = (s: Sim) => s.room.id;
  let sure = false;
  for (const [goal, main] of stops(id)) {
    const key = `${main.room.id}|${[...main.progress.done].sort()}|${JSON.stringify(main.bodies.positions())}`;
    if (seen.has(key) || (only && main.room.id !== only)) continue;
    seen.add(key);
    if (n++ % Number(parts) !== Number(part)) continue;
    const origin = main.snapshot(), sim = main;
    for (let deep = 0; deep <= Number(depth); deep++) {
    const back = sim.snapshot();
    const { nodes, good, wakes } = explore(sim, Number(seconds));
    states += nodes.length;
    // one state per place and arrangement
    const groups = new Map<string, Snap>();
    nodes.forEach((q, i) => {
      if (good[i] || !(q.snap!.player.grounded || q.snap!.player.inPool)) return;
      const p = q.snap!.player, k = `${p.form}${p.x >> 6}|${p.y >> 6}|${q.snap!.progress.done.size}|${q.snap!.bodies.map((b) => `${b.x >> 6}/${b.y >> 5}`)}`;
      if (!groups.has(k)) groups.set(k, q.snap!);
    });
    const out = (from: string) => (s: Sim) => s.room.id !== from || atWell(s);
    const free = (snap: Snap, diving: boolean, secs = 2) => {
      for (const grab of [false, true]) {
        sim.restore(snap); sim.events = [];
        // a save point underfoot counts as a way out
        const f = out(w(sim)), r = solve(sim, f, { rooms: [w(sim)], seconds: secs, diving, grab, score: away });
        if (r.solved) return true;
        sure = r.exhausted;
      }
      return false;
    };
    // spread the questions over the list, so that every kind of state gets its turn
    const list = [...groups.values()], step = Math.max(1, Math.floor(list.length / 14));
    for (let i = 0; i < list.length; i += step) { asked++; if (!free(list[i], true)) { sim.restore(list[i]); say(sure ? 'STUCK' : 'no way found', sim, goal); } }
    // where Nim wakes up
    for (const snap of [back, ...[...wakes.values()].slice(0, 12)]) for (const how of ['die', 'reset'] as const) {
      sim.restore(snap); sim.events = [];
      sim[how]();
      sim.step({ x: 0, jump: false, down: false }); sim.events = [];
      const here = sim.snapshot(), k = `${how}${saved(sim)}|${[...sim.progress.done].sort()}|${JSON.stringify(sim.progress.things[w(sim)] ?? '')}`;
      if (seen.has(k)) continue;
      seen.add(k); asked++;
      const at = saved(sim), from = w(sim);
      let ok = false;
      for (const grab of [false, true]) if (!ok) { sim.restore(here); sim.events = []; ok = solve(sim, (s) => s.room.id !== from || saved(s) !== at, { rooms: [from], seconds: 5, grab, coarse: grab, score: leave }).solved; }
      if (!ok) { sim.restore(here); say(`WAKES UP STUCK (${how})`, sim, goal); }
    }
    // deeper: go on from somewhere that is as different as possible, with other things moved and other switches on
    const far = nodes.filter((q) => q.snap!.player.grounded && q.snap!.progress.done !== back.progress.done), pool = far.length ? far : nodes.filter((q) => q.snap!.bodies.some((b, i) => Math.abs(b.x - back.bodies[i].x) > 40));
    if (!pool.length) break;
    sim.restore(pool[Math.floor(rand() * pool.length)].snap!); sim.events = [];
    }
    sim.restore(origin); sim.events = [];
  }
  console.log(`${id} ${part}/${parts}: ${n} stops, ${states} states, ${asked} questions, ${found} found`);
}
