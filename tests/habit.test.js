// Witty Alien: always the Alien Gambit as White and the Caro-Kann as Black.
const test = require('node:test');
const assert = require('node:assert');
globalThis.Chess = require('../js/chess.js');
const Bot = require('../js/bot.js');

// Plays `theirs` (SAN) against the habit and returns the whole game.
function against(side, theirs) {
  const g = new Chess();
  const out = [];
  const list = theirs.split(' ');
  for (;;) {
    let m;
    if (g.turn === side) m = Bot.habit('alien', g);
    else { const san = list.shift(); m = san && g.moves().find((x) => g.san(x) === san); if (san) assert.ok(m, `${san} after ${out.join(' ')}`); }
    if (!m) return out.join(' ');
    out.push(g.san(m));
    g.play(m);
  }
}

test('the Alien Gambit', () => {
  assert.match(against('w', 'c6 d5 dxe4 Nf6 h6 Kxf7 Bf5 Kg8'), /^e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 h6 Nxf7 Kxf7 Nf3 Bf5 Ne5\+ Kg8 Bc4\+/);
});
test('another road to the same position still counts', () => {
  assert.match(against('w', 'd5 dxe4 c6 Nf6 h6 Kxf7'), /^e4 d5 d4 dxe4 Nc3 c6 Nxe4 Nf6 Ng5 h6 Nxf7/);
});
test('no Caro-Kann: the knight finds a pawn to take anyway', () => {
  assert.match(against('w', 'e5 Nf6 d6 Kxf7'), /Nxf7 Kxf7 d4$/);
  assert.match(against('w', 'e5 Nc6 Nf6 Nxe5'), /Nxe5 Nxe5 d4$/);
  assert.match(against('w', 'c5'), /^e4 c5$/);
});
test('the Caro-Kann, whatever White tries', () => {
  for (const line of ['e4 d4 Nc3 Nxe4', 'e4 d4 e5', 'e4 d4 exd5', 'e4 Nf3 Nc3', 'e4 Bc4', 'e4 Qh5', 'e4 a3', 'd4 e4', 'd4 c4', 'c4 Nf3', 'Nf3 g3']) {
    const [, one, , two] = against('b', line).split(' ');
    assert.deepEqual([one, two], ['c6', 'd5'], line);
  }
});
