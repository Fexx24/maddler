import { describe, expect, it } from 'vitest';
import { reach, run } from './helpers';

describe('every room can be solved without upgrades', () => {
  it('quelle', () => expect(run({ room: 'quelle', col: 3, row: 14 }, reach('frost'))).toBe('solved'));
  it('frost', () => expect(run({ room: 'frost', col: 7, row: 14 }, reach('nebel'))).toBe('solved'));
  it('nebel', () => expect(run({ room: 'nebel', col: 3, row: 14 }, reach('markt'))).toBe('solved'));
  it('markt', () => expect(run({ room: 'markt', col: 1, row: 4, energy: 0 }, reach('schmiede'))).toBe('solved'));
  it('schmiede', () => expect(run({ room: 'schmiede', col: 3, row: 14 }, reach('kaelte'))).toBe('solved'));
  it('kaelte: reach the stomp ability', () =>
    expect(run({ room: 'kaelte', col: 3, row: 14 }, (s) => s.progress.abilities.includes('stomp'))).toBe('solved'));
  it('markt: stomp opens the way down', () =>
    expect(run({ room: 'markt', col: 9, row: 14, stomp: true }, reach('tiefe'))).toBe('solved'));
  it('tiefe: each of the three seals', () => {
    for (const seal of ['water', 'ice', 'steam'])
      expect(run({ room: 'tiefe', col: 16, row: 14 }, (s) => s.isDone(seal)), seal).toBe('solved');
  });
  it('tor: Maddler', () => expect(run({ room: 'tor', col: 3, row: 14 }, (s) => s.isDone('boss'))).toBe('solved'));
});
