// Shared by the bot tests: play bots against each other, repeatably.
const Chess = require('../js/chess.js');
const Bot = require('../js/bot.js');

function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Score out of 1 for `a` against `b` over `games`, swapping colors each game.
function match(a, b, games, rng) {
  const pick = (g, who) => {
    if (who !== 'random') return Bot.pick(g, who, rng);
    const m = g.moves();
    return m[Math.floor(rng() * m.length)];
  };
  let score = 0;
  for (let i = 0; i < games; i++) {
    const g = new Chess();
    const aSide = i % 2 ? 'b' : 'w';
    while (!g.result() && g.history.length < 240) g.play(pick(g, g.turn === aSide ? a : b));
    const winner = g.result()?.winner;
    score += !winner ? 0.5 : winner === aSide ? 1 : 0;
  }
  return score / games;
}

module.exports = { match, seeded };
