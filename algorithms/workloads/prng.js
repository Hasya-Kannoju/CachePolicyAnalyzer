/**
 * Create a deterministic pseudo-random number generator in [0, 1) using Mulberry32.
 * @param {number} seed - Integer seed.
 * @returns {function(): number} Generator returning numbers in [0, 1).
 */
function createRng(seed) {
  let state = seed >>> 0;

  return function nextRandom() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

module.exports = { createRng };
