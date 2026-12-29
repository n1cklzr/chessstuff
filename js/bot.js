// A beginner bot. It plays like a new player: it likes the centre, grabs free
// pieces, but often forgets to check what you can take back.
(function (root) {
  const Chess = root.Chess || require('./chess.js');
  const VALUE = { p: 100, n: 300, b: 310, r: 500, q: 900, k: 0 };
  const MATE = 100000;

  // Each level is only numbers, so adding stronger or weaker bots is easy.
  const LEVELS = {
    500: {
      looksAhead: 0.68,  // chance per turn of checking the opponent's replies
      seesMate: 0.7,     // chance of spotting a mate in one
      missesCapture: 0.15, // chance of overlooking each available capture
      random: 0.05,      // chance of a completely aimless move
      noise: 55,         // how fuzzy its judgement is, in centipawns
    },
  };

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

  // Score from the point of view of the side to move.
  function evaluate(g) {
    const pieces = [];
    let heavy = 0;
    for (let sq = 0; sq < 120; sq++) {
      if (sq & 0x88 || !g.board[sq]) continue;
      const p = g.board[sq];
      const t = p.toLowerCase();
      pieces.push([p, t, sq]);
      if (t !== 'p') heavy += VALUE[t];
    }
    const endgame = heavy < 2600;
    let score = 0;
    for (const [p, t, sq] of pieces) {
      const white = Chess.colorOf(p) === 'w';
      const v = VALUE[t] + placementBonus(t, white ? sq : (7 - (sq >> 4)) * 16 + (sq & 7), endgame);
      score += white ? v : -v;
    }
    return g.turn === 'w' ? score : -score;
  }

  // Follow captures for a few plies so trades are judged sensibly.
  function captures(g, alpha, beta, depth) {
    const stand = evaluate(g);
    if (stand >= beta || depth === 0) return stand;
    alpha = Math.max(alpha, stand);
    const us = g.turn;
    const list = g.pseudo().filter((m) => m.captured)
      .sort((a, b) => VALUE[b.captured.toLowerCase()] - VALUE[a.captured.toLowerCase()]);
    for (const m of list) {
      g.make(m);
      const score = g.inCheck(us) ? -Infinity : -captures(g, -beta, -alpha, depth - 1);
      g.unmake();
      if (score >= beta) return score;
      alpha = Math.max(alpha, score);
    }
    return alpha;
  }

  function pick(g, level = 500, rng = Math.random) {
    const L = LEVELS[level];
    const moves = g.moves();
    if (!moves.length) return null;
    if (rng() < L.random) return moves[Math.floor(rng() * moves.length)];

    const looksAhead = rng() < L.looksAhead;
    const seesMate = rng() < L.seesMate;
    const last = g.history.length ? g.history[g.history.length - 1].m : null;
    let best = null;
    let bestScore = -Infinity;

    for (const m of moves) {
      const recapture = last && last.captured && last.to === m.to;
      const overlooked = m.captured && !recapture && rng() < L.missesCapture;
      g.make(m);
      const replies = g.moves().length;
      let score;
      if (!replies && g.inCheck()) score = seesMate ? MATE : 0;
      else if (!replies) score = 0;
      else {
        score = looksAhead ? -captures(g, -Infinity, Infinity, 3) : -evaluate(g);
        // Avoid shuffling back and forth when it is winning.
        if (score > 150 && g.keys.includes(g.key())) score -= 120;
      }
      g.unmake();
      if (overlooked) score -= 400;
      score += (rng() + rng() + rng() - 1.5) * 2 * L.noise;
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    return best;
  }

  root.Bot = { pick, LEVELS };
  if (typeof module !== 'undefined') module.exports = root.Bot;
})(typeof self !== 'undefined' ? self : globalThis);
