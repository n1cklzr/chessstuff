// The bot that would rather be brilliant than win.
const test = require('node:test');
const assert = require('node:assert');
globalThis.Chess = require('../js/chess.js');
globalThis.Review = require('../js/review.js');
const Brilliant = require('../js/brilliant.js');

// Stands in for the engine: `all` are its best lines, `only` the piece offers.
const engine = (all, offers) => async (o) => (o.only ? offers.filter((l) => o.only.includes(l.pv[0])) : all);
const quiet = async () => 'quiet';
// White has Rc8 mate, or can put the knight on f6 next to two rooks.
const MATE = 'k7/pp1N4/7p/2R3pP/P1P3K1/1P4P1/5r1r/8 w - - 3 41';

test('skips mate in one for a sacrifice that keeps it ahead', async () => {
  const r = await Brilliant.choose(new Chess(MATE), engine([{ mate: 1, pv: ['c5c8'] }], [{ cp: 200, pv: ['d7f6', 'f2f6'] }]), quiet);
  assert.deepEqual([r.uci, r.skipped], ['d7f6', 'c5c8']);
});
test('but takes the mate when the sacrifice only draws or loses', async () => {
  for (const cp of [0, -400]) {
    const r = await Brilliant.choose(new Chess(MATE), engine([{ mate: 1, pv: ['c5c8'] }], [{ cp, pv: ['d7f6', 'f2f6'] }]), quiet);
    assert.deepEqual([r.uci, r.kind, r.skipped], ['c5c8', 'plain', null]);
  }
});
test('knows a brilliant move by the rules of the review', async () => {
  const g = new Chess('rn2kbnr/ppp1pppp/8/3q4/6b1/5N2/PPPPBPPP/RNBQK2R w KQkq - 0 1');
  assert.ok(Brilliant.offers(g).every((m) => Review.sacrifice(g, m)));
  // Legal's idea: the knight leaves and the queen on d1 hangs.
  const h = new Chess('r2qkbnr/ppp2p1p/2np2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 6');
  const lines = [{ cp: 250, pv: ['f3e5', 'g4d1', 'c4f7'] }, { cp: 40, pv: ['h2h3', 'g4f3'] }];
  const r = await Brilliant.choose(h, engine(lines, [lines[0]]), quiet);
  assert.deepEqual([r.uci, r.kind, r.skipped], ['f3e5', 'brilliant', null]);
});
test('plays an ordinary move when nothing can be given away', async () => {
  const r = await Brilliant.choose(new Chess(), engine([{ cp: 20, pv: ['e2e4', 'e7e5', 'g1f3'] }], []), quiet);
  assert.deepEqual([r.uci, r.kind], ['quiet', 'plain']);
});
