const { STATUS, ROLES, PRIORITIES } = require('../../src/domain/constants');
const { addDays, startOfDayUTC, parseDate } = require('../../src/domain/dates');
const { pipe } = require('../../src/domain/functional');

// Zeyad, Phase 1 — shared constants, dates and the pipe helper.
describe('constants are immutable', () => {
  test('frozen objects and arrays', () => {
    expect(Object.isFrozen(STATUS)).toBe(true);
    expect(Object.isFrozen(ROLES)).toBe(true);
    expect(Object.isFrozen(PRIORITIES)).toBe(true);
  });
});

describe('date helpers are pure', () => {
  test('addDays returns a new date and does not change the input', () => {
    const date = new Date('2026-11-05T10:00:00Z');
    expect(addDays(date, 7)).toEqual(new Date('2026-11-12T10:00:00Z'));
    expect(date).toEqual(new Date('2026-11-05T10:00:00Z'));
  });

  test('startOfDayUTC moves to 00:00 of the same day', () => {
    expect(startOfDayUTC(new Date('2026-11-05T22:30:00Z'))).toEqual(new Date('2026-11-05T00:00:00Z'));
  });

  test.each([
    ['2026-11-05', new Date('2026-11-05')],
    ['not a date', null],
    ['', null],
    [undefined, null],
  ])('parseDate(%p)', (input, expected) => {
    expect(parseDate(input)).toEqual(expected);
  });
});

describe('pipe (function composition)', () => {
  test('the output of each function is the input of the next', () => {
    const addOne = (x) => x + 1;
    const double = (x) => x * 2;
    expect(pipe(addOne, double)(3)).toBe(8);
    expect(pipe(double, addOne)(3)).toBe(7);
  });

  test('an empty pipe returns its input unchanged', () => {
    expect(pipe()(5)).toBe(5);
  });
});
