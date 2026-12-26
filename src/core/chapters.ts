import { CHAPTERS, type Chapter } from '../data/chapters';
import type { Checkpoint, Progress } from './progress';
import type { World } from './room';

/** What a chapter keeps when it is played again: nothing can be collected twice. */
const KEPT = ['coin', 'chest'];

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
  return { coins: count('coin'), chests: count('chest') };
}

/** Starts a chapter from its beginning. Riddles, doors and story begin anew, belongings and collected things stay. */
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
