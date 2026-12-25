import { describe, expect, it } from 'vitest';
import { parseGoal } from './goals';
import { begin, recorded } from './route';
import { ROUTES } from './routes';
import { decode, replay } from './solver';

/** Every later chapter is one continuous game. If a room changes, record it again: node tools/play.mjs route <chapter> */
describe('later chapters can be played from start to end', () => {
  it.each(Object.keys(ROUTES))('%s', (id) => {
    const sim = begin(id), inputs = new Map(recorded(id).map(([g, p], i) => [`${i} ${g}`, p]));
    ROUTES[id].goals.forEach((text, i) => {
      const path = inputs.get(`${i} ${text}`);
      expect(path, `${text} is not recorded`).toBeDefined();
      expect(replay(sim, decode(path!), parseGoal(text).done), `${text} in ${sim.room.id}`).toBe(true);
    });
  });
});
