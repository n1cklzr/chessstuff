// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const { match, seeded } = require('./match.js');

// In its own file so it runs alongside the quicker matches.
test('1400 beats 1100', () => {
  const score = match(1400, 1100, 8, seeded(7));
  assert.ok(score >= 0.65, `scored ${score}`);
});
