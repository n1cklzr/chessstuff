// Reads and writes games as text (PGN).
(function (root) {
  const Chess = root.Chess || require('./chess.js');
  const plain = (s) => s.replace(/[+#!?=]/g, '').replace(/0/g, 'O').replace(/e\.?p\.?$/, '');

  // Fills in the counters people often leave off, and refuses nonsense.
  function cleanFEN(text) {
    const [rows, turn = 'w', castling = '-', ep = '-', half = '0', full = '1'] = text.trim().split(/\s+/);
    const lines = (rows || '').split('/');
    const wide = (r) => [...r].reduce((n, ch) => n + (/[1-8]/.test(ch) ? Number(ch) : /[pnbrqk]/i.test(ch) ? 1 : 99), 0);
    const count = (ch) => rows.split(ch).length - 1;
    if (lines.length !== 8 || lines.some((r) => wide(r) !== 8) || count('K') !== 1 || count('k') !== 1 || !/^[wb]$/.test(turn)
      || /p/i.test(lines[0] + lines[7])) throw new Error('That position is not complete. A FEN looks like the one in the example.');
    // Keep only castling rights that the pieces allow.
    const g = new Chess(`${rows} ${turn} - - 0 1`);
    const at = (sq) => g.board[Chess.parse(sq)];
    const rights = [['K', 'e1', 'h1', 'R'], ['Q', 'e1', 'a1', 'R'], ['k', 'e8', 'h8', 'r'], ['q', 'e8', 'a8', 'r']]
      .filter(([c, k, r, rook]) => castling.includes(c) && at(k) === (c < 'a' ? 'K' : 'k') && at(r) === rook).map(([c]) => c).join('');
    if (g.inCheck(Chess.other(turn))) throw new Error('That position is impossible: the side that just moved is in check.');
    const square = /^[a-h][36]$/.test(ep) ? ep : '-';
    return `${rows} ${turn} ${rights || '-'} ${square} ${/^\d+$/.test(half) ? half : 0} ${/^[1-9]\d*$/.test(full) ? full : 1}`;
  }

  // Turns a list of moves in standard notation into 'e2e4' form.
  function fromSAN(words, fen) {
    const g = new Chess(fen);
    return words.map((w, i) => {
      const want = plain(w);
      const m = g.moves().find((o) => plain(g.san(o)) === want) || (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(w) ? g.find(w) : null);
      if (!m) throw new Error(`Move ${Math.floor(i / 2) + 1} ("${w.slice(0, 12)}") does not fit the game.`);
      g.play(m);
      return Chess.uci(m);
    });
  }

  // Reads the main line of the first game. Side lines and comments are
  // skipped, apart from clock times.
  function read(source) {
    const tags = {};
    for (const [, k, v] of source.matchAll(/^\s*\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]\s*$/gm)) {
      if (k === 'Event' && tags.Event) break;
      if (!(k in tags)) tags[k] = v;
    }
    let body = source.replace(/^\s*\[\w+\s+"(?:[^"\\]|\\.)*"\]\s*$/gm, '\u0001').replace(/^[\s\u0001]+/, '').split('\u0001')[0];
    const clocks = [...body.matchAll(/\[%clk (\d+):(\d+):([\d.]+)\]/g)].map(([, h, m, s]) => h * 3600 + m * 60 + Number(s));
    body = body.replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
    while (/\([^()]*\)/.test(body)) body = body.replace(/\([^()]*\)/g, ' ');
    const words = [];
    for (const w of body.replace(/\$\d+/g, ' ').replace(/\d+\s*\.+/g, ' ').split(/\s+/)) {
      if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(w)) break;
      if (w && !/^[.!?]+$/.test(w)) words.push(w);
    }
    const fen = tags.FEN ? cleanFEN(tags.FEN) : undefined;
    if (!words.length) throw new Error('There are no moves in that text.');
    if (words.length > 600) throw new Error('That game is too long to review here.');
    const moves = fromSAN(words, fen);
    const winner = { '1-0': 'w', '0-1': 'b' }[tags.Result] || null;
    return { tags, moves, fen, winner, clocks: clocks.length === moves.length ? clocks : null };
  }

  function write({ white, black, winner, moves, fen, at }) {
    const g = new Chess(fen);
    const over = winner === 'w' ? '1-0' : winner === 'b' ? '0-1' : winner === null ? '1/2-1/2' : '*';
    const quote = (v) => String(v).replace(/["\\]/g, '');
    const tags = [['Event', 'Chess Fun game'], ['Date', new Date(at || Date.now()).toISOString().slice(0, 10).replace(/-/g, '.')],
      ['White', white.name], ['Black', black.name], ['Result', over]];
    if (white.rating) tags.push(['WhiteElo', white.rating]);
    if (black.rating) tags.push(['BlackElo', black.rating]);
    if (fen) tags.push(['SetUp', '1'], ['FEN', fen]);
    const words = [];
    moves.forEach((u, i) => {
      const m = g.find(u);
      if (g.turn === 'w') words.push(`${g.full}.`);
      else if (!i) words.push(`${g.full}...`);
      words.push(g.san(m));
      g.play(m);
    });
    return `${tags.map(([k, v]) => `[${k} "${quote(v)}"]`).join('\n')}\n\n${words.join(' ')} ${over}\n`;
  }

  root.PGN = { read, write, fromSAN, cleanFEN };
  if (typeof module !== 'undefined') module.exports = root.PGN;
})(typeof self !== 'undefined' ? self : globalThis);
