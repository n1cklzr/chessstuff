// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const PGN = require('../js/pgn.js');

const SAMPLE = `[Event "Live Chess"]
[White "Ann [x]"]
[Black "Bob"]
[Result "1-0"]

1. e4 {[%clk 0:04:53.6]} 1... e5 {[%clk 0:04:58]} 2. Qh5 {[%clk 0:04:50]} (2. Nf3 Nc6 (2... d6)) Nc6 {[%clk 0:04:49]}
3. Bc4 $1 {[%clk 0:04:48]} Nf6?? {[%clk 0:04:47]} 4. Qxf7# {[%clk 0:04:46]} 1-0

[Event "Another"]

1. d4 d5 *`;

test('reads the main line, players and clocks of the first game', () => {
  const g = PGN.read(SAMPLE);
  assert.equal(g.moves.join(' '), 'e2e4 e7e5 d1h5 b8c6 f1c4 g8f6 h5f7');
  assert.equal(g.tags.White, 'Ann [x]');
  assert.equal(g.winner, 'w');
  assert.equal(g.clocks[0], 293.6);
});

test('writing and reading gives the same game', () => {
  const moves = 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 e1g1'.split(' ');
  const text = PGN.write({ white: { name: 'A"' }, black: { name: 'B', rating: 900 }, winner: null, moves });
  assert.deepEqual(PGN.read(text).moves, moves);
  const fen = '4k3/P7/8/8/8/8/8/4K3 b - - 0 40';
  const set = PGN.write({ white: { name: 'A' }, black: { name: 'B' }, winner: undefined, moves: ['e8d7', 'a7a8q'], fen });
  assert.match(set, /40\.\.\. Kd7 41\. a8=Q/);
  assert.deepEqual(PGN.read(set).moves, ['e8d7', 'a7a8q']);
});

test('bare move lists and long notation work', () => {
  assert.equal(PGN.read('e4 e5 Nf3').moves.length, 3);
  assert.equal(PGN.read('1.e4 e5 2.Nf3 Nc6 3.Bb5 a6 4.0-0').moves[6], 'e1g1');
  assert.throws(() => PGN.read('1. e4 e5 2. Ke3'), /Move 2/);
  assert.throws(() => PGN.read('hello [x'), /Move 1/);
  assert.throws(() => PGN.read(' '), /no moves/);
});

test('positions are checked and completed', () => {
  assert.equal(PGN.cleanFEN('4k3/8/8/8/8/8/8/R3K2R w KQkq'), '4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1');
  assert.throws(() => PGN.cleanFEN('8/8/8/8 w'), /not complete/);
  assert.throws(() => PGN.cleanFEN('4k3/8/8/8/8/8/8/4R1K1 w - - 0 1'), /impossible/);
});
