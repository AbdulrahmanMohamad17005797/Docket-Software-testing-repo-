/**
 * FUNCTION COMPOSITION (Lecture 3, Lab 3): builds a pipeline where the output
 * of each function becomes the input of the next one.
 * Example: pipe(addOne, double)(3) → double(addOne(3)) → 8
 *
 * requires: every argument is a one-argument function
 * effects:  returns a new function x => fns[n](...fns[1](fns[0](x)))
 * modifies: nothing (pure)
 */
const pipe = (...fns) => (input) => fns.reduce((value, fn) => fn(value), input);

module.exports = { pipe };
