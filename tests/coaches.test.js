const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const Chess = require('../js/chess.js');
const R = require('../js/review.js');
const Insight = require('../js/insight.js');
const Coaches = require('../js/coaches.js');
const book = R.openingBook(fs.readFileSync(__dirname + '/../vendor/openings.txt', 'utf8'));

// "san:label:best" for each move; labels default to book.
function plies(text) {
  const g = new Chess();
  const find = (x) => g.moves().find((m) => g.san(m).replace(/[+#]/, '') === x.replace(/[+#]/, ''));
  return text.split(' ').map((part) => {
    const [san, label = 'book', b = san] = part.split(':');
    const m = find(san);
    const best = Chess.uci(find(b));
    const why = R.reasons(g, m, [{ cp: 0, pv: [best] }], null);
    g.play(m);
    return { uci: Chess.uci(m), label, loss: { good: 4, inaccuracy: 7, mistake: 14, blunder: 40 }[label] || 0, best: [best], why, score: { cp: 0 } };
  });
}
const look = (text) => Insight.game(plies(text), { book });
const last = (text) => look(text).pop();

test('openings say where they can go', () => {
  assert.deepEqual(look('e4 e5 Nf3 Nc6')[2].future, ['Ruy Lopez', 'Italian Game', 'Scotch Game']);
  assert.equal(last('e4 c5').opening.name, 'Sicilian Defense');
});

test('gambits are named, accepted and have rules', () => {
  const evans = look('e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 h3:mistake:O-O');
  assert.equal(evans[6].gambit.name, 'Evans Gambit');
  assert.equal(evans[6].rule, undefined);
  assert.ok(evans[7].taken);
  assert.equal(evans[12].rule.k, 'gSlow');
  assert.equal(evans[12].chance.k, 'castle');
  assert.equal(last('e4 e5 f4 exf4 d3:blunder:Nf3').rule.k, 'queenCheck');
  assert.equal(last('e4 e5 f4 exf4 Nf3').rule, undefined);
  assert.equal(last('d4 d5 c4 dxc4 e3 b5:mistake:Nf6').rule.k, 'gHold');
  assert.equal(last('e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 h6 Nxf7:tricky').gambit.name, 'Alien Gambit');
});

test('tactics are recognised', () => {
  const does = (fen, uci) => { const g = new Chess(fen); return Insight.purpose(g, g.find(uci)); };
  assert.deepEqual(does('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'b5c7'), { k: 'fork', p: 'knight', a: 'king', b: 'rook' });
  assert.deepEqual(does('4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', 'f1b5'), { k: 'pin', p: 'bishop', a: 'knight', b: 'king' });
  assert.equal(does('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', 'a1a8').k, 'mate');
  assert.equal(does('4k3/8/8/P7/8/8/8/4K3 w - - 0 1', 'a5a6').k, 'passer');
});

const GAMES = [
  'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 h3:mistake:O-O Nf6:good Qxd4:blunder:O-O Nxd4:best',
  'e4 e5 Bc4 Nc6 Qh5:good Nf6:blunder:g6 Qxf7:best', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6 a4:inaccuracy:cxd5 Bb7:excellent',
  'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nf3:good Be7:best Ng5:mistake:Bc4 h6:great Nxf7:brilliant Kxf7:forced Qd2:tricky Qa5:miss:b5',
];
test('every coach has something complete to say, and never the better move', () => {
  for (const coach of Coaches.list) {
    for (const [i, text] of GAMES.entries()) {
      const list = plies(text);
      const told = Insight.game(list, { book });
      for (const me of ['w', 'b', null]) {
        const voice = Coaches.speaker(coach, 'g' + i);
        const lines = told.map((it) => voice.comment(it, me));
        lines.forEach((line, n) => {
          const where = `${coach.name}, ${text.split(' ')[n]}, ${me}: ${line}`;
          assert.ok(line.length > 8 && line.length < 330, `${line.length} ${where}`);
          assert.doesNotMatch(line, /[{}|]|undefined|null| {2}|\.\.\s|\.\.$(?<!\.\.\.)|\bThey is\b| a [aeiou]/i, where);
          const best = text.split(' ')[n].split(':')[2];
          if (best) assert.ok(!line.includes(best), where);
          if (n) assert.notEqual(line, lines[n - 1], where);
        });
      }
    }
  }
});

test('every kind of fact has its sentence', () => {
  const kinds = new Set([...fs.readFileSync(__dirname + '/../js/insight.js', 'utf8').split('function purpose')[1].split('function brokenRule')[0].matchAll(/k: (?:[^,}]*\? )?'(\w+)'|: '(\w+)'(?=, p|, }| })/g)].map((m) => m[1] || m[2]));
  assert.ok(kinds.size > 20);
  for (const k of [...kinds, 'swap', 'grab', 'quiet']) for (const pre of ['', 'c_', 'n_']) assert.ok(Coaches.SAY[pre + k], pre + k);
});

test('a sacrifice is not called a trade', () => {
  const g = new Chess('4k3/2p5/8/1p6/8/2N5/8/4K3 w - - 0 1');
  assert.equal(Insight.purpose(g, g.find('c3b5')).k, 'pawn');
  const h = new Chess('4k3/8/2p5/1p6/8/2N5/8/4K3 w - - 0 1');
  assert.equal(Insight.purpose(h, h.find('c3b5')).k, 'offer');
});

test('coaches have every line, and different ones', () => {
  const keys = Object.keys(Coaches.byId('david')).filter((k) => typeof Coaches.byId('david')[k] === 'string' && k !== 'look');
  const seen = new Set();
  for (const coach of Coaches.list) {
    for (const k of keys) assert.ok(coach[k], `${coach.name} ${k}`);
    for (const k of ['oops', 'ouch', 'best', 'great', 'lost']) for (const line of coach[k].split('|')) { assert.ok(!seen.has(k + line), line); seen.add(k + line); }
    for (const k of Object.keys(coach.own || {})) assert.ok(Coaches.SAY[k], `${coach.name} ${k}`);
  }
});

test('the summary points at the big moment', () => {
  const voice = Coaches.speaker(Coaches.byId('dante'), 'x');
  const review = { plies: plies(GAMES[0]).map((x, i) => ({ ...x, white: i % 2 === 0 })), accuracy: { w: 60, b: 95 }, opening: 'Italian Game: Evans Gambit' };
  assert.match(voice.summary(review, { me: 'w', winner: 'b' }), /move 8/);
  assert.match(voice.summary(review, { me: null }), /Italian Game/);
});
