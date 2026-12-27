import { describe, expect, it } from 'vitest';
import { cleanName, GOAL_PRESETS, isNameTaken, MAX_GOAL, parseGoal } from './setup';

describe('parseGoal', () => {
  it('accepts whole numbers from 1 to the maximum', () => {
    expect(parseGoal('1')).toBe(1);
    expect(parseGoal(' 25 ')).toBe(25);
    expect(parseGoal('007')).toBe(7);
    expect(parseGoal(String(MAX_GOAL))).toBe(MAX_GOAL);
  });

  it.each(['', '  ', '0', '-5', '2.5', '1e3', '0x10', 'ten', '10 0', String(MAX_GOAL + 1)])(
    'rejects "%s"',
    (text) => expect(parseGoal(text)).toBeNull(),
  );

  it('accepts every preset', () => {
    for (const goal of GOAL_PRESETS) expect(parseGoal(String(goal))).toBe(goal);
  });
});

describe('player names', () => {
  it('tidies spaces, so a name of only spaces is empty', () => {
    expect(cleanName('  Mary   Ann ')).toBe('Mary Ann');
    expect(cleanName('   ')).toBe('');
  });

  it('spots a name already in the game, whatever the case or spacing', () => {
    expect(isNameTaken(' mary  ANN', ['Sam', 'Mary Ann'])).toBe(true);
    expect(isNameTaken('Mary', ['Sam', 'Mary Ann'])).toBe(false);
  });
});
