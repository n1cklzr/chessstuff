// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const Chess = require('../js/chess.js');
const R = require('../js/review.js');

const at = (fen, uci) => { const g = new Chess(fen); return [g, g.find(uci)]; };
const cp = (n, ...pv) => ({ cp: n, pv });
const label = (fen, uci, ctx) => R.classify(...at(fen, uci), { book: false, previous: null, ...ctx }).label;
const START = undefined;

test('ordinary moves are graded by winning chances lost', () => {
  const grade = (after) => label(START, 'a2a3', { before: [cp(30, 'e2e4'), cp(25, 'd2d4')], after: [cp(after, 'e7e5'), cp(after - 5, 'd7d5')] });
  assert.equal(label(START, 'e2e4', { before: [cp(30, 'e2e4'), cp(25, 'd2d4')], after: [cp(-30, 'e7e5')] }), 'best');
  assert.equal(grade(-20), 'excellent');
  assert.equal(grade(10), 'good');
  assert.equal(grade(50), 'inaccuracy');
  assert.equal(grade(130), 'mistake');
  assert.equal(grade(400), 'blunder');
});

test('tricky: sound, but only one answer holds', () => {
  assert.equal(label(START, 'a2a3', { before: [cp(30, 'e2e4'), cp(25, 'd2d4')], after: [cp(-20, 'e7e5'), cp(-300, 'd7d5')] }), 'tricky');
});

test('great: the only good move', () => {
  assert.equal(label(START, 'e2e4', { before: [cp(30, 'e2e4'), cp(-250, 'd2d4')], after: [cp(-30, 'e7e5')] }), 'great');
});

test('miss: failing to punish a mistake', () => {
  const ctx = { before: [cp(500, 'e2e4'), cp(25, 'd2d4')], after: [cp(0, 'e7e5'), cp(0, 'd7d5')] };
  assert.equal(label(START, 'a2a3', { ...ctx, previous: 'blunder' }), 'miss');
  assert.equal(label(START, 'a2a3', { ...ctx, previous: 'best' }), 'blunder');
});

test('brilliant: a real sacrifice, not an even trade', () => {
  // The classic bishop sacrifice on h7.
  const greek = 'rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1';
  assert.equal(R.sacrifice(...at(greek, 'd3h7')), true);
  assert.equal(label(greek, 'd3h7', { before: [cp(250, 'd3h7'), cp(60, 'e1g1')], after: [cp(-250, 'g8h7')] }), 'brilliant');
  // Queens come off one for one.
  assert.equal(R.sacrifice(...at('3qk3/8/8/8/8/8/8/3QK3 w - - 0 1', 'd1d8')), false);
  // Saving the queen while a knight was already lost is not a sacrifice.
  assert.equal(R.sacrifice(...at('4k3/8/8/2p1p3/1N1Q4/8/8/4K3 w - - 0 1', 'd4d1')), false);
});

test('forced and mate', () => {
  assert.equal(label('7k/8/8/8/8/8/6q1/7K w - - 0 1', 'h1g2', { before: [cp(0, 'h1g2')], after: null }), 'forced');
  assert.equal(label('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', 'a1a8', { before: [{ mate: 1, pv: ['a1a8'] }, cp(300, 'a1a7')], after: null }), 'best');
});

test('accuracy', () => {
  assert.ok(R.accuracy(0) > 99.9);
  assert.ok(R.accuracy(30) < 30);
  assert.equal(R.gameAccuracy([]), null);
});

test('every opening is legal, and book finds names', () => {
  const text = fs.readFileSync(`${__dirname}/../vendor/openings.txt`, 'utf8');
  const lines = text.trim().split('\n');
  for (let i = 0; i < lines.length; i += 40) {
    const g = new Chess();
    for (const u of lines[i].split('\t')[0].split(',')) {
      const m = g.find(u);
      assert.ok(m, lines[i]);
      g.play(m);
    }
  }
  const book = R.openingBook(text);
  assert.match(book(['e2e4', 'c7c5']).name, /^Sicilian Defense/);
  const odd = book(['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'h2h4']);
  assert.match(odd.name, /^Ruy Lopez/);
  assert.equal(odd.depth, 6);
});

test('a later look corrects an earlier guess', () => {
  const lines = [[cp(20, 'e2e4'), cp(10, 'd2d4')], [cp(-10, 'e7e5'), cp(-15, 'f7f6')], [{ mate: 2, pv: ['d1h5'] }]];
  R.learn(lines, ['e2e4', 'e7e5']);
  assert.equal(lines[1][0].pv[0], 'f7f6'); // e7e5 turned out to lose
  assert.equal(lines[1][1].mate, -2);
  assert.equal(lines[0][0].cp, 20); // small differences are left alone
});

test('a review covers phases, reasons and several lanes', async () => {
  // White hangs the queen on move 3; every position gets a scripted answer.
  const moves = ['e2e4', 'e7e5', 'd1g4', 'd7d5', 'g4c8', 'd8c8'];
  const best = { 0: [20, 'e2e4'], 1: [-20, 'e7e5'], 2: [30, 'g1f3'], 3: [150, 'd7d5'], 4: [-150, 'g4e2'], 5: [800, 'd8c8'], 6: [-800, 'g1f3'] };
  const lanes = new Set();
  const r = await R.review(moves, async (line, lane) => { lanes.add(lane); await null; return [cp(...best[line.length]), cp(best[line.length][0] - 30, 'a2a3')]; }, null, () => {}, { lanes: 3 });
  assert.equal(lanes.size, 3);
  assert.equal(r.plies[4].label, 'blunder');
  assert.deepEqual(r.plies[4].why.loses, { piece: 'q', sq: 'c8', san: 'Qxc8', moved: true });
  assert.match(R.explain(r.plies[4]), /queen on c8.*Qe2 was better/);
  assert.equal(r.plies[0].phase, 'opening');
  assert.ok(r.phases.opening.w && !r.phases.endgame.w);
  assert.ok(r.rating.b > r.rating.w);
});

test('reviews work from a set position, with Black to move', async () => {
  const fen = '6k1/5ppp/8/8/8/8/r7/6K1 b - - 0 1';
  const r = await R.review(['a2a1'], async () => [{ mate: 1, pv: ['a2a1'] }, cp(500, 'g8f8')], null, () => {}, { fen });
  assert.equal(r.plies[0].white, false);
  assert.equal(r.accuracy.w, null);
});

test('a known trap is not excused as book', () => {
  const g = new Chess();
  const m = g.find('f2f3');
  assert.equal(R.classify(g, m, { before: [cp(30, 'e2e4'), cp(25, 'd2d4')], after: [cp(20, 'e7e5'), cp(10, 'd7d5')], book: true }).label, 'book');
  assert.equal(R.classify(g, m, { before: [cp(30, 'e2e4'), cp(25, 'd2d4')], after: [cp(500, 'e7e5'), cp(10, 'd7d5')], book: true }).label, 'blunder');
});
