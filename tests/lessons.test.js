// The course must be playable: every move legal, every star reachable.
const test = require('node:test');
const assert = require('node:assert');
const Chess = require('../js/chess.js');
globalThis.Chess = Chess;
const Course = require('../js/lessons.js');
const DRILLS = require('../js/drills.js');
const PGN = require('../js/pgn.js');

function play(fen, ucis, where) {
  const g = new Chess(fen);
  for (const u of ucis) {
    const m = g.find(u);
    assert.ok(m, `${where}: ${u} should be legal`);
    g.play(m);
  }
  return g;
}

test('lesson ids are unique', () => {
  const ids = Course.lessons.map((l) => l.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('drills are legal and there are enough of them', () => {
  for (const [name, rows] of Object.entries(DRILLS)) for (const [fen, lead, line] of rows) play(fen, [lead, ...line.split(' ')], name);
  for (const l of Course.lessons) for (const s of l.steps) if (s.drill) assert.ok(DRILLS[s.drill].length >= s.n, `${l.id}: ${s.drill}`);
});

for (const l of Course.lessons) {
  test(`lesson ${l.id}`, () => {
    for (const s of l.steps) {
      if (s.play) {
        const lead = s.lead ? [s.lead] : [];
        play(s.fen, [...lead, ...s.play.split(' ')], l.id);
        for (const u of [...(s.or || []), ...(s.near || [])]) play(s.fen, [...lead, u], l.id);
        assert.ok(!s.near || s.nearly, `${l.id} explains the near miss`);
      }
      if (s.line) {
        const g = new Chess();
        PGN.fromSAN(s.line.map(([san]) => san)).forEach((u, i) => {
          const m = g.find(u);
          assert.equal(g.san(m), s.line[i][0]);
          assert.equal(!!s.line[i][1], g.turn === s.side, `${l.id}: a reason for every move of yours, at ${s.line[i][0]}`);
          g.play(m);
        });
      }
      if (s.goal) {
        const g = new Chess(s.fen);
        const ok = g.moves().filter((m) => {
          g.make(m);
          const r = { castle: m.flag === 'castle', escape: true, check: g.inCheck(), mate: g.inCheck() && !g.moves().length }[s.goal];
          g.unmake();
          return r;
        });
        assert.ok(ok.length, `${l.id}: ${s.goal} is possible`);
        if (s.goal === 'escape') assert.ok(g.inCheck());
      }
    }
  });
}
