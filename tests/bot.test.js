// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const { match, seeded } = require('./match.js');
const Chess = require('../js/chess.js');
const Bot = require('../js/bot.js');

// The ladder only means something if each bot beats the one before it.
for (const [a, b, games] of [
  [250, 'random', 20], [500, 250, 40], [800, 500, 40], [1100, 800, 40],
]) {
  test(`${a} beats ${b}`, () => {
    const score = match(a, b, games, seeded(7));
    assert.ok(score >= 0.65, `scored ${score}`);
  });
}

test('strong bots take a mate in one', () => {
  for (const level of [1100, 1400]) {
    const g = new Chess('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1');
    assert.equal(Chess.uci(Bot.pick(g, level)), 'a1a8');
  }
});
