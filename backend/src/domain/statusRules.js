const { STATUS } = require('./constants');

/*
 * FR2 status rules written DECLARATIVELY (Lecture 2): the table says WHAT is allowed,
 * not HOW to check it. Adding a new step = adding one entry (Open/Closed principle).
 * Object.freeze keeps the table immutable (Lecture 3).
 */
const NEXT_STATUS = Object.freeze({
  [STATUS.TODO]: STATUS.IN_PROGRESS,
  [STATUS.IN_PROGRESS]: STATUS.DONE,
});

/**
 * requires: from and to are status strings
 * effects:  returns true only when `to` is the single next step after `from`
 *           (so To Do → Done and Done → In Progress are false)
 * modifies: nothing (pure)
 */
const isValidTransition = (from, to) => NEXT_STATUS[from] === to;

/**
 * requires: status is a status string
 * effects:  returns true only for Done (the single "finished" status)
 * modifies: nothing (pure)
 */
const isCompleted = (status) => status === STATUS.DONE;

module.exports = { NEXT_STATUS, isValidTransition, isCompleted };
