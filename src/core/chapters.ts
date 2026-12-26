import { CHAPTERS, type Chapter } from '../data/chapters';
import { gainSkin, type Checkpoint, type Progress } from './progress';
import type { World } from './room';
import { HALF, TILE } from './tuning';

/** What a chapter keeps when it is played again. Coins lie there anew, so that everything in the shop can be had in the end. */
const KEPT = ['chest', 'nimling'];

export const isFinished = (p: Progress, c: Chapter) => p.finished.includes(c.id) || (!!c.goal && p.done.has(c.goal));

/** `soon`: reached, but not built yet. */
export type ChapterState = 'finished' | 'open' | 'soon' | 'locked';
export function chapterState(p: Progress, i: number): ChapterState {
  if (isFinished(p, CHAPTERS[i])) return 'finished';
  if (i > 0 && !isFinished(p, CHAPTERS[i - 1])) return 'locked';
  return CHAPTERS[i].rooms.length ? 'open' : 'soon';
}

/** The chapter Nim is in. */
export const currentChapter = (p: Progress) => Math.max(0, CHAPTERS.findIndex((c) => c.rooms.includes(p.checkpoint.room)));

/** Collected and total coins and chests. */
export function tally(p: Progress, world: World, c: Chapter) {
  const count = (type: string) => {
    const all = c.rooms.flatMap((r) => world.get(r).objects.filter((o) => o.type === type).map((o) => `${r}:${o.id}`));
    return { have: all.filter((k) => p.done.has(k)).length, all: all.length };
  };
  return { coins: count('coin'), chests: count('chest'), nimlings: count('nimling') };
}

/** The lost little drops of all chapters. */
export function nimlings(p: Progress, world: World) {
  const each = CHAPTERS.map((c) => tally(p, world, c).nimlings), sum = (k: 'have' | 'all') => each.reduce((n, c) => n + c[k], 0);
  return { have: sum('have'), all: sum('all') };
}

/** Starts a chapter from its beginning. Riddles, doors, coins and story begin anew, belongings and opened chests stay. */
export function replay(p: Progress, world: World, c: Chapter, start: Checkpoint) {
  if (isFinished(p, c) && !p.finished.includes(c.id)) p.finished = [...p.finished, c.id];
  const kept = new Set(c.rooms.flatMap((r) => world.get(r).objects.filter((o) => KEPT.includes(o.type)).map((o) => `${r}:${o.id}`)));
  // Switches that belong to the whole chapter are named after it: "sea:tide".
  p.done = new Set([...p.done].filter((k) => kept.has(k) || ![c.id, ...c.rooms].includes(k.split(':')[0])));
  p.things = Object.fromEntries(Object.entries(p.things).filter(([room]) => !c.rooms.includes(room)));
  if (c.id === 'question') p.phase = 0;
  p.checkpoint = start;
  p.well = undefined;
}

/**
 * Before the updraft in chapter 4 had a hatch, cards could carry Nim past it. A save from up there without all three
 * lights would now be shut in above the hatch, so it goes on at the well below.
 */
const ABOVE = ['auge', 'wort'], HATCH = ['clouds:c1', 'clouds:c2', 'clouds:c3'];
export function mend(p: Progress, world: World) {
  // The game may have been closed between the last riddle and the end of the chapter: nothing of it gets lost.
  const ended = CHAPTERS.filter((c) => c.goal && p.done.has(c.goal) && !p.finished.includes(c.id)).map((c) => c.id);
  if (ended.length) p.finished = [...p.finished, ...ended];
  if (ended.includes('question')) gainSkin(p, 'smoke');
  // A grate now keeps the blocks of the cleft in. One that was pushed out before would be missing on the plates for ever.
  const cleft = p.things.kluft;
  if (cleft && Object.values(cleft).some(([x]) => x > 26 * TILE)) { const { kluft: _, ...others } = p.things; p.things = others; }
  // The last door of the pump house used to stay open through the wheel behind it. Now Nim opens it for good by walking through.
  if (p.done.has('sea:flow')) p.done = new Set([...p.done, 'pumpwerk:x']);
  if (HATCH.every((f) => p.done.has(f))) return p;
  const well = world.get('warte').objects.find((o) => o.type === 'well')!, below: Checkpoint = { room: 'warte', x: well.x + well.w / 2, y: well.y + well.h - HALF };
  const lost = (c?: Checkpoint) => !!c && ABOVE.includes(c.room);
  if (lost(p.checkpoint)) p.checkpoint = below;
  if (lost(p.well)) p.well = undefined;
  if (lost(p.places.clouds)) p.places = { ...p.places, clouds: below };
  return p;
}
