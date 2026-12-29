// Judges every move of a game. Pure logic: the engine is passed in, so this
// can be tested without a browser.
//
// Everything is measured in winning chances (0 to 100) for the side that moved,
// because losing a pawn matters in an even game and hardly at all when a queen up.
(function (root) {
  const Chess = root.Chess || require('./chess.js');
  const VALUE = { p: 100, n: 300, b: 300, r: 500, q: 900, k: 10000 };

  const LABELS = [
    ['brilliant', 'Brilliant'], ['great', 'Great'], ['best', 'Best'], ['excellent', 'Excellent'], ['good', 'Good'],
    ['tricky', 'Tricky'], ['book', 'Book'], ['forced', 'Forced'], ['inaccuracy', 'Inaccuracy'], ['mistake', 'Mistake'],
    ['miss', 'Miss'], ['blunder', 'Blunder'],
  ];

  // Lichess's published curve from centipawns to winning chances.
  function chances(score) {
    if (score.mate !== undefined) return score.mate > 0 ? 100 : 0;
    return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * score.cp)) - 1);
  }
  const flip = (s) => (s.mate !== undefined ? { mate: -s.mate } : { cp: -s.cp });

  // Lichess's published accuracy curve for a single move.
  const accuracy = (loss) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));

  function gameAccuracy(list) {
    if (!list.length) return null;
    const mean = list.reduce((a, b) => a + b, 0) / list.length;
    const harmonic = list.length / list.reduce((a, b) => a + 1 / Math.max(b, 1), 0);
    return (mean + harmonic) / 2;
  }

  // Material the side to move wins by exchanging on one square.
  function exchange(g, sq) {
    let cheapest = null;
    for (const m of g.pseudo()) {
      if (m.to !== sq || !m.captured) continue;
      if (cheapest && VALUE[m.piece.toLowerCase()] >= VALUE[cheapest.piece.toLowerCase()]) continue;
      const us = g.turn;
      g.make(m);
      const legal = !g.inCheck(us);
      g.unmake();
      if (legal) cheapest = m;
    }
    if (!cheapest) return 0;
    g.make(cheapest);
    const net = VALUE[cheapest.captured.toLowerCase()] - exchange(g, sq);
    g.unmake();
    return Math.max(0, net);
  }

  // Squares where the side to move can win a piece (not a pawn), and how much.
  function hanging(g) {
    const out = {};
    for (const m of g.moves()) {
      if (!m.captured || m.captured.toLowerCase() === 'p' || out[m.to] !== undefined) continue;
      const net = exchange(g, m.to);
      if (net >= 200) out[m.to] = net;
    }
    return out;
  }

  // Did `m`, played from `g`, really offer a piece? Pieces that were already
  // lost do not count, and neither do even trades.
  function sacrifice(g, m) {
    const before = new Chess(g.fen());
    before.turn = Chess.other(g.turn);
    before.ep = -1;
    const already = g.inCheck() ? {} : hanging(before);
    g.make(m);
    const now = hanging(g);
    g.unmake();
    const won = m.captured ? VALUE[m.captured.toLowerCase()] : 0;
    return Object.entries(now).some(([sq, net]) => net - won >= 200 && (Number(sq) === m.to || already[sq] === undefined));
  }

  // `before` and `after` are engine lines, best first, for the side to move.
  function classify(g, m, { before, after, book, previous }) {
    const legal = g.moves();
    const mine = Chess.uci(m);
    const isBest = before[0].pv[0] === mine;
    const was = chances(before[0]);
    g.make(m);
    const replies = g.moves();
    const mates = !replies.length && g.inCheck();
    const drawn = !mates && !after;
    g.unmake();
    const nowScore = mates ? { mate: 1 } : drawn ? { cp: 0 } : flip(after[0]);
    const now = isBest && !mates ? was : chances(nowScore);
    const loss = isBest || mates ? 0 : Math.max(0, was - now);
    const second = before[1] ? chances(before[1]) : 0;
    const last = g.history.length ? g.history[g.history.length - 1].m : null;
    const recapture = !!(last && last.captured && last.to === m.to);

    const label = (() => {
      if (legal.length === 1) return 'forced';
      if (mates) return 'best';
      if (book && loss <= 10) return 'book'; // known traps contain real blunders
      if (loss <= 2 && now >= 50 && second < 92 && !m.promo && sacrifice(g, m)) return 'brilliant';
      if (isBest) {
        const free = m.captured && exchange(g, m.to) >= 200;
        return was - second >= 12 && now >= 35 && !recapture && !free ? 'great' : 'best';
      }
      if (loss > 10) {
        const gift = ['mistake', 'blunder', 'miss'].includes(previous);
        if (gift && was >= 65 && now >= 40) return 'miss';
        return loss > 20 ? 'blunder' : 'mistake';
      }
      if (loss > 5) return 'inaccuracy';
      // Not the best, but only one good answer exists and it is not obvious.
      if (after && after[1] && replies.length > 2 && now >= 30) {
        const answer = Chess.parse(after[0].pv[0].slice(2, 4));
        if (chances(after[0]) - chances(after[1]) >= 15 && answer !== m.to) return 'tricky';
      }
      return loss <= 2 ? 'excellent' : 'good';
    })();
    return { label, loss, score: isBest && !mates ? { ...before[0] } : nowScore, isBest };
  }

  // Openings are lines of moves; a game is "in book" while some line starts with it.
  function openingBook(text) {
    const lines = text.trim().split('\n').map((l) => l.split('\t'));
    return (moves) => {
      const played = moves.join(',');
      let name = null;
      let longest = -1;
      let depth = 0;
      for (const [line, title] of lines) {
        if ((played + ',').startsWith(line + ',') && line.length > longest) {
          longest = line.length;
          name = title;
        }
        if (line.slice(0, 4) !== played.slice(0, 4)) continue;
        const steps = line.split(',');
        let i = 0;
        while (i < steps.length && steps[i] === moves[i]) i++;
        depth = Math.max(depth, i);
      }
      return { name, depth };
    };
  }

  // The look at the next position is one move deeper than this one's guess. Where
  // the two clearly disagree about the move played, trust the later look.
  function learn(lines, moves) {
    for (let i = moves.length - 1; i >= 0; i--) {
      const played = lines[i].find((l) => l.pv[0] === moves[i]);
      if (!played || !lines[i + 1]) continue;
      const later = flip(lines[i + 1][0]);
      if (Math.abs(chances(later) - chances(played)) < 5) continue;
      lines[i] = lines[i].map((l) => (l === played ? { pv: [moves[i], ...lines[i + 1][0].pv], ...later } : l))
        .sort((x, y) => chances(y) - chances(x));
    }
  }

  /* ---------- Phases and an estimated rating ---------- */
  const pieces = (g) => g.board.filter((p) => p && !/[pk]/i.test(p)).length;
  const sparse = (g) => [0, 112].some((row) => g.board.slice(row, row + 8).filter((p) => p && (row ? p < 'a' : p > 'Z')).length < 4);

  // Accuracy to playing strength, read off a table of typical games. When the
  // players' ratings are known they count for half, as one game says little.
  const TABLE = [[0, 100], [45, 200], [60, 500], [70, 900], [76, 1200], [82, 1550], [87, 1900], [91, 2200], [95, 2600], [98, 2900], [100, 3200]];
  function gameRating(acc, rating) {
    if (acc === null) return null;
    const hi = TABLE.findIndex(([a]) => a >= acc);
    const [a1, r1] = TABLE[Math.max(0, hi - 1)];
    const [a2, r2] = TABLE[hi];
    const raw = a1 === a2 ? r2 : r1 + ((acc - a1) / (a2 - a1)) * (r2 - r1);
    return Math.max(100, Math.round((rating ? (raw + rating) / 2 : raw) / 50) * 50);
  }
  const phaseLabel = (acc) => (acc === null ? null : acc >= 95 ? 'best' : acc >= 88 ? 'excellent' : acc >= 78 ? 'good' : acc >= 68 ? 'inaccuracy' : acc >= 52 ? 'mistake' : 'blunder');

  /* ---------- Reasons, in words the coach can use ---------- */
  function reasons(g, m, line, next) {
    const out = {};
    const best = g.find(line[0].pv[0]);
    if (line[0].mate > 0) out.mateIn = line[0].mate;
    else if (best.captured && best.captured.toLowerCase() !== 'p' && exchange(g, best.to) >= 200) out.wins = best.captured.toLowerCase();
    if (next) {
      if (next[0].mate > 0) out.allowsMate = next[0].mate;
      g.make(m);
      const reply = g.find(next[0].pv[0]);
      if (reply && reply.captured && reply.captured.toLowerCase() !== 'p' && exchange(g, reply.to) >= 200) {
        out.loses = { piece: reply.captured.toLowerCase(), sq: Chess.squareName(reply.to), san: g.san(reply), moved: reply.to === m.to };
      }
      g.unmake();
    }
    return out;
  }

  const PIECE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  // One or two sentences about a reviewed move, as plain text.
  function explain(p) {
    const { label, san, bestSan, why = {} } = p;
    const instead = why.mateIn ? `${bestSan} would have forced checkmate in ${why.mateIn}.` : why.wins ? `${bestSan} would have won a ${PIECE[why.wins]}.` : `${bestSan} was better.`;
    const cost = why.allowsMate ? `This lets your opponent force checkmate in ${why.allowsMate}.`
      : why.loses ? `This leaves the ${PIECE[why.loses.piece]} on ${why.loses.sq} there for the taking with ${why.loses.san}.` : null;
    switch (label) {
      case 'brilliant': return 'You gave up material, and it works.';
      case 'great': return 'The only move that keeps things this good.';
      case 'best': return /#$/.test(san) ? 'Checkmate. It does not get better.' : why.mateIn ? `The quickest way: checkmate in ${why.mateIn}.` : why.wins ? `This wins a ${PIECE[why.wins]}.` : 'Exactly what the engine would play.';
      case 'excellent': return `Nearly as strong as ${bestSan}.`;
      case 'good': return `A solid move. ${instead}`;
      case 'tricky': return 'Not the engine\'s choice, but there is only one good reply.';
      case 'book': return 'A well-known opening move.';
      case 'forced': return 'The only legal move.';
      case 'inaccuracy': return cost && !why.allowsMate ? cost : `This gives away a little. ${instead}`;
      case 'miss': return `Your opponent slipped, and this lets them off. ${instead}`;
      case 'mistake': return `${cost || 'This makes your position clearly worse.'} ${instead}`;
      default: return `${cost || 'This throws away most of your position.'} ${instead}`;
    }
  }

  // analyse(moves, lane) -> [{ cp | mate, pv }] for the side to move, best first.
  // `lanes` positions are looked at side by side.
  async function review(moves, analyse, book, onProgress = () => {}, { fen, lanes = 1, ratings = {} } = {}) {
    const g = new Chess(fen);
    const open = []; // positions that still have a move to play
    const stage = [];
    let phase = 'opening';
    for (let i = 0; i <= moves.length; i++) {
      if (pieces(g) <= 6) phase = 'endgame';
      else if (phase === 'opening' && (pieces(g) <= 10 || sparse(g))) phase = 'middlegame';
      stage.push(phase);
      if (g.moves().length) open.push(i);
      if (i < moves.length) g.play(g.find(moves[i]));
    }
    const lines = new Array(moves.length + 1).fill(null);
    let done = 0;
    let next = 0;
    await Promise.all(Array.from({ length: lanes }, async (_, lane) => {
      while (next < open.length) {
        const i = open[next++];
        lines[i] = await analyse(moves.slice(0, i), lane);
        onProgress(++done / open.length);
      }
    }));
    learn(lines, moves);
    const opening = book && !fen ? book(moves) : { name: null, depth: 0 };
    const again = new Chess(fen);
    const plies = [];
    let previous = null;
    moves.forEach((uci, i) => {
      const m = again.find(uci);
      const white = again.turn === 'w';
      const r = classify(again, m, { before: lines[i], after: lines[i + 1], book: i < opening.depth, previous });
      const best = again.find(lines[i][0].pv[0]);
      plies.push({ ...r, uci, san: again.san(m), best: lines[i][0].pv, bestSan: again.san(best), white, phase: stage[i],
        why: reasons(again, m, lines[i], lines[i + 1]), score: white ? r.score : flip(r.score) });
      previous = r.label;
      again.play(m);
    });
    const side = (white, part) => gameAccuracy(plies.filter((p) => p.white === white && (!part || p.phase === part)).map((p) => accuracy(p.loss)));
    const acc = { w: side(true), b: side(false) };
    const phases = {};
    for (const part of ['opening', 'middlegame', 'endgame']) phases[part] = { w: phaseLabel(side(true, part)), b: phaseLabel(side(false, part)) };
    const first = lines[0] ? (new Chess(fen).turn === 'w' ? lines[0][0] : flip(lines[0][0])) : { cp: 0 };
    return { plies, start: first.mate === undefined ? { cp: first.cp } : { mate: first.mate }, opening: opening.name, accuracy: acc, phases,
      rating: { w: gameRating(acc.w, ratings.w), b: gameRating(acc.b, ratings.b) } };
  }

  root.Review = { LABELS, chances, flip, accuracy, gameAccuracy, exchange, sacrifice, learn, classify, openingBook, review, explain, reasons, gameRating };
  if (typeof module !== 'undefined') module.exports = root.Review;
})(typeof self !== 'undefined' ? self : globalThis);
