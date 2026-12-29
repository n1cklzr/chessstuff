// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const { match, seeded } = require('./match.js');
const Chess = require('../js/chess.js');
const Bot = require('../js/bot.js');

// The ladder only means something if each bot beats the one before it.
for (const [a, b, games] of [
  [100, 'random', 40], [250, 100, 40], [500, 250, 40], [800, 500, 40], [1100, 800, 40],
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

test('in-between ratings and habits work', () => {
  const g = new Chess();
  for (const rating of [1, 250, 350, 600, 900, 1100, 1400]) assert.ok(Bot.pick(g, rating));
  const fond = Array.from({ length: 20 }, () => Bot.pick(g, 900, seeded(3), { n: 900 }).piece);
  assert.ok(fond.every((p) => p === 'N'));
});
