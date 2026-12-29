// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const Chess = require('../js/chess.js');

function perft(g, depth) {
  const moves = g.moves();
  if (depth === 1) return moves.length;
  let n = 0;
  for (const m of moves) { g.make(m); n += perft(g, depth - 1); g.unmake(); }
  return n;
}
function line(ucis, fen) {
  const g = new Chess(fen);
  for (const u of ucis.split(' ')) {
    const m = g.find(u);
    assert.ok(m, `${u} should be legal`);
    g.play(m);
  }
  return g;
}
// Published perft node counts: the standard check for a move generator.
for (const [label, fen, counts] of [
  ['start', undefined, [20, 400, 8902, 197281]],
  ['kiwipete', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
  ['endgame', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
  ['promotions', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
  ['castling', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379]],
]) {
  test(`perft ${label}`, () => {
    const g = new Chess(fen);
    const before = g.fen();
    counts.forEach((n, i) => assert.equal(perft(g, i + 1), n));
    assert.equal(g.fen(), before);
  });
}

test('endings', () => {
  assert.deepEqual(line('f2f3 e7e5 g2g4 d8h4').result(), { winner: 'b', reason: 'checkmate' });
  assert.equal(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').result().reason, 'stalemate');
  assert.equal(new Chess('7k/8/6K1/8/8/8/8/6N1 b - - 0 1').result().reason, 'insufficient material');
  assert.equal(new Chess('7k/8/6K1/8/8/8/7P/8 b - - 0 1').result(), null);
  assert.equal(line('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8').result().reason, 'repetition');
  assert.equal(line('a1a2', '7k/8/8/8/8/8/8/R3K3 w - - 99 80').result().reason, 'the 50-move rule');
});

test('notation', () => {
  const san = (fen, u) => { const g = new Chess(fen); return g.san(g.find(u)); };
  assert.equal(san('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1g1'), 'O-O');
  assert.equal(san('4k3/8/8/8/8/8/4K3/R6R w - - 0 1', 'a1d1'), 'Rad1');
  assert.equal(san('R7/8/8/7k/8/8/4K3/R7 w - - 0 1', 'a1a4'), 'R1a4');
  assert.equal(san('3r3k/4P3/8/8/8/8/8/4K3 w - - 0 1', 'e7d8q'), 'exd8=Q+');
  assert.equal(san('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', 'a1a8'), 'Ra8#');
});

test('undo restores the position', () => {
  const g = line('e2e4 d7d5 e4d5 d8d5');
  while (g.undo());
  assert.equal(g.fen(), new Chess().fen());
});
