// The bots. They share one search and differ only by the numbers in LEVELS:
// how far they look, how often they overlook things, how fuzzy they judge.
(function (root) {
  const Chess = root.Chess || require('./chess.js');
  const VALUE = { p: 100, n: 300, b: 310, r: 500, q: 900, k: 0 };
  const MATE = 100000;

  // looksAhead     chance per turn of checking the opponent's replies at all
  // seesMate       chance of spotting a mate in one
  // missesCapture  chance of overlooking each available capture
  // random         chance of a completely aimless move
  // noise          how fuzzy its judgement is, in centipawns
  // depth          half-moves searched before following captures; keep it odd, since
  //                stopping on its own turn makes a bot blind to threats
  // trades         how many captures in a row it follows after that
  const LEVELS = {
    100: { looksAhead: 0.12, seesMate: 0.15, missesCapture: 0.5, random: 0.38, noise: 130, depth: 1, trades: 3 },
    250: { looksAhead: 0.4, seesMate: 0.4, missesCapture: 0.3, random: 0.14, noise: 90, depth: 1, trades: 3 },
    500: { looksAhead: 0.68, seesMate: 0.7, missesCapture: 0.15, random: 0.05, noise: 55, depth: 1, trades: 3 },
    800: { looksAhead: 0.88, seesMate: 0.9, missesCapture: 0.06, random: 0.015, noise: 40, depth: 1, trades: 3 },
    1100: { looksAhead: 0.96, seesMate: 1, missesCapture: 0.02, random: 0, noise: 32, depth: 1, trades: 8 },
    1400: { looksAhead: 1, seesMate: 1, missesCapture: 0, random: 0, noise: 12, depth: 3, trades: 8 },
  };
  const NODE_LIMIT = 60000; // keeps the slowest move short on phones

  // Small positional nudges from White's side; rank 0 is the 8th rank.
  function placementBonus(type, sq, endgame) {
    const f = sq & 7;
    const r = sq >> 4;
    const centre = 3.5 - Math.max(Math.abs(f - 3.5), Math.abs(r - 3.5));
    switch (type) {
      case 'p': return (6 - r) * (endgame ? 14 : 4) + (f === 3 || f === 4 ? (6 - r) * 9 : 0);
      case 'n': return centre * 14;
      case 'b': return centre * 8 - (r === 7 ? 10 : 0);
      case 'r': return r === 1 ? 15 : 0;
      case 'q': return centre * 2;
      case 'k': return endgame ? centre * 10 : (r === 7 && (f === 6 || f === 2) ? 40 : -(7 - r) * 20);
    }
  }

  // Signed value of every piece on every square, worked out once.
  const TABLES = [false, true].map((endgame) => {
    const table = {};
    for (const t of 'pnbrqk') {
      const white = new Array(128).fill(0);
      const black = new Array(128).fill(0);
      for (let sq = 0; sq < 120; sq++) {
        if (sq & 0x88) continue;
        white[sq] = VALUE[t] + placementBonus(t, sq, endgame);
        black[(7 - (sq >> 4)) * 16 + (sq & 7)] = -white[sq];
      }
      table[t.toUpperCase()] = white;
      table[t] = black;
    }
    return table;
  });

  // Score from the point of view of the side to move.
  function evaluate(g) {
    const [mid, end] = TABLES;
    let heavy = 0;
    let midScore = 0;
    let endScore = 0;
    for (let sq = 0; sq < 120; sq++) {
      if (sq & 8) { sq += 7; continue; }
      const p = g.board[sq];
      if (!p) continue;
      if (p !== 'p' && p !== 'P') heavy += VALUE[p.toLowerCase()];
      midScore += mid[p][sq];
      endScore += end[p][sq];
    }
    const score = heavy < 2600 ? endScore : midScore;
    return g.turn === 'w' ? score : -score;
  }

  const captureOrder = (m) =>
    (m.captured ? VALUE[m.captured.toLowerCase()] * 10 - VALUE[m.piece.toLowerCase()] + 10000 : 0) + (m.promo === 'q' ? 9000 : 0);
  const byCapture = (a, b) => captureOrder(b) - captureOrder(a);

  // Follow captures for a few plies so trades are judged sensibly.
  function captures(g, alpha, beta, depth) {
    const stand = evaluate(g);
    if (stand >= beta || depth === 0) return stand;
    alpha = Math.max(alpha, stand);
    const us = g.turn;
    for (const m of g.pseudo().filter((x) => x.captured).sort(byCapture)) {
      g.make(m);
      const score = g.inCheck(us) ? -Infinity : -captures(g, -beta, -alpha, depth - 1);
      g.unmake();
      if (score >= beta) return score;
      alpha = Math.max(alpha, score);
    }
    return alpha;
  }

  let nodes = 0;
  function search(g, depth, alpha, beta, ply, trades) {
    nodes++;
    if (depth === 0) return captures(g, alpha, beta, trades);
    const us = g.turn;
    let legal = false;
    for (const m of g.pseudo().sort(byCapture)) {
      g.make(m);
      if (g.inCheck(us)) { g.unmake(); continue; }
      legal = true;
      const score = -search(g, depth - 1, -beta, -alpha, ply + 1, trades);
      g.unmake();
      if (score >= beta) return score;
      alpha = Math.max(alpha, score);
      if (nodes > NODE_LIMIT) return alpha;
    }
    if (!legal) return g.inCheck() ? ply - MATE : 0;
    return alpha;
  }

  // Settings for any rating from 100 up, blended between the measured levels.
  function levelFor(rating) {
    if (LEVELS[rating]) return LEVELS[rating];
    if (rating > 1250) return LEVELS[1400];
    const steps = [100, 250, 500, 800, 1100];
    const r = Math.max(100, Math.min(1100, rating));
    const hi = steps.find((x) => x >= r);
    const lo = steps[Math.max(0, steps.indexOf(hi) - 1)];
    const t = hi === lo ? 0 : (r - lo) / (hi - lo);
    const out = { ...LEVELS[lo] };
    for (const k of ['looksAhead', 'seesMate', 'missesCapture', 'random', 'noise']) out[k] += (LEVELS[hi][k] - out[k]) * t;
    return out;
  }

  // `style` is how fond the character is of certain moves, in centipawns:
  // a piece letter, 'take', 'check' or 'castle'.
  function pick(g, rating = 500, rng = Math.random, style = {}) {
    const L = levelFor(rating);
    const moves = g.moves();
    if (!moves.length) return null;
    if (rng() < L.random) return moves[Math.floor(rng() * moves.length)];

    const looksAhead = rng() < L.looksAhead;
    const seesMate = rng() < L.seesMate;
    const last = g.history.length ? g.history[g.history.length - 1].m : null;

    // Everything about a move that does not depend on search depth.
    let list = moves.map((m) => {
      const recapture = last && last.captured && last.to === m.to;
      let bias = (rng() + rng() + rng() - 1.5) * 2 * L.noise;
      if (m.captured && !recapture && rng() < L.missesCapture) bias -= 400;
      bias += (style[m.piece.toLowerCase()] || 0) + (m.captured && style.take || 0) + (m.flag === 'castle' && style.castle || 0);
      g.make(m);
      if (style.check && g.inCheck()) bias += style.check;
      const over = !g.moves().length;
      const mate = over && g.inCheck();
      // Avoid shuffling back and forth when it is winning.
      if (g.keys.includes(g.key()) && evaluate(g) < -150) bias -= 120;
      g.unmake();
      return { m, bias, fixed: mate && seesMate ? MATE : over ? 0 : null, total: 0 };
    }).sort((a, b) => byCapture(a.m, b.m));

    nodes = 0;
    let best = list[0];
    for (let depth = 1; depth <= L.depth; depth++) {
      let top = null;
      for (const e of list) {
        if (e.fixed !== null) e.total = e.fixed + e.bias;
        else {
          g.make(e.m);
          const floor = top ? top.total - e.bias : -Infinity;
          e.total = e.bias + (looksAhead ? -search(g, depth - 1, -Infinity, -floor, 1, L.trades) : -evaluate(g));
          g.unmake();
        }
        if (nodes > NODE_LIMIT) return best.m; // keep the last finished depth
        if (!top || e.total > top.total) top = e;
      }
      best = top;
      list = [best, ...list.filter((e) => e !== best)]; // best first prunes more
    }
    return best.m;
  }

  /* ---------- Favourite openings ---------- */
  // Lines a player always goes for, found by position so that a different move
  // order still leads there. `w` and `b` say whose habit each line is.
  const HABITS = {
    alien: {
      w: ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 h6 Nxf7 Kxf7 Nf3', // the Alien Gambit
        'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 h6 Nxf7 Kxf7 Nf3 Bf5 Ne5+ Kg8 Bc4+ e6 g4', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 h6 Nxf7 Kxf7 Nf3 g6 Ne5+ Kg7 Bd3',
        'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 h6 Nxf7 Kxf7 Nf3 Bg4 Ne5+ Kg8 Nxg4', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 h6 Nxf7 Kxf7 Nf3 Nbd7 Bc4+ e6',
        'e4 e5 Nf3 Nc6 Nc3 Nf6 Nxe5 Nxe5 d4', 'e4 e5 Nf3 Nf6 Nxe5 d6 Nxf7 Kxf7 d4', // no Caro-Kann? The knight goes anyway
        'e4 d5 d4 dxe4 Nc3', 'e4 e6 d4 d5 Nc3', 'e4 d6 d4', 'e4 g6 d4', 'e4 Nf6 e5'],
      b: ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Nxf6+ exf6', 'e4 c6 d4 d5 Nd2 dxe4 Nxe4 Nf6 Nxf6+ exf6', 'e4 c6 d4 d5 e5 Bf5 Nf3 e6', 'e4 c6 d4 d5 e5 Bf5 h4 h5', 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6', 'e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6',
        'e4 c6 d4 d5 f3 e6', 'e4 c6 Nf3 d5 Nc3 Bg4 h3 Bxf3', 'e4 c6 Nc3 d5', 'e4 c6 c4 d5', 'e4 c6 Bc4 d5 exd5 cxd5', 'e4 c6 f4 d5', 'e4 c6 d3 d5'],
    },
  };
  const compiled = {};
  function compile(name) {
    const books = (compiled[name] = { w: new Map(), b: new Map() });
    for (const side of ['w', 'b']) {
      for (const text of HABITS[name][side]) {
        const g = new root.Chess();
        for (const san of text.split(' ')) {
          const m = g.moves().find((x) => g.san(x) === san);
          if (g.turn === side && !books[side].has(g.key())) books[side].set(g.key(), root.Chess.uci(m));
          g.play(m);
        }
      }
    }
    return books;
  }
  // The move this player always makes here, or null to think for itself.
  function habit(name, g) {
    const known = (compiled[name] || compile(name))[g.turn].get(g.key());
    if (known) return g.find(known);
    // As Black it is c6 and then d5, whatever White does.
    if (g.turn === 'b' && !g.inCheck()) {
      if (g.history.length === 1) return g.find('c7c6');
      if (g.history.length === 3 && g.board[root.Chess.parse('c6')] === 'p') return g.find('d7d5');
    }
    return null;
  }

  root.Bot = { pick, habit, LEVELS };
  if (typeof module !== 'undefined') module.exports = root.Bot;
})(typeof self !== 'undefined' ? self : globalThis);
