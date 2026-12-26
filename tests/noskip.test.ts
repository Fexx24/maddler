import { describe, expect, it } from 'vitest';
import { reach, run } from './helpers';

describe('puzzles cannot be skipped', () => {
  it('frost needs ice', () => expect(run({ room: 'frost', col: 7, row: 14, noWell: true }, reach('nebel'), ['water', 'steam'])).toBe('impossible'));
  it('nebel needs a stop as ice, also with every card that helps steam', () =>
    expect(run({ room: 'nebel', col: 3, row: 14, noWell: true, cards: ['fog', 'spring', 'draft'] }, reach('markt'), ['water', 'steam'])).toBe('impossible'));
  it('nebel needs steam', () => expect(run({ room: 'nebel', col: 3, row: 14, noWell: true }, reach('markt'), ['water', 'ice'])).toBe('impossible'));
  it('nebel needs ice', () => expect(run({ room: 'nebel', col: 3, row: 14, noWell: true }, reach('markt'), ['water', 'steam'])).toBe('impossible'));
  it('schmiede needs ice against the wind', () =>
    expect(run({ room: 'schmiede', col: 3, row: 14, noWell: true }, reach('kaelte'), ['water', 'steam'])).toBe('impossible'));
  it('markt floor needs the stomp ability', () =>
    expect(run({ room: 'markt', col: 9, row: 14 }, reach('tiefe'), ['ice'])).toBe('impossible'));
});
