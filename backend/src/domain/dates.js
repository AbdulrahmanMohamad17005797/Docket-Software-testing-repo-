// Named instead of a magic number (Lab 4): milliseconds in one day.
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * requires: date is a valid Date, days is an integer
 * effects:  returns a NEW Date that is `days` days after `date`
 * modifies: nothing (pure — the input Date is not changed)
 */
const addDays = (date, days) => new Date(date.getTime() + days * DAY_MS);

/**
 * requires: date is a valid Date
 * effects:  returns a NEW Date at 00:00 UTC of the same calendar day
 * modifies: nothing (pure)
 */
const startOfDayUTC = (date) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

/**
 * requires: nothing
 * effects:  returns a Date for a valid date value, otherwise null
 * modifies: nothing (pure)
 */
function parseDate(value) {
  if (value === undefined || value === null || value === '') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

module.exports = { DAY_MS, addDays, startOfDayUTC, parseDate };
