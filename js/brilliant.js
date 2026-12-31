// The bot that would rather be brilliant than win. It gives a piece away
// whenever the engine says that still works, even with mate in one on the board.
// The engine is passed in, so this can be tested without a browser.
(function (root) {
  const Chess = root.Chess || require('./chess.js');
  const Review = root.Review || require('./review.js');
  const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

  // Winning chances it happily throws away for a sacrifice, and what must be
  // left afterwards. Passing up a mate in one is allowed to cost more.
  const RISK = 25;
  const FLOOR = 42;
  const MATE_FLOOR = 55; // still ahead, so never a dead draw

  const material = (g, side) => g.board.reduce((n, p) => n + (p ? WORTH[p.toLowerCase()] * (Chess.colorOf(p) === side ? 1 : -1) : 0), 0);

  // Moves that leave a piece hanging on purpose.
  function offers(g) {
    return g.moves().filter((m) => {
      if (m.promo) return false;
      g.make(m);
      const over = !g.moves().length;
      g.unmake();
      return !over && Review.sacrifice(g, m);
    });
  }

  // How much is really gone a few moves later, if the engine's line is played.
  function given(g, pv) {
    const h = new Chess(g.fen());
    const side = h.turn;
    const start = material(h, side);
    let low = 0;
    for (const u of pv.slice(0, 4)) {
      const m = h.find(u);
      if (!m) break;
      h.play(m);
      low = Math.min(low, material(h, side) - start);
    }
    return -low;
  }

  // Does this line have a sacrifice waiting on the next turn?
  function leadsToOne(g, pv) {
    if (pv.length < 3) return false;
    const h = new Chess(g.fen());
    for (const u of pv.slice(0, 2)) {
      const m = h.find(u);
      if (!m) return false;
      h.play(m);
    }
    const m = h.find(pv[2]);
    return !!m && !m.promo && Review.sacrifice(h, m);
  }

  // `ask(options)` returns engine lines for the current position, best first;
  // `quiet()` returns an ordinary move for when there is nothing to give away.
  // Resolves to { uci, kind }: brilliant, gamble or plain; `skipped` is the
  // mate in one that was left on the table.
  async function choose(g, ask, quiet, hurry = 1) {
    const lines = await ask({ depth: 14, time: Math.max(50, 350 * hurry), lines: 4 });
    if (!lines || !lines.length) return null;
    const best = lines[0];
    const top = Review.chances(best);
    const mate = best.mate === 1;
    const list = offers(g);
    if (list.length) {
      const looks = await ask({ depth: 14, time: Math.max(60, 500 * hurry), lines: Math.min(8, list.length), only: list.map(Chess.uci) });
      if (!looks) return null;
      const picks = looks.map((l) => {
        const m = g.find(l.pv[0]);
        const now = Review.chances(l);
        const label = Review.classify(g, m, { before: lines, after: [{ ...Review.flip(l), pv: l.pv.slice(1) }], previous: null }).label;
        return { uci: l.pv[0], now, kind: label === 'brilliant' ? 'brilliant' : 'gamble', given: given(g, l.pv) };
      }).filter((x) => x.kind === 'brilliant' || (mate ? x.now >= MATE_FLOOR : x.given >= 2 && x.now >= FLOOR && top - x.now <= RISK))
        .sort((a, b) => (b.kind === 'brilliant') - (a.kind === 'brilliant') || (b.now + b.given * 3) - (a.now + a.given * 3));
      if (picks.length) return { uci: picks[0].uci, kind: picks[0].kind, skipped: mate ? best.pv[0] : null };
    }
    // Finish the game, or head for the next chance to give something away.
    if (best.mate > 0 && best.mate <= 3) return { uci: best.pv[0], kind: 'plain', skipped: null };
    const sharp = lines.find((l) => top - Review.chances(l) <= 5 && leadsToOne(g, l.pv));
    const u = sharp ? sharp.pv[0] : await quiet();
    return u && { uci: u, kind: 'plain', skipped: null };
  }

  root.Brilliant = { choose, offers };
  if (typeof module !== 'undefined') module.exports = root.Brilliant;
})(typeof self !== 'undefined' ? self : globalThis);
