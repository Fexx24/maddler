import { describe, expect, it } from 'vitest';
import { reach, run } from './helpers';

describe('no dead ends on the way back', () => {
  const turbine = ['schmiede:turbine'];
  it('kaelte: leave the ability chamber', () =>
    expect(run({ room: 'kaelte', col: 27, row: 14, stomp: true }, reach('schmiede'))).toBe('solved'));
  it('schmiede', () => expect(run({ room: 'schmiede', col: 28, row: 14, done: turbine }, reach('markt'))).toBe('solved'));
  it('markt', () => expect(run({ room: 'markt', col: 9, row: 14 }, reach('nebel'))).toBe('solved'));
  it('frost: from the far side', () => expect(run({ room: 'frost', col: 28, row: 14, done: ['frost:plate'] }, reach('quelle'))).toBe('solved'));
  it('nebel', () => expect(run({ room: 'nebel', col: 28, row: 4 }, reach('frost'))).toBe('solved'));
  it('tiefe', () => expect(run({ room: 'tiefe', col: 16, row: 14, done: ['markt:b464', 'markt:b465', 'markt:b494', 'markt:b495'] }, reach('markt'))).toBe('solved'));
});
