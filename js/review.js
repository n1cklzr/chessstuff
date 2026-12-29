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
      if (book) return 'book';
      if (legal.length === 1) return 'forced';
      if (mates) return 'best';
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

  // analyse(moves) -> [{ cp | mate, pv }] for the side to move, best first.
  async function review(moves, analyse, book, onProgress = () => {}) {
    const g = new Chess();
    const lines = [];
    for (let i = 0; i <= moves.length; i++) {
      lines.push(g.moves().length ? await analyse(moves.slice(0, i)) : null);
      onProgress(i / moves.length);
      if (i < moves.length) g.play(g.find(moves[i]));
    }
    learn(lines, moves);
    const opening = book ? book(moves) : { name: null, depth: 0 };
    const again = new Chess();
    const plies = [];
    let previous = null;
    moves.forEach((uci, i) => {
      const m = again.find(uci);
      const r = classify(again, m, { before: lines[i], after: lines[i + 1], book: i < opening.depth, previous });
      const best = again.find(lines[i][0].pv[0]);
      const white = i % 2 === 0;
      plies.push({ ...r, uci, san: again.san(m), best: lines[i][0].pv, bestSan: again.san(best), white, score: white ? r.score : flip(r.score) });
      previous = r.label;
      again.play(m);
    });
    const side = (white) => gameAccuracy(plies.filter((p) => p.white === white).map((p) => accuracy(p.loss)));
    return { plies, opening: opening.name, accuracy: { w: side(true), b: side(false) } };
  }

  root.Review = { LABELS, chances, flip, accuracy, gameAccuracy, exchange, sacrifice, learn, classify, openingBook, review };
  if (typeof module !== 'undefined') module.exports = root.Review;
})(typeof self !== 'undefined' ? self : globalThis);
