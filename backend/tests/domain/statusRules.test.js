const { STATUS } = require('../../src/domain/constants');
const { NEXT_STATUS, isValidTransition, isCompleted } = require('../../src/domain/statusRules');

// Hassan, Phase 2 — FR2 rule table.
describe('US2 / FR2 rule - isValidTransition (pure, declarative)', () => {
  test.each([
    [STATUS.TODO, STATUS.IN_PROGRESS, true],
    [STATUS.IN_PROGRESS, STATUS.DONE, true],
    [STATUS.TODO, STATUS.DONE, false], // skipping a step
    [STATUS.DONE, STATUS.IN_PROGRESS, false], // going back
    [STATUS.IN_PROGRESS, STATUS.TODO, false],
    [STATUS.TODO, 'Finished', false], // not a status at all
  ])('%s -> %s is %s', (from, to, expected) => {
    expect(isValidTransition(from, to)).toBe(expected);
  });

  test('the rule table is immutable', () => {
    expect(Object.isFrozen(NEXT_STATUS)).toBe(true);
  });
});

// v2 — completion predicate shared by the status flow, reopen and reporting.
describe('v2 - isCompleted', () => {
  test.each([
    [STATUS.TODO, false],
    [STATUS.IN_PROGRESS, false],
    [STATUS.DONE, true],
    ['Finished', false],
  ])('isCompleted(%s) is %s', (status, expected) => {
    expect(isCompleted(status)).toBe(expected);
  });
});
