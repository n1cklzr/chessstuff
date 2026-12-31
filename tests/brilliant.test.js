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

// The hint button: only brilliant moves, or a way to get one.
const LEGAL = 'r2qkbnr/ppp2p1p/2np2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 6';
const BRILLIANT = [{ cp: 250, pv: ['f3e5', 'g4d1', 'c4f7'] }, { cp: 40, pv: ['h2h3', 'g4f3'] }];
// Answers by the moves played since the start; anything else is a dull position.
const book = (pages) => async (o, extra = []) => {
  if (o.fen) return [{ cp: 0, pv: ['a2a3'] }];
  const lines = pages[extra.join(' ')] || [];
  return o.only ? lines.filter((l) => o.only.includes(l.pv[0])) : lines;
};
test('the hint finds a brilliant move', async () => {
  assert.deepEqual(await Brilliant.advise(new Chess(LEGAL), book({ '': BRILLIANT })), { uci: 'f3e5', kind: 'brilliant' });
});
test('the hint never gives a piece away for nothing', async () => {
  const lines = [{ cp: 60, pv: ['h2h3', 'g4f3'] }, { cp: 55, pv: ['d2d3', 'g8f6'] }, { cp: 10, pv: ['f3e5', 'g4d1'] }, { cp: -300, pv: ['c4f7', 'e8f7'] }];
  const r = await Brilliant.advise(new Chess(LEGAL), book({ '': lines }));
  assert.deepEqual([r.uci, r.kind], ['h2h3', 'plain']);
});
// One move earlier: the knight is still on b1 and Black has not played g6.
const EARLIER = 'r2qkbnr/ppp2ppp/2np4/4p3/2B1P1b1/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 5';
const lead = (cost) => ({ '': [{ cp: 60, pv: ['h2h3', 'g4f3'] }, { cp: 60 - cost, pv: ['b1c3', 'g7g6'] }], b1c3: [{ cp: 0, pv: ['g7g6'] }], 'b1c3 g7g6': BRILLIANT });
test('without one it plays for the next move, even at a price', async () => {
  for (const cost of [10, 250]) {
    const r = await Brilliant.advise(new Chess(EARLIER), book(lead(cost)));
    assert.deepEqual([r.uci, r.kind, r.likely], ['b1c3', 'setup', 0.5]);
    assert.equal(r.costs >= 12, cost === 250);
  }
});
test('but not at any price when it hardly ever works', async () => {
  let n = 0; // plays the answer it hopes for once in sixteen tries
  const guess = (g) => (g.find(n++ % 16 ? 'a7a6' : 'g7g6') || g.moves()[0]);
  const r = await Brilliant.advise(new Chess(EARLIER), book({ ...lead(400), 'b1c3 a7a6': [{ cp: -300, pv: ['h2h3'] }] }), { guess });
  assert.deepEqual([r.uci, r.kind], ['h2h3', 'plain']);
});
test('several engines find the same thing', async () => {
  const r = await Brilliant.advise(new Chess(EARLIER), book(lead(10)), { lanes: 3 });
  assert.equal(r.uci, 'b1c3');
});
test('the hint gives up quietly when nobody waits for it', async () => {
  let n = 0;
  assert.equal(await Brilliant.advise(new Chess(EARLIER), async (o, x) => (n++ > 2 ? null : book(lead(10))(o, x))), null);
});
test('mate in one is mentioned', async () => {
  const r = await Brilliant.advise(new Chess(MATE), book({ '': [{ mate: 1, pv: ['c5c8'] }] }));
  assert.deepEqual([r.uci, r.kind, r.mate], ['c5c8', 'plain', true]);
});

// The generous bot.
const BLACK = 'r2qkbnr/ppp2ppp/2np4/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R b KQkq - 0 5';
test('the generous bot allows a brilliant move', async () => {
  const r = await Brilliant.grant(new Chess(BLACK), book({ '': [{ cp: -20, pv: ['g8f6'] }, { cp: -250, pv: ['g7g6'] }], g7g6: BRILLIANT }));
  assert.deepEqual(r, { uci: 'g7g6', kind: 'gift', gift: 'f3e5' });
});
test('and stays level when it has nothing to give', async () => {
  const r = await Brilliant.grant(new Chess(BLACK), book({ '': [{ cp: 900, pv: ['g4f3'] }, { cp: 700, pv: ['g8f6'] }, { cp: 500, pv: ['f8e7'] }, { cp: 480, pv: ['a7a6'] }, { cp: -20, pv: ['h7h6'] }, { cp: -30, pv: ['h7h5'] }] }));
  assert.ok(['h7h6', 'h7h5'].includes(r.uci), r.uci);
  assert.equal(r.gift, null);
});
